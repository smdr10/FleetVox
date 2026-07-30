// ══════════════════════════════════════════════════════
// admin.js — Dashboard administrateur (ADMIN only)
// ══════════════════════════════════════════════════════

Pages.admin = {
  _overview: null,

  async render() {
    await Promise.all([this._renderOverview(), this._renderFMs()]);
  },

  // ── KPIs globaux ──────────────────────────────────────────────────────────
  async _renderOverview() {
    const container = document.getElementById('admin-stats');
    if (!container) return;
    container.innerHTML = '<div style="color:var(--muted);font-size:13px;padding:8px 0;">Chargement…</div>';

    try {
      const o = await API.get('/admin/overview');
      this._overview = o;

      const planColors = { STARTER: '#6b7280', PRO: '#3b82f6', ENTERPRISE: '#7c3aed' };
      const planHtml = Object.entries(o.subscriptions.byPlan || {})
        .map(([p, n]) => `<span style="background:${planColors[p]}22;color:${planColors[p]};border-radius:6px;padding:2px 8px;font-size:11px;margin-right:4px;">${p} ×${n}</span>`)
        .join('');

      const regsHtml = this._sparkline(o.registrationsLast12Months || []);

      container.innerHTML = `
        ${this._kpi('👔', 'Fleet Managers', o.fleetManagers.total,
            `${o.fleetManagers.active} actifs · ${o.fleetManagers.pendingVerification} en attente · ${o.fleetManagers.suspended} suspendus`)}
        ${this._kpi('👤', 'Conducteurs', o.drivers.total,
            `Moy. ${o.drivers.avgPerFM}/FM · ${o.drivers.pendingInvitation} invitations en attente`)}
        ${this._kpi('🚗', 'Véhicules', o.vehicles.total,
            `Actifs: ${o.vehicles.byStatus?.ACTIVE||0} · Alertes: ${o.vehicles.byStatus?.ALERT||0} · Archivés: ${o.vehicles.byStatus?.ARCHIVED||0}`)}
        ${this._kpi('💰', 'MRR estimé', H.money(o.subscriptions.mrr),
            `${o.subscriptions.trial} comptes en essai · ${planHtml}`)}
        ${this._kpi('📈', 'Taux de conversion', o.conversionRate + '%',
            'Comptes vérifiés / comptes créés')}
        ${this._kpi('✉️', 'Acceptation invitations', o.acceptanceRate + '%',
            'Conducteurs actifs / invitations envoyées')}
        <div class="stat-card" style="grid-column:span 2;">
          <div class="stat-icon">📅</div>
          <div class="stat-label" style="margin-bottom:6px;">Inscriptions FM — 12 derniers mois</div>
          ${regsHtml}
        </div>
      `;
    } catch (e) {
      container.innerHTML = `<p style="color:var(--danger);font-size:13px;">${e.message}</p>`;
    }
  },

  _kpi(icon, label, value, sub) {
    return `<div class="stat-card">
      <div class="stat-icon">${icon}</div>
      <div class="stat-value">${value}</div>
      <div class="stat-label">${label}</div>
      ${sub ? `<div class="stat-sub" style="font-size:11px;color:var(--muted);margin-top:4px;line-height:1.4;">${sub}</div>` : ''}
    </div>`;
  },

  _sparkline(data) {
    if (!data.length) return '<span style="color:var(--muted);font-size:12px;">Aucune donnée</span>';
    const max = Math.max(...data.map(d => d.count), 1);
    const bars = data.map(d => {
      const h = Math.max(4, Math.round((d.count / max) * 40));
      return `<div title="${d.month}: ${d.count} inscription${d.count !== 1 ? 's' : ''}"
        style="width:18px;height:${h}px;background:var(--primary);border-radius:3px 3px 0 0;opacity:0.8;cursor:default;"></div>`;
    }).join('');
    return `<div style="display:flex;align-items:flex-end;gap:3px;height:48px;padding-top:8px;">${bars}</div>
      <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--muted);margin-top:2px;">
        <span>${data[0]?.month || ''}</span><span>${data[data.length-1]?.month || ''}</span>
      </div>`;
  },

  // ── Tableau Fleet Managers ─────────────────────────────────────────────────
  async _renderFMs() {
    const tbody = document.getElementById('admin-fm-tbody');
    const count = document.getElementById('admin-fm-count');
    if (!tbody) return;
    tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:24px;">Chargement…</td></tr>';

    try {
      const fms = await API.get('/admin/fleet-managers');
      if (count) count.textContent = fms.length;

      if (!fms.length) {
        tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--muted);padding:24px;">Aucun Fleet Manager</td></tr>';
        return;
      }

      const statusBadge = {
        ACTIVE:               '<span class="badge success">Actif</span>',
        PENDING_VERIFICATION: '<span class="badge warn">En attente</span>',
        SUSPENDED:            '<span class="badge danger">Suspendu</span>',
      };
      const planBadge = {
        STARTER:    '<span class="badge">Starter</span>',
        PRO:        '<span class="badge info">Pro</span>',
        ENTERPRISE: '<span class="badge" style="background:rgba(124,77,255,0.12);color:#7c3aed;">Enterprise</span>',
      };

      tbody.innerHTML = fms.map(fm => `<tr>
        <td>
          <strong>${H.esc(fm.firstName)} ${H.esc(fm.lastName)}</strong><br>
          <span style="font-size:11px;color:var(--muted);">${H.esc(fm.email)}</span>
        </td>
        <td>${fm.company ? H.esc(fm.company.name) : '<span style="color:var(--muted)">—</span>'}</td>
        <td>${statusBadge[fm.status] || fm.status}</td>
        <td style="font-size:11px;color:var(--muted);">${H.date(fm.createdAt)}</td>
        <td style="text-align:center;">${fm.driverCount}</td>
        <td style="text-align:center;">${fm.vehicleCount}</td>
        <td>${fm.subscription ? (planBadge[fm.subscription.plan] || fm.subscription.plan) : '—'}</td>
        <td style="text-align:right;">${H.money(fm.mrr)}</td>
        <td style="font-size:11px;color:var(--muted);">${fm.lastLoginAt ? H.date(fm.lastLoginAt) : '—'}</td>
        <td>
          <button class="btn btn-ghost btn-sm" onclick="Pages.admin.showDetail('${fm.id}')">Voir</button>
          ${fm.status === 'SUSPENDED'
            ? `<button class="btn btn-success btn-sm" onclick="Pages.admin.setStatus('${fm.id}','ACTIVE')">Réactiver</button>`
            : fm.status === 'ACTIVE'
            ? `<button class="btn btn-danger-soft btn-sm" onclick="Pages.admin.setStatus('${fm.id}','SUSPENDED')">Suspendre</button>`
            : ''}
        </td>
      </tr>`).join('');
    } catch (e) {
      tbody.innerHTML = `<tr><td colspan="9" style="color:var(--danger);padding:16px;">${e.message}</td></tr>`;
    }
  },

  async showDetail(id) {
    Modal.open({ icon: '🏢', title: 'Détail organisation', body: '<p style="color:var(--muted)">Chargement…</p>', wide: true });
    try {
      const d = await API.get('/admin/fleet-managers/' + id);
      const sub = d.subscription;
      Modal.setBody(`
        <div style="display:grid;gap:12px;">
          <div style="display:flex;gap:24px;flex-wrap:wrap;">
            <div><div style="font-size:11px;color:var(--muted);">Fleet Manager</div>
              <strong>${H.esc(d.firstName)} ${H.esc(d.lastName)}</strong><br>
              <span style="font-size:12px;">${H.esc(d.email)}</span> · dernière connexion : ${d.lastLoginAt ? H.date(d.lastLoginAt) : '—'}
            </div>
            <div><div style="font-size:11px;color:var(--muted);">Société</div>
              <strong>${d.company ? H.esc(d.company.name) : '—'}</strong><br>
              <span style="font-size:12px;color:var(--muted);">${d.company?.siret || ''}</span>
            </div>
            <div><div style="font-size:11px;color:var(--muted);">Abonnement</div>
              <strong>${sub?.plan || '—'}</strong> · ${sub ? sub.pricePerVehicle + ' €/veh' : ''}<br>
              MRR : <strong>${H.money(d.mrr)}</strong>
            </div>
          </div>
          <div style="display:flex;gap:16px;">
            <div class="stat-card" style="flex:1;padding:12px;">
              <div class="stat-value">${d.vehicles.length}</div>
              <div class="stat-label">Véhicules</div>
            </div>
            <div class="stat-card" style="flex:1;padding:12px;">
              <div class="stat-value">${d.drivers.length}</div>
              <div class="stat-label">Conducteurs</div>
            </div>
          </div>
          <div style="font-size:12px;color:var(--muted);">
            ${d.vehicles.slice(0,5).map(v => `<span class="mono" style="margin-right:8px;">${v.licensePlate}</span>`).join('')}
            ${d.vehicles.length > 5 ? `<span>+${d.vehicles.length-5} autres</span>` : ''}
          </div>
        </div>
      `);
    } catch (e) {
      Modal.setBody(`<p style="color:var(--danger);">${e.message}</p>`);
    }
  },

  async setStatus(id, status) {
    const label = status === 'SUSPENDED' ? 'suspendre' : 'réactiver';
    if (!confirm(`Voulez-vous vraiment ${label} ce compte ?`)) return;
    try {
      await API.patch('/admin/users/' + id + '/status', { status });
      Toast.success(`Compte ${status === 'SUSPENDED' ? 'suspendu' : 'réactivé'}`);
      this._renderFMs();
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  // Compatibilité ancienne page admin (garder les anciens _stat/_renderCompanies)
  _stat(icon, label, value, sub) {
    return this._kpi(icon, label, value, sub);
  },
};
