import { Injectable, NotFoundException, ForbiddenException, BadRequestException, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ContractsPdfService } from './contracts-pdf.service';
import { CreateContractDto } from './dto/create-contract.dto';
import { UpdateContractDto } from './dto/update-contract.dto';
import { UpsertInspectionDto } from './dto/upsert-inspection.dto';

const CONTRACT_SELECT = {
  id: true,
  contractNumber: true,
  type: true,
  status: true,
  vehicleId: true,
  partyAName: true,
  partyAAddress: true,
  partyASiret: true,
  partyBName: true,
  partyBAddress: true,
  partyBSiret: true,
  partyBEmail: true,
  partyBPhone: true,
  startDate: true,
  endDate: true,
  amount: true,
  deposit: true,
  mileageLimit: true,
  clauses: true,
  partyASignedAt: true,
  partyBSignedAt: true,
  partyBTokenExpiry: true,
  pdfUrl: true,
  createdBy: true,
  createdAt: true,
  updatedAt: true,
  vehicle:    { select: { id: true, vehicleNumber: true, licensePlate: true, brand: true, model: true, vin: true, year: true, vehicleType: true } },
  inspection: { select: { depAt: true, retAt: true } },
};

const DEFAULT_CLAUSES: Record<string, { id: string; titre: string; contenu: string }[]> = {
  LOA: [
    { id: 'loa-1', titre: 'Objet du contrat et désignation du véhicule', contenu: 'Le présent contrat a pour objet la location avec option d\'achat du véhicule désigné ci-dessus. Le bailleur met à disposition du locataire le véhicule dans l\'état décrit aux conditions particulières. Le locataire reconnaît avoir pris connaissance de l\'état du véhicule et l\'accepter en l\'état.' },
    { id: 'loa-2', titre: 'Durée et loyers', contenu: 'Le présent contrat est conclu pour la durée stipulée aux conditions particulières. Les loyers sont payables mensuellement, à terme échu, le 5 de chaque mois. Le premier loyer majoré (dépôt de garantie inclus) est dû à la signature du présent contrat. Tout retard de paiement entraîne des pénalités de retard au taux légal en vigueur.' },
    { id: 'loa-3', titre: 'Option d\'achat', contenu: 'À l\'issue du contrat, le locataire dispose d\'une option d\'achat au prix stipulé aux conditions particulières. Cette option doit être levée dans un délai de 30 jours avant l\'échéance du contrat. La non-levée de l\'option entraîne la restitution du véhicule selon les modalités définies à l\'article 5.' },
    { id: 'loa-4', titre: 'Entretien et assurance', contenu: 'Le locataire s\'engage à maintenir le véhicule en bon état de fonctionnement, à effectuer les révisions périodiques préconisées par le constructeur et à souscrire une assurance tous risques auprès d\'une compagnie agréée. Le locataire devra fournir une attestation d\'assurance en cours de validité à première demande du bailleur.' },
    { id: 'loa-5', titre: 'Restitution du véhicule', contenu: 'En cas de non-levée de l\'option d\'achat, le locataire restitue le véhicule au bailleur dans un état correspondant à l\'usure normale. Tout dépassement du kilométrage contractuel est facturé au tarif indiqué aux conditions particulières. Les dommages excédant l\'usure normale feront l\'objet d\'une facturation selon la grille de restitution annexée.' },
    { id: 'loa-6', titre: 'Résiliation anticipée', contenu: 'Toute résiliation anticipée à l\'initiative du locataire donne lieu au paiement d\'une indemnité égale à 10% des loyers restant dus, sans préjudice du paiement des loyers échus et impayés. La résiliation doit être notifiée par lettre recommandée avec accusé de réception, avec un préavis de 30 jours.' },
    { id: 'loa-7', titre: 'Conditions suspensives', contenu: 'Le présent contrat est conclu sous la condition suspensive de l\'obtention d\'un accord de financement auprès de l\'organisme financier partenaire. À défaut d\'accord dans un délai de 15 jours à compter de la signature, le présent contrat sera réputé nul et non avenu, sans indemnité d\'aucune sorte.' },
  ],
  LLD: [
    { id: 'lld-1', titre: 'Objet et désignation du véhicule', contenu: 'Le présent contrat a pour objet la location longue durée du véhicule désigné ci-dessus. Le bailleur s\'engage à mettre à disposition du locataire le véhicule en état de fonctionnement conforme à sa destination, pour la durée et les conditions stipulées aux présentes.' },
    { id: 'lld-2', titre: 'Durée et loyers mensuels', contenu: 'Le contrat est conclu pour la durée définie aux conditions particulières. Le loyer mensuel tout compris est exigible le 5 de chaque mois. Ce loyer intègre les services listés à l\'article 3. Toute modification des paramètres du contrat (durée, kilométrage) fera l\'objet d\'un avenant.' },
    { id: 'lld-3', titre: 'Services inclus', contenu: 'Les services inclus dans le loyer mensuel sont précisés aux conditions particulières et peuvent comprendre : entretien constructeur, assistance 24h/24, gestion des pneumatiques, véhicule de remplacement, assurance. Tout service non expressément mentionné reste à la charge du locataire.' },
    { id: 'lld-4', titre: 'Kilométrage contractuel et pénalités', contenu: 'Le kilométrage contractuel annuel est défini aux conditions particulières. Tout dépassement en fin de contrat est facturé au tarif unitaire stipulé. Un crédit peut être accordé pour le kilométrage non consommé, dans les limites fixées par le bailleur.' },
    { id: 'lld-5', titre: 'Restitution', contenu: 'À l\'échéance du contrat, le locataire restitue le véhicule en bon état d\'entretien, conforme à la grille de restitution annexée. L\'usure normale est admise. Un état des lieux contradictoire est réalisé au moment de la restitution. Les réparations sont à la charge du locataire en cas de dommages anormaux.' },
    { id: 'lld-6', titre: 'Résiliation anticipée', contenu: 'En cas de résiliation anticipée par le locataire, une indemnité correspondant à 15% des loyers restant à courir sera exigible. En cas de résiliation pour faute du locataire (non-paiement, usage anormal du véhicule), le bailleur pourra résilier le contrat sans délai et exiger le paiement immédiat de toutes sommes dues.' },
    { id: 'lld-7', titre: 'Révision de loyer', contenu: 'Les loyers sont susceptibles d\'être révisés annuellement selon l\'indice des prix à la consommation publié par l\'INSEE. La révision prend effet le 1er janvier de chaque année civile, sur notification écrite du bailleur au locataire au moins 30 jours avant l\'échéance.' },
  ],
  CREDIT_CLASSIQUE: [
    { id: 'cc-1', titre: 'Objet du financement et désignation du véhicule', contenu: 'Le présent contrat a pour objet le financement par crédit classique de l\'acquisition du véhicule désigné ci-dessus. L\'emprunteur s\'engage à utiliser les fonds exclusivement pour l\'acquisition dudit véhicule. La mise à disposition des fonds est conditionnée à la réalisation des conditions suspensives.' },
    { id: 'cc-2', titre: 'Montant financé, apport et TAEG', contenu: 'Le montant total financé, l\'apport personnel, le taux annuel effectif global (TAEG), le nombre et le montant des mensualités sont définis aux conditions particulières. Le TAEG est calculé conformément aux dispositions du Code de la consommation. L\'emprunteur reconnaît avoir reçu une information claire sur le coût total du crédit.' },
    { id: 'cc-3', titre: 'Tableau d\'amortissement', contenu: 'Un tableau d\'amortissement détaillant pour chaque échéance le montant du capital remboursé, des intérêts et du capital restant dû est annexé au présent contrat (Annexe 1). L\'emprunteur peut à tout moment obtenir un nouvel état d\'amortissement auprès du prêteur.' },
    { id: 'cc-4', titre: 'Transfert de propriété', contenu: 'La propriété du véhicule est transférée à l\'emprunteur à compter de la livraison effective du véhicule et du versement de l\'apport. En cas de paiement différé ou échelonné, une clause de réserve de propriété peut s\'appliquer conformément à l\'article 6.' },
    { id: 'cc-5', titre: 'Garanties', contenu: 'En garantie du remboursement du prêt, l\'emprunteur consent un gage sur le véhicule financé. Ce gage sera inscrit au registre des gages sur véhicules automobiles. L\'emprunteur s\'interdit de vendre ou céder le véhicule sans l\'accord préalable et écrit du prêteur jusqu\'au remboursement intégral du crédit.' },
    { id: 'cc-6', titre: 'Défaut de paiement et déchéance du terme', contenu: 'À défaut de paiement d\'une mensualité à son terme, et après mise en demeure restée infructueuse pendant 15 jours, le prêteur pourra prononcer la déchéance du terme. La totalité des sommes dues deviendrait alors immédiatement exigible, majorée des intérêts de retard au taux contractuel et des frais de recouvrement.' },
    { id: 'cc-7', titre: 'Assurance emprunteur', contenu: 'La souscription d\'une assurance emprunteur (décès, invalidité) n\'est pas obligatoire mais est fortement recommandée. L\'emprunteur reconnaît avoir reçu une fiche d\'information standardisée (FIS). Il dispose d\'un délai de 12 mois après la signature pour substituer l\'assurance proposée par une assurance individuelle équivalente.' },
  ],
  CREDIT_BAIL: [
    { id: 'cb-1', titre: 'Désignation du bien et du fournisseur', contenu: 'Le crédit-bailleur acquiert auprès du fournisseur désigné aux conditions particulières le bien ci-dessus décrit, aux fins de le mettre en crédit-bail au crédit-preneur. Le crédit-preneur reconnaît avoir choisi seul le bien et le fournisseur, le crédit-bailleur n\'intervenant qu\'en sa qualité de bailleur de fonds.' },
    { id: 'cb-2', titre: 'Durée ferme du contrat', contenu: 'Le présent contrat de crédit-bail est conclu pour une durée ferme et irrévocable stipulée aux conditions particulières. Pendant cette période, aucune résiliation ne peut être demandée par le crédit-preneur, sauf accord express du crédit-bailleur, dans les conditions prévues à l\'article 5.' },
    { id: 'cb-3', titre: 'Loyers et structure de financement', contenu: 'Les loyers de crédit-bail, leur montant, leur périodicité et les modalités de paiement sont définis aux conditions particulières. Les loyers sont payables d\'avance, le premier loyer étant dû à la signature du présent contrat. Ils couvrent l\'amortissement financier du bien et la rémunération du crédit-bailleur.' },
    { id: 'cb-4', titre: 'Option d\'achat en fin de contrat', contenu: 'À l\'issue de la durée ferme du contrat, le crédit-preneur dispose d\'une option d\'achat au prix de la valeur résiduelle définie aux conditions particulières. Cette valeur résiduelle est calculée de manière à refléter la valeur vénale résiduelle du bien en fin de contrat, conformément aux normes comptables applicables.' },
    { id: 'cb-5', titre: 'Propriété du bien pendant le contrat', contenu: 'Pendant toute la durée du contrat, le bien reste la propriété exclusive du crédit-bailleur, inscrit à son bilan. Le crédit-preneur dispose uniquement d\'un droit de jouissance. Il ne peut ni vendre, ni sous-louer, ni mettre en gage le bien sans l\'autorisation écrite préalable du crédit-bailleur.' },
    { id: 'cb-6', titre: 'Obligations d\'entretien et d\'assurance', contenu: 'Le crédit-preneur s\'engage à entretenir le bien à ses frais, conformément aux préconisations du constructeur, et à le maintenir en bon état de fonctionnement. Il souscrit à ses frais une police d\'assurance tous risques couvrant la valeur à neuf du bien, avec renonciation à recours contre le crédit-bailleur.' },
    { id: 'cb-7', titre: 'Résiliation et indemnités', contenu: 'En cas de résiliation anticipée à la demande du crédit-preneur ou pour manquement grave à ses obligations, le crédit-preneur sera redevable d\'une indemnité égale à la totalité des loyers restant dus jusqu\'à l\'échéance du contrat, actualisés au taux du contrat, sans préjudice de dommages et intérêts éventuels.' },
  ],
  VENTE: [
    { id: 'v-1', titre: 'Désignation précise du véhicule', contenu: 'Le vendeur cède et le client acquiert le véhicule désigné ci-dessus avec son immatriculation, son numéro VIN et son kilométrage certifié au compteur au jour de la signature. Le véhicule est vendu avec tous ses accessoires, équipements et documents de bord (carte grise, carnet d\'entretien, manuel d\'utilisation).' },
    { id: 'v-2', titre: 'Prix de vente TTC et modalités de paiement', contenu: 'Le prix de vente TTC est celui stipulé aux conditions particulières. Ce prix est ferme et définitif. Le paiement est effectué selon les modalités définies aux conditions particulières (comptant, virement bancaire, chèque de banque). La remise du véhicule est conditionnée à l\'encaissement effectif du prix de vente.' },
    { id: 'v-3', titre: 'Transfert de propriété et de risques', contenu: 'Le transfert de propriété du véhicule s\'effectue à compter de l\'encaissement du prix de vente et de la remise des clés et documents au client. À compter de cette date, tous les risques afférents au véhicule sont transférés à l\'acquéreur, qui doit avoir souscrit une assurance avant la prise en charge.' },
    { id: 'v-4', titre: 'Garanties légales', contenu: 'Le véhicule est vendu avec les garanties légales prévues par le Code de la consommation : garantie de conformité (2 ans pour un professionnel vendant à un consommateur) et garantie contre les vices cachés (article 1641 du Code civil). Pour les ventes entre professionnels, les garanties sont celles de droit commun.' },
    { id: 'v-5', titre: 'Délai de livraison', contenu: 'Le véhicule est remis à l\'acquéreur au moment de la signature du présent contrat et de l\'encaissement du prix, sauf accord particulier mentionné aux conditions particulières. Tout report de livraison fait l\'objet d\'un accord écrit entre les parties.' },
    { id: 'v-6', titre: 'Clause de réserve de propriété', contenu: 'En cas de paiement différé ou échelonné, le vendeur se réserve la propriété du véhicule jusqu\'au paiement intégral du prix en principal, intérêts et accessoires. Cette clause de réserve de propriété est opposable au liquidateur en cas de procédure collective, conformément aux articles L.624-9 et suivants du Code de commerce.' },
    { id: 'v-7', titre: 'Déclaration du vendeur', contenu: 'Le vendeur déclare sur l\'honneur que le véhicule vendu est libre de tout gage, nantissement ou privilège, qu\'il n\'est pas gagé au profit d\'un établissement de crédit, et qu\'il n\'est frappé d\'aucune opposition. Le vendeur garantit l\'acquéreur contre tout recours de tiers fondé sur une cause antérieure à la vente.' },
  ],
};

@Injectable()
export class ContractsService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pdfService: ContractsPdfService,
  ) {}

  async onModuleInit() {
    await this._seedTemplates();
  }

  private async _seedTemplates() {
    const count = await this.prisma.contractTemplate.count();
    if (count > 0) return;
    for (const [type, clauses] of Object.entries(DEFAULT_CLAUSES)) {
      await this.prisma.contractTemplate.upsert({
        where: { type: type as any },
        create: { type: type as any, clauses },
        update: { clauses },
      });
    }
  }

  // ── CRUD ──────────────────────────────────────────────────────────────

  async findAll(requester: any) {
    return this.prisma.contract.findMany({
      where: { vehicle: { is: { companyId: requester.companyId } } },
      select: CONTRACT_SELECT,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, requester: any) {
    const c = await this.prisma.contract.findFirst({
      where: { id, vehicle: { is: { companyId: requester.companyId } } },
      select: { ...CONTRACT_SELECT, partyASignatureData: true, partyBSignatureData: true },
    });
    if (!c) throw new NotFoundException('Contrat introuvable');
    return c;
  }

  async create(dto: CreateContractDto, requester: any) {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: { id: dto.vehicleId, companyId: requester.companyId },
    });
    if (!vehicle) throw new NotFoundException('Véhicule introuvable');

    const company = await this.prisma.company.findUnique({ where: { id: requester.companyId } });
    if (!company) throw new NotFoundException('Entreprise introuvable');

    const contractNumber = await this._nextContractNumber();

    const { startDate, endDate, clauses, ...rest } = dto;
    return this.prisma.contract.create({
      data: {
        ...rest,
        contractNumber,
        type:         dto.type as any,
        startDate:    new Date(startDate),
        endDate:      endDate ? new Date(endDate) : null,
        clauses:      clauses as any,
        partyAName:   company.name,
        partyAAddress: [company.address, company.city, company.country].filter(Boolean).join(', '),
        partyASiret:  company.siret,
        createdBy:    requester.id,
      },
      select: CONTRACT_SELECT,
    });
  }

  async update(id: string, dto: UpdateContractDto, requester: any) {
    const c = await this._findOwned(id, requester);
    if (c.status !== 'DRAFT') throw new ForbiddenException('Seuls les brouillons peuvent être modifiés');

    const { startDate, endDate, clauses, status, ...rest } = dto;
    return this.prisma.contract.update({
      where: { id },
      data: {
        ...rest,
        ...(status    !== undefined && { status:    status    as any }),
        ...(startDate !== undefined && { startDate: new Date(startDate) }),
        ...(endDate   !== undefined && { endDate:   endDate ? new Date(endDate) : null }),
        ...(clauses   !== undefined && { clauses:   clauses as any }),
      },
      select: CONTRACT_SELECT,
    });
  }

  async remove(id: string, requester: any) {
    const c = await this._findOwned(id, requester);
    if (c.status !== 'DRAFT') throw new ForbiddenException('Seuls les brouillons peuvent être supprimés');
    await this.prisma.contract.delete({ where: { id } });
  }

  // ── Template ──────────────────────────────────────────────────────────

  async getTemplate(type: string) {
    const tpl = await this.prisma.contractTemplate.findUnique({ where: { type: type as any } });
    if (!tpl) throw new NotFoundException('Template introuvable pour ce type');
    return tpl;
  }

  // ── Signature Partie A ────────────────────────────────────────────────

  async signPartyA(id: string, signatureData: string, requester: any) {
    const c = await this._findOwned(id, requester);
    if (c.status !== 'DRAFT') throw new BadRequestException('Le contrat doit être en brouillon pour être signé par la Partie A');

    return this.prisma.contract.update({
      where: { id },
      data: {
        partyASignatureData: signatureData,
        partyASignedAt:      new Date(),
        status:              'PENDING_SIGNATURE' as any,
      },
      select: CONTRACT_SELECT,
    });
  }

  // ── Envoi Partie B ────────────────────────────────────────────────────

  async sendToPartyB(id: string, requester: any) {
    const c = await this._findOwned(id, requester);
    if (c.status !== 'PENDING_SIGNATURE') {
      throw new BadRequestException('La Partie A doit signer d\'abord');
    }

    const token = crypto.randomUUID();
    const expiry = new Date(Date.now() + 72 * 60 * 60 * 1000);

    await this.prisma.contract.update({
      where: { id },
      data: { partyBSignatureToken: token, partyBTokenExpiry: expiry },
    });

    const frontendUrl = process.env.FRONTEND_URL || 'http://127.0.0.1:5500';
    return {
      token,
      expiresAt: expiry,
      signingUrl: `${frontendUrl}/sign.html?token=${token}`,
    };
  }

  // ── Signature Partie B (publique) ─────────────────────────────────────

  async getSignPageData(token: string) {
    const c = await this.prisma.contract.findFirst({
      where: { partyBSignatureToken: token },
      select: {
        ...CONTRACT_SELECT,
        partyBTokenExpiry: true,
        partyBSignedAt: true,
      },
    });
    if (!c) throw new NotFoundException('Lien de signature invalide ou expiré');
    if (c.partyBSignedAt) throw new BadRequestException('Ce contrat a déjà été signé');
    if (c.partyBTokenExpiry && new Date(c.partyBTokenExpiry) < new Date()) {
      throw new BadRequestException('Le lien de signature a expiré (72h)');
    }
    return c;
  }

  async signPartyB(token: string, signatureData: string) {
    const c = await this.prisma.contract.findFirst({
      where: { partyBSignatureToken: token },
      select: { ...CONTRACT_SELECT, partyASignatureData: true, partyBTokenExpiry: true, partyBSignedAt: true },
    });
    if (!c) throw new NotFoundException('Lien de signature invalide');
    if (c.partyBSignedAt) throw new BadRequestException('Déjà signé');
    if (c.partyBTokenExpiry && new Date(c.partyBTokenExpiry) < new Date()) {
      throw new BadRequestException('Lien expiré');
    }

    const updated = await this.prisma.contract.update({
      where: { id: c.id },
      data: {
        partyBSignatureData:  signatureData,
        partyBSignedAt:       new Date(),
        partyBSignatureToken: null,
        partyBTokenExpiry:    null,
        status:               'SIGNED' as any,
      },
      select: { ...CONTRACT_SELECT, partyASignatureData: true, partyBSignatureData: true },
    });

    // Génération automatique du PDF
    try {
      const pdfUrl = await this.pdfService.generate(updated);
      await this.prisma.contract.update({ where: { id: c.id }, data: { pdfUrl } });
      return { ...updated, pdfUrl };
    } catch {
      return updated;
    }
  }

  // ── Génération PDF ────────────────────────────────────────────────────

  async generatePdf(id: string, requester: any) {
    const c = await this.prisma.contract.findFirst({
      where: { id, vehicle: { is: { companyId: requester.companyId } } },
      select: { ...CONTRACT_SELECT, partyASignatureData: true, partyBSignatureData: true },
    });
    if (!c) throw new NotFoundException('Contrat introuvable');

    const pdfUrl = await this.pdfService.generate(c);
    await this.prisma.contract.update({ where: { id }, data: { pdfUrl } });
    return { pdfUrl };
  }

  // ── Helpers ───────────────────────────────────────────────────────────

  // ── État des lieux ────────────────────────────────────────────────────

  async getInspection(contractId: string, requester: any) {
    await this._findOwned(contractId, requester);
    const insp = await this.prisma.vehicleInspection.findUnique({
      where: { contractId },
    });
    return insp ?? null;
  }

  async upsertInspection(contractId: string, dto: UpsertInspectionDto, requester: any) {
    await this._findOwned(contractId, requester);

    const data: any = {
      ...(dto.depAt               !== undefined && { depAt: dto.depAt ? new Date(dto.depAt) : null }),
      ...(dto.depKm               !== undefined && { depKm: dto.depKm }),
      ...(dto.depInteriorClean    !== undefined && { depInteriorClean: dto.depInteriorClean }),
      ...(dto.depExteriorClean    !== undefined && { depExteriorClean: dto.depExteriorClean }),
      ...(dto.depFuelLevel        !== undefined && { depFuelLevel: dto.depFuelLevel }),
      ...(dto.depTireState        !== undefined && { depTireState: dto.depTireState }),
      ...(dto.depTireCount        !== undefined && { depTireCount: dto.depTireCount }),
      ...(dto.depSpareWheel       !== undefined && { depSpareWheel: dto.depSpareWheel }),
      ...(dto.depDocKeys          !== undefined && { depDocKeys: dto.depDocKeys }),
      ...(dto.depDocRegistration  !== undefined && { depDocRegistration: dto.depDocRegistration }),
      ...(dto.depDocInsurance     !== undefined && { depDocInsurance: dto.depDocInsurance }),
      ...(dto.depDocAccidentReport!== undefined && { depDocAccidentReport: dto.depDocAccidentReport }),
      ...(dto.depDocServiceBook   !== undefined && { depDocServiceBook: dto.depDocServiceBook }),
      ...(dto.depDocManual        !== undefined && { depDocManual: dto.depDocManual }),
      ...(dto.depEquipGps         !== undefined && { depEquipGps: dto.depEquipGps }),
      ...(dto.depEquipVest        !== undefined && { depEquipVest: dto.depEquipVest }),
      ...(dto.depEquipJack        !== undefined && { depEquipJack: dto.depEquipJack }),
      ...(dto.depEquipScraper     !== undefined && { depEquipScraper: dto.depEquipScraper }),
      ...(dto.depObservations     !== undefined && { depObservations: dto.depObservations }),
      ...(dto.depSignature        !== undefined && { depSignature: dto.depSignature }),
      ...(dto.depDamages          !== undefined && { depDamages: dto.depDamages }),
      ...(dto.retAt               !== undefined && { retAt: dto.retAt ? new Date(dto.retAt) : null }),
      ...(dto.retKm               !== undefined && { retKm: dto.retKm }),
      ...(dto.retInteriorClean    !== undefined && { retInteriorClean: dto.retInteriorClean }),
      ...(dto.retExteriorClean    !== undefined && { retExteriorClean: dto.retExteriorClean }),
      ...(dto.retFuelLevel        !== undefined && { retFuelLevel: dto.retFuelLevel }),
      ...(dto.retTireState        !== undefined && { retTireState: dto.retTireState }),
      ...(dto.retTireCount        !== undefined && { retTireCount: dto.retTireCount }),
      ...(dto.retSpareWheel       !== undefined && { retSpareWheel: dto.retSpareWheel }),
      ...(dto.retDocKeys          !== undefined && { retDocKeys: dto.retDocKeys }),
      ...(dto.retDocRegistration  !== undefined && { retDocRegistration: dto.retDocRegistration }),
      ...(dto.retDocInsurance     !== undefined && { retDocInsurance: dto.retDocInsurance }),
      ...(dto.retDocAccidentReport!== undefined && { retDocAccidentReport: dto.retDocAccidentReport }),
      ...(dto.retDocServiceBook   !== undefined && { retDocServiceBook: dto.retDocServiceBook }),
      ...(dto.retDocManual        !== undefined && { retDocManual: dto.retDocManual }),
      ...(dto.retEquipGps         !== undefined && { retEquipGps: dto.retEquipGps }),
      ...(dto.retEquipVest        !== undefined && { retEquipVest: dto.retEquipVest }),
      ...(dto.retEquipJack        !== undefined && { retEquipJack: dto.retEquipJack }),
      ...(dto.retEquipScraper     !== undefined && { retEquipScraper: dto.retEquipScraper }),
      ...(dto.retObservations     !== undefined && { retObservations: dto.retObservations }),
      ...(dto.retSignature        !== undefined && { retSignature: dto.retSignature }),
      ...(dto.retDamages          !== undefined && { retDamages: dto.retDamages }),
    };

    return this.prisma.vehicleInspection.upsert({
      where:  { contractId },
      create: { contractId, ...data },
      update: { ...data, updatedAt: new Date() },
    });
  }

  private async _findOwned(id: string, requester: any) {
    const c = await this.prisma.contract.findFirst({
      where: { id, vehicle: { is: { companyId: requester.companyId } } },
    });
    if (!c) throw new NotFoundException('Contrat introuvable');
    return c;
  }

  private async _nextContractNumber(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `CTR-${year}-`;

    const last = await this.prisma.contract.findFirst({
      where: { contractNumber: { startsWith: prefix } },
      orderBy: { contractNumber: 'desc' },
      select: { contractNumber: true },
    });

    const next = last
      ? parseInt(last.contractNumber.slice(prefix.length), 10) + 1
      : 1;

    return `${prefix}${String(next).padStart(5, '0')}`;
  }
}
