import { Injectable } from '@nestjs/common';
import * as path from 'path';
import * as fs from 'fs';

@Injectable()
export class ContractsPdfService {

  async generate(contract: any): Promise<string> {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const PDFDocument = require('pdfkit');
    const dir = path.join(process.cwd(), 'uploads', 'contracts');
    fs.mkdirSync(dir, { recursive: true });
    const filePath = path.join(dir, `${contract.id}.pdf`);

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 50, size: 'A4' });
      const stream = fs.createWriteStream(filePath);
      doc.pipe(stream);

      const typeLabel: Record<string, string> = {
        LOA: 'LOCATION AVEC OPTION D\'ACHAT (LOA)',
        LLD: 'LOCATION LONGUE DURÉE (LLD)',
        CREDIT_CLASSIQUE: 'CRÉDIT CLASSIQUE',
        CREDIT_BAIL: 'CRÉDIT-BAIL',
        VENTE: 'VENTE',
      };

      // ── En-tête ──
      doc.fontSize(18).font('Helvetica-Bold').text('FleetOS — SM Drivers', { align: 'center' });
      doc.fontSize(14).text(`CONTRAT ${typeLabel[contract.type] || contract.type}`, { align: 'center' });
      doc.fontSize(11).font('Helvetica').fillColor('#666').text(`N° ${contract.contractNumber}`, { align: 'center' });
      doc.fillColor('#000').moveDown(1.5);

      doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#ccc').stroke();
      doc.moveDown(0.5);

      // ── Parties ──
      this._section(doc, 'PARTIE A — VENDEUR / BAILLEUR');
      doc.font('Helvetica').fontSize(10);
      doc.text(`Raison sociale : ${contract.partyAName}`);
      doc.text(`Adresse : ${contract.partyAAddress}`);
      doc.text(`SIRET : ${contract.partyASiret}`);
      doc.moveDown();

      this._section(doc, 'PARTIE B — CLIENT / LOCATAIRE');
      doc.font('Helvetica').fontSize(10);
      doc.text(`Nom / Raison sociale : ${contract.partyBName}`);
      doc.text(`Adresse : ${contract.partyBAddress}`);
      if (contract.partyBSiret) doc.text(`SIRET : ${contract.partyBSiret}`);
      doc.text(`Email : ${contract.partyBEmail}`);
      if (contract.partyBPhone) doc.text(`Téléphone : ${contract.partyBPhone}`);
      doc.moveDown();

      // ── Véhicule ──
      this._section(doc, 'DÉSIGNATION DU VÉHICULE');
      doc.font('Helvetica').fontSize(10);
      const v = contract.vehicle;
      if (v) {
        doc.text(`Immatriculation : ${v.licensePlate}`);
        doc.text(`Marque / Modèle : ${v.brand} ${v.model} (${v.year})`);
        doc.text(`N° VIN : ${v.vin}`);
        doc.text(`Type : ${v.vehicleType}`);
      }
      doc.moveDown();

      // ── Conditions financières ──
      this._section(doc, 'CONDITIONS FINANCIÈRES');
      doc.font('Helvetica').fontSize(10);
      doc.text(`Montant : ${contract.amount.toFixed(2)} €`);
      if (contract.deposit) doc.text(`Apport / Premier loyer majoré : ${contract.deposit.toFixed(2)} €`);
      doc.text(`Date de début : ${this._fmt(contract.startDate)}`);
      if (contract.endDate) doc.text(`Date de fin : ${this._fmt(contract.endDate)}`);
      if (contract.mileageLimit) doc.text(`Kilométrage contractuel : ${contract.mileageLimit.toLocaleString('fr-FR')} km`);
      doc.moveDown();

      // ── Clauses ──
      this._section(doc, 'CLAUSES DU CONTRAT');
      doc.moveDown(0.3);
      const clauses: any[] = Array.isArray(contract.clauses) ? contract.clauses : [];
      for (const clause of clauses) {
        if (doc.y > 700) doc.addPage();
        doc.font('Helvetica-Bold').fontSize(10).text(clause.titre);
        doc.font('Helvetica').fontSize(9).fillColor('#333')
          .text(clause.contenu, { align: 'justify', lineGap: 2 });
        doc.fillColor('#000').moveDown(0.7);
      }

      // ── Page signatures ──
      doc.addPage();
      doc.fontSize(14).font('Helvetica-Bold').text('SIGNATURES', { align: 'center' });
      doc.moveDown(1.5);

      // Partie A
      doc.fontSize(11).font('Helvetica-Bold').text(`Partie A — ${contract.partyAName}`);
      if (contract.partyASignedAt) {
        doc.font('Helvetica').fontSize(10).text(`Signé le : ${this._fmt(contract.partyASignedAt)}`);
        this._embedSignature(doc, contract.partyASignatureData);
      } else {
        doc.font('Helvetica').fontSize(10).fillColor('#999').text('Non signé').fillColor('#000');
      }
      doc.moveDown(2);

      // Partie B
      doc.fontSize(11).font('Helvetica-Bold').text(`Partie B — ${contract.partyBName}`);
      if (contract.partyBSignedAt) {
        doc.font('Helvetica').fontSize(10).text(`Signé le : ${this._fmt(contract.partyBSignedAt)}`);
        this._embedSignature(doc, contract.partyBSignatureData);
      } else {
        doc.font('Helvetica').fontSize(10).fillColor('#999').text('Non signé').fillColor('#000');
      }

      // Pied de page
      const pageHeight = doc.page.height;
      doc.fontSize(8).font('Helvetica').fillColor('#999')
        .text(
          `Document généré par FleetOS — SM Drivers — ${new Date().toLocaleDateString('fr-FR')}`,
          50, pageHeight - 40,
          { align: 'center', width: 495 },
        );

      doc.end();
      stream.on('finish', () => resolve(`/api/uploads/contracts/${contract.id}.pdf`));
      stream.on('error', reject);
    });
  }

  private _section(doc: any, title: string) {
    doc.fontSize(11).font('Helvetica-Bold').text(title);
    doc.moveTo(50, doc.y + 2).lineTo(545, doc.y + 2).strokeColor('#e0e0e0').stroke();
    doc.moveDown(0.3);
  }

  private _embedSignature(doc: any, base64: string | null) {
    if (!base64) return;
    try {
      const data = base64.replace(/^data:image\/\w+;base64,/, '');
      const buf = Buffer.from(data, 'base64');
      doc.image(buf, { width: 220, height: 70 });
    } catch {
      // signature non embeddable, skip
    }
  }

  private _fmt(date: any): string {
    return new Date(date).toLocaleDateString('fr-FR');
  }
}
