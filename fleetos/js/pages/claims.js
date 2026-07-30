// ══════════════════════════════════════════════════════
// pages/claims.js — connecté à l'API backend
// ══════════════════════════════════════════════════════

Pages.claims = {
  _cache: [],

  async render() {
    try {
      this._cache = await API.get('/claims');
    } catch (e) {
      this._cache = [];
      Toast.warn('Impossible de charger les sinistres : ' + e.message);
    }

    this._renderStats();
    this._renderTable();
  },

  _renderStats() {
    const el = document.getElementById('claims-stats');
    if (!el) return;
    const active    = this._cache.filter(c => ['OPEN', 'IN_PROGRESS'].includes(c.status)).length;
    const estimated = this._cache.reduce((s, c) => s + (c.estimatedCost || 0), 0);
    const settled   = this._cache.reduce((s, c) => s + (c.settledAmount || 0), 0);

    el.innerHTML = `
      <div class="stat-card warn">
        <div class="stat-label">Dossiers actifs</div>
        <div class="stat-value">${active}</div>
        <div class="stat-sub">${this._cache.length} sinistre${this._cache.length > 1 ? 's' : ''} au total</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Coût estimé total</div>
        <div class="stat-value">${H.eur(estimated)}</div>
        <div class="stat-sub">Tous dossiers confondus</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Montant réglé</div>
        <div class="stat-value">${H.eur(settled)}</div>
        <div class="stat-sub">Indemnisations reçues</div>
      </div>`;
  },

  _renderTable() {
    const tbody = document.getElementById('claims-tbody');
    if (!tbody) return;

    tbody.innerHTML = this._cache.length
      ? this._cache.map(c => {
          const veh = c.vehicle;
          const drv = c.driver;

          // Bouton de transition
          let actionBtn = '';
          if (c.status === 'OPEN')        actionBtn = `<button class="btn btn-ghost btn-sm" onclick="Pages.claims.transition('${c.id}','IN_PROGRESS')">▶ Instruire</button>`;
          else if (c.status === 'IN_PROGRESS') actionBtn = `<button class="btn btn-ghost btn-sm" onclick="Pages.claims.openSettle('${c.id}')" style="color:var(--accent)">✓ Régler</button>`;

          const attach = H.attachLink(c.attachmentUrl);

          return `<tr>
            <td class="mono">${H.date(c.claimDate)}</td>
            <td><strong>${veh ? veh.licensePlate : '—'}</strong><div style="font-size:10px;color:var(--muted)">${veh ? veh.brand + ' ' + veh.model : ''}</div></td>
            <td>${drv ? drv.firstName + ' ' + drv.lastName : '<span style="color:var(--muted)">—</span>'}</td>
            <td style="font-size:12px;">${H.claimType(c.type)}</td>
            <td style="font-size:12px;max-width:180px;">${c.description || '<span style="color:var(--muted)">—</span>'}</td>
            <td style="font-size:12px;">${c.insurerName || '<span style="color:var(--muted)">—</span>'}</td>
            <td class="mono" style="font-size:10px;">${c.claimReference || '<span style="color:var(--muted)">—</span>'}</td>
            <td><strong>${c.estimatedCost ? H.eur(c.estimatedCost) : '<span style="color:var(--muted)">—</span>'}</strong></td>
            <td>${H.pill(c.status)}</td>
            <td>${attach}</td>
            <td style="white-space:nowrap;">${actionBtn}</td>
            <td><button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="Pages.claims.confirmDelete('${c.id}')">🗑</button></td>
          </tr>`;
        }).join('')
      : `<tr><td colspan="12">${H.empty('🛡️', 'Aucun sinistre enregistré')}</td></tr>`;
  },

  async transition(id, newStatus) {
    try {
      await API.patch('/claims/' + id, { status: newStatus });
      await this.render();
      const labels = { IN_PROGRESS: 'en cours d\'instruction', SETTLED: 'réglé', CLOSED: 'clôturé' };
      Toast.success(`✅ Sinistre ${labels[newStatus] || 'mis à jour'}`);
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  openSettle(id) {
    const c = this._cache.find(x => x.id === id);
    if (!c) return;
    Modal.open({
      icon: '✓', title: 'Régler le sinistre',
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Référence assureur</label>
            <input class="form-input" id="cs-ref" value="${c.claimReference || ''}"/></div>
          <div class="form-group"><label class="form-label">Montant réglé (€)</label>
            <input class="form-input" id="cs-settled" type="number" step="0.01" value="${c.settledAmount || ''}"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Franchise (€)</label>
            <input class="form-input" id="cs-deduct" type="number" step="0.01" value="${c.deductible || ''}"/></div>
          <div class="form-group"><label class="form-label">Nouveau statut</label>
            <select class="form-input" id="cs-status">
              <option value="SETTLED">Réglé</option>
              <option value="CLOSED">Clôturé</option>
            </select>
          </div>
        </div>`,
      saveLabel: 'Confirmer',
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await API.patch('/claims/' + id, {
            status:        document.getElementById('cs-status').value,
            claimReference: document.getElementById('cs-ref').value.trim() || undefined,
            settledAmount: parseFloat(document.getElementById('cs-settled').value) || undefined,
            deductible:    parseFloat(document.getElementById('cs-deduct').value) || undefined,
          });
          await this.render();
          Modal.close();
          Toast.success('✅ Sinistre réglé');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Confirmer';
        }
      }
    });
  },

  confirmDelete(id) {
    const c = this._cache.find(x => x.id === id);
    Modal.open({
      icon: '🗑', title: 'Supprimer ce sinistre',
      body: `<p style="margin:0;line-height:1.6">Supprimer le sinistre <strong>${c?.type ? H.claimType(c.type) : ''}</strong> du <strong>${c ? H.date(c.claimDate) : ''}</strong> ?<br>
             <span style="color:var(--danger);font-size:13px;">Cette action est irréversible.</span></p>`,
      saveLabel: 'Supprimer',
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Suppression...';
        btn.style.background = 'var(--danger)';
        try {
          await API.delete('/claims/' + id);
          await this.render();
          Modal.close();
          Toast.success('🗑 Sinistre supprimé');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Supprimer';
        }
      }
    });
  },
};
