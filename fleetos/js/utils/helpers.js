// ══════════════════════════════════════════════════════
// helpers.js — Formatters & shared utilities
// ══════════════════════════════════════════════════════

const H = {
  // Date formatting
  date(d) { if (!d) return '—'; return new Date(d).toLocaleDateString('fr-FR'); },
  datetime(d) { if (!d) return '—'; return new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }); },
  timeAgo(d) {
    const s = (Date.now() - new Date(d)) / 1000;
    if (s < 60) return `il y a ${Math.round(s)}s`;
    if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
    if (s < 86400) return `il y a ${Math.round(s / 3600)}h`;
    return `il y a ${Math.round(s / 86400)}j`;
  },

  // Number formatting
  eur(n) { return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n || 0); },
  km(n) { return new Intl.NumberFormat('fr-FR').format(n || 0) + ' km'; },
  pct(n) { return `${n}%`; },

  // Status pills — accepte lowercase ET UPPERCASE
  pill(status) {
    const s = (status || '').toLowerCase();
    const map = {
      active: '<span class="pill pill-green"><span class="pill-dot"></span>Actif</span>',
      suspended: '<span class="pill pill-gray"><span class="pill-dot"></span>Suspendu</span>',
      archived: '<span class="pill pill-gray"><span class="pill-dot"></span>Archivé</span>',
      alert: '<span class="pill pill-red"><span class="pill-dot"></span>Alerte</span>',
      planned: '<span class="pill pill-blue">Planifié</span>',
      in_progress: '<span class="pill pill-warn">En cours</span>',
      done: '<span class="pill pill-green">Terminé</span>',
      cancelled: '<span class="pill pill-gray">Annulé</span>',
      pending: '<span class="pill pill-warn">En attente</span>',
      paid: '<span class="pill pill-green">Payée</span>',
      overdue: '<span class="pill pill-red">En retard</span>',
      settled: '<span class="pill pill-green">Réglé</span>',
      declared: '<span class="pill pill-blue">Déclaré</span>',
      investigating: '<span class="pill pill-warn">En cours</span>',
      closed: '<span class="pill pill-gray">Fermé</span>',
      new: '<span class="pill pill-red">Nouveau</span>',
      read: '<span class="pill pill-blue">Lu</span>',
      resolved: '<span class="pill pill-green">Résolu</span>',
      active_contract: '<span class="pill pill-green"><span class="pill-dot"></span>Actif</span>',
    };
    return map[s] || `<span class="pill pill-gray">${status}</span>`;
  },

  sevPill(s) {
    const v = (s || '').toLowerCase();
    if (v === 'critical') return '<span class="pill pill-red">🔴 Critique</span>';
    if (v === 'urgent')   return '<span class="pill pill-warn">🟠 Urgent</span>';
    return '<span class="pill pill-yellow">🟡 Attention</span>';
  },

  ctStatus(dateStr) {
    if (!dateStr) return '<span class="pill pill-gray">—</span>';
    const diff = (new Date(dateStr) - new Date()) / (1000 * 60 * 60 * 24);
    if (diff < 0) return '<span class="pill pill-red">Expiré</span>';
    if (diff < 30) return `<span class="pill pill-warn">Dans ${Math.round(diff)}j</span>`;
    return '<span class="pill pill-green">Valide</span>';
  },

  fuelIcon(type) {
    const t = (type || '').toLowerCase();
    return { diesel: '⛽', petrol: '⛽', gasoline: '⛽', electric: '⚡', hybrid: '🔋', lpg: '💨' }[t] || '⛽';
  },

  fuelLabel(type) {
    const t = (type || '').toLowerCase();
    return { diesel: 'Diesel', petrol: 'Essence', gasoline: 'Essence', electric: 'Électrique', hybrid: 'Hybride', lpg: 'GPL' }[t] || type;
  },

  acqLabel(type) {
    const t = (type || '').toLowerCase();
    return { purchase: 'Achat', leasing: 'Leasing', lld: 'LLD', loa: 'LOA' }[t] || type;
  },

  profileLabel(p) {
    return { cautious: 'Prudent', aggressive: 'Agressif', economic: 'Économique', normal: 'Normal' }[p] || p;
  },

  violType(t) {
    return { speeding: 'Excès vitesse', parking: 'Stationnement', red_light: 'Feu rouge', phone_use: 'Téléphone', alcohol: 'Alcool', other: 'Autre' }[t] || t;
  },

  claimType(t) {
    return { accident: 'Accident', theft: 'Vol', vandalism: 'Vandalisme', natural_disaster: 'Catastrophe nat.', other: 'Autre' }[t] || t;
  },

  maintType(t) {
    return { preventive: 'Préventif', curative: 'Curatif' }[t] || t;
  },

  roleLabel(r) {
    return { admin: 'Administrateur', fleet_manager: 'Fleet Manager', driver: 'Conducteur' }[r] || r;
  },

  // Score ring SVG
  scoreRing(score, color) {
    const r = 22, circ = 2 * Math.PI * r;
    const offset = circ * (1 - score / 100);
    return `<div class="score-wrap"><svg width="50" height="50" viewBox="0 0 50 50"><circle cx="25" cy="25" r="${r}" fill="none" stroke="var(--surface2)" stroke-width="5"/><circle cx="25" cy="25" r="${r}" fill="none" stroke="${color}" stroke-width="5" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" stroke-linecap="round" transform="rotate(-90 25 25)"/></svg><div class="score-num" style="color:${color}">${score}</div></div>`;
  },

  scoreColor(s) {
    if (s >= 80) return 'var(--accent)';
    if (s >= 60) return 'var(--warn)';
    return 'var(--danger)';
  },

  riskClass(score) {
    if (score > 75) return 'risk-high';
    if (score > 50) return 'risk-med';
    return 'risk-low';
  },

  ctag(str) {
    return `<span class="ctag">${str}</span>`;
  },

  empty(icon, msg) {
    return `<div class="empty"><div class="empty-icon">${icon}</div>${msg}</div>`;
  },

  actionBtn(label, cls, onclick) {
    return `<button class="btn ${cls} btn-sm" onclick="${onclick}">${label}</button>`;
  }
};
