// ══════════════════════════════════════════════════════
// pages/dashboard.js
// ══════════════════════════════════════════════════════

Pages.dashboard = {
  render() {
    const vehicles  = DB.get('vehicles');
    const drivers   = DB.get('drivers');
    const alerts    = DB.get('alerts');
    const maint     = DB.get('maintenance');
    const fuel      = DB.get('fuel');

    const active    = vehicles.filter(v => v.status === 'active').length;
    const criticals = alerts.filter(a => a.severity === 'critical' && a.status === 'new').length;
    const dueMaint  = maint.filter(m => ['planned','in_progress'].includes(m.status)).length;

    // Stats
    document.getElementById('db-stats').innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Véhicules actifs</div>
        <div class="stat-value">${active}</div>
        <div class="stat-sub trend-up">↑ 2 ce mois · ${vehicles.length} total</div>
        <div class="stat-icon">🚗</div>
      </div>
      <div class="stat-card info">
        <div class="stat-label">Conducteurs</div>
        <div class="stat-value">${drivers.length}</div>
        <div class="stat-sub">${drivers.filter(d=>d.status==='active').length} en service</div>
        <div class="stat-icon">👤</div>
      </div>
      <div class="stat-card warn">
        <div class="stat-label">Maintenances dues</div>
        <div class="stat-value">${dueMaint}</div>
        <div class="stat-sub trend-down">Urgent cette semaine</div>
        <div class="stat-icon">🔧</div>
      </div>
      <div class="stat-card danger">
        <div class="stat-label">Alertes critiques</div>
        <div class="stat-value">${criticals}</div>
        <div class="stat-sub">${alerts.length} total · ${alerts.filter(a=>a.status==='new').length} nouvelles</div>
        <div class="stat-icon">🚨</div>
      </div>
    `;

    // Alerts list
    document.getElementById('db-alerts').innerHTML = alerts.slice(0,5).map(a => {
      const v = DB.find('vehicles', a.vehicleId) || {};
      const sevCls = a.severity === 'critical' ? 'sev-critical' : a.severity === 'urgent' ? 'sev-urgent' : 'sev-warning';
      return `<div class="alert-item">
        <div class="alert-sev ${sevCls}"></div>
        <div class="alert-content">
          <div class="alert-title">${a.title}</div>
          <div class="alert-meta">${v.licensePlate || '—'} · ${H.timeAgo(a.triggeredAt)}</div>
        </div>
        ${H.pill(a.status)}
      </div>`;
    }).join('') || H.empty('✅','Aucune alerte active');

    // AI predictions
    const risky = vehicles.filter(v => v.aiRiskScore > 40).sort((a,b) => b.aiRiskScore - a.aiRiskScore);
    document.getElementById('db-ai').innerHTML = risky.map(v => `
      <div class="ai-card">
        <div class="ai-tag">⚡ ${v.aiRiskScore > 75 ? 'Risque élevé' : 'Risque modéré'}</div>
        <div class="ai-title">${v.licensePlate} — ${v.aiRiskPart || 'Anomalie détectée'}</div>
        <div class="ai-desc">${v.brand} ${v.model} · Score IA : ${v.aiRiskScore}%</div>
        <div class="risk-bar"><div class="risk-fill ${H.riskClass(v.aiRiskScore)}" style="width:${v.aiRiskScore}%"></div></div>
      </div>
    `).join('') || H.empty('🤖','Aucune anomalie détectée');

    // TCO
    const totalFuel = fuel.reduce((s,f) => s + f.totalCost, 0);
    const totalMaint = DB.get('maintenance').reduce((s,m) => s + m.totalCost, 0);
    const totalIns = 8400;
    const totalOther = 3820;
    const tco = totalFuel + totalMaint + totalIns + totalOther;
    const bars = [55,70,45,80,60,90];
    document.getElementById('db-tco').innerHTML = `
      <div style="font-family:'Syne',sans-serif;font-size:26px;font-weight:800;margin-bottom:4px;">${H.eur(tco)}</div>
      <div style="font-size:12px;color:var(--muted);margin-bottom:16px;">Coût total ce mois · <span class="trend-down">↑ 4,2% vs mois dernier</span></div>
      <div class="mini-chart" style="margin-bottom:16px;">
        ${bars.map((h,i) => `<div class="bar${i===5?' active':''}" style="height:${h}%" title="Sem. ${i+1}"></div>`).join('')}
      </div>
      ${[
        {l:'Carburant', v:totalFuel, p:Math.round(totalFuel/tco*100), c:'var(--accent2)'},
        {l:'Maintenance', v:totalMaint, p:Math.round(totalMaint/tco*100), c:'var(--accent)'},
        {l:'Assurance', v:totalIns, p:Math.round(totalIns/tco*100), c:'var(--warn)'},
        {l:'Autres', v:totalOther, p:Math.round(totalOther/tco*100), c:'var(--muted)'}
      ].map(r => `
        <div style="margin-bottom:11px;">
          <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
            <span style="font-size:12px;">${r.l}</span>
            <strong style="font-size:12px;">${H.eur(r.v)}</strong>
          </div>
          <div class="progress-bar"><div class="progress-fill" style="width:${r.p}%;background:${r.c};"></div></div>
        </div>`).join('')}
    `;

    // Live vehicles summary
    const speed = ['82 km/h','0 km/h','67 km/h','—','—'];
    document.getElementById('db-live').innerHTML = vehicles.map((v,i) => `
      <div class="v-item">
        <div class="v-icon">${v.fuelType === 'electric' ? '⚡' : '🚚'}</div>
        <div style="flex:1;">
          <div class="v-plate">${v.licensePlate}</div>
          <div class="v-model">${v.brand} ${v.model} · ${speed[i]||'—'}</div>
        </div>
        ${H.pill(v.status)}
      </div>
    `).join('');
  }
};
