// ══════════════════════════════════════════════════════
// pages/drivers.js
// ══════════════════════════════════════════════════════
Pages.drivers = {
  render() {
    const drivers = DB.get('drivers');
    const vehicles = DB.get('vehicles');
    document.getElementById('drivers-tbody').innerHTML = drivers.map(d => {
      const veh = vehicles.find(v => v.id === d.assignedVehicleId);
      const plate = veh ? `<span class="mono">${veh.licensePlate}</span>` : '<span style="color:var(--muted)">—</span>';
      const expDiff = (new Date(d.licenseExpiresAt) - new Date()) / (86400000);
      const licBadge = expDiff < 0 ? H.pill('archived') : expDiff < 90 ? `<span class="pill pill-warn">Dans ${Math.round(expDiff)}j</span>` : `<span style="font-size:12px;">${H.date(d.licenseExpiresAt)}</span>`;
      const habs = [d.hasAdr && 'ADR', d.hasFimo && 'FIMO', d.hasFcos && 'FCOS'].filter(Boolean).join(' · ') || '—';
      return `<tr>
        <td>
          <div style="font-weight:600;">${d.firstName} ${d.lastName}</div>
          <div style="font-size:11px;color:var(--muted);">${d.email}</div>
        </td>
        <td>${plate}</td>
        <td class="mono">${d.licenseCategory}</td>
        <td>${licBadge}</td>
        <td>${d.licensePoints} pts</td>
        <td style="font-size:11px;">${habs}</td>
        <td>
          <div style="display:flex;align-items:center;gap:8px;">
            ${H.scoreRing(d.drivingScore, H.scoreColor(d.drivingScore))}
            <span style="font-size:12px;color:var(--muted);">${H.profileLabel(d.drivingProfile)}</span>
          </div>
        </td>
        <td>${H.pill(d.status)}</td>
        <td><button class="btn btn-ghost btn-sm" onclick="Pages.drivers.openEdit('${d.id}')">✏️ Modifier</button></td>
      </tr>`;
    }).join('') || `<tr><td colspan="9">${H.empty('👤','Aucun conducteur enregistré')}</td></tr>`;
  },

  openEdit(id) {
    const drivers = DB.get('drivers');
    const d = drivers.find(x => x.id === id);
    if (!d) return;
    const vehicles = DB.get('vehicles');
    Modal.open({
      icon: '✏️', title: `Modifier — ${d.firstName} ${d.lastName}`,
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Prénom</label><input class="form-input" id="ed-first" value="${d.firstName}"/></div>
          <div class="form-group"><label class="form-label">Nom</label><input class="form-input" id="ed-last" value="${d.lastName}"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Email</label><input class="form-input" id="ed-email" type="email" value="${d.email || ''}"/></div>
          <div class="form-group"><label class="form-label">Téléphone</label><input class="form-input" id="ed-phone" value="${d.phone || ''}"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Expiration permis</label><input class="form-input" id="ed-licexp" type="date" value="${d.licenseExpiresAt || ''}"/></div>
          <div class="form-group"><label class="form-label">Points permis</label><input class="form-input" id="ed-pts" type="number" min="0" max="12" value="${d.licensePoints || 12}"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Score conduite (0–100)</label><input class="form-input" id="ed-score" type="number" min="0" max="100" value="${d.drivingScore || 70}"/></div>
          <div class="form-group"><label class="form-label">Statut</label>
            <select class="form-input" id="ed-status">
              <option value="active" ${d.status==='active'?'selected':''}>Actif</option>
              <option value="inactive" ${d.status==='inactive'?'selected':''}>Inactif</option>
              <option value="suspended" ${d.status==='suspended'?'selected':''}>Suspendu</option>
            </select>
          </div>
        </div>
        <div class="form-group"><label class="form-label">Véhicule assigné</label>
          <select class="form-input" id="ed-veh">
            <option value="">— Aucun —</option>
            ${vehicles.filter(v=>v.status!=='archived').map(v => `<option value="${v.id}" ${d.assignedVehicleId===v.id?'selected':''}>${v.licensePlate} — ${v.brand} ${v.model}</option>`).join('')}
          </select>
        </div>`,
      onSave: () => {
        DB.update('drivers', id, {
          firstName: document.getElementById('ed-first').value.trim() || d.firstName,
          lastName: (document.getElementById('ed-last').value.trim() || d.lastName).toUpperCase(),
          email: document.getElementById('ed-email').value.trim() || d.email,
          phone: document.getElementById('ed-phone').value.trim() || d.phone,
          licenseExpiresAt: document.getElementById('ed-licexp').value || d.licenseExpiresAt,
          licensePoints: parseInt(document.getElementById('ed-pts').value) || d.licensePoints,
          drivingScore: parseInt(document.getElementById('ed-score').value) || d.drivingScore,
          status: document.getElementById('ed-status').value,
          assignedVehicleId: document.getElementById('ed-veh').value || null,
        });
        this.render();
        Modal.close();
        Toast.success('✅ Conducteur mis à jour');
      }
    });
  }
};

// ══════════════════════════════════════════════════════
// pages/fuel.js
// ══════════════════════════════════════════════════════
Pages.fuel = {
  render() {
    const fuel = DB.get('fuel');
    const total = fuel.reduce((s,f) => s + f.totalCost, 0);
    const anomalies = fuel.filter(f => f.isAnomaly);

    document.getElementById('fuel-stats').innerHTML = `
      <div class="stat-card"><div class="stat-label">Dépenses totales</div><div class="stat-value">${H.eur(total)}</div><div class="stat-sub">Ce mois · ${fuel.length} pleins</div></div>
      <div class="stat-card warn"><div class="stat-label">Anomalies IA</div><div class="stat-value">${anomalies.length}</div><div class="stat-sub">Sur-consommation détectée</div></div>
      <div class="stat-card"><div class="stat-label">Prix moyen</div><div class="stat-value">1,84€</div><div class="stat-sub">par litre · Diesel</div></div>
    `;

    document.getElementById('fuel-tbody').innerHTML = fuel.map(f => {
      const v = DB.find('vehicles', f.vehicleId) || {};
      const d = f.driverId ? DB.find('drivers', f.driverId) : null;
      return `<tr>
        <td class="mono">${H.datetime(f.fueledAt)}</td>
        <td><strong>${v.licensePlate || '—'}</strong></td>
        <td>${d ? `${d.firstName} ${d.lastName}` : '—'}</td>
        <td>${f.stationName || '—'}</td>
        <td>${f.quantityLiters} L</td>
        <td>${(f.pricePerLiter || 0).toFixed(3)} €</td>
        <td><strong>${H.eur(f.totalCost)}</strong></td>
        <td class="mono">${H.km(f.mileageAtFuel)}</td>
        <td>${f.isAnomaly
          ? `<span class="pill pill-red" title="${f.anomalyReason}">⚠️ Anomalie ${f.anomalyScore}%</span>`
          : '<span class="pill pill-green">Normal</span>'}</td>
      </tr>`;
    }).join('') || `<tr><td colspan="9">${H.empty('⛽','Aucun plein enregistré')}</td></tr>`;
  }
};

// ══════════════════════════════════════════════════════
// pages/maintenance.js
// ══════════════════════════════════════════════════════
Pages.maintenance = {
  render() {
    const maint = DB.get('maintenance');
    const pending = maint.filter(m => m.status !== 'done' && m.status !== 'cancelled');
    document.getElementById('nb-maint').textContent = pending.length;

    document.getElementById('maint-tbody').innerHTML = maint.map(m => {
      const v = DB.find('vehicles', m.vehicleId) || {};
      return `<tr>
        <td><strong>${v.licensePlate || '—'}</strong><div style="font-size:11px;color:var(--muted);">${v.brand || ''} ${v.model || ''}</div></td>
        <td><span class="pill ${m.type==='preventive'?'pill-blue':'pill-warn'}">${H.maintType(m.type)}</span></td>
        <td>${m.label}</td>
        <td style="font-size:12px;">${m.garageName || '—'}</td>
        <td class="mono">${H.date(m.scheduledAt)}</td>
        <td>${m.completedAt ? H.date(m.completedAt) : '<span style="color:var(--muted)">—</span>'}</td>
        <td><strong>${H.eur(m.totalCost)}</strong></td>
        <td>${m.aiPredicted ? '<span class="pill pill-green" style="font-size:10px;">🤖 IA</span>' : '<span style="font-size:11px;color:var(--muted)">Manuel</span>'}</td>
        <td>${H.pill(m.status)}</td>
        <td>
          ${m.status !== 'done' ? `<button class="btn btn-ghost btn-sm" onclick="Pages.maintenance.markDone('${m.id}')">✓ Terminer</button>` : ''}
        </td>
      </tr>`;
    }).join('') || `<tr><td colspan="10">${H.empty('🔧','Aucun ordre de réparation')}</td></tr>`;

    // AI predictions
    const vehicles = DB.get('vehicles');
    document.getElementById('maint-ai').innerHTML = vehicles.filter(v => v.aiRiskScore > 0)
      .sort((a,b) => b.aiRiskScore - a.aiRiskScore).map(v => `
        <div class="ai-card">
          <div class="ai-tag">${v.aiRiskScore > 75 ? '⚡ Risque élevé' : '⚠️ Risque modéré'}</div>
          <div class="ai-title">${v.licensePlate} — ${v.aiRiskPart || 'Surveillance'}</div>
          <div class="ai-desc">${v.brand} ${v.model} · Score : ${v.aiRiskScore}%</div>
          <div class="risk-bar"><div class="risk-fill ${H.riskClass(v.aiRiskScore)}" style="width:${v.aiRiskScore}%"></div></div>
          <button class="btn btn-ghost btn-sm" style="margin-top:8px;width:100%;" onclick="App.openAddMaintenance('${v.id}')">+ Créer OR préventif</button>
        </div>`).join('') || H.empty('🤖','Aucune prédiction IA active');
  },

  markDone(id) {
    DB.update('maintenance', id, { status: 'done', completedAt: new Date().toISOString() });
    this.render();
    Toast.success('✅ Maintenance marquée comme terminée');
  }
};

// ══════════════════════════════════════════════════════
// pages/alerts.js
// ══════════════════════════════════════════════════════
Pages.alerts = {
  render() {
    const alerts = DB.get('alerts');
    const newCount = alerts.filter(a => a.status === 'new').length;
    document.getElementById('nb-alerts').textContent = alerts.length;
    document.getElementById('nb-notif').textContent = alerts.length;

    document.getElementById('alerts-tbody').innerHTML = alerts.map(a => {
      const v = DB.find('vehicles', a.vehicleId) || {};
      const d = a.driverId ? DB.find('drivers', a.driverId) : null;
      return `<tr>
        <td>${H.sevPill(a.severity)}</td>
        <td style="font-size:12px;"><code>${a.type}</code></td>
        <td style="font-size:12px;max-width:220px;">${a.description}</td>
        <td><span class="mono">${v.licensePlate || '—'}</span></td>
        <td style="font-size:12px;">${d ? `${d.firstName} ${d.lastName}` : '—'}</td>
        <td class="mono" style="font-size:11px;">${H.datetime(a.triggeredAt)}</td>
        <td>${H.pill(a.status)}</td>
        <td style="white-space:nowrap;">
          ${a.status !== 'resolved' ? `<button class="btn btn-ghost btn-sm" onclick="Pages.alerts.resolve('${a.id}')">✓ Résoudre</button>` : ''}
        </td>
      </tr>`;
    }).join('') || `<tr><td colspan="8">${H.empty('✅','Aucune alerte')}</td></tr>`;
  },

  resolve(id) {
    DB.update('alerts', id, { status: 'resolved' });
    this.render();
    Pages.dashboard.render();
    Toast.success('✅ Alerte résolue');
  }
};

// ══════════════════════════════════════════════════════
// pages/violations.js
// ══════════════════════════════════════════════════════
Pages.violations = {
  render() {
    const vios = DB.get('violations');
    document.getElementById('nb-violations').textContent = vios.filter(v => v.status === 'pending').length;
    document.getElementById('vio-tbody').innerHTML = vios.map(v => {
      const veh = DB.find('vehicles', v.vehicleId) || {};
      const d = v.driverId ? DB.find('drivers', v.driverId) : null;
      return `<tr>
        <td class="mono">${H.date(v.violationDate)}</td>
        <td><strong>${veh.licensePlate || '—'}</strong></td>
        <td>${d ? `${d.firstName} ${d.lastName}` : '—'}</td>
        <td>${H.violType(v.type)}</td>
        <td style="font-size:12px;">${v.description}</td>
        <td><strong>${H.eur(v.amount)}</strong></td>
        <td style="color:var(--danger);">${v.pointsLost ? `-${v.pointsLost} pts` : '—'}</td>
        <td style="color:var(--danger);font-size:12px;">${v.drivingScoreImpact || 0}</td>
        <td>${H.pill(v.status)}</td>
        <td>
          ${v.status === 'pending' ? `<button class="btn btn-ghost btn-sm" onclick="Pages.violations.markPaid('${v.id}')">✓ Payée</button>` : ''}
        </td>
      </tr>`;
    }).join('') || `<tr><td colspan="10">${H.empty('⚠️','Aucune infraction enregistrée')}</td></tr>`;
  },

  markPaid(id) {
    DB.update('violations', id, { status: 'paid', paidAt: new Date().toISOString(), paidBy: 'company' });
    this.render();
    Toast.success('✅ Infraction marquée comme payée');
  }
};

// ══════════════════════════════════════════════════════
// pages/claims.js
// ══════════════════════════════════════════════════════
Pages.claims = {
  render() {
    const claims = DB.get('claims');
    document.getElementById('claims-tbody').innerHTML = claims.map(c => {
      const v = DB.find('vehicles', c.vehicleId) || {};
      const d = c.driverId ? DB.find('drivers', c.driverId) : null;
      return `<tr>
        <td class="mono">${H.date(c.claimDate)}</td>
        <td><strong>${v.licensePlate || '—'}</strong></td>
        <td>${d ? `${d.firstName} ${d.lastName}` : '—'}</td>
        <td>${H.claimType(c.type)}</td>
        <td style="font-size:12px;">${c.description}</td>
        <td style="font-size:12px;">${c.insurerName || '—'}</td>
        <td class="mono" style="font-size:10px;">${c.claimReference || '—'}</td>
        <td><strong>${H.eur(c.estimatedCost)}</strong></td>
        <td>${H.pill(c.status)}</td>
      </tr>`;
    }).join('') || `<tr><td colspan="9">${H.empty('🛡️','Aucun sinistre enregistré')}</td></tr>`;
  }
};
