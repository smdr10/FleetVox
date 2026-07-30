// ══════════════════════════════════════════════════════
// router.js — SPA navigation
// ══════════════════════════════════════════════════════

const Router = {
  current: 'dashboard',
  pages: {},
  titles: {
    dashboard: 'Tableau de bord',
    vehicles: 'Véhicules',
    drivers: 'Conducteurs',
    geo: 'Géolocalisation',
    startstop: 'Start & Stop — Partenaire',
    fuel: 'Carburant',
    calendar: 'Calendrier',
    maintenance: 'Maintenance & Entretiens',
    violations: 'Infractions',
    claims: 'Sinistres',
    alerts: 'Alertes',
    contracts: 'Contrats & Documents',
    billing: 'Facturation & TCO',
    reporting: 'Reporting & IA',
    rse: 'RSE & Transition énergétique',
    notifications: 'Notifications',
    settings: 'Paramètres société',
    admin: 'Administration — Super Admin',
    'driver-dashboard': 'Mon tableau de bord',
  },
  addBtns: {
    dashboard: { label: '+ Nouveau véhicule', action: 'App.openAddVehicle()' },
    vehicles: { label: '+ Ajouter véhicule', action: 'App.openAddVehicle()' },
    drivers: { label: '+ Ajouter conducteur', action: 'App.openAddDriver()' },
    fuel: { label: '+ Ajouter plein', action: 'App.openAddFuel()' },
    maintenance: { label: '+ Ordre de réparation', action: 'App.openAddMaintenance()' },
    violations: { label: '+ Ajouter infraction', action: 'App.openAddViolation()' },
    claims: { label: '+ Déclarer sinistre', action: 'App.openAddClaim()' },
    calendar: { label: '+ Réservation', action: 'App.openAddEvent()' },
    billing: { label: '+ Générer facture', action: 'Pages.billing.openGenerate()' },
  },

  go(page) {
    this.current = page;
    // Hide all pages
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const pg = document.getElementById('pg-' + page);
    if (pg) pg.classList.add('active');
    // Update nav
    document.querySelectorAll('.nav-item[data-page]').forEach(n => n.classList.remove('active'));
    const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
    if (navEl) navEl.classList.add('active');
    // Update topbar
    document.getElementById('pageTitle').textContent = this.titles[page] || page;
    const addBtn = document.getElementById('addBtn');
    const cfg = this.addBtns[page];
    if (cfg) {
      addBtn.style.display = '';
      addBtn.textContent = cfg.label;
      addBtn.onclick = () => eval(cfg.action);
    } else {
      addBtn.style.display = 'none';
    }
    // Render page (render() peut être async)
    if (Pages[page]) Promise.resolve(Pages[page].render()).catch(e => console.error('render error:', e));
  }
};

// ══════════════════════════════════════════════════════
// toast.js — Notification toasts
// ══════════════════════════════════════════════════════

const Toast = {
  show(msg, type = 'info', duration = 4000) {
    const container = document.getElementById('toastContainer');
    const t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.innerHTML = `<span>${msg}</span><button onclick="this.parentElement.remove()" style="background:none;border:none;color:inherit;cursor:pointer;margin-left:auto;opacity:0.6;font-size:16px;">×</button>`;
    container.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 400); }, duration);
  },
  success(msg) { this.show(msg, 'success'); },
  error(msg) { this.show(msg, 'error'); },
  warn(msg) { this.show(msg, 'warn'); },
  critical(msg) { this.show(msg, 'critical', 6000); },
  info(msg) { this.show(msg, 'info'); }
};

// ══════════════════════════════════════════════════════
// modal.js — Generic modal system
// ══════════════════════════════════════════════════════

const Modal = {
  _action: null,

  open({ icon = '📋', title, body, onSave, saveLabel = 'Enregistrer', wide = false }) {
    document.getElementById('modalIcon').textContent = icon;
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = body;
    // Toujours restaurer le footer par défaut — openDetail() l'écrase avec innerHTML
    document.getElementById('modalFooter').innerHTML =
      '<button class="btn btn-ghost btn-sm" onclick="Modal.close()">Annuler</button>' +
      '<button class="btn btn-primary btn-sm" id="modalSaveBtn" onclick="Modal.save()">Enregistrer</button>';
    document.getElementById('modalSaveBtn').textContent = saveLabel;
    document.getElementById('modalSaveBtn').style.display = onSave ? '' : 'none';
    document.getElementById('modal').style.maxWidth = wide ? '680px' : '520px';
    this._action = onSave;
    document.getElementById('modalOverlay').classList.add('open');
  },

  close() {
    document.getElementById('modalOverlay').classList.remove('open');
    this._action = null;
  },

  save() {
    if (this._action) this._action();
  },

  setBody(html) {
    document.getElementById('modalBody').innerHTML = html;
  },

  maybeClose(e) {
    if (e.target === document.getElementById('modalOverlay')) this.close();
  }
};
