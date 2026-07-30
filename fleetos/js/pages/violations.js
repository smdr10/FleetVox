// ══════════════════════════════════════════════════════
// pages/violations.js — connecté à l'API backend
// ══════════════════════════════════════════════════════

Pages.violations = {
  _cache: [],

  async render() {
    try {
      this._cache = await API.get('/violations');
    } catch (e) {
      this._cache = [];
      Toast.warn('Impossible de charger les infractions : ' + e.message);
    }

    const pending = this._cache.filter(v => v.status === 'PENDING');
    const nbEl = document.getElementById('nb-violations');
    if (nbEl) nbEl.textContent = pending.length;

    this._renderStats();
    this._renderTable();
  },

  _renderStats() {
    const el = document.getElementById('vio-stats');
    if (!el) return;
    const total      = this._cache.reduce((s, v) => s + (v.amount || 0), 0);
    const pending    = this._cache.filter(v => v.status === 'PENDING').length;
    const pointsLost = this._cache.reduce((s, v) => s + (v.pointsLost || 0), 0);

    el.innerHTML = `
      <div class="stat-card warn">
        <div class="stat-label">Amendes en attente</div>
        <div class="stat-value">${pending}</div>
        <div class="stat-sub">${this._cache.length} infraction${this._cache.length > 1 ? 's' : ''} au total</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Montant total</div>
        <div class="stat-value">${H.eur(total)}</div>
        <div class="stat-sub">Toutes infractions confondues</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Points perdus</div>
        <div class="stat-value" style="color:var(--danger)">${pointsLost} pts</div>
        <div class="stat-sub">Sur l'ensemble des conducteurs</div>
      </div>`;
  },

  _renderTable() {
    const tbody = document.getElementById('vio-tbody');
    if (!tbody) return;

    tbody.innerHTML = this._cache.length
      ? this._cache.map(v => {
          const veh = v.vehicle;
          const drv = v.driver;
          const actionBtn = v.status === 'PENDING'
            ? `<button class="btn btn-ghost btn-sm" onclick="Pages.violations.markPaid('${v.id}')">✓ Payée</button>`
            : '';
          const attach = H.attachLink(v.attachmentUrl);

          return `<tr>
            <td class="mono">${H.date(v.violationDate)}</td>
            <td><strong>${veh ? veh.licensePlate : '—'}</strong><div style="font-size:10px;color:var(--muted)">${veh ? veh.brand + ' ' + veh.model : ''}</div></td>
            <td>${drv ? drv.firstName + ' ' + drv.lastName : '<span style="color:var(--muted)">—</span>'}</td>
            <td style="font-size:12px;">${H.violType(v.type)}</td>
            <td style="font-size:12px;max-width:200px;">${v.description || '<span style="color:var(--muted)">—</span>'}</td>
            <td style="font-size:11px;color:var(--muted);">${v.location || '—'}</td>
            <td><strong>${H.eur(v.amount)}</strong></td>
            <td style="color:var(--danger);font-weight:600;">${v.pointsLost ? '-' + v.pointsLost + ' pts' : '—'}</td>
            <td style="color:var(--danger);font-size:12px;">${v.drivingScoreImpact ? v.drivingScoreImpact : '—'}</td>
            <td>${H.pill(v.status)}</td>
            <td>${attach}</td>
            <td style="white-space:nowrap;">${actionBtn}</td>
            <td><button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="Pages.violations.confirmDelete('${v.id}')">🗑</button></td>
          </tr>`;
        }).join('')
      : `<tr><td colspan="13">${H.empty('⚠️', 'Aucune infraction enregistrée')}</td></tr>`;
  },

  async markPaid(id) {
    try {
      await API.patch('/violations/' + id, { status: 'PAID', paidBy: 'company' });
      await this.render();
      Toast.success('✅ Infraction marquée comme payée');
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  confirmDelete(id) {
    const v = this._cache.find(x => x.id === id);
    Modal.open({
      icon: '🗑', title: 'Supprimer cette infraction',
      body: `<p style="margin:0;line-height:1.6">Supprimer <strong>${v?.type ? H.violType(v.type) : 'cette infraction'}</strong> ?<br>
             <span style="color:var(--danger);font-size:13px;">Cette action est irréversible.</span></p>`,
      saveLabel: 'Supprimer',
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Suppression...';
        btn.style.background = 'var(--danger)';
        try {
          await API.delete('/violations/' + id);
          await this.render();
          Modal.close();
          Toast.success('🗑 Infraction supprimée');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Supprimer';
        }
      }
    });
  },
};
