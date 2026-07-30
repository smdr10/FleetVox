// ══════════════════════════════════════════════════════
// pages/management.js
// ══════════════════════════════════════════════════════

// Pages.contracts est défini dans contracts.js (connecté API) — ne pas redéfinir ici.

// Pages.billing est défini dans invoices.js (connecté API) — ne pas redéfinir ici.

// ── REPORTING ──
Pages.reporting = {
  render() {
    const vehicles = DB.get('vehicles');
    const alerts = DB.get('alerts');

    document.getElementById('kpis-body').innerHTML = [
      {l:'Taux d\'utilisation', v:72, c:'var(--accent)', lbl:'72%'},
      {l:'Coût moyen / km', v:38, c:'var(--accent2)', lbl:'0,38 €/km'},
      {l:'Score conduite flotte', v:74, c:'var(--warn)', lbl:'74/100'},
      {l:'Disponibilité flotte', v:89, c:'var(--accent)', lbl:'89%'}
    ].map(k => `
      <div style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;margin-bottom:5px;font-size:13px;"><span>${k.l}</span><strong>${k.lbl}</strong></div>
        <div class="progress-bar"><div class="progress-fill" style="width:${k.v}%;background:${k.c};"></div></div>
      </div>`).join('') + `
      <div class="divider"></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;font-size:13px;">
        <div style="background:var(--surface2);padding:10px;border-radius:8px;"><div style="font-size:11px;color:var(--muted);margin-bottom:3px;">Km totaux ce mois</div><strong>47 230 km</strong></div>
        <div style="background:var(--surface2);padding:10px;border-radius:8px;"><div style="font-size:11px;color:var(--muted);margin-bottom:3px;">Alertes résolues</div><strong>${alerts.filter(a=>a.status==='resolved').length} / ${alerts.length}</strong></div>
        <div style="background:var(--surface2);padding:10px;border-radius:8px;"><div style="font-size:11px;color:var(--muted);margin-bottom:3px;">Trajets ce mois</div><strong>142</strong></div>
        <div style="background:var(--surface2);padding:10px;border-radius:8px;"><div style="font-size:11px;color:var(--muted);margin-bottom:3px;">Véhicules actifs</div><strong>${vehicles.filter(v=>v.status==='active').length}</strong></div>
      </div>`;

    // TCO table
    document.getElementById('tco-tbody').innerHTML = vehicles.map(v => {
      const fuelCost = DB.findBy('fuel','vehicleId',v.id).reduce((s,f) => s+f.totalCost, 0);
      const maintCost = DB.findBy('maintenance','vehicleId',v.id).reduce((s,m) => s+m.totalCost, 0);
      const ins = 1400;
      const vioCost = DB.findBy('violations','vehicleId',v.id).reduce((s,vi) => s+vi.amount, 0);
      const tco = fuelCost + maintCost + ins + vioCost;
      const cPerKm = v.mileageCurrent > 0 ? (tco/v.mileageCurrent).toFixed(3) : '—';
      return `<tr>
        <td>${v.brand} ${v.model} ${v.year}</td>
        <td><strong>${v.licensePlate}</strong></td>
        <td>${H.eur(fuelCost)}</td>
        <td>${H.eur(maintCost)}</td>
        <td>${H.eur(ins)}</td>
        <td>${H.eur(vioCost)}</td>
        <td><strong>${H.eur(tco)}</strong></td>
        <td class="mono">${cPerKm} €/km</td>
      </tr>`;
    }).join('');
  }
};

// Chatbot IA — les fonctions sont évaluées à la demande (données live)
const chatReplies = {
  'coûteux': 'Le véhicule <strong>CD-456-EF</strong> (Peugeot Partner) est le plus coûteux avec un TCO élevé ce trimestre — sur-consommation carburant +23% et révision 100k km.',
  'critique': () => {
    const cache   = Pages.alerts?._cache || [];
    const crit    = cache.filter(a => a.severity === 'CRITICAL');
    return crit.length
      ? `Il y a <strong>${crit.length} alerte(s) critique(s)</strong> actives : ${crit.map(a => a.title).join(', ')}.`
      : 'Aucune alerte critique en ce moment. ✅';
  },
  'alerte': () => {
    const cache  = Pages.alerts?._cache || [];
    const active = cache.filter(a => a.status !== 'RESOLVED').length;
    const crit   = cache.filter(a => a.severity === 'CRITICAL').length;
    return active > 0
      ? `<strong>${active} alerte(s) active(s)</strong> dont <strong>${crit}</strong> critique(s) sur ${cache.length} au total.`
      : 'Aucune alerte active en ce moment. ✅';
  },
  'maintenance': '<strong>Consultez l\'onglet Maintenance</strong> pour voir les ordres en cours. L\'IA prédit les pannes à risque élevé en priorité.',
  'conducteur': () => {
    const cache = Pages.drivers?._cache || [];
    if (!cache.length) return 'Chargez la page Conducteurs pour voir les scores de conduite.';
    const best  = cache.filter(d => d.drivingScore != null).sort((a, b) => b.drivingScore - a.drivingScore)[0];
    const worst = cache.filter(d => d.drivingScore != null).sort((a, b) => a.drivingScore - b.drivingScore)[0];
    return best
      ? `Meilleur conducteur : <strong>${best.firstName} ${best.lastName}</strong> — ${best.drivingScore}/100.${worst && worst.id !== best.id ? ` À surveiller : <strong>${worst.firstName} ${worst.lastName}</strong> — ${worst.drivingScore}/100.` : ''}`
      : 'Scores de conduite non disponibles.';
  },
  'carburant': () => {
    const fuels = DB.get('fuel');
    const total = fuels.reduce((s, f) => s + (f.totalCost || 0), 0);
    return `Dépenses carburant (données locales) : <strong>${H.eur(total)}</strong>.`;
  },
  'co2': 'Émissions CO₂ ce mois : <strong>12,4 T</strong>. Score RSE : C+. Rapport CSRD disponible dans l\'onglet RSE.',
  'facture': () => {
    const vehs   = Pages.vehicles?._cache || DB.get('vehicles');
    const active = vehs.filter(v => ['ACTIVE','active'].includes(v.status));
    const ttc    = active.length * 25 * 1.2;
    return `Estimation prochaine facture : <strong>${H.eur(ttc)} TTC</strong> (${active.length} véhicule(s) actif(s) × 25 € × TVA 20%).`;
  },
  'risque': () => {
    const vehs  = Pages.vehicles?._cache || DB.get('vehicles');
    const risky = vehs.filter(v => v.aiRiskScore > 50).sort((a, b) => b.aiRiskScore - a.aiRiskScore);
    return risky.length
      ? `Véhicules à risque IA : ${risky.map(v => `<strong>${v.licensePlate}</strong> (${v.aiRiskPart || '?'}, ${v.aiRiskScore}%)`).join(', ')}.`
      : 'Aucun véhicule à risque élevé détecté. ✅';
  },
};

window.sendChat = function() {
  const input = document.getElementById('chat-input');
  const msg = input.value.trim();
  if (!msg) return;
  const msgs = document.getElementById('chat-messages');
  msgs.innerHTML += `<div class="chat-bubble chat-user">${msg}</div>`;
  input.value = '';
  const key   = Object.keys(chatReplies).find(k => msg.toLowerCase().includes(k));
  const raw   = key ? chatReplies[key] : 'Je n\'ai pas trouvé de réponse précise. Essayez : "véhicule coûteux", "alertes critiques", "meilleur conducteur", "CO₂", "risque IA", "prochaine facture".';
  const reply = typeof raw === 'function' ? raw() : raw;
  setTimeout(() => {
    msgs.innerHTML += `<div class="chat-bubble chat-ai"><div class="chat-ai-label">🤖 FleetOS IA</div>${reply}</div>`;
    msgs.scrollTop = msgs.scrollHeight;
  }, 600);
  msgs.scrollTop = msgs.scrollHeight;
};

// ── RSE ──
Pages.rse = {
  render() {
    const vehicles = DB.get('vehicles');
    const elec = vehicles.filter(v => v.fuelType === 'electric');
    document.getElementById('rse-stats').innerHTML = `
      <div class="stat-card"><div class="stat-label">Émissions CO₂</div><div class="stat-value">12,4 T</div><div class="stat-sub">Ce mois · <span class="trend-down">↑ 2,1%</span></div><div class="stat-icon">🌍</div></div>
      <div class="stat-card info"><div class="stat-label">Véhicules électriques</div><div class="stat-value">${elec.length} / ${vehicles.length}</div><div class="stat-sub">${Math.round(elec.length/vehicles.length*100)}% de la flotte</div><div class="stat-icon">⚡</div></div>
      <div class="stat-card"><div class="stat-label">Score RSE flotte</div><div class="stat-value">C+</div><div class="stat-sub">Rapport CSRD Q1 prêt</div><div class="stat-icon">🌱</div></div>
    `;
    document.getElementById('rse-vehicles').innerHTML = vehicles.map(v => `
      <div style="background:${v.fuelType==='electric'?'rgba(0,229,160,0.06)':'var(--surface2)'};border:1px solid ${v.fuelType==='electric'?'rgba(0,229,160,0.2)':'var(--border)'};border-radius:10px;padding:14px;text-align:center;">
        <div style="font-size:22px;margin-bottom:6px;">${v.fuelType==='electric'?'⚡':'🔥'}</div>
        <div style="font-size:11px;font-weight:700;">${v.licensePlate}</div>
        <div style="font-size:10px;color:var(--muted);margin-top:2px;">${v.brand} ${v.model}</div>
        <div style="margin-top:8px;"><span class="pill ${v.fuelType==='electric'?'pill-green':'pill-warn'}" style="font-size:10px;">${v.fuelType}</span></div>
      </div>`).join('');
  }
};

// ── NOTIFICATIONS ──
Pages.notifications = {
  _cache: [],

  async render() {
    try {
      this._cache = await API.get('/alerts');
    } catch (e) {
      this._cache = [];
    }
    const active = this._cache.filter(a => a.status !== 'RESOLVED').length;
    const nbEl = document.getElementById('nb-notif');
    if (nbEl) nbEl.textContent = active || '';
    const countEl = document.getElementById('notif-count');
    if (countEl) countEl.textContent = this._cache.filter(a => a.status === 'NEW').length;

    const icons = { CRITICAL: '🚨', URGENT: '⚡', WARNING: '📋' };
    document.getElementById('notif-list').innerHTML = this._cache.length
      ? this._cache.map(a => {
          const veh = a.vehicle;
          return `<div style="display:flex;align-items:center;gap:12px;padding:14px 18px;border-bottom:1px solid rgba(255,255,255,0.04);${a.status==='NEW'?'background:rgba(255,59,92,0.03);':''}">
            <div style="font-size:18px;">${icons[a.severity] || '📌'}</div>
            <div style="flex:1;">
              <div style="font-size:13px;font-weight:500;">${a.title}</div>
              <div style="font-size:11px;color:var(--muted);">${veh ? veh.licensePlate : '—'} · ${H.timeAgo(a.triggeredAt)}</div>
            </div>
            ${H.sevPill(a.severity)}
            ${H.pill(a.status)}
            ${a.status !== 'RESOLVED' ? `<button class="btn btn-ghost btn-sm" onclick="Pages.notifications.resolve('${a.id}')">✓</button>` : ''}
          </div>`;
        }).join('')
      : H.empty('🔔', 'Aucune notification');
  },

  async resolve(id) {
    try {
      await API.patch('/alerts/' + id, { status: 'RESOLVED' });
      await this.render();
      if (Pages.alerts?._cache !== undefined) Pages.alerts.render();
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  async markAllRead() {
    const unresolved = this._cache.filter(a => a.status !== 'RESOLVED');
    if (!unresolved.length) { Toast.info('Aucune notification active'); return; }
    try {
      await Promise.all(unresolved.map(a => API.patch('/alerts/' + a.id, { status: 'RESOLVED' })));
      await this.render();
      Pages.alerts?.render();
      App.updateSidebar();
      Toast.success(`✅ ${unresolved.length} notification(s) résolue(s)`);
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  }
};

// ── SETTINGS ──
Pages.settings = {
  async render() {
    const u = Auth.currentUser || {};
    if ((u.role || '').toUpperCase() === 'FLEET_MANAGER') this.renderSubscription();
    document.getElementById('profile-form').innerHTML = `
      <div class="form-grid-2">
        <div class="form-group"><label class="form-label">Prénom</label><input class="form-input" id="pf-first" value="${u.firstName||''}"/></div>
        <div class="form-group"><label class="form-label">Nom</label><input class="form-input" id="pf-last" value="${u.lastName||''}"/></div>
      </div>
      <div class="form-group"><label class="form-label">Email</label><input class="form-input" id="pf-email" type="email" value="${u.email||''}"/></div>
      <div class="form-group"><label class="form-label">Nouveau mot de passe</label><input class="form-input" id="pf-pwd" type="password" placeholder="Laisser vide pour conserver"/></div>
      <div class="form-group"><label class="form-label">Rôle</label><input class="form-input" value="${H.roleLabel(u.role)}" disabled style="opacity:0.5;"/></div>
      <button class="btn btn-primary" style="width:100%;" onclick="Pages.settings.saveProfile()">💾 Enregistrer mon profil</button>
    `;
    // Charge la société depuis l'API ; fallback sur SEED_DATA
    let co = DB.get('companies')[0] || {};
    try {
      if (u.companyId) co = await API.get('/companies/' + u.companyId);
    } catch (e) { /* fallback */ }
    document.getElementById('company-form').innerHTML = `
      <div class="form-group"><label class="form-label">Nom de la société</label><input class="form-input" id="co-name" value="${co.name||''}"/></div>
      <div class="form-group"><label class="form-label">SIRET</label><input class="form-input" id="co-siret" value="${co.siret||''}"/></div>
      <div class="form-group"><label class="form-label">N° TVA intracommunautaire</label><input class="form-input" id="co-vat" value="${co.vatNumber||''}"/></div>
      <div class="form-grid-2">
        <div class="form-group"><label class="form-label">Email contact</label><input class="form-input" id="co-email" type="email" value="${co.email||''}"/></div>
        <div class="form-group"><label class="form-label">Téléphone</label><input class="form-input" id="co-phone" value="${co.phone||''}"/></div>
      </div>
      <div class="form-group"><label class="form-label">Adresse</label><input class="form-input" id="co-addr" value="${co.address||''}"/></div>
      <div class="form-grid-2">
        <div class="form-group"><label class="form-label">Ville</label><input class="form-input" id="co-city" value="${co.city||''}"/></div>
        <div class="form-group"><label class="form-label">Pays</label><input class="form-input" id="co-country" value="${co.country||''}"/></div>
      </div>
      <button class="btn btn-primary" style="width:100%;" onclick="Pages.settings.saveCompany()">💾 Enregistrer société</button>
    `;
    this.renderAlertRules();
    this.renderUsers();
  },

  async saveProfile() {
    const u = Auth.currentUser;
    if (!u) return;
    const dto = {};
    const first = document.getElementById('pf-first').value.trim();
    const last  = document.getElementById('pf-last').value.trim();
    const email = document.getElementById('pf-email').value.trim();
    if (first) dto.firstName = first;
    if (last)  dto.lastName  = last;
    if (email) dto.email     = email;
    if (!Object.keys(dto).length) return;
    try {
      const updated = await API.patch('/users/' + u.id, dto);
      Auth.currentUser = { ...Auth.currentUser, ...updated };
      Auth.currentUser.avatar = ((updated.firstName || u.firstName)[0] + (updated.lastName || u.lastName)[0]).toUpperCase();
      localStorage.setItem(Auth.SESSION_KEY, JSON.stringify(Auth.currentUser));
      App.updateSidebar();
      Toast.success('✅ Profil mis à jour');
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  async saveCompany() {
    const u = Auth.currentUser;
    if (!u?.companyId) { Toast.warn('Société introuvable'); return; }
    const dto = {};
    const n = document.getElementById('co-name').value.trim();
    const s = document.getElementById('co-siret').value.trim();
    const v = document.getElementById('co-vat').value.trim();
    const e = document.getElementById('co-email').value.trim();
    const p = document.getElementById('co-phone').value.trim();
    const a = document.getElementById('co-addr').value.trim();
    const c = document.getElementById('co-city').value.trim();
    const o = document.getElementById('co-country').value.trim();
    if (n) dto.name      = n;
    if (s) dto.siret     = s;
    if (v) dto.vatNumber = v;
    if (e) dto.email     = e;
    if (p) dto.phone     = p;
    if (a) dto.address   = a;
    if (c) dto.city      = c;
    if (o) dto.country   = o;
    try {
      await API.patch('/companies/' + u.companyId, dto);
      Toast.success('✅ Paramètres société enregistrés');
    } catch (err) {
      Toast.warn('Erreur : ' + err.message);
    }
  },

  renderAlertRules() {
    const rules = [
      {id:'r1',label:'GPS Jammer détecté',sev:'critical',on:true},
      {id:'r2',label:'Démarrage non autorisé',sev:'critical',on:true},
      {id:'r3',label:'Excès de vitesse',sev:'urgent',on:true},
      {id:'r4',label:'Sortie zone geofencing',sev:'urgent',on:true},
      {id:'r5',label:'Freinage brusque répété',sev:'urgent',on:true},
      {id:'r6',label:'Conduite hors horaires',sev:'warning',on:true},
      {id:'r7',label:'Détection fatigue',sev:'warning',on:false},
      {id:'r8',label:'Anomalie carburant',sev:'warning',on:true},
      {id:'r9',label:'CT à renouveler',sev:'warning',on:true},
    ];
    document.getElementById('alert-rules').innerHTML = `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
      ${rules.map(r => `
        <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--surface2);border-radius:8px;border:1px solid var(--border);">
          <div style="flex:1;"><div style="font-size:12px;font-weight:500;">${r.label}</div>${H.sevPill(r.sev)}</div>
          <button class="toggle ${r.on?'on':'off'}" onclick="this.classList.toggle('on');this.classList.toggle('off');Toast.info(this.classList.contains('on')?'Règle activée':'Règle désactivée')"><div class="toggle-knob"></div></button>
        </div>`).join('')}
    </div>`;
  },

  async renderUsers() {
    let users = [];
    try { users = await API.get('/users'); } catch (e) { /* non bloquant */ }
    const initials = u => ((u.firstName?.[0] || '') + (u.lastName?.[0] || '')).toUpperCase();
    document.getElementById('users-table').innerHTML = `
      <table>
        <thead><tr><th>Utilisateur</th><th>Email</th><th>Rôle</th><th>Créé le</th><th>Actions</th></tr></thead>
        <tbody>${users.map(u => `<tr>
          <td><div style="display:flex;align-items:center;gap:8px;"><div class="avatar" style="width:26px;height:26px;font-size:10px;">${initials(u)}</div><strong>${u.firstName} ${u.lastName}</strong></div></td>
          <td>${u.email}</td>
          <td><span class="pill pill-blue">${H.roleLabel(u.role)}</span></td>
          <td class="mono">${H.date(u.createdAt)}</td>
          <td>${Auth.currentUser?.id !== u.id ? `<button class="btn btn-danger-soft btn-sm" onclick="Pages.settings.deleteUser('${u.id}')">🗑</button>` : '<span style="font-size:11px;color:var(--muted);">Vous</span>'}</td>
        </tr>`).join('')}</tbody>
      </table>`;
  },

  async deleteUser(id) {
    if (!confirm('Supprimer cet utilisateur ?')) return;
    try {
      await API.delete('/users/' + id);
      await this.renderUsers();
      Toast.warn('Utilisateur supprimé');
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  // ── ABONNEMENT ─────────────────────────────────────────────────────────────
  async renderSubscription() {
    const section = document.getElementById('subscription-section');
    if (!section) return;
    section.style.display = '';

    const el = document.getElementById('subscription-content');
    el.innerHTML = '<p style="color:var(--muted)">Chargement…</p>';

    let sub, plans;
    try {
      [sub, plans] = await Promise.all([
        API.get('/subscription'),
        API.get('/subscription/plans'),
      ]);
    } catch (e) {
      el.innerHTML = `<p style="color:var(--danger)">Impossible de charger l'abonnement : ${e.message}</p>`;
      return;
    }

    const statusColors = { TRIAL: '#f59e0b', ACTIVE: '#10b981', SUSPENDED: '#ef4444', CANCELLED: '#6b7280' };
    const statusLabels = { TRIAL: 'Essai gratuit', ACTIVE: 'Actif', SUSPENDED: 'Suspendu', CANCELLED: 'Annulé' };

    const barPct  = sub.usagePercent ?? 0;
    const barColor = barPct >= 90 ? 'var(--danger)' : barPct >= 70 ? '#f59e0b' : 'var(--success)';

    const trialBanner = sub.status === 'TRIAL' && sub.trialDaysLeft !== null ? `
      <div style="background:#fef3c7;border:1px solid #f59e0b;border-radius:8px;padding:12px 16px;margin-bottom:16px;display:flex;align-items:center;gap:10px;">
        <span style="font-size:18px;">⏳</span>
        <div>
          <strong>Essai gratuit</strong> — il vous reste <strong>${sub.trialDaysLeft} jour${sub.trialDaysLeft !== 1 ? 's' : ''}</strong>.
          Choisissez un plan pour continuer sans interruption.
        </div>
      </div>` : '';

    const usageBar = sub.vehicleLimit ? `
      <div style="margin:12px 0;">
        <div style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-bottom:4px;">
          <span>Véhicules utilisés</span>
          <span>${sub.vehiclesUsed} / ${sub.vehicleLimit} (${barPct}%)</span>
        </div>
        <div style="background:#e5e7eb;border-radius:999px;height:8px;overflow:hidden;">
          <div style="width:${Math.min(barPct,100)}%;height:100%;background:${barColor};border-radius:999px;transition:width .4s;"></div>
        </div>
      </div>` : `<p style="font-size:13px;color:var(--muted);margin:8px 0;">Véhicules : ${sub.vehiclesUsed} (illimité)</p>`;

    const planCards = plans.map(p => {
      const isCurrent = p.plan === sub.plan;
      return `
        <div style="border:2px solid ${isCurrent ? 'var(--primary)' : '#e5e7eb'};border-radius:10px;padding:16px;flex:1;min-width:160px;background:${isCurrent ? '#eff6ff' : '#fff'};">
          <div style="font-weight:700;font-size:15px;">${p.label}</div>
          <div style="font-size:13px;color:var(--muted);margin:4px 0 8px;">${p.priceLabel}</div>
          <div style="font-size:12px;color:var(--muted);margin-bottom:12px;">${p.limitLabel}</div>
          ${isCurrent
            ? `<span style="display:inline-block;background:var(--primary);color:#fff;border-radius:6px;padding:4px 10px;font-size:12px;">Plan actuel</span>`
            : `<button class="btn btn-primary btn-sm" style="width:100%;" onclick="Pages.settings.confirmChangePlan('${p.plan}','${p.label}')">Choisir ${p.label}</button>`
          }
        </div>`;
    }).join('');

    el.innerHTML = `
      ${trialBanner}
      <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:16px;">
        <div style="flex:1;min-width:200px;">
          <div style="font-size:13px;color:var(--muted);">Plan actuel</div>
          <div style="font-size:22px;font-weight:700;">${sub.planLabel}
            <span style="font-size:13px;font-weight:500;background:${statusColors[sub.status]}22;color:${statusColors[sub.status]};border-radius:6px;padding:2px 8px;margin-left:6px;">${statusLabels[sub.status]}</span>
          </div>
          <div style="font-size:13px;color:var(--muted);margin-top:2px;">${sub.pricePerVehicle > 0 ? sub.pricePerVehicle + ' €/véhicule/mois' : 'Sur devis'}</div>
        </div>
        <div style="flex:1;min-width:180px;text-align:right;">
          <div style="font-size:13px;color:var(--muted);">Estimation mensuelle</div>
          <div style="font-size:22px;font-weight:700;">${sub.monthlyEstimate.toFixed(2)} €<span style="font-size:13px;font-weight:400;color:var(--muted);"> HT</span></div>
          <div style="font-size:12px;color:var(--muted);">${sub.vehiclesUsed} véhicule${sub.vehiclesUsed !== 1 ? 's' : ''} actif${sub.vehiclesUsed !== 1 ? 's' : ''}</div>
        </div>
      </div>
      ${usageBar}
      <hr style="margin:16px 0;border:none;border-top:1px solid #e5e7eb;"/>
      <div style="font-size:13px;font-weight:600;margin-bottom:10px;">Comparer les plans</div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;">${planCards}</div>
    `;
  },

  async confirmChangePlan(plan, label) {
    if (!confirm(`Changer votre plan vers ${label} ?\n\nLe nouveau tarif s'appliquera dès la prochaine facturation.`)) return;
    try {
      const result = await API.patch('/subscription', { plan });
      Toast.success(`Plan changé vers ${label}`);
      this.renderSubscription();
    } catch (e) {
      Toast.warn(e.message);
    }
  }
};

// ── GEO ──
Pages.geo = {
  render() {
    const alerts = DB.get('alerts').filter(a => ['gps_jamming','unauthorized_start','geofence_exit'].includes(a.type));
    document.getElementById('geo-alerts').innerHTML = alerts.map(a => {
      const v = DB.find('vehicles', a.vehicleId) || {};
      const sevCls = a.severity === 'critical' ? 'sev-critical' : a.severity === 'urgent' ? 'sev-urgent' : 'sev-warning';
      return `<div class="alert-item">
        <div class="alert-sev ${sevCls}"></div>
        <div class="alert-content">
          <div class="alert-title">${a.title}</div>
          <div class="alert-meta">${v.licensePlate||'—'} · ${H.timeAgo(a.triggeredAt)}</div>
        </div>
      </div>`;
    }).join('') || H.empty('✅','Aucune alerte GPS active');

    const vehicles = DB.get('vehicles').filter(v => v.status !== 'archived');
    const speeds = ['82 km/h','0 km/h','67 km/h','—','—'];
    const vstatus = ['active','suspended','active','alert','suspended'];
    document.getElementById('geo-vehicles').innerHTML = vehicles.map((v,i) => `
      <div class="v-item">
        <div class="v-icon">${v.fuelType==='electric'?'⚡':'🚚'}</div>
        <div style="flex:1;">
          <div class="v-plate">${v.licensePlate}</div>
          <div class="v-model">${v.brand} ${v.model} · ${speeds[i]||'—'}</div>
        </div>
        ${H.pill(vstatus[i]||v.status)}
      </div>`).join('');
  }
};

// ── CALENDAR ──
Pages.calendar = {
  year: 2026, month: 4,
  events: {
    3: '🔧 Maintenance AB-123-CD',
    8: '📋 CT Peugeot Partner',
    15: '🔧 Révision Ford Transit 100k',
    21: '📄 Renouvellement assurance',
    28: '💰 Fin contrat LOA IJ-654-KL'
  },

  render() {
    const months = ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
    document.getElementById('cal-title').textContent = `${months[this.month]} ${this.year}`;
    const firstDay = new Date(this.year, this.month, 1).getDay();
    const daysInMonth = new Date(this.year, this.month + 1, 0).getDate();
    const offset = firstDay === 0 ? 6 : firstDay - 1;
    const today = new Date();
    const isNow = today.getFullYear() === this.year && today.getMonth() === this.month;
    const todayD = isNow ? today.getDate() : -1;

    let html = '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:3px;">';
    ['L','M','M','J','V','S','D'].forEach(d => { html += `<div style="text-align:center;font-size:10px;font-weight:700;color:var(--muted);padding:6px 0;">${d}</div>`; });
    for (let i = 0; i < offset; i++) html += '<div></div>';
    for (let d = 1; d <= daysInMonth; d++) {
      const isToday = d === todayD;
      const hasEv = this.events[d];
      html += `<div onclick="Pages.calendar.dayClick(${d})" style="padding:7px 4px;border-radius:6px;font-size:12px;text-align:center;cursor:pointer;position:relative;transition:background 0.12s;${isToday ? 'background:var(--accent);color:#000;font-weight:700;' : 'background:var(--surface2);'}">
        ${d}
        ${hasEv ? `<div style="width:4px;height:4px;background:${isToday?'#000':'var(--accent)'};border-radius:50%;position:absolute;bottom:3px;left:50%;transform:translateX(-50%);"></div>` : ''}
      </div>`;
    }
    html += '</div>';
    document.getElementById('cal-grid').innerHTML = html;

    document.getElementById('cal-events').innerHTML = Object.entries(this.events).map(([d, ev]) => `
      <div style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--surface2);border-radius:8px;margin-bottom:8px;border:1px solid var(--border);">
        <div style="font-family:'Space Mono',monospace;font-size:12px;font-weight:700;color:var(--accent);min-width:26px;">${String(d).padStart(2,'0')}</div>
        <div style="font-size:13px;">${ev}</div>
      </div>`).join('');
  },

  dayClick(d) {
    if (this.events[d]) Toast.info(`📅 ${d} — ${this.events[d]}`);
  },

  changeMonth(delta) {
    this.month += delta;
    if (this.month > 11) { this.month = 0; this.year++; }
    if (this.month < 0) { this.month = 11; this.year--; }
    this.render();
  }
};
