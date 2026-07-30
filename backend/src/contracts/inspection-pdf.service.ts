import { Injectable } from '@nestjs/common';

// SVG viewBox is 200×335. Scale 0.55 → PDF car body ≈ 110×184 pt.
const SC = 0.55;

@Injectable()
export class InspectionPdfService {

  async generate(contract: any, insp: any): Promise<Buffer> {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ margin: 45, size: 'A4' });

    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    const done = new Promise<Buffer>((resolve, reject) => {
      doc.on('end',   () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });

    const v = contract.vehicle;

    // ══ EN-TÊTE ══════════════════════════════════════════════════════════════
    doc.fontSize(17).font('Helvetica-Bold')
       .text('ÉTAT DES LIEUX DU VÉHICULE', { align: 'center' });
    doc.fontSize(9).font('Helvetica').fillColor('#555')
       .text('FleetOS — SM Drivers', { align: 'center' });
    doc.fillColor('#000').moveDown(0.3);
    this._hline(doc, 45, doc.y, '#888');
    doc.moveDown(0.4);

    // Infos contrat / véhicule
    doc.fontSize(9).font('Helvetica-Bold').text('Contrat :', 45, doc.y, { continued: true });
    doc.font('Helvetica').text(`  ${contract.contractNumber}     `, { continued: true });
    doc.font('Helvetica-Bold').text('Client :', { continued: true });
    doc.font('Helvetica').text(`  ${contract.partyBName}`);
    if (v) {
      doc.font('Helvetica-Bold').text('Véhicule :', 45, doc.y, { continued: true });
      doc.font('Helvetica').text(`  ${v.licensePlate} — ${v.brand} ${v.model}${v.year ? ` (${v.year})` : ''}`);
    }
    doc.moveDown(0.6);
    this._hline(doc, 45, doc.y, '#ccc');
    doc.moveDown(0.5);

    // ══ DÉPART ═══════════════════════════════════════════════════════════════
    this._sectionBand(doc, '1.  PRISE EN CHARGE  —  DÉPART');
    this._phase(doc, insp, 'dep');

    this._pageFooter(doc);
    doc.addPage();

    // ══ RETOUR ═══════════════════════════════════════════════════════════════
    this._sectionBand(doc, '2.  RESTITUTION  —  RETOUR');
    this._phase(doc, insp, 'ret');

    this._pageFooter(doc);
    doc.end();
    return done;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PHASE (partagée départ / retour)
  // ══════════════════════════════════════════════════════════════════════════

  private _phase(doc: any, insp: any, p: string) {
    const f = (key: string) => insp?.[`${p}${key}`] ?? null;

    // ── 1. Date & Km ─────────────────────────────────────────────────────────
    const atStr = f('At')
      ? new Date(f('At')).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
      : '—';
    const kmStr = f('Km') != null ? `${Number(f('Km')).toLocaleString('fr-FR')} km` : '—';

    let y = doc.y;
    this._infoBox(doc, 45,  y, 245, 26, 'DATE & HEURE', atStr);
    this._infoBox(doc, 300, y, 245, 26, 'KILOMÉTRAGE',  kmStr);
    y += 34;

    // ── 2. Propreté ── Carburant ── Pneus ─────────────────────────────────
    this._label(doc, 45,  y, 'PROPRETÉ');
    this._label(doc, 230, y, 'CARBURANT');
    this._label(doc, 420, y, 'PNEUS');
    y += 13;

    // Propreté
    doc.fontSize(9).font('Helvetica').fillColor('#374151');
    doc.text(`Intérieur : ${this._cleanLbl(f('InteriorClean'))}`, 45, y);
    const ly1 = doc.y;
    doc.text(`Extérieur : ${this._cleanLbl(f('ExteriorClean'))}`, 45, ly1);
    const cleanEndY = doc.y;

    // Carburant (dessinée)
    const fuelEndY = this._fuelBar(doc, f('FuelLevel'), 230, y);

    // Pneus
    doc.fontSize(9).font('Helvetica').fillColor('#374151');
    doc.text(`Etat : ${this._tireLbl(f('TireState'))}`, 420, y);
    const py1 = doc.y;
    doc.text(`Enjoliveurs : ${f('TireCount') ?? '—'}`, 420, py1);
    const py2 = doc.y;
    doc.text(`Roue de sec. : ${f('SpareWheel') ? 'Oui' : 'Non'}`, 420, py2);
    const tireEndY = doc.y;

    y = Math.max(cleanEndY, fuelEndY, tireEndY) + 6;
    doc.fillColor('#000');
    this._hline(doc, 45, y, '#e2e8f0'); y += 8;

    // ── 3. Documents + Équipements ────────────────────────────────────────
    this._label(doc, 45,  y, 'DOCUMENTS');
    this._label(doc, 300, y, 'EQUIPEMENTS');
    y += 13;

    const docItems: [string, string, boolean][] = [
      ['DocKeys',           'Cle du vehicule',   !!f('DocKeys')],
      ['DocRegistration',   'Carte grise',        !!f('DocRegistration')],
      ['DocInsurance',      'Assurance',          !!f('DocInsurance')],
      ['DocAccidentReport', 'Constat accident',   !!f('DocAccidentReport')],
      ['DocServiceBook',    "Carnet entretien",   !!f('DocServiceBook')],
      ['DocManual',         'Guide de conduite',  !!f('DocManual')],
    ];
    const eqItems: [string, string, boolean][] = [
      ['EquipGps',     'GPS',              !!f('EquipGps')],
      ['EquipVest',    'Gilet & Triangle', !!f('EquipVest')],
      ['EquipJack',    'Cric',             !!f('EquipJack')],
      ['EquipScraper', 'Raclette',         !!f('EquipScraper')],
    ];

    let dly = y;
    for (const [, lbl, val] of docItems) {
      this._checkbox(doc, 45, dly, val, lbl);
      dly += 14;
    }
    let eqy = y;
    for (const [, lbl, val] of eqItems) {
      this._checkbox(doc, 300, eqy, val, lbl);
      eqy += 14;
    }

    y = Math.max(dly, eqy) + 6;
    this._hline(doc, 45, y, '#e2e8f0'); y += 8;

    // ── 4. Carrosserie ────────────────────────────────────────────────────
    this._label(doc, 45, y, 'ETAT DE LA CARROSSERIE');
    y += 14;

    const damages: Record<string, string> = f('Damages') || {};
    const carOX      = 345;   // PDF x offset for SVG x=0
    const carOY      = y;
    const carHeight  = Math.ceil(335 * SC); // 185

    const legendEndY = this._legend(doc, 45, y, damages);
    this._drawCar(doc, damages, carOX, carOY);

    y = Math.max(legendEndY, carOY + carHeight) + 10;
    this._hline(doc, 45, y, '#e2e8f0'); y += 8;

    // ── 5. Observations ───────────────────────────────────────────────────
    this._label(doc, 45, y, 'OBSERVATIONS');
    y += 13;
    doc.fontSize(9).font('Helvetica').fillColor('#1e293b')
       .text(f('Observations') || 'Aucune observation.', 45, y, { width: 505, align: 'justify' });
    y = doc.y + 6;
    this._hline(doc, 45, y, '#e2e8f0'); y += 8;

    // ── 6. Signature ──────────────────────────────────────────────────────
    this._label(doc, 45, y, 'SIGNATURE');
    y += 13;
    const sig = f('Signature');
    if (sig) {
      try {
        const data = sig.replace(/^data:image\/\w+;base64,/, '');
        const buf  = Buffer.from(data, 'base64');
        doc.rect(45, y, 215, 68).lineWidth(0.5).strokeColor('#cbd5e1').stroke();
        doc.image(buf, 47, y + 2, { width: 211, height: 64 });
        y += 76;
      } catch {
        doc.fontSize(9).font('Helvetica').fillColor('#94a3b8').text('(signature non lisible)', 45, y);
        y = doc.y + 6;
      }
    } else {
      doc.fontSize(9).font('Helvetica').fillColor('#94a3b8')
         .text('Aucune signature enregistree.', 45, y);
      y = doc.y + 6;
    }

    doc.fillColor('#000');
    doc.y = y;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // CROQUIS VEHICULE (top-view)
  // Zones identiques au SVG frontend – viewBox 0,0 200,335 – scale SC=0.55
  // ══════════════════════════════════════════════════════════════════════════

  private _drawCar(doc: any, damages: Record<string, string>, ox: number, oy: number) {
    const dmgColor = (zone: string): string => {
      switch (damages[zone]) {
        case 'scratch': return '#fed7aa';
        case 'dent':    return '#fca5a5';
        case 'crack':   return '#bfdbfe';
        default:        return '#e5e7eb';
      }
    };
    const SK = '#9ca3af'; // stroke color

    // helper: rounded rect at SVG coords
    const zr = (zone: string, x: number, y: number, w: number, h: number, r = 2) => {
      doc.roundedRect(ox + x * SC, oy + y * SC, w * SC, h * SC, r)
         .lineWidth(0.8).fillAndStroke(dmgColor(zone), SK);
    };

    // ── Corps central ──
    zr('avant',   77, 4,   46, 28, 4); // pare-chocs avant
    zr('capot',   72, 30,  56, 68);    // capot
    // Pare-brise avant (verre fixe)
    doc.roundedRect(ox + 76*SC, oy + 96*SC, 48*SC, 14*SC, 1)
       .lineWidth(0.6).fillAndStroke('#dbeafe', '#93c5fd');
    zr('toit',    70, 108, 60, 98);    // toit / habitacle
    // Lunette arrière
    doc.roundedRect(ox + 76*SC, oy + 204*SC, 48*SC, 14*SC, 1)
       .lineWidth(0.6).fillAndStroke('#dbeafe', '#93c5fd');
    zr('coffre',  72, 216, 56, 66);    // coffre
    zr('arriere', 77, 280, 46, 28, 4); // pare-chocs arrière

    // ── Côté gauche ──
    zr('aile_avg', 44, 38,  28, 68);
    zr('p_avg',    44, 120, 28, 48);
    zr('p_arg',    44, 167, 28, 48);
    zr('aile_arg', 44, 214, 28, 67);
    // Rétroviseur gauche
    zr('retro_g',  28, 112, 18, 10, 4);

    // ── Côté droit ──
    zr('aile_avd', 128, 38,  28, 68);
    zr('p_avd',    128, 120, 28, 48);
    zr('p_ard',    128, 167, 28, 48);
    zr('aile_ard', 128, 214, 28, 67);
    // Rétroviseur droit
    zr('retro_d',  154, 112, 18, 10, 4);

    // ── Lignes de séparation portes ──
    doc.lineWidth(0.3).strokeColor('#bbb');
    // Gauche
    doc.moveTo(ox + 44*SC, oy + 168*SC).lineTo(ox + 72*SC, oy + 168*SC).stroke();
    // Droite
    doc.moveTo(ox + 128*SC, oy + 168*SC).lineTo(ox + 156*SC, oy + 168*SC).stroke();

    // ── Etiquettes ──
    // Centre: texte centré dans la zone
    const lc = (text: string, svgCx: number, svgCy: number, zoneW: number) => {
      const px = ox + (svgCx - zoneW/2) * SC;
      const pw = zoneW * SC;
      const py = oy + svgCy * SC - 3;
      doc.fontSize(4).font('Helvetica').fillColor('#374151')
         .text(text, px, py, { width: pw, align: 'center', lineBreak: false });
    };

    lc('AVANT',  100, 18,  56);
    lc('CAPOT',  100, 62,  56);
    lc('TOIT',   100, 155, 60);
    lc('COFFRE', 100, 248, 56);
    lc('ARR.',   100, 293, 46);
    lc('A.AVG',   58, 72,  28);
    lc('P.AVG',   58, 143, 28);
    lc('P.ARG',   58, 191, 28);
    lc('A.ARG',   58, 248, 28);
    lc('A.AVD',  142, 72,  28);
    lc('P.AVD',  142, 143, 28);
    lc('P.ARD',  142, 191, 28);
    lc('A.ARD',  142, 248, 28);

    // Reset
    doc.lineWidth(0.5).fillColor('#000');
  }

  // ══════════════════════════════════════════════════════════════════════════
  // LEGENDE dommages (colonne gauche de la section carrosserie)
  // Retourne le Y final
  // ══════════════════════════════════════════════════════════════════════════

  private _legend(doc: any, x: number, startY: number, damages: Record<string, string>): number {
    let y = startY;

    // Légende types
    doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#475569')
       .text('LEGENDE :', x, y, { lineBreak: false });
    y += 13;

    const types: [string, string][] = [
      ['#fed7aa', 'Rayure  (--)'],
      ['#fca5a5', 'Choc / tole  (X)'],
      ['#bfdbfe', 'Bris de vitre  (/)'],
      ['#e5e7eb', 'Aucun dommage'],
    ];
    for (const [bg, lbl] of types) {
      doc.rect(x, y, 11, 9).lineWidth(0.5).fillAndStroke(bg, '#cbd5e1');
      doc.fontSize(8).font('Helvetica').fillColor('#374151')
         .text(lbl, x + 15, y + 1, { lineBreak: false });
      y += 13;
    }
    y += 5;

    // Liste des zones endommagées
    const ZONE_LBL: Record<string, string> = {
      avant:    'Avant (pare-chocs)',
      capot:    'Capot',
      toit:     'Toit / habitacle',
      coffre:   'Coffre',
      arriere:  'Arriere (pare-chocs)',
      aile_avg: 'Aile avant gauche',
      p_avg:    'Porte avant gauche',
      p_arg:    'Porte arriere gauche',
      aile_arg: 'Aile arriere gauche',
      retro_g:  'Retroviseur gauche',
      aile_avd: 'Aile avant droite',
      p_avd:    'Porte avant droite',
      p_ard:    'Porte arriere droite',
      aile_ard: 'Aile arriere droite',
      retro_d:  'Retroviseur droit',
    };
    const TYPE_LBL: Record<string, string> = {
      scratch: 'Rayure',
      dent:    'Choc/tole',
      crack:   'Bris vitre',
    };
    const TYPE_BG: Record<string, string> = {
      scratch: '#fed7aa',
      dent:    '#fca5a5',
      crack:   '#bfdbfe',
    };

    const entries = Object.entries(damages);
    if (entries.length > 0) {
      doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#475569')
         .text('ZONES ENDOMMAGEES :', x, y, { lineBreak: false });
      y += 13;
      for (const [zone, type] of entries) {
        doc.rect(x, y + 1, 9, 9).lineWidth(0.5).fillAndStroke(TYPE_BG[type] || '#e5e7eb', '#cbd5e1');
        const txt = `${ZONE_LBL[zone] || zone}  (${TYPE_LBL[type] || type})`;
        doc.fontSize(8).font('Helvetica').fillColor('#1f2937')
           .text(txt, x + 14, y + 2, { lineBreak: false });
        y += 13;
      }
    } else {
      doc.fontSize(8).font('Helvetica').fillColor('#64748b')
         .text('Aucun dommage signale.', x, y, { lineBreak: false });
      y += 13;
    }

    return y;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // HELPERS GRAPHIQUES
  // ══════════════════════════════════════════════════════════════════════════

  private _fuelBar(doc: any, level: string | null, x: number, y: number): number {
    const LEVELS = ['VIDE', 'QUART', 'DEMI', 'TROIS_QUARTS', 'PLEIN'];
    const LABELS = ['V', '1/4', '1/2', '3/4', 'P'];
    const idx    = level ? LEVELS.indexOf(level) : -1;
    const BW = 17; const BH = 22; const GAP = 2;

    for (let i = 0; i < 5; i++) {
      const filled = idx >= 0 && i <= idx;
      const bx = x + i * (BW + GAP);
      doc.rect(bx, y, BW, BH).lineWidth(0.5)
         .fillAndStroke(filled ? '#16a34a' : '#f3f4f6', '#d1d5db');
      doc.fontSize(5.5).font('Helvetica').fillColor(filled ? '#fff' : '#9ca3af')
         .text(LABELS[i], bx, y + 8, { width: BW, align: 'center', lineBreak: false });
    }

    const txtX = x + 5 * (BW + GAP) + 6;
    if (level) {
      const LBL: Record<string, string> = {
        PLEIN: 'Plein', TROIS_QUARTS: '3/4', DEMI: '1/2', QUART: '1/4', VIDE: 'Vide',
      };
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#166534')
         .text(LBL[level] || level, txtX, y + 7, { lineBreak: false });
    } else {
      doc.fontSize(9).font('Helvetica').fillColor('#9ca3af')
         .text('—', txtX, y + 7, { lineBreak: false });
    }
    doc.fillColor('#000');
    return y + BH + 4;
  }

  private _checkbox(doc: any, x: number, y: number, checked: boolean, label: string) {
    doc.rect(x, y + 1, 8, 8).lineWidth(0.5)
       .fillAndStroke(checked ? '#1e3a5f' : '#fff', '#94a3b8');
    if (checked) {
      doc.save()
         .strokeColor('#fff').lineWidth(1.3)
         .moveTo(x + 1.5, y + 5).lineTo(x + 3.5, y + 7.5).lineTo(x + 6.5, y + 2.5)
         .stroke()
         .restore();
    }
    doc.fontSize(9).font('Helvetica')
       .fillColor(checked ? '#1e293b' : '#94a3b8')
       .text(label, x + 13, y + 2, { lineBreak: false });
    doc.fillColor('#000');
  }

  private _sectionBand(doc: any, title: string) {
    const y = doc.y;
    doc.rect(45, y, 505, 20).fill('#1e3a5f');
    doc.fontSize(10).font('Helvetica-Bold').fillColor('#fff')
       .text(title, 52, y + 5, { lineBreak: false });
    doc.fillColor('#000');
    doc.y = y + 25;
  }

  private _infoBox(doc: any, x: number, y: number, w: number, h: number, cap: string, val: string) {
    doc.roundedRect(x, y, w, h, 3).lineWidth(0.5).fillAndStroke('#f1f5f9', '#cbd5e1');
    doc.fontSize(7).font('Helvetica-Bold').fillColor('#64748b')
       .text(cap, x + 7, y + 4, { lineBreak: false });
    doc.fontSize(10).font('Helvetica').fillColor('#0f172a')
       .text(val, x + 7, y + 13, { lineBreak: false });
    doc.fillColor('#000');
  }

  private _label(doc: any, x: number, y: number, text: string) {
    doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#64748b')
       .text(text, x, y, { lineBreak: false });
    doc.fillColor('#000');
  }

  private _hline(doc: any, x: number, y: number, color = '#ccc') {
    doc.moveTo(x, y).lineTo(550, y).lineWidth(0.5).strokeColor(color).stroke();
  }

  private _pageFooter(doc: any) {
    const pH = doc.page.height;
    doc.fontSize(7.5).font('Helvetica').fillColor('#94a3b8')
       .text(
         `FleetOS — SM Drivers  ·  Etat des lieux genere le ${new Date().toLocaleDateString('fr-FR')}`,
         45, pH - 32, { align: 'center', width: 505 },
       );
  }

  // ── Libellés ──────────────────────────────────────────────────────────────

  private _cleanLbl(v: string | null): string {
    const m: Record<string, string> = { PROPRE: 'Propre', MOYEN: 'Moyen', SALE: 'Sale' };
    return v ? (m[v] || v) : '—';
  }

  private _tireLbl(v: string | null): string {
    const m: Record<string, string> = { BON: 'Bon', HERNIE: 'Hernie', COUPURE: 'Coupure', PAD: 'PAD' };
    return v ? (m[v] || v) : '—';
  }
}
