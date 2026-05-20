// ══════════════════════════════════════════════════════
// pages/vehicles.js — connecté à l'API backend
// ══════════════════════════════════════════════════════

Pages.vehicles = {
  currentFilter: 'all',
  _cache: [],  // véhicules chargés depuis l'API

  async render(filter) {
    if (filter !== undefined) this.currentFilter = filter;
    const status = (this.currentFilter && this.currentFilter !== 'all')
      ? this.currentFilter.toUpperCase()
      : null;
    const url = '/vehicles' + (status ? '?status=' + status : '');

    try {
      this._cache = await API.get(url);
    } catch (e) {
      this._cache = [];
      Toast.warn('Impossible de charger les véhicules : ' + e.message);
    }

    document.getElementById('nb-vehicles').textContent = this._cache.length;

    document.getElementById('vehicles-tbody').innerHTML = this._cache.length
      ? this._cache.map(v => {
          const drvName = v.driver
            ? `${v.driver.firstName} ${v.driver.lastName}`
            : `<span style="color:var(--muted)">Non affecté</span>`;
          const aiBar = v.aiRiskScore
            ? `<div style="display:flex;align-items:center;gap:6px;">
                 <div class="risk-bar" style="width:50px;">
                   <div class="risk-fill ${H.riskClass(v.aiRiskScore)}" style="width:${v.aiRiskScore}%"></div>
                 </div>
                 <span style="font-size:11px;">${v.aiRiskScore}%</span>
               </div>`
            : '<span style="color:var(--muted);font-size:12px;">—</span>';
          return `<tr>
            <td>${H.ctag(v.vehicleNumber)}</td>
            <td><strong>${v.licensePlate}</strong></td>
            <td>${H.fuelIcon(v.fuelType)} ${v.brand} ${v.model} ${v.year}</td>
            <td>${v.vehicleType}</td>
            <td>${drvName}</td>
            <td>${v.contractId ? H.ctag(v.contractId) : '<span style="color:var(--muted)">—</span>'}</td>
            <td class="mono">${H.km(v.mileageCurrent)}</td>
            <td>${H.ctStatus(v.ctExpiry)} <span style="font-size:10px;color:var(--muted);">${H.date(v.ctExpiry)}</span></td>
            <td>${aiBar}</td>
            <td>${H.pill(v.status)}</td>
            <td style="white-space:nowrap;">
              <button class="btn btn-ghost btn-sm" onclick="Pages.vehicles.openDetail('${v.id}')">👁</button>
              <button class="btn btn-ghost btn-sm" onclick="Pages.vehicles.openEdit('${v.id}')">✏️</button>
              <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="Pages.vehicles.confirmDelete('${v.id}','${v.licensePlate}')">🗑</button>
            </td>
          </tr>`;
        }).join('')
      : `<tr><td colspan="11">${H.empty('🚗', 'Aucun véhicule dans cette catégorie')}</td></tr>`;
  },

  filterTab(f, el) {
    document.querySelectorAll('#pg-vehicles .tab').forEach(t => t.classList.remove('active'));
    if (el) el.classList.add('active');
    this.render(f);
  },

  openDetail(id) {
    const v = this._cache.find(x => x.id === id);
    if (!v) return;

    Modal.open({
      icon: '🚗',
      title: `${v.vehicleNumber} — ${v.licensePlate}`,
      body: `
        <div class="detail-grid">
          <div><div class="form-label">Marque / Modèle</div><div>${v.brand} ${v.model} ${v.year}${v.color ? ' · ' + v.color : ''}</div></div>
          <div><div class="form-label">Contrat</div>${v.contractId ? H.ctag(v.contractId) : '—'}</div>
          <div><div class="form-label">Kilométrage</div><div class="mono">${H.km(v.mileageCurrent)}</div></div>
          <div><div class="form-label">Statut</div>${H.pill(v.status)}</div>
          <div><div class="form-label">Conducteur</div><div>${v.driver ? `${v.driver.firstName} ${v.driver.lastName}` : 'Non affecté'}</div></div>
          <div><div class="form-label">Carburant</div><div>${H.fuelIcon(v.fuelType)} ${H.fuelLabel(v.fuelType)}</div></div>
          <div><div class="form-label">Acquisition</div><div>${H.acqLabel(v.acquisitionType)} · ${H.eur(v.purchasePrice)}</div></div>
          <div><div class="form-label">VIN</div><div class="mono" style="font-size:10px;">${v.vin || '—'}</div></div>
          <div><div class="form-label">CT</div>${H.ctStatus(v.ctExpiry)} ${H.date(v.ctExpiry)}</div>
          <div><div class="form-label">Assurance</div>${H.ctStatus(v.insuranceExpiry)} ${H.date(v.insuranceExpiry)}</div>
          <div><div class="form-label">Crit'Air</div>${v.critAir ? `<span class="pill pill-blue">Crit'Air ${v.critAir}</span>` : '—'}</div>
          <div><div class="form-label">Mise en service</div>${H.date(v.acquisitionDate)}</div>
        </div>
        ${v.aiRiskScore > 0 ? `
          <div class="divider"></div>
          <div class="ai-card">
            <div class="ai-tag">🤖 IA — Prédiction maintenance</div>
            <div class="ai-title">${v.aiRiskPart || 'Anomalie'} — Score de risque : ${v.aiRiskScore}%</div>
            <div class="ai-desc">Intervention recommandée dans les 12 prochains jours.</div>
            <div class="risk-bar"><div class="risk-fill ${H.riskClass(v.aiRiskScore)}" style="width:${v.aiRiskScore}%"></div></div>
          </div>` : ''}`,
      onSave: null,
      saveLabel: '',
      wide: true
    });
    document.getElementById('modalFooter').innerHTML = `
      <button class="btn btn-ghost btn-sm" onclick="Modal.close()">Fermer</button>
      <button class="btn btn-primary btn-sm" onclick="Modal.close();Pages.vehicles.openEdit('${id}')">✏️ Modifier</button>
    `;
  },

  async openEdit(id) {
    const v = this._cache.find(x => x.id === id);
    if (!v) return;
    let drivers = [];
    try { drivers = await API.get('/drivers'); } catch (e) { /* pas bloquant */ }

    Modal.open({
      icon: '✏️',
      title: `Modifier — ${v.licensePlate}`,
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Immatriculation</label>
            <input class="form-input" id="ev-plate" value="${v.licensePlate}"/></div>
          <div class="form-group"><label class="form-label">Kilométrage actuel</label>
            <input class="form-input" id="ev-mile" type="number" value="${v.mileageCurrent}"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Statut</label>
            <select class="form-input" id="ev-status">
              <option value="ACTIVE"    ${v.status === 'ACTIVE'    ? 'selected' : ''}>Actif</option>
              <option value="SUSPENDED" ${v.status === 'SUSPENDED' ? 'selected' : ''}>Suspendu</option>
              <option value="ALERT"     ${v.status === 'ALERT'     ? 'selected' : ''}>En alerte</option>
              <option value="ARCHIVED"  ${v.status === 'ARCHIVED'  ? 'selected' : ''}>Archivé</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Conducteur assigné</label>
            <select class="form-input" id="ev-driver">
              <option value="">— Non affecté —</option>
              ${drivers
                .filter(d => !d.assignedVehicle || d.assignedVehicle.id === v.id)
                .map(d => `<option value="${d.id}" ${v.driver?.id === d.id ? 'selected' : ''}>${d.firstName} ${d.lastName}</option>`)
                .join('')}
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Couleur</label>
            <input class="form-input" id="ev-color" value="${v.color || ''}"/></div>
          <div class="form-group"><label class="form-label">Crit'Air</label>
            <select class="form-input" id="ev-crit">
              ${['E','1','2','3','4','5'].map(c => `<option ${v.critAir===c?'selected':''}>${c}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Expiration CT</label>
            <input class="form-input" id="ev-ct" type="date" value="${v.ctExpiry ? v.ctExpiry.slice(0,10) : ''}"/></div>
          <div class="form-group"><label class="form-label">Expiration assurance</label>
            <input class="form-input" id="ev-ins" type="date" value="${v.insuranceExpiry ? v.insuranceExpiry.slice(0,10) : ''}"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Score risque IA (0–100)</label>
            <input class="form-input" id="ev-ai" type="number" min="0" max="100" value="${v.aiRiskScore || 0}"/></div>
          <div class="form-group"><label class="form-label">Pièce à risque (IA)</label>
            <input class="form-input" id="ev-aipart" value="${v.aiRiskPart || ''}"/></div>
        </div>`,
      onSave: async () => {
        const plate = document.getElementById('ev-plate').value.trim().toUpperCase();
        if (!plate) { Toast.warn('Immatriculation obligatoire'); return; }
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await API.patch('/vehicles/' + id, {
            licensePlate: plate,
            mileageCurrent: parseInt(document.getElementById('ev-mile').value) || v.mileageCurrent,
            status: document.getElementById('ev-status').value,
            driverId: document.getElementById('ev-driver').value || null,
            color: document.getElementById('ev-color').value || null,
            critAir: document.getElementById('ev-crit').value,
            ctExpiry: document.getElementById('ev-ct').value || null,
            insuranceExpiry: document.getElementById('ev-ins').value || null,
            aiRiskScore: parseInt(document.getElementById('ev-ai').value) || 0,
            aiRiskPart: document.getElementById('ev-aipart').value || null,
          });
          await this.render();
          Pages.dashboard?.render();
          Modal.close();
          Toast.success(`✅ ${plate} mis à jour`);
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
      title: 'Supprimer le véhicule',
      body: `<p style="margin:0;line-height:1.6">Voulez-vous vraiment supprimer <strong>${label}</strong> ?<br>
             <span style="color:var(--danger);font-size:13px;">Cette action est irréversible. Le véhicule sera désassocié de son conducteur.</span></p>`,
      saveLabel: 'Supprimer',
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Suppression...';
        btn.style.background = 'var(--danger)';
        try {
          await API.delete('/vehicles/' + id);
          await this.render();
          Pages.dashboard?.render();
          Modal.close();
          Toast.success(`🗑 ${label} supprimé`);
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Supprimer';
        }
      }
    });
  },
};
