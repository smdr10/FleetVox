// ══════════════════════════════════════════════════════
// app.js — Main application controller
// ══════════════════════════════════════════════════════

// Page registry — initialisé dans index.html avant les pages

const App = {

  init() {
    DB.init();
    // Check for existing session
    if (Auth.init()) {
      this.launchApp();
    }
    // Keyboard shortcuts
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') Modal.close();
    });
  },

  launchApp() {
    document.getElementById('authScreen').style.display = 'none';
    document.getElementById('appScreen').classList.add('visible');
    this.updateSidebar();
    // Render initial page
    Router.go('dashboard');
    // Auto-toasts on load
    setTimeout(() => Toast.critical('🚨 CRITIQUE — Brouillage GPS détecté sur GH-321-IJ'), 1200);
    setTimeout(() => Toast.warn('🤖 IA — Risque panne freins 82% sur AB-123-CD'), 3500);
  },

  updateSidebar() {
    const u = Auth.currentUser;
    if (!u) return;
    const av = document.getElementById('sb-avatar');
    av.textContent = u.avatar;
    av.style.width = '30px';
    av.style.height = '30px';
    av.style.fontSize = '11px';
    document.getElementById('sb-name').textContent = `${u.firstName} ${u.lastName}`;
    document.getElementById('sb-role').textContent = H.roleLabel(u.role);

    // Badge counts
    const alerts = DB.get('alerts');
    const maint  = DB.get('maintenance');
    const vios   = DB.get('violations');
    document.getElementById('nb-vehicles').textContent  = DB.get('vehicles').length;
    document.getElementById('nb-maint').textContent     = maint.filter(m => !['done','cancelled'].includes(m.status)).length;
    document.getElementById('nb-violations').textContent = vios.filter(v => v.status === 'pending').length;
    document.getElementById('nb-alerts').textContent    = alerts.length;
    document.getElementById('nb-notif').textContent     = alerts.length;
    const newAlerts = alerts.filter(a => a.status === 'new').length;
    document.getElementById('notif-dot').style.display = newAlerts > 0 ? '' : 'none';
  },

  logout() {
    Auth.logout();
    API.clearToken();
    document.getElementById('appScreen').classList.remove('visible');
    document.getElementById('authScreen').style.display = 'flex';
    document.getElementById('login-email').value = '';
    document.getElementById('login-pwd').value = '';
  },

  // ── GLOBAL ADD ACTIONS ──
  async openAddVehicle() {
    let drivers = [];
    try { drivers = await API.get('/drivers'); } catch (e) { /* pas bloquant */ }

    Modal.open({
      icon: '🚗', title: 'Ajouter un véhicule',
      wide: true,
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Immatriculation *</label><input class="form-input" id="av-plate" placeholder="AB-123-CD"/></div>
          <div class="form-group"><label class="form-label">VIN *</label><input class="form-input" id="av-vin" placeholder="VF1XXXXXXXXX"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Marque *</label><input class="form-input" id="av-brand" placeholder="Renault"/></div>
          <div class="form-group"><label class="form-label">Modèle *</label><input class="form-input" id="av-model" placeholder="Kangoo"/></div>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label class="form-label">Année</label>
            <input class="form-input" id="av-year" type="number" placeholder="${new Date().getFullYear()}" min="2000" max="2035"/></div>
          <div class="form-group"><label class="form-label">Type *</label>
            <select class="form-input" id="av-type">
              <option value="VP">VP — Voiture particulière</option>
              <option value="VU" selected>VU — Utilitaire</option>
              <option value="PL">PL — Poids lourd</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Carburant *</label>
            <select class="form-input" id="av-fuel">
              <option value="DIESEL" selected>Diesel</option>
              <option value="PETROL">Essence</option>
              <option value="ELECTRIC">Électrique</option>
              <option value="HYBRID">Hybride</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Mode d'acquisition *</label>
            <select class="form-input" id="av-acq">
              <option value="LEASING">Leasing</option>
              <option value="PURCHASE">Achat</option>
              <option value="LLD">LLD</option>
              <option value="LOA">LOA</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Date mise en service</label>
            <input class="form-input" id="av-date" type="date"/></div>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label class="form-label">Prix d'achat (€)</label>
            <input class="form-input" id="av-price" type="number" placeholder="25000"/></div>
          <div class="form-group"><label class="form-label">Valeur résiduelle (€)</label>
            <input class="form-input" id="av-resid" type="number" placeholder="8000"/></div>
          <div class="form-group"><label class="form-label">Kilométrage initial</label>
            <input class="form-input" id="av-mile" type="number" placeholder="0"/></div>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label class="form-label">Couleur</label>
            <input class="form-input" id="av-color" placeholder="Blanc"/></div>
          <div class="form-group"><label class="form-label">Crit'Air</label>
            <select class="form-input" id="av-crit">
              <option value="E">E</option><option value="1">1</option>
              <option value="2" selected>2</option><option value="3">3</option>
              <option value="4">4</option><option value="5">5</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">N° Contrat</label>
            <input class="form-input" id="av-contract" placeholder="CTR-2024-00042"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Expiration CT</label>
            <input class="form-input" id="av-ct" type="date"/></div>
          <div class="form-group"><label class="form-label">Expiration assurance</label>
            <input class="form-input" id="av-ins" type="date"/></div>
        </div>
        <div class="form-group"><label class="form-label">Conducteur assigné</label>
          <select class="form-input" id="av-driver">
            <option value="">— Aucun —</option>
            ${drivers.filter(d => !d.assignedVehicle).map(d => `<option value="${d.id}">${d.firstName} ${d.lastName}</option>`).join('')}
          </select>
        </div>
        <div style="background:rgba(0,229,160,0.05);border:1px solid rgba(0,229,160,0.15);border-radius:8px;padding:10px 12px;font-size:12px;color:var(--muted);margin-top:4px;">
          ℹ️ Le numéro de véhicule (VEH-AAAA-NNNNN) sera généré automatiquement par le serveur.
        </div>`,
      onSave: async () => {
        const plate = document.getElementById('av-plate').value.trim().toUpperCase();
        const vin   = document.getElementById('av-vin').value.trim();
        const brand = document.getElementById('av-brand').value.trim();
        const model = document.getElementById('av-model').value.trim();
        if (!plate || !vin || !brand || !model) {
          Toast.warn('Immatriculation, VIN, marque et modèle sont obligatoires.');
          return;
        }
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          const dto = {
            licensePlate:    plate,
            vin,
            brand,
            model,
            year:            parseInt(document.getElementById('av-year').value) || new Date().getFullYear(),
            vehicleType:     document.getElementById('av-type').value,
            fuelType:        document.getElementById('av-fuel').value,
            acquisitionType: document.getElementById('av-acq').value,
            acquisitionDate: document.getElementById('av-date').value || undefined,
            purchasePrice:   parseFloat(document.getElementById('av-price').value) || undefined,
            residualValue:   parseFloat(document.getElementById('av-resid').value) || undefined,
            mileageCurrent:  parseInt(document.getElementById('av-mile').value) || 0,
            color:           document.getElementById('av-color').value.trim() || undefined,
            critAir:         document.getElementById('av-crit').value,
            contractId:      document.getElementById('av-contract').value.trim() || undefined,
            ctExpiry:        document.getElementById('av-ct').value || undefined,
            insuranceExpiry: document.getElementById('av-ins').value || undefined,
            driverId:        document.getElementById('av-driver').value || undefined,
          };
          await API.post('/vehicles', dto);
          await Pages.vehicles?.render();
          Pages.dashboard?.render();
          Modal.close();
          Toast.success(`✅ ${plate} ajouté`);
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Enregistrer';
        }
      }
    });
  },

  async openAddDriver() {
    let vehicles = [];
    try {
      const all = await API.get('/vehicles');
      vehicles = all.filter(v => v.status === 'ACTIVE' && !v.driver);
    } catch (e) { /* pas bloquant */ }

    Modal.open({
      icon: '👤', title: 'Ajouter un conducteur',
      wide: true,
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Prénom *</label><input class="form-input" id="ad-first" placeholder="Jean"/></div>
          <div class="form-group"><label class="form-label">Nom *</label><input class="form-input" id="ad-last" placeholder="DUPONT"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Email *</label><input class="form-input" id="ad-email" type="email" placeholder="jean@company.fr"/></div>
          <div class="form-group"><label class="form-label">Téléphone</label><input class="form-input" id="ad-phone" placeholder="+33 6 12 34 56 78"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Date de naissance</label>
            <input class="form-input" id="ad-birth" type="date"/></div>
          <div class="form-group"><label class="form-label">Type contrat</label>
            <select class="form-input" id="ad-emptype">
              <option value="employee">Employé</option>
              <option value="contractor">Prestataire</option>
              <option value="external">Externe</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">N° Permis *</label><input class="form-input" id="ad-licnum" placeholder="12AB34567890"/></div>
          <div class="form-group"><label class="form-label">Catégorie permis</label><input class="form-input" id="ad-cat" placeholder="B, C, CE"/></div>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label class="form-label">Date délivrance</label>
            <input class="form-input" id="ad-liciss" type="date"/></div>
          <div class="form-group"><label class="form-label">Expiration permis</label>
            <input class="form-input" id="ad-licexp" type="date"/></div>
          <div class="form-group"><label class="form-label">Points (0–12)</label>
            <input class="form-input" id="ad-points" type="number" min="0" max="12" value="12"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Score conduite (0–100)</label>
            <input class="form-input" id="ad-score" type="number" min="0" max="100" placeholder="70"/></div>
          <div class="form-group"><label class="form-label">Profil de conduite</label>
            <select class="form-input" id="ad-profile">
              <option value="normal">Normal</option>
              <option value="cautious">Prudent</option>
              <option value="economic">Économique</option>
              <option value="aggressive">Agressif</option>
            </select>
          </div>
        </div>
        <div style="display:flex;gap:20px;margin-bottom:12px;">
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
            <input type="checkbox" id="ad-adr"> ADR
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
            <input type="checkbox" id="ad-fimo"> FIMO
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
            <input type="checkbox" id="ad-fcos"> FCos
          </label>
        </div>
        <div class="form-group"><label class="form-label">Véhicule assigné</label>
          <select class="form-input" id="ad-veh">
            <option value="">— Aucun —</option>
            ${vehicles.map(v => `<option value="${v.id}">${v.licensePlate} — ${v.brand} ${v.model}</option>`).join('')}
          </select>
        </div>`,
      onSave: async () => {
        const first  = document.getElementById('ad-first').value.trim();
        const last   = document.getElementById('ad-last').value.trim().toUpperCase();
        const email  = document.getElementById('ad-email').value.trim();
        const licnum = document.getElementById('ad-licnum').value.trim();
        if (!first || !last || !email || !licnum) {
          Toast.warn('Prénom, nom, email et n° de permis sont obligatoires.');
          return;
        }
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await API.post('/drivers', {
            firstName:       first,
            lastName:        last,
            email,
            phone:           document.getElementById('ad-phone').value.trim() || undefined,
            birthDate:       document.getElementById('ad-birth').value || undefined,
            licenseNumber:   licnum,
            licenseCategory: document.getElementById('ad-cat').value.trim() || undefined,
            licenseIssuedAt: document.getElementById('ad-liciss').value || undefined,
            licenseExpiresAt: document.getElementById('ad-licexp').value || undefined,
            licensePoints:   parseInt(document.getElementById('ad-points').value) ?? 12,
            drivingScore:    parseInt(document.getElementById('ad-score').value) || undefined,
            drivingProfile:  document.getElementById('ad-profile').value,
            hasAdr:          document.getElementById('ad-adr').checked,
            hasFimo:         document.getElementById('ad-fimo').checked,
            hasFcos:         document.getElementById('ad-fcos').checked,
            employmentType:  document.getElementById('ad-emptype').value,
            vehicleId:       document.getElementById('ad-veh').value || undefined,
          });
          await Pages.drivers?.render();
          Pages.dashboard?.render();
          Modal.close();
          Toast.success(`✅ ${first} ${last} ajouté`);
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Enregistrer';
        }
      }
    });
  },

  async openAddFuel() {
    let vehicles = [], drivers = [];
    try {
      [vehicles, drivers] = await Promise.all([API.get('/vehicles'), API.get('/drivers')]);
      vehicles = vehicles.filter(v => v.status === 'ACTIVE' && v.fuelType !== 'ELECTRIC');
    } catch (e) { /* pas bloquant */ }
    const now = new Date().toISOString().slice(0, 16);
    Modal.open({
      icon: '⛽', title: 'Ajouter un plein',
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Véhicule *</label>
            <select class="form-input" id="af-veh">
              <option value="">— Sélectionner —</option>
              ${vehicles.map(v => `<option value="${v.id}">${v.licensePlate} — ${v.brand} ${v.model}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label class="form-label">Conducteur</label>
            <select class="form-input" id="af-drv">
              <option value="">— Sélectionner —</option>
              ${drivers.map(d => `<option value="${d.id}">${d.firstName} ${d.lastName}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Date & heure *</label><input class="form-input" id="af-date" type="datetime-local" value="${now}"/></div>
          <div class="form-group"><label class="form-label">Station</label><input class="form-input" id="af-station" placeholder="Total Paris 8e"/></div>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label class="form-label">Litres *</label><input class="form-input" id="af-liters" type="number" step="0.1" placeholder="50.0" oninput="App._calcFuel()"/></div>
          <div class="form-group"><label class="form-label">Prix/L (€) *</label><input class="form-input" id="af-ppl" type="number" step="0.001" placeholder="1.84" oninput="App._calcFuel()"/></div>
          <div class="form-group"><label class="form-label">Total (€)</label><input class="form-input" id="af-total" type="number" step="0.01" placeholder="92.00" style="background:rgba(0,229,160,0.05);border-color:rgba(0,229,160,0.2);"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Km au plein *</label><input class="form-input" id="af-mile" type="number" placeholder="87420"/></div>
          <div class="form-group"><label class="form-label">Type carburant *</label>
            <select class="form-input" id="af-ftype">
              <option value="DIESEL">Diesel</option>
              <option value="PETROL">Essence</option>
              <option value="HYBRID">Hybride</option>
            </select>
          </div>
        </div>`,
      onSave: async () => {
        const vehId  = document.getElementById('af-veh').value;
        const liters = parseFloat(document.getElementById('af-liters').value);
        const ppl    = parseFloat(document.getElementById('af-ppl').value);
        const mile   = parseInt(document.getElementById('af-mile').value);
        if (!vehId || !liters || !ppl || !mile) {
          Toast.warn('Véhicule, litres, prix/L et km sont obligatoires.'); return;
        }
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await API.post('/fuel', {
            vehicleId:      vehId,
            driverId:       document.getElementById('af-drv').value || undefined,
            fueledAt:       new Date(document.getElementById('af-date').value).toISOString(),
            fuelType:       document.getElementById('af-ftype').value,
            quantityLiters: liters,
            pricePerLiter:  ppl,
            totalCost:      parseFloat(document.getElementById('af-total').value) || undefined,
            mileageAtFuel:  mile,
            stationName:    document.getElementById('af-station').value.trim() || undefined,
          });
          await Pages.fuel?.render();
          Modal.close();
          Toast.success('✅ Plein enregistré');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Enregistrer';
        }
      }
    });
  },

  _calcFuel() {
    const l = parseFloat(document.getElementById('af-liters')?.value) || 0;
    const p = parseFloat(document.getElementById('af-ppl')?.value) || 0;
    const t = document.getElementById('af-total');
    if (t && l && p) t.value = (l * p).toFixed(2);
  },

  async openAddMaintenance(preVehId = '', preLabel = '', preScore = null) {
    let vehicles = [];
    try {
      const all = await API.get('/vehicles');
      vehicles = all.filter(v => v.status === 'ACTIVE');
    } catch (e) { /* pas bloquant */ }
    const today = new Date().toISOString().slice(0, 10);
    Modal.open({
      icon: '🔧', title: 'Nouvel ordre de réparation',
      wide: true,
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Véhicule *</label>
            <select class="form-input" id="am-veh">
              <option value="">— Sélectionner —</option>
              ${vehicles.map(v => `<option value="${v.id}" ${v.id===preVehId?'selected':''}>${v.licensePlate} — ${v.brand} ${v.model}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label class="form-label">Type</label>
            <select class="form-input" id="am-type">
              <option value="PREVENTIVE">Préventif</option>
              <option value="CURATIVE">Curatif</option>
            </select>
          </div>
        </div>
        <div class="form-group"><label class="form-label">Libellé *</label>
          <input class="form-input" id="am-label" placeholder="Vidange + filtres" value="${preLabel}"/></div>
        <div class="form-group"><label class="form-label">Description</label>
          <textarea class="form-input" id="am-desc" rows="2" placeholder="Détails de l'intervention...">${preScore ? `Score de risque IA : ${preScore}%` : ''}</textarea>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Garage</label>
            <input class="form-input" id="am-garage" placeholder="Garage Dupont"/></div>
          <div class="form-group"><label class="form-label">Date prévue *</label>
            <input class="form-input" id="am-date" type="date" value="${today}"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Main d'œuvre (€)</label>
            <input class="form-input" id="am-labor" type="number" placeholder="0" oninput="App._calcMaint()"/></div>
          <div class="form-group"><label class="form-label">Pièces (€)</label>
            <input class="form-input" id="am-parts" type="number" placeholder="0" oninput="App._calcMaint()"/></div>
        </div>
        <div class="form-group"><label class="form-label">Total estimé (€)</label>
          <input class="form-input" id="am-total" type="number" readonly style="opacity:0.7;"/>
        </div>
        ${preScore ? `<div style="background:rgba(0,229,160,0.05);border:1px solid rgba(0,229,160,0.15);border-radius:8px;padding:10px 12px;font-size:12px;color:var(--muted);">🤖 Pré-rempli depuis la prédiction IA · Score risque : ${preScore}%</div>` : ''}`,
      onSave: async () => {
        const vehId = document.getElementById('am-veh').value;
        const label = document.getElementById('am-label').value.trim();
        if (!vehId || !label) { Toast.warn('Véhicule et libellé obligatoires.'); return; }
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await API.post('/maintenance', {
            vehicleId:   vehId,
            type:        document.getElementById('am-type').value,
            label,
            description: document.getElementById('am-desc').value.trim() || undefined,
            garageName:  document.getElementById('am-garage').value.trim() || undefined,
            scheduledAt: document.getElementById('am-date').value || undefined,
            laborCost:   parseFloat(document.getElementById('am-labor').value) || undefined,
            partsCost:   parseFloat(document.getElementById('am-parts').value) || undefined,
            aiPredicted: !!preScore,
            aiRiskScore: preScore || undefined,
            aiPredictedPart: preLabel || undefined,
          });
          await Pages.maintenance?.render();
          Modal.close();
          Toast.success('✅ Ordre de réparation créé');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Enregistrer';
        }
      }
    });
  },

  _calcMaint() {
    const l = parseFloat(document.getElementById('am-labor')?.value) || 0;
    const p = parseFloat(document.getElementById('am-parts')?.value) || 0;
    const t = document.getElementById('am-total');
    if (t) t.value = (l + p).toFixed(2);
  },

  async openAddViolation() {
    let vehicles = [], drivers = [];
    try {
      [vehicles, drivers] = await Promise.all([API.get('/vehicles'), API.get('/drivers')]);
    } catch (e) { /* pas bloquant */ }
    const today = new Date().toISOString().slice(0, 10);
    Modal.open({
      icon: '⚠️', title: 'Ajouter une infraction',
      wide: true,
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Véhicule *</label>
            <select class="form-input" id="avi-veh">
              <option value="">— Sélectionner —</option>
              ${vehicles.map(v => `<option value="${v.id}">${v.licensePlate} — ${v.brand} ${v.model}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label class="form-label">Conducteur responsable</label>
            <select class="form-input" id="avi-drv">
              <option value="">— Sélectionner —</option>
              ${drivers.map(d => `<option value="${d.id}">${d.firstName} ${d.lastName}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Type *</label>
            <select class="form-input" id="avi-type">
              <option value="speeding">Excès de vitesse</option>
              <option value="parking">Stationnement interdit</option>
              <option value="red_light">Feu rouge</option>
              <option value="phone_use">Téléphone au volant</option>
              <option value="alcohol">Alcool / Stupéfiants</option>
              <option value="other">Autre</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Date *</label>
            <input class="form-input" id="avi-date" type="date" value="${today}"/></div>
        </div>
        <div class="form-group"><label class="form-label">Description</label>
          <input class="form-input" id="avi-desc" placeholder="Excès de vitesse 142 km/h — A6"/></div>
        <div class="form-group"><label class="form-label">Lieu</label>
          <input class="form-input" id="avi-loc" placeholder="A10, km 42, Massy"/></div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Montant (€) *</label>
            <input class="form-input" id="avi-amt" type="number" placeholder="135"/></div>
          <div class="form-group"><label class="form-label">Points perdus</label>
            <input class="form-input" id="avi-pts" type="number" min="0" max="6" placeholder="0"/></div>
        </div>`,
      onSave: async () => {
        const vehId = document.getElementById('avi-veh').value;
        const amt   = parseFloat(document.getElementById('avi-amt').value);
        if (!vehId || !amt) { Toast.warn('Véhicule et montant obligatoires.'); return; }
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await API.post('/violations', {
            vehicleId:     vehId,
            driverId:      document.getElementById('avi-drv').value || undefined,
            violationDate: document.getElementById('avi-date').value,
            type:          document.getElementById('avi-type').value,
            description:   document.getElementById('avi-desc').value.trim() || undefined,
            location:      document.getElementById('avi-loc').value.trim() || undefined,
            amount:        amt,
            pointsLost:    parseInt(document.getElementById('avi-pts').value) || 0,
          });
          await Pages.violations?.render();
          Modal.close();
          Toast.success('✅ Infraction enregistrée');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Enregistrer';
        }
      }
    });
  },

  async openAddClaim() {
    let vehicles = [], drivers = [];
    try {
      [vehicles, drivers] = await Promise.all([API.get('/vehicles'), API.get('/drivers')]);
    } catch (e) { /* pas bloquant */ }
    const today = new Date().toISOString().slice(0, 10);
    Modal.open({
      icon: '🛡️', title: 'Déclarer un sinistre',
      wide: true,
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Véhicule *</label>
            <select class="form-input" id="ac-veh">
              <option value="">— Sélectionner —</option>
              ${vehicles.map(v => `<option value="${v.id}">${v.licensePlate} — ${v.brand} ${v.model}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label class="form-label">Conducteur impliqué</label>
            <select class="form-input" id="ac-drv">
              <option value="">— Sélectionner —</option>
              ${drivers.map(d => `<option value="${d.id}">${d.firstName} ${d.lastName}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Type *</label>
            <select class="form-input" id="ac-type">
              <option value="accident">Accident</option>
              <option value="theft">Vol</option>
              <option value="vandalism">Vandalisme</option>
              <option value="natural_disaster">Catastrophe naturelle</option>
              <option value="other">Autre</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Date du sinistre *</label>
            <input class="form-input" id="ac-date" type="date" value="${today}"/></div>
        </div>
        <div class="form-group"><label class="form-label">Description *</label>
          <textarea class="form-input" id="ac-desc" rows="2" placeholder="Décrivez le sinistre..."></textarea></div>
        <div class="form-group"><label class="form-label">Lieu</label>
          <input class="form-input" id="ac-loc" placeholder="12 Rue de Paris, 75001 Paris"/></div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Assureur</label>
            <input class="form-input" id="ac-ins" placeholder="AXA Entreprises"/></div>
          <div class="form-group"><label class="form-label">Coût estimé (€)</label>
            <input class="form-input" id="ac-cost" type="number" placeholder="1500"/></div>
        </div>
        <div style="display:flex;gap:20px;margin-top:4px;">
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
            <input type="checkbox" id="ac-resp"> Conducteur responsable
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:13px;cursor:pointer;">
            <input type="checkbox" id="ac-third"> Tiers impliqué
          </label>
        </div>`,
      onSave: async () => {
        const vehId = document.getElementById('ac-veh').value;
        const desc  = document.getElementById('ac-desc').value.trim();
        if (!vehId || !desc) { Toast.warn('Véhicule et description obligatoires.'); return; }
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await API.post('/claims', {
            vehicleId:           vehId,
            driverId:            document.getElementById('ac-drv').value || undefined,
            claimDate:           document.getElementById('ac-date').value,
            type:                document.getElementById('ac-type').value,
            description:         desc,
            location:            document.getElementById('ac-loc').value.trim() || undefined,
            insurerName:         document.getElementById('ac-ins').value.trim() || undefined,
            estimatedCost:       parseFloat(document.getElementById('ac-cost').value) || undefined,
            isDriverResponsible: document.getElementById('ac-resp').checked,
            thirdPartyInvolved:  document.getElementById('ac-third').checked,
          });
          await Pages.claims?.render();
          Modal.close();
          Toast.success('✅ Sinistre déclaré');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Enregistrer';
        }
      }
    });
  },

  openAddEvent() {
    Toast.info('ℹ️ Calendrier — ajout d\'événements disponible dans la version Pro');
  },

  redirectPartner() {
    Toast.info('🔗 Redirection vers la plateforme partenaire Start & Stop...');
    setTimeout(() => window.open('https://example-partner-telematics.com', '_blank'), 1000);
  },

  handleSearch(q) {
    if (!q || q.length < 2) return;
    const v = DB.get('vehicles').filter(x =>
      x.licensePlate.toLowerCase().includes(q.toLowerCase()) ||
      x.brand.toLowerCase().includes(q.toLowerCase()) ||
      x.model.toLowerCase().includes(q.toLowerCase())
    );
    const d = DB.get('drivers').filter(x =>
      `${x.firstName} ${x.lastName}`.toLowerCase().includes(q.toLowerCase())
    );
    if (v.length) {
      Router.go('vehicles');
      document.querySelector('[data-page="vehicles"]').classList.add('active');
    } else if (d.length) {
      Router.go('drivers');
      document.querySelector('[data-page="drivers"]').classList.add('active');
    }
  }
};

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());
