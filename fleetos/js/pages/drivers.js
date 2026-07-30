// ══════════════════════════════════════════════════════
// pages/drivers.js — connecté à l'API backend
// ══════════════════════════════════════════════════════

Pages.drivers = {
  _cache: [],
  _vehicles: [],

  async render() {
    try {
      [this._cache, this._vehicles] = await Promise.all([
        API.get('/drivers'),
        API.get('/vehicles'),
      ]);
    } catch (e) {
      this._cache = [];
      this._vehicles = [];
      Toast.warn('Impossible de charger les conducteurs : ' + e.message);
    }

    const tbody = document.getElementById('drivers-tbody');
    if (!tbody) return;

    tbody.innerHTML = this._cache.length
      ? this._cache.map(d => {
          const veh = d.assignedVehicle;
          const vehCell = veh
            ? `${H.ctag(veh.vehicleNumber)} ${veh.licensePlate}`
            : `<span style="color:var(--muted)">Non affecté</span>`;
          const licExp = d.licenseExpiresAt ? H.ctStatus(d.licenseExpiresAt) + ' ' + H.date(d.licenseExpiresAt) : '—';
          const score = d.drivingScore != null
            ? H.scoreRing(d.drivingScore, H.scoreColor(d.drivingScore))
            : '<span style="color:var(--muted)">—</span>';
          const habilitations = [
            d.hasAdr  ? '<span class="pill pill-blue" style="font-size:10px;padding:2px 6px">ADR</span>'  : '',
            d.hasFimo ? '<span class="pill pill-blue" style="font-size:10px;padding:2px 6px">FIMO</span>' : '',
            d.hasFcos ? '<span class="pill pill-blue" style="font-size:10px;padding:2px 6px">FCos</span>' : '',
          ].filter(Boolean).join(' ') || '<span style="color:var(--muted)">—</span>';
          const status = (d.status || '').toLowerCase();
          const statusPill = status === 'active'
            ? '<span class="pill pill-green"><span class="pill-dot"></span>Actif</span>'
            : '<span class="pill pill-gray"><span class="pill-dot"></span>Inactif</span>';
          return `<tr>
            <td>
              <div style="display:flex;align-items:center;gap:8px;">
                <div class="avatar-sm">${(d.firstName[0] + d.lastName[0]).toUpperCase()}</div>
                <div>
                  <div style="font-weight:600">${d.firstName} ${d.lastName}</div>
                  <div style="font-size:11px;color:var(--muted)">${d.email}</div>
                </div>
              </div>
            </td>
            <td>${vehCell}</td>
            <td><span class="mono" style="font-size:12px">${d.licenseNumber}</span> ${d.licenseCategory ? H.ctag(d.licenseCategory) : ''}</td>
            <td>${licExp}</td>
            <td><span class="pill pill-blue" style="font-size:11px">${d.licensePoints ?? 12}/12</span></td>
            <td>${habilitations}</td>
            <td>${score}</td>
            <td>${statusPill}</td>
            <td style="white-space:nowrap;">
              <button class="btn btn-ghost btn-sm" onclick="Pages.drivers.openDetail('${d.id}')">👁</button>
              <button class="btn btn-ghost btn-sm" onclick="Pages.drivers.openEdit('${d.id}')">✏️</button>
              <button class="btn btn-ghost btn-sm" title="Assigner un événement" onclick="Pages.drivers.openAssignEvent('${d.id}','${H.esc(d.firstName)} ${H.esc(d.lastName)}')">📅</button>
              ${!d.userId ? `<button class="btn btn-ghost btn-sm" title="Envoyer invitation compte" onclick="Pages.drivers.sendInvite('${d.id}','${d.firstName} ${d.lastName}')">📧</button>` : '<span title="Compte actif" style="font-size:14px;padding:0 4px;">✅</span>'}
              <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="Pages.drivers.confirmDelete('${d.id}','${d.firstName} ${d.lastName}')">🗑</button>
            </td>
          </tr>`;
        }).join('')
      : `<tr><td colspan="9">${H.empty('👤', 'Aucun conducteur enregistré')}</td></tr>`;
  },

  openDetail(id) {
    const d = this._cache.find(x => x.id === id);
    if (!d) return;
    const veh = d.assignedVehicle;
    Modal.open({
      icon: '👤',
      title: `${d.firstName} ${d.lastName}`,
      body: `
        <div class="detail-grid">
          <div><div class="form-label">Email</div><div>${d.email}</div></div>
          <div><div class="form-label">Téléphone</div><div>${d.phone || '—'}</div></div>
          <div><div class="form-label">Date de naissance</div><div>${H.date(d.birthDate)}</div></div>
          <div><div class="form-label">Statut</div>${d.status === 'active' ? '<span class="pill pill-green">Actif</span>' : '<span class="pill pill-gray">Inactif</span>'}</div>
          <div><div class="form-label">N° Permis</div><div class="mono">${d.licenseNumber}</div></div>
          <div><div class="form-label">Catégorie</div><div>${d.licenseCategory || '—'}</div></div>
          <div><div class="form-label">Délivré le</div><div>${H.date(d.licenseIssuedAt)}</div></div>
          <div><div class="form-label">Expiration</div>${H.ctStatus(d.licenseExpiresAt)} ${H.date(d.licenseExpiresAt)}</div>
          <div><div class="form-label">Points</div><span class="pill pill-blue">${d.licensePoints ?? 12}/12</span></div>
          <div><div class="form-label">Véhicule</div>${veh ? `${H.ctag(veh.vehicleNumber)} ${veh.licensePlate} — ${veh.brand} ${veh.model}` : '—'}</div>
          <div><div class="form-label">Profil conduite</div><div>${H.profileLabel(d.drivingProfile) || '—'}</div></div>
          <div><div class="form-label">Type contrat</div><div>${d.employmentType || '—'}</div></div>
        </div>
        <div style="display:flex;gap:8px;margin-top:8px;">
          ${d.hasAdr  ? '<span class="pill pill-blue">ADR</span>'  : ''}
          ${d.hasFimo ? '<span class="pill pill-blue">FIMO</span>' : ''}
          ${d.hasFcos ? '<span class="pill pill-blue">FCos</span>' : ''}
        </div>
        ${d.drivingScore != null ? `
          <div class="divider"></div>
          <div class="ai-card">
            <div class="ai-tag">📊 Score de conduite</div>
            <div class="ai-title">Score global : ${d.drivingScore}/100</div>
            <div class="risk-bar" style="margin-top:6px;">
              <div class="risk-fill ${H.riskClass(100 - d.drivingScore)}" style="width:${d.drivingScore}%;background:${H.scoreColor(d.drivingScore)}"></div>
            </div>
          </div>` : ''}
        ${(d.identityDocUrl || d.licenseDocUrl) ? `
          <div class="divider"></div>
          <div style="font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:10px;">📎 Pièces justificatives</div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${d.identityDocUrl ? `<a href="${d.identityDocUrl}" target="_blank" style="display:flex;align-items:center;gap:8px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:8px 12px;text-decoration:none;color:var(--text);font-size:13px;">📄 <span>Pièce d'identité</span><span style="margin-left:auto;color:var(--accent);font-size:11px;">Ouvrir ↗</span></a>` : ''}
            ${d.licenseDocUrl  ? `<a href="${d.licenseDocUrl}"  target="_blank" style="display:flex;align-items:center;gap:8px;background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:8px 12px;text-decoration:none;color:var(--text);font-size:13px;">🪪 <span>Permis de conduire</span><span style="margin-left:auto;color:var(--accent);font-size:11px;">Ouvrir ↗</span></a>` : ''}
          </div>` : ''}`,
      onSave: null,
      wide: true,
    });
    document.getElementById('modalFooter').innerHTML = `
      <button class="btn btn-ghost btn-sm" onclick="Modal.close()">Fermer</button>
      <button class="btn btn-primary btn-sm" onclick="Modal.close();Pages.drivers.openEdit('${id}')">✏️ Modifier</button>
    `;
  },

  openEdit(id) {
    const d = this._cache.find(x => x.id === id);
    if (!d) return;
    const availableVehicles = this._vehicles.filter(v =>
      !v.driver || v.driver.id === d.id
    );
    Modal.open({
      icon: '✏️',
      title: `Modifier — ${d.firstName} ${d.lastName}`,
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Prénom</label>
            <input class="form-input" id="ed-first" value="${d.firstName}"/></div>
          <div class="form-group"><label class="form-label">Nom</label>
            <input class="form-input" id="ed-last" value="${d.lastName}"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Email</label>
            <input class="form-input" id="ed-email" type="email" value="${d.email}"/></div>
          <div class="form-group"><label class="form-label">Téléphone</label>
            <input class="form-input" id="ed-phone" value="${d.phone || ''}"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">N° Permis</label>
            <input class="form-input" id="ed-licnum" value="${d.licenseNumber}"/></div>
          <div class="form-group"><label class="form-label">Catégorie</label>
            <input class="form-input" id="ed-liccat" value="${d.licenseCategory || ''}"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Expiration permis</label>
            <input class="form-input" id="ed-licexp" type="date" value="${d.licenseExpiresAt ? d.licenseExpiresAt.slice(0,10) : ''}"/></div>
          <div class="form-group"><label class="form-label">Points permis</label>
            <input class="form-input" id="ed-points" type="number" min="0" max="12" value="${d.licensePoints ?? 12}"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Statut</label>
            <select class="form-input" id="ed-status">
              <option value="active"   ${d.status === 'active'   ? 'selected' : ''}>Actif</option>
              <option value="inactive" ${d.status === 'inactive' ? 'selected' : ''}>Inactif</option>
              <option value="suspended" ${d.status === 'suspended' ? 'selected' : ''}>Suspendu</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Score conduite (0-100)</label>
            <input class="form-input" id="ed-score" type="number" min="0" max="100" value="${d.drivingScore ?? ''}"/></div>
        </div>
        <div class="form-group"><label class="form-label">Véhicule assigné</label>
          <select class="form-input" id="ed-veh">
            <option value="">— Non affecté —</option>
            ${availableVehicles.map(v => `<option value="${v.id}" ${d.assignedVehicle?.id === v.id ? 'selected' : ''}>${v.licensePlate} — ${v.brand} ${v.model}</option>`).join('')}
          </select>
        </div>
        <div style="display:flex;gap:16px;margin-top:8px;">
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
            <input type="checkbox" id="ed-adr"  ${d.hasAdr  ? 'checked' : ''}> ADR
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
            <input type="checkbox" id="ed-fimo" ${d.hasFimo ? 'checked' : ''}> FIMO
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
            <input type="checkbox" id="ed-fcos" ${d.hasFcos ? 'checked' : ''}> FCos
          </label>
        </div>`,
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          const vehicleIdRaw = document.getElementById('ed-veh').value;
          await API.patch('/drivers/' + id, {
            firstName: document.getElementById('ed-first').value.trim(),
            lastName: document.getElementById('ed-last').value.trim().toUpperCase(),
            email: document.getElementById('ed-email').value.trim(),
            phone: document.getElementById('ed-phone').value.trim() || null,
            licenseNumber: document.getElementById('ed-licnum').value.trim(),
            licenseCategory: document.getElementById('ed-liccat').value.trim() || null,
            licenseExpiresAt: document.getElementById('ed-licexp').value || null,
            licensePoints: parseInt(document.getElementById('ed-points').value) || 12,
            status: document.getElementById('ed-status').value,
            drivingScore: parseInt(document.getElementById('ed-score').value) || null,
            hasAdr:  document.getElementById('ed-adr').checked,
            hasFimo: document.getElementById('ed-fimo').checked,
            hasFcos: document.getElementById('ed-fcos').checked,
            vehicleId: vehicleIdRaw || null,
          });
          await this.render();
          Pages.vehicles?.render();
          Modal.close();
          Toast.success('✅ Conducteur mis à jour');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Enregistrer';
        }
      }
    });
  },

  confirmDelete(id, label) {
    Modal.open({
      icon: '🗑',
      title: 'Supprimer le conducteur',
      body: `<p style="margin:0;line-height:1.6">Voulez-vous vraiment supprimer <strong>${label}</strong> ?<br>
             <span style="color:var(--danger);font-size:13px;">Cette action est irréversible. Le véhicule assigné sera libéré.</span></p>`,
      saveLabel: 'Supprimer',
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Suppression...';
        btn.style.background = 'var(--danger)';
        try {
          await API.delete('/drivers/' + id);
          await this.render();
          Pages.vehicles?.render();
          Modal.close();
          Toast.success(`🗑 ${label} supprimé`);
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Supprimer';
        }
      }
    });
  },

  openAssignEvent(driverId, driverName) {
    Modal.open({
      icon: '📅',
      title: `Planifier un événement — ${driverName}`,
      body: `
        <div class="form-group"><label class="form-label">Titre *</label>
          <input class="form-input" id="ae-title" placeholder="Ex: Visite médicale, Formation, RDV garage…"/></div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Date et heure de début *</label>
            <input class="form-input" id="ae-start" type="datetime-local"/></div>
          <div class="form-group"><label class="form-label">Date et heure de fin</label>
            <input class="form-input" id="ae-end" type="datetime-local"/></div>
        </div>
        <div class="form-group"><label class="form-label">Lieu</label>
          <input class="form-input" id="ae-location" placeholder="Adresse ou lieu"/></div>
        <div class="form-group"><label class="form-label">Description</label>
          <input class="form-input" id="ae-desc" placeholder="Détails optionnels"/></div>`,
      saveLabel: 'Assigner',
      onSave: async () => {
        const title = document.getElementById('ae-title').value.trim();
        const startAt = document.getElementById('ae-start').value;
        if (!title || !startAt) { Toast.warn('Titre et date de début requis'); return; }
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await API.post('/driver-events', {
            driverId,
            title,
            startAt:     new Date(startAt).toISOString(),
            endAt:       document.getElementById('ae-end').value ? new Date(document.getElementById('ae-end').value).toISOString() : undefined,
            location:    document.getElementById('ae-location').value.trim() || undefined,
            description: document.getElementById('ae-desc').value.trim() || undefined,
          });
          Modal.close();
          Toast.success(`📅 Événement assigné à ${driverName}`);
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Assigner';
        }
      }
    });
  },

  sendInvite(id, label) {
    Modal.open({
      icon: '📧',
      title: `Inviter ${label}`,
      body: `<p style="margin:0;line-height:1.6;">
        Un lien de création de compte sera généré pour <strong>${label}</strong>.<br>
        Le conducteur pourra l'utiliser pour activer son accès FleetOS.<br>
        <span style="color:var(--muted);font-size:12px;">Le lien expire après 72 heures.</span>
      </p>
      <div id="invite-result" style="margin-top:12px;"></div>`,
      saveLabel: 'Générer le lien',
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Génération...';
        try {
          const res = await API.post(`/drivers/${id}/invite`, {});
          const box = document.getElementById('invite-result');
          const emailNote = res.emailSent
            ? `<div style="color:var(--accent);font-size:11px;margin-top:4px;">📧 Email envoyé à ${res.email}</div>`
            : `<div style="color:#f59e0b;font-size:11px;margin-top:4px;">⚠️ Email non envoyé (domaine non vérifié) — partagez ce lien manuellement</div>`;
          box.innerHTML = `
            <div style="background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:12px;font-size:12px;">
              <div style="font-weight:600;margin-bottom:6px;color:var(--accent);">✅ Lien généré</div>
              <div style="word-break:break-all;font-family:'Space Mono',monospace;font-size:11px;margin-bottom:8px;">${res.inviteUrl}</div>
              <button class="btn btn-primary btn-sm" onclick="navigator.clipboard.writeText('${res.inviteUrl}').then(()=>Toast.success('Lien copié !'))">📋 Copier</button>
              ${emailNote}
              <div style="color:var(--muted);font-size:11px;margin-top:6px;">Expire le ${new Date(res.expiresAt).toLocaleString('fr-FR')}</div>
            </div>`;
          btn.style.display = 'none';
          Toast.success(res.emailSent ? '📧 Invitation envoyée par email' : '🔗 Lien d\'invitation généré');
        } catch (e) {
          Toast.error('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Générer le lien';
        }
      }
    });
  },
};
