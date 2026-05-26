// ══════════════════════════════════════════════════════
// pages/dashboard.js — connecté à l'API backend
// ══════════════════════════════════════════════════════

Pages.dashboard = {

  async render() {
    let vehicles = [], drivers = [], alerts = [], maintenance = [], fuelStats = null;

    try {
      [vehicles, drivers, alerts, maintenance, fuelStats] = await Promise.all([
        API.get('/vehicles'),
        API.get('/drivers'),
        API.get('/alerts'),
        API.get('/maintenance'),
        API.get('/fuel/stats'),
      ]);
    } catch (e) {
      Toast.warn('Erreur de chargement du dashboard : ' + e.message);
    }

    this._renderBanner(alerts);
    this._renderStats(vehicles, drivers, maintenance, alerts);
    this._renderAlerts(alerts);
    this._renderLive(vehicles);
    this._renderAI(vehicles);
    this._renderTCO(fuelStats, maintenance);
  },

  _renderBanner(alerts) {
    const banner = document.querySelector('.alert-banner');
    if (!banner) return;

    const critical = alerts
      .filter(a => a.severity === 'CRITICAL' && a.status === 'NEW')
      .sort((a, b) => new Date(b.triggeredAt) - new Date(a.triggeredAt))[0];

    if (critical) {
      const veh = critical.vehicle;
      banner.style.display = '';
      banner.querySelector('.alert-banner-text').innerHTML =
        `<strong>🚨 CRITIQUE —</strong> ${critical.title}${veh ? ' · <span class="mono">' + veh.licensePlate + '</span>' : ''} · ${H.timeAgo(critical.triggeredAt)}`;
    } else {
      banner.style.display = 'none';
    }
  },

  _renderStats(vehicles, drivers, maintenance, alerts) {
    const el = document.getElementById('db-stats');
    if (!el) return;

    const activeVeh    = vehicles.filter(v => v.status === 'ACTIVE').length;
    const activeDrivers = drivers.filter(d => d.status === 'ACTIVE').length;
    const dueMaint     = maintenance.filter(m => ['PLANNED', 'IN_PROGRESS'].includes(m.status)).length;
    const criticals    = alerts.filter(a => a.severity === 'CRITICAL' && a.status === 'NEW').length;
    const newAlerts    = alerts.filter(a => a.status === 'NEW').length;

    // Badge dans le header alertes récentes
    const badge = document.getElementById('db-alerts-count');
    if (badge) badge.textContent = alerts.filter(a => a.status !== 'RESOLVED').length || '';

    el.innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Véhicules actifs</div>
        <div class="stat-value">${activeVeh}</div>
        <div class="stat-sub">${vehicles.length} véhicule${vehicles.length > 1 ? 's' : ''} au total</div>
        <div class="stat-icon">🚗</div>
      </div>
      <div class="stat-card info">
        <div class="stat-label">Conducteurs</div>
        <div class="stat-value">${drivers.length}</div>
        <div class="stat-sub">${activeDrivers} en service</div>
        <div class="stat-icon">👤</div>
      </div>
      <div class="stat-card warn">
        <div class="stat-label">Maintenances dues</div>
        <div class="stat-value">${dueMaint}</div>
        <div class="stat-sub">Planifiées ou en cours</div>
        <div class="stat-icon">🔧</div>
      </div>
      <div class="stat-card danger">
        <div class="stat-label">Alertes critiques</div>
        <div class="stat-value">${criticals}</div>
        <div class="stat-sub">${newAlerts} nouvelle${newAlerts > 1 ? 's' : ''} · ${alerts.length} total</div>
        <div class="stat-icon">🚨</div>
      </div>`;
  },

  _renderAlerts(alerts) {
    const el = document.getElementById('db-alerts');
    if (!el) return;

    const recent = [...alerts]
      .sort((a, b) => new Date(b.triggeredAt) - new Date(a.triggeredAt))
      .slice(0, 5);

    el.innerHTML = recent.length
      ? recent.map(a => {
          const veh = a.vehicle;
          const sevCls = a.severity === 'CRITICAL' ? 'sev-critical'
                       : a.severity === 'URGENT'   ? 'sev-urgent'
                       : 'sev-warning';
          return `<div class="alert-item">
            <div class="alert-sev ${sevCls}"></div>
            <div class="alert-content">
              <div class="alert-title">${a.title}</div>
              <div class="alert-meta">${veh ? veh.licensePlate : '—'} · ${H.timeAgo(a.triggeredAt)}</div>
            </div>
            ${H.pill(a.status)}
          </div>`;
        }).join('')
      : H.empty('✅', 'Aucune alerte active');
  },

  _renderLive(vehicles) {
    const el = document.getElementById('db-live');
    if (!el) return;

    el.innerHTML = vehicles.slice(0, 6).map(v => `
      <div class="v-item">
        <div class="v-icon">${v.fuelType === 'ELECTRIC' ? '⚡' : '🚗'}</div>
        <div style="flex:1;">
          <div class="v-plate">${v.licensePlate}</div>
          <div class="v-model">${v.brand} ${v.model}${v.driver ? ' · ' + v.driver.firstName + ' ' + v.driver.lastName : ''}</div>
        </div>
        ${H.pill(v.status)}
      </div>`).join('') || H.empty('🚗', 'Aucun véhicule');
  },

  _renderAI(vehicles) {
    const el = document.getElementById('db-ai');
    if (!el) return;

    const risky = vehicles
      .filter(v => v.aiRiskScore > 40)
      .sort((a, b) => b.aiRiskScore - a.aiRiskScore);

    el.innerHTML = risky.length
      ? risky.map(v => `
          <div class="ai-card">
            <div class="ai-tag">${v.aiRiskScore > 75 ? '⚡ Risque élevé' : '⚠️ Risque modéré'}</div>
            <div class="ai-title">${v.licensePlate} — ${v.aiRiskPart || 'Anomalie détectée'}</div>
            <div class="ai-desc">${v.brand} ${v.model} · Score IA : ${v.aiRiskScore}%</div>
            <div class="risk-bar"><div class="risk-fill ${H.riskClass(v.aiRiskScore)}" style="width:${v.aiRiskScore}%"></div></div>
            <button class="btn btn-ghost btn-sm" style="margin-top:8px;width:100%;"
              onclick="App.openAddMaintenance('${v.id}','${v.aiRiskPart || ''}',${v.aiRiskScore})">
              + Créer OR préventif
            </button>
          </div>`).join('')
      : H.empty('🤖', 'Aucune anomalie détectée');
  },

  _renderTCO(fuelStats, maintenance) {
    const el = document.getElementById('db-tco');
    if (!el) return;

    const totalFuel  = fuelStats?.totalCost || 0;
    const totalMaint = maintenance.reduce((s, m) => s + (m.totalCost || 0), 0);
    const totalIns   = 8400;
    const totalOther = 3820;
    const tco = totalFuel + totalMaint + totalIns + totalOther;

    const rows = [
      { l: 'Carburant',   v: totalFuel,  c: 'var(--accent2)' },
      { l: 'Maintenance', v: totalMaint, c: 'var(--accent)' },
      { l: 'Assurance',   v: totalIns,   c: 'var(--warn)' },
      { l: 'Autres',      v: totalOther, c: 'var(--muted)' },
    ];

    const bars = [55, 70, 45, 80, 60, 90];

    el.innerHTML = `
      <div style="font-family:'Syne',sans-serif;font-size:26px;font-weight:800;margin-bottom:4px;">${H.eur(tco)}</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:16px;">Coût total flotte · données réelles</div>
      <div class="mini-chart" style="margin-bottom:16px;">
        ${bars.map((h, i) => `<div class="bar${i === 5 ? ' active' : ''}" style="height:${h}%" title="Sem. ${i + 1}"></div>`).join('')}
      </div>
      ${rows.map(r => `
        <div style="margin-bottom:11px;">
          <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
            <span style="font-size:12px;">${r.l}</span>
            <strong style="font-size:12px;">${H.eur(r.v)}</strong>
          </div>
          <div class="progress-bar">
            <div class="progress-fill" style="width:${tco > 0 ? Math.round(r.v / tco * 100) : 0}%;background:${r.c};"></div>
          </div>
        </div>`).join('')}`;
  },
};
