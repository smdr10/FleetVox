// ══════════════════════════════════════════════════════
// pages/alerts.js — connecté à l'API backend
// ══════════════════════════════════════════════════════

Pages.alerts = {
  _cache: [],

  async render() {
    try {
      this._cache = await API.get('/alerts');
    } catch (e) {
      this._cache = [];
      Toast.warn('Impossible de charger les alertes : ' + e.message);
    }

    const active = this._cache.filter(a => a.status !== 'RESOLVED').length;
    const nbEl   = document.getElementById('nb-alerts');
    const notifEl = document.getElementById('nb-notif');
    if (nbEl)    nbEl.textContent   = active || '';
    if (notifEl) notifEl.textContent = active || '';

    this._renderStats();
    this._renderTable();
  },

  _renderStats() {
    const el = document.getElementById('alerts-stats');
    if (!el) return;
    const critical  = this._cache.filter(a => a.severity === 'CRITICAL').length;
    const active    = this._cache.filter(a => a.status !== 'RESOLVED').length;
    const resolved  = this._cache.filter(a => a.status === 'RESOLVED').length;

    el.innerHTML = `
      <div class="stat-card" style="border-color:rgba(255,59,48,0.3);">
        <div class="stat-label">Critiques</div>
        <div class="stat-value" style="color:var(--danger)">${critical}</div>
        <div class="stat-sub">Nécessitent une action immédiate</div>
      </div>
      <div class="stat-card warn">
        <div class="stat-label">Actives</div>
        <div class="stat-value">${active}</div>
        <div class="stat-sub">${this._cache.length} alerte${this._cache.length > 1 ? 's' : ''} au total</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Résolues</div>
        <div class="stat-value">${resolved}</div>
        <div class="stat-sub">Traitées avec succès</div>
      </div>`;
  },

  _renderTable() {
    const tbody = document.getElementById('alerts-tbody');
    if (!tbody) return;

    tbody.innerHTML = this._cache.length
      ? this._cache.map(a => {
          const veh = a.vehicle;
          const drv = a.driver;

          let actionBtns = '';
          if (a.status === 'NEW')
            actionBtns = `<button class="btn btn-ghost btn-sm" onclick="Pages.alerts.markRead('${a.id}')">👁 Lu</button>`;
          if (a.status !== 'RESOLVED')
            actionBtns += ` <button class="btn btn-ghost btn-sm" style="color:var(--accent)" onclick="Pages.alerts.resolve('${a.id}')">✓ Résoudre</button>`;

          return `<tr>
            <td>${H.sevPill(a.severity)}</td>
            <td style="font-size:11px;"><code>${a.type}</code></td>
            <td style="font-weight:600;font-size:13px;">${a.title}</td>
            <td style="font-size:12px;color:var(--muted);max-width:200px;">${a.description || '—'}</td>
            <td><strong>${veh ? veh.licensePlate : '—'}</strong><div style="font-size:10px;color:var(--muted)">${veh ? veh.brand + ' ' + veh.model : ''}</div></td>
            <td>${drv ? drv.firstName + ' ' + drv.lastName : '<span style="color:var(--muted)">—</span>'}</td>
            <td class="mono" style="font-size:11px;">${H.datetime(a.triggeredAt)}</td>
            <td>${H.pill(a.status)}</td>
            <td style="white-space:nowrap;">${actionBtns}</td>
            <td><button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="Pages.alerts.confirmDelete('${a.id}')">🗑</button></td>
          </tr>`;
        }).join('')
      : `<tr><td colspan="10">${H.empty('✅', 'Aucune alerte active')}</td></tr>`;
  },

  async markRead(id) {
    try {
      await API.patch('/alerts/' + id, { status: 'READ' });
      await this.render();
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  async resolve(id) {
    try {
      await API.patch('/alerts/' + id, { status: 'RESOLVED' });
      await this.render();
      Toast.success('✅ Alerte résolue');
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  confirmDelete(id) {
    const a = this._cache.find(x => x.id === id);
    Modal.open({
      icon: '🗑', title: 'Supprimer cette alerte',
      body: `<p style="margin:0;line-height:1.6">Supprimer <strong>${a?.title || 'cette alerte'}</strong> ?<br>
             <span style="color:var(--danger);font-size:13px;">Cette action est irréversible.</span></p>`,
      saveLabel: 'Supprimer',
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Suppression...';
        btn.style.background = 'var(--danger)';
        try {
          await API.delete('/alerts/' + id);
          await this.render();
          Modal.close();
          Toast.success('🗑 Alerte supprimée');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Supprimer';
        }
      }
    });
  },
};
