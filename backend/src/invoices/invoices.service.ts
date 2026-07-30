import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import * as fs   from 'fs';
import * as path from 'path';
import { User, VehicleStatus, InvoiceStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
import { CreateCreditNoteDto } from './dto/create-credit-note.dto';
import { buildCiiXml } from './cii-xml.builder';
import { buildInvoicePdf } from './pdf-invoice.builder';

type RequestingUser = Pick<User, 'id' | 'email' | 'role'> & { companyId: string };

const round2 = (n: number) => Math.round(n * 100) / 100;

const MOIS_FR = ['janvier','février','mars','avril','mai','juin',
                 'juillet','août','septembre','octobre','novembre','décembre'];

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  // ══════════════════════════════════════════════════════════════════════════
  // PHASE 1 — CŒUR
  // ══════════════════════════════════════════════════════════════════════════

  async findAll(requester: RequestingUser) {
    return this.prisma.invoice.findMany({
      where: { companyId: requester.companyId },
      include: { lines: { include: { vehicle: { select: { licensePlate: true, brand: true, model: true } } } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, requester: RequestingUser) {
    const inv = await this.prisma.invoice.findFirst({
      where: { id, companyId: requester.companyId },
      include: { lines: { include: { vehicle: { select: { licensePlate: true, brand: true, model: true, vehicleNumber: true } } } } },
    });
    if (!inv) throw new NotFoundException('Facture introuvable');
    return inv;
  }

  async generate(dto: GenerateInvoiceDto, requester: RequestingUser) {
    const { month, year, vatRate = 20, paymentDays = 30 } = dto;
    if (month < 1 || month > 12) throw new BadRequestException('Mois invalide (1-12)');
    if (year < 2020 || year > 2100) throw new BadRequestException('Année invalide');

    const company = await this.prisma.company.findUnique({ where: { id: requester.companyId } });
    if (!company) throw new NotFoundException('Entreprise introuvable');

    let linesData: any[];

    // ── Mode manuel : lignes personnalisées fournies par le formulaire ─
    if (dto.customLines && dto.customLines.length > 0) {
      linesData = dto.customLines.map((l) => {
        const lineHT  = round2(l.unitPriceHT * l.quantity);
        const lineVAT = round2(lineHT * l.vatRate / 100);
        const lineTTC = round2(lineHT + lineVAT);
        return {
          vehicleId:    l.vehicleId ?? null,
          description:  l.description,
          quantity:     l.quantity,
          unitPriceHT:  l.unitPriceHT,
          vatRate:      l.vatRate,
          prorataDays:  null,
          prorataRatio: 1,
          lineHT, lineVAT, lineTTC,
        };
      });
    } else {
      // ── Mode automatique : une ligne par véhicule actif ──────────────
      const vehicles = await this.prisma.vehicle.findMany({
        where: { companyId: requester.companyId, status: VehicleStatus.ACTIVE },
      });
      if (vehicles.length === 0) throw new BadRequestException('Aucun véhicule actif à facturer');

      const daysInMonth = new Date(year, month, 0).getDate();
      const periodStart = new Date(year, month - 1, 1);
      const periodEnd   = new Date(year, month - 1, daysInMonth);
      // Tarif depuis l'abonnement — source de vérité unique
      const subscription = await this.prisma.subscription.findUnique({
        where: { companyId: requester.companyId },
      });
      if (!subscription) {
        throw new BadRequestException(
          'Aucun abonnement trouvé pour cette entreprise. Impossible de générer une facture automatique.',
        );
      }
      const unitPriceHT = subscription.pricePerVehicle;

      linesData = vehicles.map((v) => {
        let prorataRatio = 1;
        let prorataDays: number | null = null;

        if (v.acquisitionDate) {
          const acq = new Date(v.acquisitionDate);
          if (acq > periodEnd) return null;
          if (acq >= periodStart) {
            prorataDays = daysInMonth - acq.getDate() + 1;
            prorataRatio = parseFloat((prorataDays / daysInMonth).toFixed(6));
          }
        }

        const lineHT  = round2(unitPriceHT * prorataRatio);
        const lineVAT = round2(lineHT * vatRate / 100);
        const lineTTC = round2(lineHT + lineVAT);
        const prorata = prorataDays !== null ? ` (prorata ${prorataDays}/${daysInMonth}j)` : '';

        return { vehicleId: v.id, description: `Gestion véhicule ${v.vehicleNumber}${prorata}`,
                 quantity: 1, unitPriceHT, vatRate, prorataDays, prorataRatio, lineHT, lineVAT, lineTTC };
      }).filter((l): l is NonNullable<typeof l> => l !== null);

      if (linesData.length === 0) throw new BadRequestException('Aucun véhicule actif en service ce mois');
    }

    const totalHT  = round2(linesData.reduce((s: number, l: any) => s + l.lineHT,  0));
    const totalVAT = round2(linesData.reduce((s: number, l: any) => s + l.lineVAT, 0));
    const totalTTC = round2(totalHT + totalVAT);

    return this.prisma.invoice.create({
      data: {
        invoiceNumber:    await this._nextInvoiceNumber(),
        type:             'INVOICE',
        status:           InvoiceStatus.DRAFT,
        periodMonth:      month,
        periodYear:       year,
        issuerName:       company.name,
        issuerAddress:    [company.address, company.city, company.country].filter(Boolean).join(', '),
        issuerSiret:      company.siret,
        issuerVatNumber:  company.vatNumber ?? '',
        clientName:       dto.clientName,
        clientAddress:    dto.clientAddress,
        clientSiret:      dto.clientSiret,
        clientVatNumber:  dto.clientVatNumber,
        clientEmail:      dto.clientEmail,
        paymentTermsDays: paymentDays,
        totalHT, totalVAT, totalTTC,
        companyId:        requester.companyId,
        createdBy:        requester.id,
        lines: { create: linesData },
      } as any,
      include: { lines: { include: { vehicle: { select: { licensePlate: true, brand: true, model: true } } } } } as any,
    });
  }

  // ── Avoir (note de crédit) ───────────────────────────────────────────
  async createCreditNote(originalId: string, dto: CreateCreditNoteDto, requester: RequestingUser) {
    const original = await this.findOne(originalId, requester);
    if (!['ISSUED', 'PAID', 'OVERDUE'].includes(original.status)) {
      throw new BadRequestException('Seules les factures émises, payées ou en retard peuvent faire l\'objet d\'un avoir');
    }
    if ((original as any).type === 'CREDIT_NOTE') {
      throw new BadRequestException('Impossible de créer un avoir sur un avoir');
    }

    const company = await this.prisma.company.findUnique({ where: { id: requester.companyId } });
    if (!company) throw new NotFoundException('Entreprise introuvable');

    if (!dto.lines || dto.lines.length === 0) {
      throw new BadRequestException('Au moins une ligne est requise pour l\'avoir');
    }

    const linesData = dto.lines.map((req) => {
      const origLine = (original as any).lines.find((l: any) => l.id === req.originalLineId);
      if (!origLine) throw new BadRequestException(`Ligne ${req.originalLineId} introuvable dans la facture`);

      const qty         = req.quantity ?? origLine.quantity;
      const prorataRatio = origLine.prorataRatio ?? 1;
      const unitPriceHT = -(origLine.unitPriceHT);
      const lineHT      = round2(unitPriceHT * qty * prorataRatio);
      const lineVAT     = round2(lineHT * origLine.vatRate / 100);
      const lineTTC     = round2(lineHT + lineVAT);
      const suffix      = dto.motif ? ` — ${dto.motif}` : '';

      return {
        vehicleId:    origLine.vehicleId ?? null,
        description:  `AVOIR / ${origLine.description}${suffix}`,
        quantity:     qty,
        unitPriceHT,
        vatRate:      origLine.vatRate,
        prorataDays:  origLine.prorataDays ?? null,
        prorataRatio,
        lineHT, lineVAT, lineTTC,
      };
    });

    const totalHT  = round2(linesData.reduce((s, l) => s + l.lineHT,  0));
    const totalVAT = round2(linesData.reduce((s, l) => s + l.lineVAT, 0));
    const totalTTC = round2(totalHT + totalVAT);
    const issueDate = new Date();

    return this.prisma.invoice.create({
      data: {
        invoiceNumber:     await this._nextCreditNoteNumber(),
        type:              'CREDIT_NOTE',
        originalInvoiceId: originalId,
        status:            InvoiceStatus.ISSUED,
        periodMonth:       original.periodMonth,
        periodYear:        original.periodYear,
        issueDate,
        dueDate:           issueDate,
        issuerName:        company.name,
        issuerAddress:     [company.address, company.city, company.country].filter(Boolean).join(', '),
        issuerSiret:       company.siret,
        issuerVatNumber:   company.vatNumber ?? '',
        clientName:        original.clientName,
        clientAddress:     original.clientAddress,
        clientSiret:       original.clientSiret ?? undefined,
        clientVatNumber:   original.clientVatNumber ?? undefined,
        clientEmail:       original.clientEmail ?? undefined,
        paymentTermsDays:  0,
        totalHT, totalVAT, totalTTC,
        companyId:         requester.companyId,
        createdBy:         requester.id,
        lines: { create: linesData },
      } as any,
      include: { lines: { include: { vehicle: { select: { licensePlate: true, brand: true, model: true } } } } } as any,
    });
  }

  async issue(id: string, requester: RequestingUser) {
    const inv = await this.findOne(id, requester);
    if (inv.status !== 'DRAFT') throw new BadRequestException('Seuls les brouillons peuvent être émis');
    const issueDate = new Date();
    const dueDate   = new Date(issueDate);
    dueDate.setDate(dueDate.getDate() + (inv.paymentTermsDays ?? 30));
    return this.prisma.invoice.update({ where: { id }, data: { status: 'ISSUED', issueDate, dueDate }, include: { lines: true } });
  }

  async markPaid(id: string, requester: RequestingUser) {
    const inv = await this.findOne(id, requester);
    if (!['ISSUED', 'OVERDUE'].includes(inv.status))
      throw new BadRequestException('Seules les factures émises ou en retard peuvent être payées');
    return this.prisma.invoice.update({ where: { id }, data: { status: 'PAID', paidAt: new Date() }, include: { lines: true } });
  }

  async remove(id: string, requester: RequestingUser) {
    const inv = await this.findOne(id, requester);
    if (inv.status !== 'DRAFT') throw new ForbiddenException('Seuls les brouillons peuvent être supprimés');
    await this.prisma.invoice.delete({ where: { id } });
    return { message: 'Facture supprimée' };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PHASE 2-A — TCO PAR VÉHICULE
  // ══════════════════════════════════════════════════════════════════════════

  async getTco(vehicleId: string, from: string, to: string, requester: RequestingUser) {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id: vehicleId, companyId: requester.companyId },
      select: { id: true, vehicleNumber: true, licensePlate: true, brand: true, model: true, mileageCurrent: true },
    });
    if (!vehicle) throw new NotFoundException('Véhicule introuvable');

    const fromDate = new Date(from);
    const toDate   = new Date(to);
    toDate.setHours(23, 59, 59, 999);
    if (isNaN(fromDate.getTime()) || isNaN(toDate.getTime()))
      throw new BadRequestException('Dates invalides — format attendu : YYYY-MM-DD');

    // Lignes de facturation (filtrées par période mois/année de la facture)
    const allLines = await this.prisma.invoiceLine.findMany({
      where: { vehicleId, invoice: { companyId: requester.companyId } },
      include: { invoice: { select: { periodMonth: true, periodYear: true } } },
    });
    const linesInPeriod = allLines.filter(l => {
      const d = new Date(l.invoice.periodYear, l.invoice.periodMonth - 1, 1);
      return d >= fromDate && d <= toDate;
    });
    const coutFacturation = round2(linesInPeriod.reduce((s, l) => s + l.lineHT, 0));

    // Carburant
    const fuels = await this.prisma.fuel.findMany({
      where: { vehicleId, fueledAt: { gte: fromDate, lte: toDate } },
      select: { totalCost: true, mileageAtFuel: true },
      orderBy: { mileageAtFuel: 'asc' },
    });
    const coutCarburant = round2(fuels.reduce((s, f) => s + f.totalCost, 0));

    // Maintenance (date de référence = completedAt sinon scheduledAt)
    const maintenances = await this.prisma.maintenance.findMany({
      where: {
        vehicleId,
        OR: [
          { completedAt: { gte: fromDate, lte: toDate } },
          { completedAt: null, scheduledAt: { gte: fromDate, lte: toDate } },
        ],
      },
      select: { totalCost: true },
    });
    const coutMaintenance = round2(maintenances.reduce((s, m) => s + (m.totalCost ?? 0), 0));

    // Infractions
    const violations = await this.prisma.violation.findMany({
      where: { vehicleId, violationDate: { gte: fromDate, lte: toDate } },
      select: { amount: true },
    });
    const coutInfractions = round2(violations.reduce((s, v) => s + v.amount, 0));

    const tcoTotal = round2(coutFacturation + coutCarburant + coutMaintenance + coutInfractions);

    // Coût / km depuis les relevés carburant sur la période
    let coutParKm: number | null = null;
    if (fuels.length >= 2) {
      const kmDriven = fuels[fuels.length - 1].mileageAtFuel - fuels[0].mileageAtFuel;
      if (kmDriven > 0) coutParKm = round2(tcoTotal / kmDriven);
    }

    return {
      vehicleId,
      vehicleNumber: vehicle.vehicleNumber,
      licensePlate:  vehicle.licensePlate,
      description:   `${vehicle.brand} ${vehicle.model}`,
      periode:       { from, to },
      coutFacturation,
      coutCarburant,
      coutMaintenance,
      coutInfractions,
      tcoTotal,
      coutParKm,
      detail: {
        lignesFacture:  linesInPeriod.length,
        pleinsCarburant: fuels.length,
        maintenances:   maintenances.length,
        infractions:    violations.length,
      },
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PHASE 2-B — DÉTECTION D'ANOMALIES
  // ══════════════════════════════════════════════════════════════════════════

  async getAnomalies(month: number, year: number, requester: RequestingUser) {
    const alerts: object[] = [];
    const now = new Date();

    // Véhicules actifs de la company
    const activeVehicles = await this.prisma.vehicle.findMany({
      where: { companyId: requester.companyId, status: VehicleStatus.ACTIVE },
      select: { id: true, vehicleNumber: true, licensePlate: true, brand: true, model: true },
    });

    // Factures de la période
    const periodInvoices = await this.prisma.invoice.findMany({
      where: { companyId: requester.companyId, periodMonth: month, periodYear: year },
      include: { lines: { select: { vehicleId: true } } },
    });

    // 1. Véhicule actif non présent dans aucune facture du mois
    const billedVehicleIds = new Set(
      periodInvoices.flatMap(inv => inv.lines.map(l => l.vehicleId).filter(Boolean))
    );
    for (const v of activeVehicles) {
      if (!billedVehicleIds.has(v.id)) {
        alerts.push({
          type: 'VEHICLE_NOT_BILLED', severity: 'WARNING',
          message: `Véhicule actif non facturé sur ${String(month).padStart(2,'0')}/${year}`,
          vehicleId: v.id,
          detail: `${v.vehicleNumber} — ${v.brand} ${v.model} (${v.licensePlate})`,
        });
      }
    }

    // 2. Véhicule facturé plusieurs fois sur la même période
    const countPerVehicle: Record<string, number> = {};
    for (const inv of periodInvoices) {
      for (const line of inv.lines) {
        if (line.vehicleId) countPerVehicle[line.vehicleId] = (countPerVehicle[line.vehicleId] ?? 0) + 1;
      }
    }
    for (const [vid, count] of Object.entries(countPerVehicle)) {
      if (count > 1) {
        const v = activeVehicles.find(v => v.id === vid);
        alerts.push({
          type: 'VEHICLE_BILLED_TWICE', severity: 'CRITICAL',
          message: `Véhicule facturé ${count}× sur ${String(month).padStart(2,'0')}/${year}`,
          vehicleId: vid,
          detail: v ? `${v.vehicleNumber} — ${v.licensePlate}` : vid,
        });
      }
    }

    // 3. Factures ISSUED dont dueDate est dépassée (statut pas encore OVERDUE)
    const issuedLate = await this.prisma.invoice.findMany({
      where: { companyId: requester.companyId, status: 'ISSUED', dueDate: { lt: now } },
      select: { id: true, invoiceNumber: true, dueDate: true, totalTTC: true },
    });
    for (const inv of issuedLate) {
      const joursRetard = Math.floor((now.getTime() - inv.dueDate!.getTime()) / 86400000);
      alerts.push({
        type: 'INVOICE_OVERDUE_NOT_FLAGGED', severity: 'URGENT',
        message: `${inv.invoiceNumber} échue depuis ${joursRetard}j — statut toujours ISSUED`,
        invoiceId:     inv.id,
        invoiceNumber: inv.invoiceNumber,
        detail: `${inv.totalTTC.toFixed(2)} € TTC · échéance ${inv.dueDate?.toLocaleDateString('fr-FR')}`,
      });
    }

    // 4. Corruption : totalTTC ≠ totalHT + totalVAT (tolérance 0.02 €)
    const allInvoices = await this.prisma.invoice.findMany({
      where: { companyId: requester.companyId },
      select: { id: true, invoiceNumber: true, totalHT: true, totalVAT: true, totalTTC: true },
    });
    for (const inv of allInvoices) {
      const expected = round2(inv.totalHT + inv.totalVAT);
      if (Math.abs(inv.totalTTC - expected) > 0.02) {
        alerts.push({
          type: 'DATA_CORRUPTION', severity: 'CRITICAL',
          message: `Écart de calcul sur ${inv.invoiceNumber} : TTC=${inv.totalTTC} ≠ HT+TVA=${expected}`,
          invoiceId: inv.id,
          detail: `Écart : ${round2(Math.abs(inv.totalTTC - expected))} €`,
        });
      }
    }

    return { periode: `${String(month).padStart(2,'0')}/${year}`, totalAlertes: alerts.length, alerts };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PHASE 2-C — ÉCHÉANCIER & RELANCES
  // ══════════════════════════════════════════════════════════════════════════

  async getSchedule(requester: RequestingUser) {
    const now = new Date();
    const invoices = await this.prisma.invoice.findMany({
      where: { companyId: requester.companyId, status: { in: ['ISSUED', 'OVERDUE'] } },
      orderBy: { dueDate: 'asc' },
      select: { id: true, invoiceNumber: true, clientName: true, totalTTC: true,
                dueDate: true, issueDate: true, status: true, periodMonth: true, periodYear: true },
    });

    return invoices.map(inv => {
      const diffDays = inv.dueDate
        ? Math.ceil((inv.dueDate.getTime() - now.getTime()) / 86400000)
        : null;
      return {
        ...inv,
        periode:       `${MOIS_FR[(inv.periodMonth - 1)]} ${inv.periodYear}`,
        joursRestants: diffDays !== null && diffDays > 0  ? diffDays       : null,
        joursRetard:   diffDays !== null && diffDays <= 0 ? Math.abs(diffDays) : null,
        etat:          diffDays === null ? 'INCONNU'
                     : diffDays > 7     ? 'OK'
                     : diffDays > 0     ? 'BIENTOT_ECHU'
                     :                    'EN_RETARD',
      };
    });
  }

  async checkOverdue(requester: RequestingUser) {
    const now = new Date();
    const result = await this.prisma.invoice.updateMany({
      where: { companyId: requester.companyId, status: 'ISSUED', dueDate: { lt: now } },
      data:  { status: 'OVERDUE' },
    });
    return { updated: result.count, message: `${result.count} facture(s) passée(s) en OVERDUE` };
  }

  async getReminder(id: string, requester: RequestingUser) {
    const inv = await this.findOne(id, requester);
    if (!['ISSUED', 'OVERDUE'].includes(inv.status))
      throw new BadRequestException('Relance impossible pour ce statut');

    const now        = new Date();
    const joursRetard = inv.dueDate
      ? Math.floor((now.getTime() - inv.dueDate.getTime()) / 86400000) : 0;
    const isOverdue  = joursRetard > 0;
    const periode    = `${MOIS_FR[inv.periodMonth - 1]} ${inv.periodYear}`;
    const echeance   = inv.dueDate?.toLocaleDateString('fr-FR') ?? '—';

    const objet = isOverdue
      ? `[RELANCE] Facture ${inv.invoiceNumber} — impayée depuis ${joursRetard} jour${joursRetard > 1 ? 's' : ''}`
      : `Rappel paiement — Facture ${inv.invoiceNumber} (échéance le ${echeance})`;

    const corps =
`Madame, Monsieur,

Sauf erreur ou omission de notre part, nous constatons que la facture suivante demeure impayée à ce jour.

  Référence        : ${inv.invoiceNumber}
  Période          : ${periode}
  Montant HT       : ${inv.totalHT.toFixed(2)} €
  TVA (20 %)       : ${inv.totalVAT.toFixed(2)} €
  Montant TTC      : ${inv.totalTTC.toFixed(2)} €
  Date d'émission  : ${inv.issueDate?.toLocaleDateString('fr-FR') ?? '—'}
  Date d'échéance  : ${echeance}${isOverdue ? ` ⚠ dépassée depuis ${joursRetard} jour${joursRetard > 1 ? 's' : ''}` : ''}

Nous vous remercions de bien vouloir procéder au règlement dans les meilleurs délais par virement bancaire.

Pour tout renseignement complémentaire, n'hésitez pas à nous contacter.

Cordialement,

${inv.issuerName}
SIRET : ${inv.issuerSiret}
N° TVA intracommunautaire : ${inv.issuerVatNumber}`;

    return {
      invoiceId:     id,
      invoiceNumber: inv.invoiceNumber,
      to:            inv.clientEmail ?? null,
      subject:       objet,
      body:          corps,
      meta: { daysLate: Math.max(joursRetard, 0), isOverdue, echeance },
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PHASE 3-A — GÉNÉRATION XML FACTUR-X (CII EN 16931)
  // ══════════════════════════════════════════════════════════════════════════

  async generateFacturXXml(id: string, requester: RequestingUser): Promise<{ xml: string; xmlUrl: string; savedTo: string }> {
    const inv = await this.findOne(id, requester);
    if (inv.status === 'DRAFT')
      throw new BadRequestException('Émettez la facture (ISSUED) avant de générer le Factur-X');

    const xml = buildCiiXml({
      invoiceNumber:   inv.invoiceNumber,
      issueDate:       inv.issueDate,
      dueDate:         inv.dueDate,
      issuerName:      inv.issuerName,
      issuerAddress:   inv.issuerAddress,
      issuerSiret:     inv.issuerSiret,
      issuerVatNumber: inv.issuerVatNumber,
      clientName:      inv.clientName,
      clientAddress:   inv.clientAddress,
      clientSiret:     inv.clientSiret,
      clientVatNumber: inv.clientVatNumber,
      totalHT:         inv.totalHT,
      totalVAT:        inv.totalVAT,
      totalTTC:        inv.totalTTC,
      lines:           inv.lines,
    });

    const dir = path.join(process.cwd(), 'uploads', 'invoices');
    fs.mkdirSync(dir, { recursive: true });
    const xmlPath = path.join(dir, `${id}-facturx.xml`);
    fs.writeFileSync(xmlPath, xml, 'utf-8');

    await this.prisma.invoice.update({
      where: { id },
      data:  { facturxProfile: 'EN16931' },
    });

    return {
      xml,
      xmlUrl:  `/api/uploads/invoices/${id}-facturx.xml`,
      savedTo: xmlPath,
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PHASE 3-B — PDF VISUEL + EMBEDDING FACTUR-X
  // ══════════════════════════════════════════════════════════════════════════

  async generateFacturXPdf(id: string, requester: RequestingUser): Promise<{ pdfUrl: string; xmlUrl: string }> {
    const inv = await this.findOne(id, requester);
    if (inv.status === 'DRAFT')
      throw new BadRequestException('Émettez la facture (ISSUED) avant de générer le PDF');

    const dir = path.join(process.cwd(), 'uploads', 'invoices');
    fs.mkdirSync(dir, { recursive: true });

    // 1. Regénérer (ou lire) le XML Factur-X
    const xmlPath = path.join(dir, `${id}-facturx.xml`);
    let xml: string;
    if (fs.existsSync(xmlPath)) {
      xml = fs.readFileSync(xmlPath, 'utf-8');
    } else {
      const result = await this.generateFacturXXml(id, requester);
      xml = result.xml;
    }

    // 2. Générer le PDF avec XML embarqué
    const pdfBuf = await buildInvoicePdf({
      invoiceNumber:   inv.invoiceNumber,
      periodMonth:     inv.periodMonth,
      periodYear:      inv.periodYear,
      issueDate:       inv.issueDate,
      dueDate:         inv.dueDate,
      issuerName:      inv.issuerName,
      issuerAddress:   inv.issuerAddress,
      issuerSiret:     inv.issuerSiret,
      issuerVatNumber: inv.issuerVatNumber,
      clientName:      inv.clientName,
      clientAddress:   inv.clientAddress,
      clientSiret:     inv.clientSiret,
      clientVatNumber: inv.clientVatNumber,
      totalHT:         inv.totalHT,
      totalVAT:        inv.totalVAT,
      totalTTC:        inv.totalTTC,
      lines:           inv.lines,
    }, xml);

    // 3. Sauvegarder
    const pdfPath = path.join(dir, `${id}.pdf`);
    fs.writeFileSync(pdfPath, pdfBuf);

    // 4. Mettre à jour la facture
    await this.prisma.invoice.update({
      where: { id },
      data:  { facturxPdfUrl: `/api/uploads/invoices/${id}.pdf`, facturxProfile: 'EN16931' },
    });

    return {
      pdfUrl: `/api/uploads/invoices/${id}.pdf`,
      xmlUrl: `/api/uploads/invoices/${id}-facturx.xml`,
    };
  }

  async downloadFacturX(id: string, requester: RequestingUser): Promise<{ pdfPath: string; filename: string }> {
    const inv = await this.findOne(id, requester);
    const dir = path.join(process.cwd(), 'uploads', 'invoices');
    const pdfPath = path.join(dir, `${id}.pdf`);

    if (!fs.existsSync(pdfPath)) {
      await this.generateFacturXPdf(id, requester);
    }

    return { pdfPath, filename: `${inv.invoiceNumber}.pdf` };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // HELPERS PRIVÉS
  // ══════════════════════════════════════════════════════════════════════════

  private async _nextInvoiceNumber(): Promise<string> {
    const year   = new Date().getFullYear();
    const prefix = `FAC-${year}-`;
    const last   = await this.prisma.invoice.findFirst({
      where:   { invoiceNumber: { startsWith: prefix } },
      orderBy: { invoiceNumber: 'desc' },
      select:  { invoiceNumber: true },
    });
    const next = last ? parseInt(last.invoiceNumber.slice(prefix.length), 10) + 1 : 1;
    return `${prefix}${String(next).padStart(5, '0')}`;
  }

  private async _nextCreditNoteNumber(): Promise<string> {
    const year   = new Date().getFullYear();
    const prefix = `AV-${year}-`;
    const last   = await this.prisma.invoice.findFirst({
      where:   { invoiceNumber: { startsWith: prefix } },
      orderBy: { invoiceNumber: 'desc' },
      select:  { invoiceNumber: true },
    });
    const next = last ? parseInt(last.invoiceNumber.slice(prefix.length), 10) + 1 : 1;
    return `${prefix}${String(next).padStart(5, '0')}`;
  }
}
