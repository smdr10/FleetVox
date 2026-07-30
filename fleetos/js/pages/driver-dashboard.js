// ══════════════════════════════════════════════════════
// driver-dashboard.js — Tableau de bord conducteur
// ══════════════════════════════════════════════════════

Pages['driver-dashboard'] = {
  _data: null,

  async render() {
    const el = document.getElementById('driver-dashboard-root');
    if (!el) return;
    el.innerHTML = '<p style="color:var(--muted);padding:24px;">Chargement de votre tableau de bord…</p>';

    try {
      this._data = await API.get('/drivers/me/dashboard');
    } catch (e) {
      el.innerHTML = `<div class="card"><div class="card-body"><p style="color:var(--danger);">Impossible de charger le tableau de bord : ${e.message}</p></div></div>`;
      return;
    }

    const { driver, vehicle, recentFuels, avgConsumption, maintenances, violations, activeClaims, driverEvents, documentAlerts } = this._data;

    // Fusionner les maintenances assignées au conducteur avec les événements agenda
    const now = new Date();
    const maintEvents = (maintenances || [])
      .filter(m => m.driverId && m.scheduledAt && new Date(m.scheduledAt) >= now)
      .map(m => ({
        _isMaint: true,
        id:          m.id,
        title:       '🔧 ' + m.label,
        description: m.description || (m.garageName ? 'Garage : ' + m.garageName : null),
        startAt:     m.scheduledAt,
        endAt:       null,
        location:    m.garageAddress || m.garageName || null,
      }));
    const allEvents = [...(driverEvents || []), ...maintEvents]
      .sort((a, b) => new Date(a.startAt) - new Date(b.startAt));

    el.innerHTML = `
      ${this._renderAlerts(documentAlerts)}
      <div class="grid-2" style="margin-bottom:16px;">
        ${this._renderVehicleCard(vehicle)}
        ${this._renderLicenseCard(driver)}
      </div>
      <div class="grid-2" style="margin-bottom:16px;">
        ${this._renderFuelCard(recentFuels, avgConsumption)}
        ${this._renderMaintenanceCard(maintenances)}
      </div>
      <div class="grid-2" style="margin-bottom:16px;">
        ${this._renderViolationsCard(violations)}
        ${this._renderClaimsCard(activeClaims)}
      </div>
      ${this._renderEventsCard(allEvents)}
    `;
  },

  _renderAlerts(alerts) {
    if (!alerts.length) return '';
    return `<div style="background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;padding:12px 16px;margin-bottom:16px;">
      <strong>⚠️ Documents à renouveler</strong>
      <ul style="margin:6px 0 0 16px;font-size:13px;">${alerts.map(a => `<li>${a}</li>`).join('')}</ul>
    </div>`;
  },

  _renderVehicleCard(v) {
    if (!v) return `<div class="card">
      <div class="card-header"><span>🚗</span><span class="card-title">Mon véhicule</span></div>
      <div class="card-body"><p style="color:var(--muted);">Aucun véhicule assigné</p></div>
    </div>`;

    const ctExpiry  = v.ctExpiry  ? new Date(v.ctExpiry)  : null;
    const insExpiry = v.insuranceExpiry ? new Date(v.insuranceExpiry) : null;
    const soon = new Date(Date.now() + 30 * 86400000);
    const ctColor  = ctExpiry  && ctExpiry  <= soon ? 'var(--danger)' : 'var(--success)';
    const insColor = insExpiry && insExpiry <= soon ? 'var(--danger)' : 'var(--success)';

    const docsRow = [
      v.carteGriseUrl          ? `<a href="${v.carteGriseUrl}" target="_blank" class="btn btn-ghost btn-sm">📄 Carte grise</a>` : '',
      v.controleTechniqueUrl   ? `<a href="${v.controleTechniqueUrl}" target="_blank" class="btn btn-ghost btn-sm">🔍 CT</a>` : '',
      v.assuranceUrl           ? `<a href="${v.assuranceUrl}" target="_blank" class="btn btn-ghost btn-sm">🛡️ Assurance</a>` : '',
    ].filter(Boolean).join('');

    return `<div class="card">
      <div class="card-header"><span>🚗</span><span class="card-title">Mon véhicule</span></div>
      <div class="card-body">
        <div style="font-size:22px;font-weight:700;margin-bottom:4px;">${H.esc(v.licensePlate)}</div>
        <div style="color:var(--muted);margin-bottom:12px;">${H.esc(v.brand)} ${H.esc(v.model)} ${v.year || ''} · ${H.esc(v.vehicleNumber)}</div>
        <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:12px;">
          <div><div style="font-size:11px;color:var(--muted);">Kilométrage</div><strong>${(v.mileageCurrent||0).toLocaleString('fr-FR')} km</strong></div>
          <div><div style="font-size:11px;color:var(--muted);">CT</div><strong style="color:${ctColor};">${ctExpiry ? H.date(ctExpiry) : '—'}</strong></div>
          <div><div style="font-size:11px;color:var(--muted);">Assurance</div><strong style="color:${insColor};">${insExpiry ? H.date(insExpiry) : '—'}</strong></div>
        </div>
        ${docsRow ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">${docsRow}</div>` : ''}
      </div>
    </div>`;
  },

  _renderLicenseCard(d) {
    const exp = d.licenseExpiresAt ? new Date(d.licenseExpiresAt) : null;
    const soon = new Date(Date.now() + 30 * 86400000);
    const expColor = exp && exp <= soon ? 'var(--danger)' : exp ? 'var(--success)' : 'var(--muted)';
    const pts = d.licensePoints ?? 12;
    const ptsColor = pts <= 3 ? 'var(--danger)' : pts <= 6 ? '#f59e0b' : 'var(--success)';

    const profileLabel = { economic: '🌿 Économique', cautious: '🛡️ Prudent', normal: '➡️ Normal', aggressive: '🔥 Sportif' };

    return `<div class="card">
      <div class="card-header"><span>🪪</span><span class="card-title">Mon permis</span></div>
      <div class="card-body">
        <div style="display:flex;gap:24px;flex-wrap:wrap;margin-bottom:12px;">
          <div>
            <div style="font-size:11px;color:var(--muted);">Numéro</div>
            <strong class="mono">${d.licenseNumber || '—'}</strong>
          </div>
          <div>
            <div style="font-size:11px;color:var(--muted);">Catégorie</div>
            <strong>${d.licenseCategory || '—'}</strong>
          </div>
          <div>
            <div style="font-size:11px;color:var(--muted);">Expiration</div>
            <strong style="color:${expColor};">${exp ? H.date(exp) : '—'}</strong>
          </div>
        </div>
        <div style="display:flex;gap:24px;flex-wrap:wrap;">
          <div>
            <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">Points</div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span style="font-size:22px;font-weight:700;color:${ptsColor};">${pts}</span>
              <span style="font-size:13px;color:var(--muted);">/12</span>
            </div>
            <div style="background:#e5e7eb;border-radius:999px;height:6px;width:80px;margin-top:4px;">
              <div style="width:${Math.round((pts/12)*100)}%;height:100%;background:${ptsColor};border-radius:999px;"></div>
            </div>
          </div>
          ${d.drivingScore !== null && d.drivingScore !== undefined ? `<div>
            <div style="font-size:11px;color:var(--muted);margin-bottom:4px;">Score conduite</div>
            <span style="font-size:22px;font-weight:700;">${d.drivingScore}</span><span style="font-size:13px;color:var(--muted);">/100</span>
            <div style="font-size:12px;color:var(--muted);">${profileLabel[d.drivingProfile] || ''}</div>
          </div>` : ''}
        </div>
      </div>
    </div>`;
  },

  _renderFuelCard(fuels, avgConso) {
    const rows = fuels.length
      ? fuels.map(f => `<tr>
          <td style="font-size:11px;color:var(--muted);">${H.date(f.fueledAt)}</td>
          <td>${f.quantityLiters.toFixed(1)} L</td>
          <td style="text-align:right;">${H.money(f.totalCost)}</td>
          <td style="font-size:11px;color:var(--muted);">${f.stationName || '—'}</td>
          ${f.isAnomaly ? '<td><span class="badge warn" style="font-size:10px;">⚠</span></td>' : '<td></td>'}
        </tr>`).join('')
      : '<tr><td colspan="5" style="text-align:center;color:var(--muted);">Aucun plein enregistré</td></tr>';

    return `<div class="card">
      <div class="card-header">
        <span>⛽</span><span class="card-title">Mes derniers pleins</span>
        ${avgConso ? `<span style="font-size:12px;color:var(--muted);">Moy. ${avgConso} L/100km</span>` : ''}
        <button class="btn btn-primary btn-sm" onclick="Router.go('fuel')">+ Enregistrer un plein</button>
      </div>
      <div class="table-wrap">
        <table><thead><tr><th>Date</th><th>Quantité</th><th>Coût</th><th>Station</th><th></th></tr></thead>
        <tbody>${rows}</tbody></table>
      </div>
    </div>`;
  },

  _renderMaintenanceCard(maintenances) {
    const statusBadge = { PLANNED: '<span class="badge">Planifiée</span>', IN_PROGRESS: '<span class="badge warn">En cours</span>' };
    const rows = maintenances.length
      ? maintenances.map(m => {
          const ackBtn = m.driverId && !m.acknowledgedAt
            ? `<button class="btn btn-primary btn-sm" onclick="Pages['driver-dashboard'].acknowledge('${m.id}')">✓ Marquer comme lu</button>`
            : m.acknowledgedAt ? `<span style="font-size:11px;color:var(--muted);">Lu ${H.date(m.acknowledgedAt)}</span>` : '';
          return `<tr>
            <td><strong>${H.esc(m.label)}</strong>${m.description ? `<div style="font-size:11px;color:var(--muted);">${H.esc(m.description)}</div>` : ''}</td>
            <td>${statusBadge[m.status] || m.status}</td>
            <td style="font-size:11px;color:var(--muted);">${m.scheduledAt ? H.date(m.scheduledAt) : '—'}</td>
            <td style="text-align:right;font-size:12px;">${m.totalCost ? H.money(m.totalCost) : '—'}</td>
            <td>${ackBtn}</td>
          </tr>`;
        }).join('')
      : '<tr><td colspan="5" style="text-align:center;color:var(--muted);">Aucune maintenance planifiée</td></tr>';

    return `<div class="card">
      <div class="card-header"><span>🔧</span><span class="card-title">Maintenances à venir</span></div>
      <div class="table-wrap">
        <table><thead><tr><th>Intervention</th><th>Statut</th><th>Date</th><th>Coût</th><th></th></tr></thead>
        <tbody>${rows}</tbody></table>
      </div>
    </div>`;
  },

  async acknowledge(id) {
    try {
      await API.patch('/maintenance/' + id + '/acknowledge', {});
      Toast.success('✅ Ordre de maintenance acquitté');
      await this.render();
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  _renderEventsCard(events) {
    if (!events.length) return `<div class="card">
      <div class="card-header"><span>📅</span><span class="card-title">Mon planning</span></div>
      <div class="card-body"><p style="color:var(--muted);text-align:center;">Aucun événement à venir</p></div>
    </div>`;

    const rows = events.map(e => {
      const sameDay = e.endAt && new Date(e.startAt).toDateString() === new Date(e.endAt).toDateString();
      const timeRange = e.endAt
        ? sameDay
          ? `${H.date(e.startAt)} · ${new Date(e.startAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}–${new Date(e.endAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})}`
          : `${H.date(e.startAt)} → ${H.date(e.endAt)}`
        : H.date(e.startAt);
      const tag = e._isMaint
        ? `<span class="pill pill-warn" style="font-size:10px;vertical-align:middle;">Maintenance</span>`
        : `<span class="pill pill-blue" style="font-size:10px;vertical-align:middle;">Événement</span>`;
      return `<div style="padding:10px 0;border-bottom:1px solid var(--border);">
        <div style="font-weight:600;margin-bottom:4px;">${H.esc(e.title)} ${tag}</div>
        <div style="font-size:12px;color:var(--muted);">📅 ${timeRange}${e.location ? ` · 📍 ${H.esc(e.location)}` : ''}</div>
        ${e.description ? `<div style="font-size:12px;margin-top:4px;color:var(--text2);">${H.esc(e.description)}</div>` : ''}
      </div>`;
    }).join('');

    return `<div class="card">
      <div class="card-header"><span>📅</span><span class="card-title">Mon planning</span><span style="font-size:12px;color:var(--muted);">${events.length} événement${events.length > 1 ? 's' : ''}</span></div>
      <div class="card-body" style="padding:0 16px;">${rows}</div>
    </div>`;
  },

  _renderViolationsCard(vdata) {
    const { list, total, pendingCount, totalAmount } = vdata;
    const typeLabel = { speeding: 'Excès de vitesse', parking: 'Stationnement', red_light: 'Feu rouge', other: 'Autre' };
    const rows = list.length
      ? list.slice(0, 5).map(v => `<tr>
          <td style="font-size:11px;color:var(--muted);">${H.date(v.violationDate)}</td>
          <td>${typeLabel[v.type] || H.esc(v.type)}</td>
          <td style="text-align:right;">${H.money(v.amount)}</td>
          <td>${v.status === 'PENDING' ? '<span class="badge warn">En attente</span>' : v.status === 'PAID' ? '<span class="badge success">Payée</span>' : v.status}</td>
          <td style="font-size:11px;color:var(--muted);">${v.pointsLost > 0 ? '−'+v.pointsLost+' pts' : '—'}</td>
        </tr>`).join('')
      : '<tr><td colspan="5" style="text-align:center;color:var(--muted);">Aucune infraction</td></tr>';

    return `<div class="card">
      <div class="card-header">
        <span>⚠️</span><span class="card-title">Mes infractions</span>
        ${total ? `<span class="badge ${pendingCount ? 'warn' : ''}">${total} · ${H.money(totalAmount)}</span>` : ''}
      </div>
      <div class="table-wrap">
        <table><thead><tr><th>Date</th><th>Type</th><th>Montant</th><th>Statut</th><th>Points</th></tr></thead>
        <tbody>${rows}</tbody></table>
      </div>
    </div>`;
  },

  _renderClaimsCard(claims) {
    const statusBadge = { OPEN: '<span class="badge warn">Ouvert</span>', IN_PROGRESS: '<span class="badge info">En cours</span>' };
    const rows = claims.length
      ? claims.map(c => `<tr>
          <td style="font-size:11px;color:var(--muted);">${H.date(c.claimDate)}</td>
          <td>${H.esc(c.type)}</td>
          <td>${statusBadge[c.status] || c.status}</td>
          <td style="font-size:11px;color:var(--muted);">${H.esc(c.insurerName || '—')}</td>
          <td><button class="btn btn-ghost btn-sm" onclick="Router.go('claims')">Voir</button></td>
        </tr>`).join('')
      : '<tr><td colspan="5" style="text-align:center;color:var(--muted);">Aucun sinistre en cours</td></tr>';

    return `<div class="card">
      <div class="card-header">
        <span>🛡️</span><span class="card-title">Mes sinistres en cours</span>
        <button class="btn btn-primary btn-sm" onclick="Router.go('claims')">+ Déclarer</button>
      </div>
      <div class="table-wrap">
        <table><thead><tr><th>Date</th><th>Type</th><th>Statut</th><th>Assureur</th><th></th></tr></thead>
        <tbody>${rows}</tbody></table>
      </div>
    </div>`;
  },
};
