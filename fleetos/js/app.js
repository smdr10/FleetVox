// ══════════════════════════════════════════════════════
// app.js — Main application controller
// ══════════════════════════════════════════════════════

// Page registry — initialisé dans index.html avant les pages

const App = {

  init() {
    DB.init();
    const params = new URLSearchParams(location.search);

    // Détecter un lien de vérification email (?verify=TOKEN)
    const verifyToken = params.get('verify');
    if (verifyToken) {
      history.replaceState(null, '', location.pathname);
      API.get('/auth/verify/' + verifyToken)
        .then(res => {
          const ok = document.getElementById('login-ok');
          if (ok) { ok.textContent = '✅ ' + (res.message || 'Email vérifié. Vous pouvez vous connecter.'); ok.style.display = 'block'; }
        })
        .catch(e => {
          const err = document.getElementById('login-err');
          if (err) { err.textContent = e.message || 'Lien invalide ou expiré.'; err.style.display = 'block'; }
        });
      return;
    }

    // Détecter un lien d'invitation conducteur (?invite=TOKEN)
    const inviteToken = params.get('invite');
    if (inviteToken) {
      AuthUI.loadInvite(inviteToken);
      return;
    }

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
    const role = Auth.currentUser?.role;
    if (role === 'ADMIN' || role === 'admin') {
      Router.go('admin');
    } else if (role === 'DRIVER') {
      Router.go('driver-dashboard');
    } else {
      Router.go('dashboard');
      Pages.alerts.render().catch(() => {});
    }
  },

  updateSidebar() {
    const u = Auth.currentUser;
    if (!u) return;
    const av = document.getElementById('sb-avatar');
    av.textContent = u.avatar || ((u.firstName?.[0] || '') + (u.lastName?.[0] || '')).toUpperCase() || '?';
    av.style.width = '30px';
    av.style.height = '30px';
    av.style.fontSize = '11px';
    document.getElementById('sb-name').textContent = `${u.firstName} ${u.lastName}`;
    document.getElementById('sb-role').textContent = H.roleLabel(u.role);

    const role = (u.role || '').toUpperCase();
    const isDriver = role === 'DRIVER';
    const isAdmin  = role === 'ADMIN';

    // Sections FM uniquement — masquées pour DRIVER et ADMIN
    ['nav-fm-principal', 'nav-fm-operations', 'nav-fm-safety', 'nav-fm-management'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.display = (isDriver || isAdmin) ? 'none' : '';
    });

    // Section DRIVER uniquement
    const driverSection = document.getElementById('nav-driver-section');
    if (driverSection) driverSection.style.display = isDriver ? '' : 'none';

    // Section ADMIN
    const adminSection = document.getElementById('nav-admin-section');
    if (adminSection) adminSection.style.display = isAdmin ? '' : 'none';

    if (isDriver || isAdmin) return; // Les badges FM ne sont pas pertinents pour DRIVER ni ADMIN

    // Badge counts — cache API si disponible, sinon fallback SEED_DATA
    const vehicles = Pages.vehicles?._cache  ?? DB.get('vehicles');
    const maint    = Pages.maintenance?._cache ?? DB.get('maintenance');
    const vios     = Pages.violations?._cache  ?? DB.get('violations');
    const alerts   = Pages.alerts?._cache      ?? DB.get('alerts');
    const nbVeh  = document.getElementById('nb-vehicles');
    const nbMaint = document.getElementById('nb-maint');
    const nbVios  = document.getElementById('nb-violations');
    const nbAlerts = document.getElementById('nb-alerts');
    const nbNotif  = document.getElementById('nb-notif');
    const notifDot = document.getElementById('notif-dot');
    if (nbVeh)    nbVeh.textContent    = vehicles.length;
    if (nbMaint)  nbMaint.textContent  = maint.filter(m => !['done','cancelled','DONE','CANCELLED'].includes(m.status)).length;
    if (nbVios)   nbVios.textContent   = vios.filter(v => ['pending','PENDING'].includes(v.status)).length;
    const activeAlerts = alerts.filter(a => !['RESOLVED','resolved'].includes(a.status)).length;
    if (nbAlerts)  nbAlerts.textContent  = activeAlerts || '';
    if (nbNotif)   nbNotif.textContent   = activeAlerts || '';
    const newAlerts = alerts.filter(a => ['NEW','new'].includes(a.status)).length;
    if (notifDot)  notifDot.style.display = newAlerts > 0 ? '' : 'none';
  },

  logout() {
    Auth.logout();
    API.clearToken();
    document.getElementById('appScreen').classList.remove('visible');
    document.getElementById('authScreen').style.display = 'flex';
    document.getElementById('login-email').value = '';
    document.getElementById('login-pwd').value = '';
  },

  _onFileChange(inputId, nameId, iconId) {
    const file = document.getElementById(inputId)?.files?.[0];
    const nameEl = document.getElementById(nameId);
    const iconEl = document.getElementById(iconId);
    if (!file || !nameEl || !iconEl) return;
    const ext = file.name.split('.').pop().toLowerCase();
    iconEl.textContent = ext === 'pdf' ? '📕' : '🖼️';
    nameEl.textContent = file.name.length > 22 ? file.name.slice(0, 20) + '…' : file.name;
    nameEl.style.color = 'var(--accent)';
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
              <option value="MINIBUS">Mini-car</option>
              <option value="CAR">Car</option>
            </select>
          </div>
          <div class="form-group"><label class="form-label">Carburant *</label>
            <select class="form-input" id="av-fuel">
              <option value="DIESEL" selected>Diesel</option>
              <option value="PETROL">Essence</option>
              <option value="ELECTRIC">Électrique</option>
              <option value="HYBRID">Hybride</option>
              <option value="HYBRID_PETROL">Hybride essence</option>
              <option value="HYBRID_DIESEL">Hybride diesel</option>
              <option value="ETHANOL">Éthanol (E85)</option>
              <option value="GPL">GPL</option>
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
        </div>

        <div style="margin-top:16px;border-top:1px solid var(--border);padding-top:16px;">
          <div style="font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:12px;">📎 Pièces justificatives</div>
          <div class="form-grid-3">
            <div class="form-group">
              <label class="form-label">Carte grise <span style="color:var(--danger)">*</span></label>
              <label id="av-cg-label" style="display:flex;align-items:center;gap:8px;background:var(--surface2);border:1.5px dashed var(--border);border-radius:8px;padding:10px 12px;cursor:pointer;font-size:12px;color:var(--muted);transition:border-color .2s;" onmouseenter="this.style.borderColor='var(--accent)'" onmouseleave="this.style.borderColor='var(--border)'">
                <span id="av-cg-icon">📄</span>
                <span id="av-cg-name">Choisir un fichier…</span>
                <input type="file" id="av-cg" accept=".pdf,.jpg,.jpeg,.png" style="display:none" onchange="App._onFileChange('av-cg','av-cg-name','av-cg-icon')"/>
              </label>
              <div style="font-size:10px;color:var(--muted);margin-top:3px;">PDF, JPG ou PNG · max 10 Mo</div>
            </div>
            <div class="form-group">
              <label class="form-label">Contrôle technique <span style="color:var(--danger)">*</span></label>
              <label id="av-ct-label" style="display:flex;align-items:center;gap:8px;background:var(--surface2);border:1.5px dashed var(--border);border-radius:8px;padding:10px 12px;cursor:pointer;font-size:12px;color:var(--muted);transition:border-color .2s;" onmouseenter="this.style.borderColor='var(--accent)'" onmouseleave="this.style.borderColor='var(--border)'">
                <span id="av-ctf-icon">📄</span>
                <span id="av-ctf-name">Choisir un fichier…</span>
                <input type="file" id="av-ctf" accept=".pdf,.jpg,.jpeg,.png" style="display:none" onchange="App._onFileChange('av-ctf','av-ctf-name','av-ctf-icon')"/>
              </label>
              <div style="font-size:10px;color:var(--muted);margin-top:3px;">PDF, JPG ou PNG · max 10 Mo</div>
            </div>
            <div class="form-group">
              <label class="form-label">Assurance <span style="color:var(--danger)">*</span></label>
              <label id="av-ins-label" style="display:flex;align-items:center;gap:8px;background:var(--surface2);border:1.5px dashed var(--border);border-radius:8px;padding:10px 12px;cursor:pointer;font-size:12px;color:var(--muted);transition:border-color .2s;" onmouseenter="this.style.borderColor='var(--accent)'" onmouseleave="this.style.borderColor='var(--border)'">
                <span id="av-ins-icon">📄</span>
                <span id="av-ins-name">Choisir un fichier…</span>
                <input type="file" id="av-insf" accept=".pdf,.jpg,.jpeg,.png" style="display:none" onchange="App._onFileChange('av-insf','av-ins-name','av-ins-icon')"/>
              </label>
              <div style="font-size:10px;color:var(--muted);margin-top:3px;">PDF, JPG ou PNG · max 10 Mo</div>
            </div>
          </div>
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
        const cgFile  = document.getElementById('av-cg')?.files?.[0];
        const ctfFile = document.getElementById('av-ctf')?.files?.[0];
        const insFile = document.getElementById('av-insf')?.files?.[0];
        if (!cgFile || !ctfFile || !insFile) {
          Toast.warn('Carte grise, contrôle technique et assurance sont obligatoires.');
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
            ctExpiry:        document.getElementById('av-ct').value || undefined,
            insuranceExpiry: document.getElementById('av-ins').value || undefined,
            driverId:        document.getElementById('av-driver').value || undefined,
          };
          const vehicle = await API.post('/vehicles', dto);

          // Upload des pièces jointes
          btn.textContent = 'Upload des documents...';
          const fd = new FormData();
          fd.append('carteGrise', cgFile);
          fd.append('controleTechnique', ctfFile);
          fd.append('assurance', insFile);
          await fetch(`http://127.0.0.1:3000/api/vehicles/${vehicle.id}/documents`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${API.getToken()}` },
            body: fd,
          }).then(r => { if (!r.ok) throw new Error('Upload documents échoué'); });

          await Pages.vehicles?.render();
          Pages.dashboard?.render();
          Modal.close();
          Toast.success(`✅ ${plate} ajouté avec ses documents`);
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
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Date délivrance</label>
            <input class="form-input" id="ad-liciss" type="date"/></div>
          <div class="form-group"><label class="form-label">Pays de délivrance</label>
            <input class="form-input" id="ad-liccountry" placeholder="France"/></div>
        </div>
        <div class="form-grid-2">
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
        </div>

        <div style="margin-top:16px;border-top:1px solid var(--border);padding-top:16px;">
          <div style="font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:0.5px;margin-bottom:12px;">📎 Pièces justificatives </div>
          <div class="form-grid-2">
            <div class="form-group">
              <label class="form-label">Pièce d'identité</label>
              <label style="display:flex;align-items:center;gap:8px;background:var(--surface2);border:1.5px dashed var(--border);border-radius:8px;padding:10px 12px;cursor:pointer;font-size:12px;color:var(--muted);transition:border-color .2s;" onmouseenter="this.style.borderColor='var(--accent)'" onmouseleave="this.style.borderColor='var(--border)'">
                <span id="ad-id-icon">📄</span>
                <span id="ad-id-name">Choisir un fichier…</span>
                <input type="file" id="ad-idf" accept=".pdf,.jpg,.jpeg,.png" style="display:none" onchange="App._onFileChange('ad-idf','ad-id-name','ad-id-icon')"/>
              </label>
              <div style="font-size:10px;color:var(--muted);margin-top:3px;">PDF, JPG ou PNG · max 10 Mo</div>
            </div>
            <div class="form-group">
              <label class="form-label">Permis de conduire</label>
              <label style="display:flex;align-items:center;gap:8px;background:var(--surface2);border:1.5px dashed var(--border);border-radius:8px;padding:10px 12px;cursor:pointer;font-size:12px;color:var(--muted);transition:border-color .2s;" onmouseenter="this.style.borderColor='var(--accent)'" onmouseleave="this.style.borderColor='var(--border)'">
                <span id="ad-lic-icon">📄</span>
                <span id="ad-lic-name">Choisir un fichier…</span>
                <input type="file" id="ad-licf" accept=".pdf,.jpg,.jpeg,.png" style="display:none" onchange="App._onFileChange('ad-licf','ad-lic-name','ad-lic-icon')"/>
              </label>
              <div style="font-size:10px;color:var(--muted);margin-top:3px;">PDF, JPG ou PNG · max 10 Mo</div>
            </div>
          </div>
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
          const driver = await API.post('/drivers', {
            firstName:       first,
            lastName:        last,
            email,
            phone:           document.getElementById('ad-phone').value.trim() || undefined,
            birthDate:       document.getElementById('ad-birth').value || undefined,
            licenseNumber:   licnum,
            licenseCategory: document.getElementById('ad-cat').value.trim() || undefined,
            licenseIssuedAt:      document.getElementById('ad-liciss').value || undefined,
            licenseIssuedCountry: document.getElementById('ad-liccountry').value.trim() || undefined,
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

          // Upload des pièces jointes si fournies
          const idFile  = document.getElementById('ad-idf')?.files?.[0];
          const licFile = document.getElementById('ad-licf')?.files?.[0];
          if (idFile || licFile) {
            btn.textContent = 'Upload des documents...';
            const fd = new FormData();
            if (idFile)  fd.append('identityDoc', idFile);
            if (licFile) fd.append('licenseDoc',  licFile);
            await fetch(`${API.BASE}/drivers/${driver.id}/documents`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${API.getToken()}` },
              body: fd,
            }).then(r => { if (!r.ok) throw new Error('Upload documents échoué'); });
          }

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
              <option value="ELECTRIC">Électrique</option>
              <option value="ETHANOL">Éthanol (E85)</option>
              <option value="GPL">GPL</option>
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
    let vehicles = [], drivers = [];
    try {
      [vehicles, drivers] = await Promise.all([
        API.get('/vehicles').then(all => all.filter(v => v.status === 'ACTIVE')),
        API.get('/drivers').catch(() => []),
      ]);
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
        <div class="form-group"><label class="form-label">Conducteur concerné <span style="color:var(--muted);font-size:11px;">(optionnel — pour notifier le conducteur)</span></label>
          <select class="form-input" id="am-driver">
            <option value="">— Aucun conducteur spécifique —</option>
            ${drivers.map(d => `<option value="${d.id}">${H.esc(d.firstName)} ${H.esc(d.lastName)}</option>`).join('')}
          </select>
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
        <div class="form-group">
          <label class="form-label">Pièce jointe (devis, facture, bon de commande — PDF ou image, max 10 Mo)</label>
          <input class="form-input" id="am-file" type="file" accept=".pdf,.jpg,.jpeg,.png"
            style="padding:6px;"
            onchange="document.getElementById('am-filename').textContent = this.files[0]?.name || ''"/>
          <div id="am-filename" style="font-size:12px;color:var(--muted);margin-top:4px;"></div>
        </div>
        ${preScore ? `<div style="background:rgba(0,229,160,0.05);border:1px solid rgba(0,229,160,0.15);border-radius:8px;padding:10px 12px;font-size:12px;color:var(--muted);">🤖 Pré-rempli depuis la prédiction IA · Score risque : ${preScore}%</div>` : ''}`,
      onSave: async () => {
        const vehId = document.getElementById('am-veh').value;
        const label = document.getElementById('am-label').value.trim();
        if (!vehId || !label) { Toast.warn('Véhicule et libellé obligatoires.'); return; }
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          let attachmentUrl;
          const fileInput = document.getElementById('am-file');
          if (fileInput.files[0]) {
            const fd = new FormData();
            fd.append('file', fileInput.files[0]);
            const res = await fetch(`${API.BASE}/maintenance/upload`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${API.getToken()}` },
              body: fd,
            });
            if (!res.ok) throw new Error('Échec upload pièce jointe');
            attachmentUrl = (await res.json()).url;
          }
          await API.post('/maintenance', {
            vehicleId:   vehId,
            driverId:    document.getElementById('am-driver').value || undefined,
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
            attachmentUrl,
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
        </div>
        <div class="form-group">
          <label class="form-label">Pièce jointe (avis, PV, photo — PDF ou image, max 10 Mo)</label>
          <input class="form-input" id="avi-file" type="file" accept=".pdf,.jpg,.jpeg,.png"
            style="padding:6px;"
            onchange="document.getElementById('avi-filename').textContent = this.files[0]?.name || ''"/>
          <div id="avi-filename" style="font-size:12px;color:var(--muted);margin-top:4px;"></div>
        </div>`,
      onSave: async () => {
        const vehId = document.getElementById('avi-veh').value;
        const amt   = parseFloat(document.getElementById('avi-amt').value);
        if (!vehId || !amt) { Toast.warn('Véhicule et montant obligatoires.'); return; }
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          let attachmentUrl;
          const fileInput = document.getElementById('avi-file');
          if (fileInput.files[0]) {
            const fd = new FormData();
            fd.append('file', fileInput.files[0]);
            const res = await fetch(`${API.BASE}/violations/upload`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${API.getToken()}` },
              body: fd,
            });
            if (!res.ok) throw new Error('Échec upload pièce jointe');
            attachmentUrl = (await res.json()).url;
          }
          await API.post('/violations', {
            vehicleId:     vehId,
            driverId:      document.getElementById('avi-drv').value || undefined,
            violationDate: document.getElementById('avi-date').value,
            type:          document.getElementById('avi-type').value,
            description:   document.getElementById('avi-desc').value.trim() || undefined,
            location:      document.getElementById('avi-loc').value.trim() || undefined,
            amount:        amt,
            pointsLost:    parseInt(document.getElementById('avi-pts').value) || 0,
            attachmentUrl,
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
          <div class="form-group"><label class="form-label">N° contrat d'assurance</label>
            <input class="form-input" id="ac-contract" placeholder="POL-2024-000123"/></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Date de souscription</label>
            <input class="form-input" id="ac-insstart" type="date"/></div>
          <div class="form-group"><label class="form-label">Date de fin de contrat</label>
            <input class="form-input" id="ac-insend" type="date"/></div>
        </div>
        <div class="form-group"><label class="form-label">Coût estimé (€)</label>
          <input class="form-input" id="ac-cost" type="number" placeholder="1500"/></div>
        <div class="form-group">
          <label class="form-label">Pièce jointe (devis, facture, PV — PDF ou image, max 10 Mo)</label>
          <input class="form-input" id="ac-file" type="file" accept=".pdf,.jpg,.jpeg,.png"
            style="padding:6px;"
            onchange="document.getElementById('ac-filename').textContent = this.files[0]?.name || ''"/>
          <div id="ac-filename" style="font-size:12px;color:var(--muted);margin-top:4px;"></div>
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
          // Upload pièce jointe si présente
          let attachmentUrl;
          const fileInput = document.getElementById('ac-file');
          if (fileInput.files[0]) {
            const fd = new FormData();
            fd.append('file', fileInput.files[0]);
            const res = await fetch(`${API.BASE}/claims/upload`, {
              method: 'POST',
              headers: { Authorization: `Bearer ${API.getToken()}` },
              body: fd,
            });
            if (!res.ok) throw new Error('Échec upload pièce jointe');
            const data = await res.json();
            attachmentUrl = data.url;
          }

          await API.post('/claims', {
            vehicleId:               vehId,
            driverId:                document.getElementById('ac-drv').value || undefined,
            claimDate:               document.getElementById('ac-date').value,
            type:                    document.getElementById('ac-type').value,
            description:             desc,
            location:                document.getElementById('ac-loc').value.trim() || undefined,
            insurerName:             document.getElementById('ac-ins').value.trim() || undefined,
            insuranceContractNumber: document.getElementById('ac-contract').value.trim() || undefined,
            insuranceStartDate:      document.getElementById('ac-insstart').value || undefined,
            insuranceEndDate:        document.getElementById('ac-insend').value || undefined,
            estimatedCost:           parseFloat(document.getElementById('ac-cost').value) || undefined,
            isDriverResponsible:     document.getElementById('ac-resp').checked,
            thirdPartyInvolved:      document.getElementById('ac-third').checked,
            attachmentUrl,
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

  async openAddContract(existing = null) {
    let vehicles = [];
    try {
      const all = await API.get('/vehicles');
      vehicles = all.filter(v => v.status === 'ACTIVE');
    } catch (e) { /* pas bloquant */ }

    const isEdit = !!existing;
    const today  = new Date().toISOString().slice(0, 10);
    const types  = ['LOA', 'LLD', 'CREDIT_CLASSIQUE', 'CREDIT_BAIL', 'VENTE'];
    const typeLabels = { LOA:'LOA', LLD:'LLD', CREDIT_CLASSIQUE:'Crédit classique', CREDIT_BAIL:'Crédit-bail', VENTE:'Vente' };

    Modal.open({
      icon: '📋',
      title: isEdit ? `Modifier ${existing.contractNumber}` : 'Nouveau contrat',
      wide: true,
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Véhicule *</label>
            <select class="form-input" id="ac2-veh">
              <option value="">— Sélectionner —</option>
              ${vehicles.map(v => `<option value="${v.id}" ${isEdit && existing.vehicleId===v.id?'selected':''}>${v.licensePlate} — ${v.brand} ${v.model}</option>`).join('')}
            </select>
          </div>
          <div class="form-group"><label class="form-label">Type de contrat *</label>
            <select class="form-input" id="ac2-type" onchange="App._loadContractTemplate()">
              <option value="">— Sélectionner —</option>
              ${types.map(t => `<option value="${t}" ${isEdit && existing.type===t?'selected':''}>${typeLabels[t]}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="form-group" id="ac2-clauses-wrap" style="${isEdit ? '' : 'display:none;'}">
          <label class="form-label">Clauses du contrat <button type="button" class="btn btn-ghost btn-xs" onclick="App._addClause()" style="margin-left:8px;">+ Clause</button></label>
          <div id="ac2-clauses">${isEdit ? App._renderClausesEditor(existing.clauses) : ''}</div>
        </div>

        <div style="background:rgba(0,229,160,0.04);border:1px solid rgba(0,229,160,0.12);border-radius:8px;padding:14px;margin-bottom:12px;">
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:10px;">Partie B — Client / Locataire</div>
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Nom / Raison sociale *</label>
              <input class="form-input" id="ac2-bname" placeholder="SARL Martin Transport" value="${isEdit ? existing.partyBName : ''}"/></div>
            <div class="form-group"><label class="form-label">Email *</label>
              <input class="form-input" id="ac2-bemail" type="email" placeholder="contact@client.fr" value="${isEdit ? existing.partyBEmail : ''}"/></div>
          </div>
          <div class="form-group"><label class="form-label">Adresse *</label>
            <input class="form-input" id="ac2-baddr" placeholder="12 rue de la Paix, 75001 Paris" value="${isEdit ? existing.partyBAddress : ''}"/></div>
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">SIRET</label>
              <input class="form-input" id="ac2-bsiret" placeholder="123 456 789 00012" value="${isEdit ? (existing.partyBSiret||'') : ''}"/></div>
            <div class="form-group"><label class="form-label">Téléphone</label>
              <input class="form-input" id="ac2-bphone" placeholder="06 12 34 56 78" value="${isEdit ? (existing.partyBPhone||'') : ''}"/></div>
          </div>
        </div>

        <div style="background:rgba(99,102,241,0.04);border:1px solid rgba(99,102,241,0.12);border-radius:8px;padding:14px;">
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;margin-bottom:10px;">Conditions financières</div>
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Montant * (€/mois ou prix vente)</label>
              <input class="form-input" id="ac2-amount" type="number" step="0.01" placeholder="850.00" value="${isEdit ? existing.amount : ''}"/></div>
            <div class="form-group"><label class="form-label">Apport / 1er loyer majoré (€)</label>
              <input class="form-input" id="ac2-deposit" type="number" step="0.01" placeholder="0.00" value="${isEdit ? (existing.deposit||'') : ''}"/></div>
          </div>
          <div class="form-grid-2">
            <div class="form-group"><label class="form-label">Date début *</label>
              <input class="form-input" id="ac2-start" type="date" value="${isEdit ? existing.startDate?.slice(0,10) : today}"/></div>
            <div class="form-group"><label class="form-label">Date fin</label>
              <input class="form-input" id="ac2-end" type="date" value="${isEdit ? (existing.endDate?.slice(0,10)||'') : ''}"/></div>
          </div>
          <div class="form-group" id="ac2-km-wrap">
            <label class="form-label">Kilométrage contractuel (km/an) — LOA / LLD</label>
            <input class="form-input" id="ac2-km" type="number" placeholder="20000" value="${isEdit ? (existing.mileageLimit||'') : ''}"/>
          </div>
        </div>`,
      onSave: async () => {
        const vehId   = document.getElementById('ac2-veh').value;
        const type    = document.getElementById('ac2-type').value;
        const bname   = document.getElementById('ac2-bname').value.trim();
        const bemail  = document.getElementById('ac2-bemail').value.trim();
        const baddr   = document.getElementById('ac2-baddr').value.trim();
        const amount  = parseFloat(document.getElementById('ac2-amount').value);
        const start   = document.getElementById('ac2-start').value;
        const clauses = App._collectClauses();

        if (!vehId || !type || !bname || !bemail || !baddr || !amount || !start) {
          Toast.warn('Champs obligatoires manquants (véhicule, type, Partie B, montant, date début).'); return;
        }
        if (!clauses.length) { Toast.warn('Le contrat doit avoir au moins une clause.'); return; }

        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          const payload = {
            vehicleId:   vehId,
            type,
            partyBName:    bname,
            partyBEmail:   bemail,
            partyBAddress: baddr,
            partyBSiret:   document.getElementById('ac2-bsiret').value.trim() || undefined,
            partyBPhone:   document.getElementById('ac2-bphone').value.trim() || undefined,
            startDate:   start,
            endDate:     document.getElementById('ac2-end').value || undefined,
            amount,
            deposit:     parseFloat(document.getElementById('ac2-deposit').value) || undefined,
            mileageLimit: parseInt(document.getElementById('ac2-km').value) || undefined,
            clauses,
          };
          if (isEdit) {
            await API.patch(`/contracts/${existing.id}`, payload);
          } else {
            await API.post('/contracts', payload);
          }
          await Pages.contracts?.render();
          Modal.close();
          Toast.success(isEdit ? '✅ Contrat mis à jour' : '✅ Contrat créé (brouillon)');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Enregistrer';
        }
      },
      saveLabel: isEdit ? 'Mettre à jour' : 'Enregistrer le brouillon',
    });

    // Si édition avec type déjà défini, afficher les clauses
    if (isEdit && existing.type) {
      setTimeout(() => {
        const sel = document.getElementById('ac2-type');
        if (sel) sel.dispatchEvent(new Event('change'));
      }, 50);
    }
  },

  async _loadContractTemplate() {
    const type = document.getElementById('ac2-type')?.value;
    if (!type) return;
    const wrapPre = document.getElementById('ac2-clauses-wrap');
    const containerPre = document.getElementById('ac2-clauses');
    if (!wrapPre || !containerPre) return;
    wrapPre.style.display = '';
    containerPre.innerHTML = '<div style="color:var(--muted);font-size:12px;padding:8px;">Chargement des clauses...</div>';
    try {
      const tpl = await API.get(`/contracts/templates/${type}`);
      // Re-query après l'await — le modal peut avoir été fermé/remplacé entre-temps
      const container = document.getElementById('ac2-clauses');
      if (!container) return;
      container.innerHTML = this._renderClausesEditor(tpl.clauses);
    } catch (e) {
      const container = document.getElementById('ac2-clauses');
      if (!container) return;
      container.innerHTML = '<div style="color:var(--danger);font-size:12px;">Impossible de charger le template</div>';
    }
    // Afficher/masquer km selon le type
    const kmWrap = document.getElementById('ac2-km-wrap');
    if (kmWrap) kmWrap.style.display = ['LOA', 'LLD'].includes(type) ? '' : 'none';
  },

  _renderClausesEditor(clauses) {
    if (!Array.isArray(clauses)) return '';
    return clauses.map((cl, i) => `
      <div class="clause-item" data-id="${cl.id || 'c'+i}" style="border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:8px;position:relative;">
        <button type="button" class="btn btn-ghost btn-xs" style="position:absolute;top:8px;right:8px;color:var(--danger);"
          onclick="this.closest('.clause-item').remove()">✕</button>
        <div class="form-group">
          <label class="form-label">Titre</label>
          <input class="form-input clause-titre" value="${(cl.titre||'').replace(/"/g,'&quot;')}" placeholder="Titre de la clause"/>
        </div>
        <div class="form-group">
          <label class="form-label">Contenu</label>
          <textarea class="form-input clause-contenu" rows="3" style="resize:vertical;">${cl.contenu||''}</textarea>
        </div>
      </div>`).join('');
  },

  _addClause() {
    const container = document.getElementById('ac2-clauses');
    if (!container) return;
    const id = 'c-' + Date.now();
    const div = document.createElement('div');
    div.className = 'clause-item';
    div.setAttribute('data-id', id);
    div.style.cssText = 'border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:8px;position:relative;';
    div.innerHTML = `
      <button type="button" class="btn btn-ghost btn-xs" style="position:absolute;top:8px;right:8px;color:var(--danger);" onclick="this.closest('.clause-item').remove()">✕</button>
      <div class="form-group"><label class="form-label">Titre</label><input class="form-input clause-titre" placeholder="Titre de la clause"/></div>
      <div class="form-group"><label class="form-label">Contenu</label><textarea class="form-input clause-contenu" rows="3" style="resize:vertical;"></textarea></div>`;
    container.appendChild(div);
  },

  _collectClauses() {
    return [...document.querySelectorAll('#ac2-clauses .clause-item')].map((item, i) => ({
      id:     item.dataset.id || 'c' + i,
      titre:  item.querySelector('.clause-titre')?.value.trim() || '',
      contenu: item.querySelector('.clause-contenu')?.value.trim() || '',
    })).filter(c => c.titre || c.contenu);
  },

  redirectPartner() {
    Toast.info('🔗 Redirection vers la plateforme partenaire Start & Stop...');
    setTimeout(() => window.open('https://example-partner-telematics.com', '_blank'), 1000);
  },

  handleSearch(q) {
    if (!q || q.length < 2) return;
    const ql       = q.toLowerCase();
    const vehicles = Pages.vehicles?._cache ?? [];
    const drivers  = Pages.drivers?._cache  ?? [];
    const v = vehicles.filter(x =>
      x.licensePlate.toLowerCase().includes(ql) ||
      x.brand.toLowerCase().includes(ql) ||
      x.model.toLowerCase().includes(ql)
    );
    const d = drivers.filter(x =>
      `${x.firstName} ${x.lastName}`.toLowerCase().includes(ql)
    );
    if (v.length)      Router.go('vehicles');
    else if (d.length) Router.go('drivers');
  }
};

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());
