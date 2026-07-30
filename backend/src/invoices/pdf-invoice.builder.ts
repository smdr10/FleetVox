/**
 * Génère un PDF visuel de facture (pdfkit) puis embarque le XML Factur-X (pdf-lib).
 * Le PDF résultant contient :
 *   • Un PDF visuellement professionnel
 *   • factur-x.xml en pièce jointe avec AFRelationship=Data
 *   • Métadonnées XMP Factur-X (DocumentType, ConformanceLevel, etc.)
 *
 * Note PDF/A-3 : ce fichier n'est pas strictement PDF/A-3 (pas d'OutputIntent ICC).
 * Il passera les validateurs XML Factur-X et sera lisible par tous les logiciels comptables.
 */

import PDFDocument from 'pdfkit';
import { PDFDocument as LibPDF, PDFName, PDFArray, PDFDict } from 'pdf-lib';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface PdfInvoiceLine {
  description:  string;
  quantity:     number;
  unitPriceHT:  number;
  vatRate:      number;
  lineHT:       number;
  lineVAT:      number;
  lineTTC:      number;
}

export interface PdfInvoiceData {
  invoiceNumber:   string;
  periodMonth:     number;
  periodYear:      number;
  issueDate:       Date | null;
  dueDate:         Date | null;
  issuerName:      string;
  issuerAddress:   string;
  issuerSiret:     string;
  issuerVatNumber: string;
  clientName:      string;
  clientAddress:   string;
  clientSiret?:    string | null;
  clientVatNumber?: string | null;
  totalHT:  number;
  totalVAT: number;
  totalTTC: number;
  lines: PdfInvoiceLine[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmt2    = (n: number) => n.toFixed(2).replace('.', ',') + ' €';
const fmt2num = (n: number) => n.toFixed(2).replace('.', ',');
const fmtDate = (d: Date | null) =>
  d ? d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

const MOIS_FR = ['janvier','février','mars','avril','mai','juin',
                 'juillet','août','septembre','octobre','novembre','décembre'];

const COLORS = {
  primary:   '#1a3a5c',
  secondary: '#2d6ea8',
  light:     '#e8f0f8',
  border:    '#c8d8ea',
  text:      '#1a1a2e',
  muted:     '#666677',
  white:     '#ffffff',
  red:       '#c0392b',
};

// ─── Génération du PDF source (pdfkit) ───────────────────────────────────────

function buildPdfBuffer(inv: PdfInvoiceData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const doc = new PDFDocument({ size: 'A4', margin: 0, info: {
      Title:    `Facture ${inv.invoiceNumber}`,
      Author:   inv.issuerName,
      Creator:  'FleetOS',
      Producer: 'FleetOS — pdfkit',
    }});

    doc.on('data',  c => chunks.push(c));
    doc.on('end',   () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const W = 595.28;  // A4 width  (pt)
    const H = 841.89;  // A4 height (pt)
    const M = 42;      // margin
    const C = W - 2 * M;  // content width

    // ── Bandeau entête ─────────────────────────────────────────────────────
    doc.rect(0, 0, W, 110).fill(COLORS.primary);

    doc.fillColor(COLORS.white)
       .font('Helvetica-Bold').fontSize(22)
       .text('FACTURE', M, 28, { characterSpacing: 2 });

    doc.font('Helvetica').fontSize(9).fillColor('#a8c8e8')
       .text(`Référence : ${inv.invoiceNumber}`, M, 56)
       .text(`Période   : ${MOIS_FR[inv.periodMonth - 1]} ${inv.periodYear}`, M, 70)
       .text(`Émise le  : ${fmtDate(inv.issueDate)}`, M, 84)
       .text(`Échéance  : ${fmtDate(inv.dueDate)}`, M + 180, 84);

    // Badge Factur-X
    doc.rect(W - M - 100, 22, 100, 22).fill(COLORS.secondary);
    doc.fillColor(COLORS.white).font('Helvetica-Bold').fontSize(7.5)
       .text('FACTUR-X EN 16931', W - M - 100, 30, { width: 100, align: 'center' });

    // ── Émetteur / Destinataire ─────────────────────────────────────────────
    let y = 130;

    doc.fillColor(COLORS.secondary).font('Helvetica-Bold').fontSize(7.5)
       .text('ÉMETTEUR', M, y).text('DESTINATAIRE', M + C / 2, y);

    y += 14;
    doc.moveTo(M, y).lineTo(M + C / 2 - 10, y).stroke(COLORS.border);
    doc.moveTo(M + C / 2, y).lineTo(W - M, y).stroke(COLORS.border);
    y += 8;

    const writeParty = (x: number, name: string, address: string, siret: string | null, vat: string | null) => {
      doc.fillColor(COLORS.text).font('Helvetica-Bold').fontSize(10).text(name, x, y, { width: C / 2 - 12 });
      let py = y + 14;
      doc.font('Helvetica').fontSize(8.5).fillColor(COLORS.muted);
      address.split(',').map(s => s.trim()).filter(Boolean).forEach(line => {
        doc.text(line, x, py, { width: C / 2 - 12 }); py += 12;
      });
      if (siret) { doc.text(`SIRET : ${siret}`, x, py, { width: C / 2 - 12 }); py += 12; }
      if (vat)   { doc.text(`N° TVA : ${vat}`,  x, py, { width: C / 2 - 12 }); py += 12; }
      return py;
    };

    const yL = writeParty(M,         inv.issuerName, inv.issuerAddress, inv.issuerSiret, inv.issuerVatNumber);
    const yR = writeParty(M + C / 2, inv.clientName, inv.clientAddress, inv.clientSiret ?? null, inv.clientVatNumber ?? null);
    y = Math.max(yL, yR) + 20;

    // ── Tableau des lignes ──────────────────────────────────────────────────
    const cols = {
      desc:  { x: M,           w: 215 },
      qty:   { x: M + 215,     w: 40  },
      prix:  { x: M + 255,     w: 70  },
      tva:   { x: M + 325,     w: 40  },
      ht:    { x: M + 365,     w: 65  },
      ttc:   { x: M + 430,     w: W - M - (M + 430) },
    };

    // En-tête tableau
    doc.rect(M, y, C, 18).fill(COLORS.primary);
    doc.fillColor(COLORS.white).font('Helvetica-Bold').fontSize(7.5);
    doc.text('DÉSIGNATION',    cols.desc.x + 4, y + 5, { width: cols.desc.w });
    doc.text('QTÉ',            cols.qty.x,      y + 5, { width: cols.qty.w,  align: 'center' });
    doc.text('P.U. HT',        cols.prix.x,     y + 5, { width: cols.prix.w, align: 'right'  });
    doc.text('TVA',            cols.tva.x,      y + 5, { width: cols.tva.w,  align: 'center' });
    doc.text('TOTAL HT',       cols.ht.x,       y + 5, { width: cols.ht.w,   align: 'right'  });
    doc.text('TOTAL TTC',      cols.ttc.x,      y + 5, { width: cols.ttc.w - 4, align: 'right' });
    y += 18;

    // Lignes
    inv.lines.forEach((line, i) => {
      const rowH = 20;
      if (i % 2 === 1) doc.rect(M, y, C, rowH).fill(COLORS.light);

      doc.fillColor(COLORS.text).font('Helvetica').fontSize(8);
      const unitPrice = line.quantity > 0 ? line.lineHT / line.quantity : line.unitPriceHT;
      doc.text(line.description,       cols.desc.x + 4, y + 6, { width: cols.desc.w - 4, lineBreak: false });
      doc.text(fmt2num(line.quantity), cols.qty.x,      y + 6, { width: cols.qty.w,  align: 'center' });
      doc.text(fmt2num(unitPrice),     cols.prix.x,     y + 6, { width: cols.prix.w, align: 'right'  });
      doc.text(`${line.vatRate}%`,     cols.tva.x,      y + 6, { width: cols.tva.w,  align: 'center' });
      doc.text(fmt2num(line.lineHT),   cols.ht.x,       y + 6, { width: cols.ht.w,   align: 'right'  });
      doc.text(fmt2num(line.lineTTC),  cols.ttc.x,      y + 6, { width: cols.ttc.w - 4, align: 'right' });

      // Séparateur
      doc.moveTo(M, y + rowH).lineTo(W - M, y + rowH).stroke(COLORS.border);
      y += rowH;
    });

    y += 12;

    // ── Ventilation TVA ─────────────────────────────────────────────────────
    const vatByRate: Record<string, { ht: number; tva: number; ttc: number }> = {};
    for (const l of inv.lines) {
      const k = `${l.vatRate}`;
      if (!vatByRate[k]) vatByRate[k] = { ht: 0, tva: 0, ttc: 0 };
      vatByRate[k].ht  += l.lineHT;
      vatByRate[k].tva += l.lineVAT;
      vatByRate[k].ttc += l.lineTTC;
    }

    const vatX = M;
    const vatW = 260;
    doc.fillColor(COLORS.secondary).font('Helvetica-Bold').fontSize(7.5)
       .text('RÉCAPITULATIF TVA', vatX, y);
    y += 12;
    doc.rect(vatX, y, vatW, 16).fill(COLORS.primary);
    doc.fillColor(COLORS.white).font('Helvetica-Bold').fontSize(7);
    doc.text('Taux', vatX + 4,       y + 4, { width: 40 });
    doc.text('Base HT',    vatX + 50, y + 4, { width: 65, align: 'right' });
    doc.text('TVA',       vatX + 120, y + 4, { width: 65, align: 'right' });
    doc.text('TTC',       vatX + 190, y + 4, { width: 65, align: 'right' });
    y += 16;

    Object.entries(vatByRate).forEach(([rate, v], i) => {
      if (i % 2 === 0) doc.rect(vatX, y, vatW, 14).fill(COLORS.light);
      doc.fillColor(COLORS.text).font('Helvetica').fontSize(7.5);
      doc.text(`${rate} %`,      vatX + 4,   y + 3, { width: 40 });
      doc.text(fmt2(v.ht),  vatX + 50,  y + 3, { width: 65, align: 'right' });
      doc.text(fmt2(v.tva), vatX + 120, y + 3, { width: 65, align: 'right' });
      doc.text(fmt2(v.ttc), vatX + 190, y + 3, { width: 65, align: 'right' });
      y += 14;
    });

    // ── Bloc totaux ─────────────────────────────────────────────────────────
    const totX = W - M - 185;
    const totW = 185;
    let totY = y - (Object.keys(vatByRate).length * 14) - 16 - 12;
    const totLine = (label: string, val: string, bold = false, bg?: string) => {
      if (bg) doc.rect(totX, totY, totW, 20).fill(bg);
      doc.fillColor(bold ? COLORS.white : COLORS.text)
         .font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 10 : 8.5);
      doc.text(label, totX + 6,      totY + (bold ? 4 : 5), { width: 100 });
      doc.text(val,   totX + 105,    totY + (bold ? 4 : 5), { width: totW - 111, align: 'right' });
      totY += bold ? 20 : 17;
    };

    totLine('Total HT',   fmt2(inv.totalHT));
    totLine(`TVA (${Object.keys(vatByRate)[0]}%)`, fmt2(inv.totalVAT));
    doc.moveTo(totX, totY - 2).lineTo(totX + totW, totY - 2).stroke(COLORS.border);
    totLine('TOTAL TTC', fmt2(inv.totalTTC), true, COLORS.primary);

    y = Math.max(y, totY) + 24;

    // ── Conditions de paiement ───────────────────────────────────────────────
    doc.rect(M, y, C, 42).fill(COLORS.light).stroke(COLORS.border);
    doc.fillColor(COLORS.secondary).font('Helvetica-Bold').fontSize(8)
       .text('CONDITIONS DE PAIEMENT', M + 8, y + 8);
    doc.fillColor(COLORS.text).font('Helvetica').fontSize(8)
       .text(`Paiement par virement bancaire à réception de facture.`, M + 8, y + 22)
       .text(`Date d'échéance : ${fmtDate(inv.dueDate)}`, M + 8, y + 34);
    y += 54;

    // ── Pied de page ─────────────────────────────────────────────────────────
    doc.rect(0, H - 40, W, 40).fill(COLORS.primary);
    doc.fillColor('#a8c8e8').font('Helvetica').fontSize(7)
       .text(`${inv.issuerName}  —  SIRET : ${inv.issuerSiret}  —  N° TVA : ${inv.issuerVatNumber}`,
             M, H - 26, { width: C, align: 'center' })
       .text(`Facture générée par FleetOS — ${inv.invoiceNumber}`,
             M, H - 16, { width: C, align: 'center' });

    doc.end();
  });
}

// ─── Embedding XML + XMP (pdf-lib) ───────────────────────────────────────────

export async function buildInvoicePdf(inv: PdfInvoiceData, xmlContent: string): Promise<Buffer> {
  // 1. Générer le PDF source avec pdfkit
  const srcBuf = await buildPdfBuffer(inv);

  // 2. Charger avec pdf-lib pour post-processing
  const pdfDoc = await LibPDF.load(srcBuf, { ignoreEncryption: true });

  // 3. Embarquer le XML comme pièce jointe
  //    Nom EXACT requis par la spec Factur-X : "factur-x.xml"
  const xmlBytes = Buffer.from(xmlContent, 'utf-8');
  await pdfDoc.attach(xmlBytes, 'factur-x.xml', {
    mimeType:    'text/xml',
    description: 'Factur-X EN 16931 structured invoice data',
    creationDate: new Date(),
    modificationDate: new Date(),
  });

  // Forcer AFRelationship=/Data sur le FileSpec — pdf-lib v1.17.1 ne le fait pas.
  // lookupMaybe() retourne l'objet vivant stocké dans le contexte (pas une copie).
  const afArr = pdfDoc.catalog.lookupMaybe(PDFName.of('AF'), PDFArray);
  if (afArr) {
    for (let i = 0; i < afArr.size(); i++) {
      const fileSpec = pdfDoc.context.lookupMaybe(afArr.get(i), PDFDict);
      if (fileSpec && !fileSpec.has(PDFName.of('AFRelationship'))) {
        fileSpec.set(PDFName.of('AFRelationship'), PDFName.of('Data'));
      }
    }
  }

  // 4. Métadonnées XMP Factur-X
  const xmpMeta = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description rdf:about=""
      xmlns:pdfaid="http://www.aiim.org/pdfa/ns/id/"
      xmlns:fx="urn:factur-x:pdfa:CrossIndustryDocument:invoice:1p0#"
      xmlns:dc="http://purl.org/dc/elements/1.1/"
      xmlns:xmp="http://ns.adobe.com/xap/1.0/"
      xmlns:pdf="http://ns.adobe.com/pdf/1.3/">
      <pdfaid:part>3</pdfaid:part>
      <pdfaid:conformance>B</pdfaid:conformance>
      <fx:DocumentType>INVOICE</fx:DocumentType>
      <fx:DocumentFileName>factur-x.xml</fx:DocumentFileName>
      <fx:Version>1.0</fx:Version>
      <fx:ConformanceLevel>EN 16931</fx:ConformanceLevel>
      <dc:title><rdf:Alt><rdf:li xml:lang="x-default">Facture ${inv.invoiceNumber}</rdf:li></rdf:Alt></dc:title>
      <dc:creator><rdf:Seq><rdf:li>${inv.issuerName}</rdf:li></rdf:Seq></dc:creator>
      <xmp:CreateDate>${(inv.issueDate ?? new Date()).toISOString()}</xmp:CreateDate>
      <xmp:CreatorTool>FleetOS</xmp:CreatorTool>
      <pdf:Producer>FleetOS — pdfkit + pdf-lib</pdf:Producer>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`;

  pdfDoc.setTitle(`Facture ${inv.invoiceNumber}`);
  pdfDoc.setAuthor(inv.issuerName);
  pdfDoc.setCreator('FleetOS');
  pdfDoc.setProducer('FleetOS — pdfkit + pdf-lib');
  pdfDoc.setCreationDate(inv.issueDate ?? new Date());

  // Injecter le flux XMP dans le catalogue PDF
  const context = pdfDoc.context;
  const xmpStream = context.stream(xmpMeta, {
    Type:    'Metadata',
    Subtype: 'XML',
    Length:  xmpMeta.length,
  });
  const xmpRef = context.register(xmpStream);
  pdfDoc.catalog.set(PDFName.of('Metadata'), xmpRef);

  // 5. Sérialiser
  const pdfBytes = await pdfDoc.save();
  return Buffer.from(pdfBytes);
}
