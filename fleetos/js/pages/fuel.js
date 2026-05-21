// ══════════════════════════════════════════════════════
// pages/fuel.js — connecté à l'API backend
// ══════════════════════════════════════════════════════

Pages.fuel = {
  _cache: [],
  _stats: null,

  async render() {
    try {
      [this._cache, this._stats] = await Promise.all([
        API.get('/fuel'),
        API.get('/fuel/stats'),
      ]);
    } catch (e) {
      this._cache = [];
      this._stats = null;
      Toast.warn('Impossible de charger le carburant : ' + e.message);
    }

    this._renderStats();
    this._renderTable();
  },

  _renderStats() {
    const s = this._stats;
    const el = document.getElementById('fuel-stats');
    if (!el) return;
    if (!s) { el.innerHTML = ''; return; }

    const avgConsump = s.byVehicle.length
      ? (s.byVehicle.filter(v => v.avgConsumption).reduce((acc, v) => acc + (v.avgConsumption || 0), 0) /
         s.byVehicle.filter(v => v.avgConsumption).length).toFixed(1)
      : '—';

    el.innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Dépenses totales</div>
        <div class="stat-value">${H.eur(s.totalCost)}</div>
        <div class="stat-sub">${this._cache.length} plein${this._cache.length > 1 ? 's' : ''} enregistré${this._cache.length > 1 ? 's' : ''}</div>
      </div>
      <div class="stat-card warn">
        <div class="stat-label">Anomalies détectées</div>
        <div class="stat-value">${s.anomalyCount}</div>
        <div class="stat-sub">Sur-consommation IA</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Conso. moyenne flotte</div>
        <div class="stat-value">${avgConsump !== '—' ? avgConsump + ' L' : '—'}</div>
        <div class="stat-sub">litres / 100 km</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Prix moyen / litre</div>
        <div class="stat-value">${s.avgPricePerLiter ? s.avgPricePerLiter.toFixed(3) + ' €' : '—'}</div>
        <div class="stat-sub">${s.totalLiters.toFixed(0)} L consommés</div>
      </div>`;
  },

  _renderTable() {
    const tbody = document.getElementById('fuel-tbody');
    if (!tbody) return;

    tbody.innerHTML = this._cache.length
      ? this._cache.map(f => {
          const veh = f.vehicle;
          const drv = f.driver;
          const anomaly = f.isAnomaly
            ? `<span class="pill pill-red" title="${f.anomalyReason || ''}">⚠️ Anomalie ${f.anomalyScore ? f.anomalyScore + '%' : ''}</span>`
            : '<span class="pill pill-green">Normal</span>';
          return `<tr>
            <td class="mono" style="font-size:11px;">${H.datetime(f.fueledAt)}</td>
            <td><strong>${veh ? veh.licensePlate : '—'}</strong><div style="font-size:10px;color:var(--muted)">${veh ? veh.brand + ' ' + veh.model : ''}</div></td>
            <td>${drv ? drv.firstName + ' ' + drv.lastName : '<span style="color:var(--muted)">—</span>'}</td>
            <td style="font-size:12px;">${f.stationName || '<span style="color:var(--muted)">—</span>'}</td>
            <td class="mono">${f.quantityLiters.toFixed(1)} L</td>
            <td class="mono">${f.pricePerLiter.toFixed(3)} €</td>
            <td><strong>${H.eur(f.totalCost)}</strong></td>
            <td class="mono">${H.km(f.mileageAtFuel)}</td>
            <td>${anomaly}</td>
            <td style="white-space:nowrap;">
              <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="Pages.fuel.confirmDelete('${f.id}')">🗑</button>
            </td>
          </tr>`;
        }).join('')
      : `<tr><td colspan="10">${H.empty('⛽', 'Aucun plein enregistré')}</td></tr>`;
  },

  // Bloc consommation par véhicule (affiché sous le tableau si présent)
  _renderConsumptionCards() {
    const el = document.getElementById('fuel-consumption');
    if (!el || !this._stats) return;
    const vehicles = this._stats.byVehicle.filter(v => v.avgConsumption !== null);
    if (!vehicles.length) { el.innerHTML = ''; return; }

    el.innerHTML = vehicles.map(v => `
      <div class="card" style="padding:14px 18px;display:flex;align-items:center;gap:14px;">
        <div style="flex:1;">
          <div style="font-weight:600;font-size:13px;">${v.licensePlate} <span style="font-size:11px;color:var(--muted);font-weight:400;">${v.brand} ${v.model}</span></div>
          <div style="font-size:11px;color:var(--muted);margin-top:2px;">${v.fillCount} plein${v.fillCount > 1 ? 's' : ''} · ${H.eur(v.totalCost)}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:20px;font-weight:700;color:${v.avgConsumption > 12 ? 'var(--danger)' : v.avgConsumption > 8 ? 'var(--warn)' : 'var(--accent)'}">
            ${v.avgConsumption} L
          </div>
          <div style="font-size:10px;color:var(--muted);">/ 100 km</div>
        </div>
      </div>`).join('');
  },

  confirmDelete(id) {
    Modal.open({
      icon: '🗑', title: 'Supprimer ce plein',
      body: `<p style="margin:0;line-height:1.6">Voulez-vous supprimer cet enregistrement de carburant ?<br>
             <span style="color:var(--danger);font-size:13px;">Cette action est irréversible.</span></p>`,
      saveLabel: 'Supprimer',
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Suppression...';
        btn.style.background = 'var(--danger)';
        try {
          await API.delete('/fuel/' + id);
          await this.render();
          Modal.close();
          Toast.success('🗑 Plein supprimé');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Supprimer';
        }
      }
    });
  },
};
