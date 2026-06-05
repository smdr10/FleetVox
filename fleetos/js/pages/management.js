// ══════════════════════════════════════════════════════
// pages/management.js
// ══════════════════════════════════════════════════════

// ── CONTRACTS ──
Pages.contracts = {
  render() {
    const co = DB.get('companies')[0] || {};
    const vehicles = DB.get('vehicles');
    const active = vehicles.filter(v => v.status === 'active').length;

    document.getElementById('contracts-header').innerHTML = `
      <div class="card-header"><span>📋</span><span class="card-title">Contrat global</span>${H.pill('active_contract')}</div>
      <div class="card-body">
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-bottom:14px;">
          <div><div class="stat-label">N° Contrat</div>${H.ctag(co.contractId)}</div>
          <div><div class="stat-label">Plan souscrit</div><strong style="font-size:14px;text-transform:capitalize;">${co.plan}</strong></div>
          <div><div class="stat-label">Véhicules</div><strong style="font-size:14px;">${active} / ${co.maxVehicles} inclus</strong></div>
          <div><div class="stat-label">Renouvellement</div><strong style="font-size:14px;">${H.date(co.contractEnd)}</strong></div>
        </div>
        <div class="divider"></div>
        <div style="display:flex;align-items:center;gap:10px;font-size:12px;color:var(--muted);">
          Facturation mensuelle · ${H.eur(co.pricePerVehicle)}/véhicule · Renouvellement automatique
          <button class="btn btn-ghost btn-sm" style="margin-left:auto;">📥 Télécharger contrat</button>
        </div>
      </div>
    `;

    document.getElementById('docs-tbody').innerHTML = vehicles.map(v => `<tr>
      <td>${v.brand} ${v.model} ${v.year}</td>
      <td><strong>${v.licensePlate}</strong></td>
      <td>${H.ctStatus(v.insuranceExpiry)} <span style="font-size:10px;color:var(--muted);">${H.date(v.insuranceExpiry)}</span></td>
      <td>${H.ctStatus(v.ctExpiry)} <span style="font-size:10px;color:var(--muted);">${H.date(v.ctExpiry)}</span></td>
      <td><span class="pill pill-blue">Crit'Air ${v.critAir}</span></td>
      <td><span class="pill pill-gray" style="text-transform:uppercase;">${H.acqLabel(v.acquisitionType)}</span></td>
      <td><button class="btn btn-ghost btn-sm">📥 Carte grise</button></td>
    </tr>`).join('');
  }
};

// ── BILLING ──
Pages.billing = {
  render() {
    const co = DB.get('companies')[0] || {};
    const vehicles = DB.get('vehicles');
    const active = vehicles.filter(v => v.status === 'active').length;
    const ht = active * (co.pricePerVehicle || 25);
    const tva = ht * 0.2;

    document.getElementById('billing-stats').innerHTML = `
      <div class="stat-card"><div class="stat-label">Prochaine facture HT</div><div class="stat-value">${H.eur(ht)}</div><div class="stat-sub">${active} véhicules × ${H.eur(co.pricePerVehicle)}</div></div>
      <div class="stat-card info"><div class="stat-label">TVA (20%)</div><div class="stat-value">${H.eur(tva)}</div><div class="stat-sub">Norme EU · Factur-X</div></div>
      <div class="stat-card"><div class="stat-label">Total TTC</div><div class="stat-value">${H.eur(ht + tva)}</div><div class="stat-sub">Échéance 01/06/2026</div></div>
    `;

    const invoices = DB.get('invoices');
    document.getElementById('invoices-tbody').innerHTML = invoices.map(inv => `<tr>
      <td class="mono">${inv.invoiceNumber}</td>
      <td style="font-size:12px;">${H.date(inv.periodStart)} → ${H.date(inv.periodEnd)}</td>
      <td>${inv.vehicleCount}</td>
      <td>${H.eur(inv.subtotal)}</td>
      <td>${H.eur(inv.vatAmount)}</td>
      <td><strong>${H.eur(inv.total)}</strong></td>
      <td class="mono">${H.date(inv.dueDate)}</td>
      <td>${H.pill(inv.status)}</td>
      <td><button class="btn btn-ghost btn-sm">📥 Factur-X</button></td>
    </tr>`).join('');
  }
};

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

// Chatbot IA
const chatReplies = {
  'coûteux': 'Le véhicule <strong>CD-456-EF</strong> (Peugeot Partner) est le plus coûteux avec un TCO de <strong>4 820€</strong> ce trimestre — sur-consommation carburant +23% et révision 100k km.',
  'critique': 'Il y a <strong>2 alertes critiques</strong> actives : brouillage GPS sur GH-321-IJ et démarrage non autorisé sur IJ-654-KL.',
  'alerte': `<strong>${DB.get('alerts').length} alertes</strong> au total : 2 critiques (GPS jammer, vol potentiel), 2 urgentes (vitesse, geofencing), 1 attention (CT).`,
  'maintenance': '<strong>4 maintenances</strong> programmées. Priorité : AB-123-CD (vidange en cours) et CD-456-EF (révision 100k km le 15/05).',
  'conducteur': 'Meilleur conducteur : <strong>KONÉ Ibrahima</strong> avec <strong>95/100</strong>. À surveiller : DIALLO Amara avec <strong>45/100</strong> (profil agressif, permis expirant).',
  'carburant': `Dépenses carburant totales : <strong>${H.eur(DB.get('fuel').reduce((s,f)=>s+f.totalCost,0))}</strong>. Anomalie sur CD-456-EF : +23% de consommation.`,
  'co2': 'Émissions CO₂ ce mois : <strong>12,4 T</strong>. 1 véhicule électrique sur 5. Score RSE : C+. Rapport CSRD Q1 disponible.',
  'facture': `Prochaine facture : <strong>${H.eur(DB.get('vehicles').filter(v=>v.status==='active').length * 25 * 1.2)} TTC</strong>. Échéance 01/06/2026.`,
  'risque': 'Véhicules à risque IA : AB-123-CD (freins, 82%), GH-321-IJ (batterie 12V, 61%), CD-456-EF (45%). Intervention recommandée pour AB-123-CD.',
};

window.sendChat = function() {
  const input = document.getElementById('chat-input');
  const msg = input.value.trim();
  if (!msg) return;
  const msgs = document.getElementById('chat-messages');
  msgs.innerHTML += `<div class="chat-bubble chat-user">${msg}</div>`;
  input.value = '';
  const key = Object.keys(chatReplies).find(k => msg.toLowerCase().includes(k));
  const reply = key ? chatReplies[key] : 'Je n\'ai pas trouvé de réponse précise. Essayez : "véhicule le plus coûteux", "alertes critiques", "meilleur conducteur", "CO₂", "risque IA", "prochaine facture".';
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
  }
};

// ── SETTINGS ──
Pages.settings = {
  render() {
    const u = Auth.currentUser || {};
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
    const co = DB.get('companies')[0] || {};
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

  saveCompany() {
    const companies = DB.get('companies');
    if (!companies[0]) return;
    Object.assign(companies[0], {
      name: document.getElementById('co-name').value || companies[0].name,
      siret: document.getElementById('co-siret').value || companies[0].siret,
      vatNumber: document.getElementById('co-vat').value || companies[0].vatNumber,
      email: document.getElementById('co-email').value || companies[0].email,
      phone: document.getElementById('co-phone').value || companies[0].phone,
      address: document.getElementById('co-addr').value || companies[0].address,
      city: document.getElementById('co-city').value || companies[0].city,
      country: document.getElementById('co-country').value || companies[0].country,
    });
    DB.set('companies', companies);
    Toast.success('✅ Paramètres société enregistrés');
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
