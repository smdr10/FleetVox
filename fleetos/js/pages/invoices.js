// ══════════════════════════════════════════════════════
// pages/invoices.js — Pages.billing (Facturation & TCO)
// Connecté à l'API : /invoices, /invoices/tco, /invoices/anomalies
// ══════════════════════════════════════════════════════

Pages.billing = {
  _invoices: [],
  _vehicles: [],

  // ── Chargement initial ────────────────────────────────
  async render() {
    try {
      const [invs, vehs] = await Promise.all([
        API.get('/invoices'),
        API.get('/vehicles').catch(() => []),
      ]);
      this._invoices = invs;
      this._vehicles = vehs;
    } catch (e) {
      this._invoices = [];
      Toast.warn('Erreur chargement factures : ' + e.message);
    }
    this._renderStats();
    this._renderInvoicesTab();
    this._populateVehicleSelect();
  },

  // ── Stats ─────────────────────────────────────────────
  _renderStats() {
    const now = new Date();
    const m = now.getMonth() + 1, y = now.getFullYear();
    const monthInvs = this._invoices.filter(i =>
      i.periodMonth === m && i.periodYear === y && ['ISSUED','PAID'].includes(i.status));
    const caMonth   = monthInvs.reduce((s, i) => s + i.totalTTC, 0);
    const issued    = this._invoices.filter(i => i.status === 'ISSUED');
    const sumIssued = issued.reduce((s, i) => s + i.totalTTC, 0);
    const drafts    = this._invoices.filter(i => i.status === 'DRAFT');
    const overdue   = this._invoices.filter(i => i.status === 'OVERDUE');
    const sumOvd    = overdue.reduce((s, i) => s + i.totalTTC, 0);

    document.getElementById('billing-stats').innerHTML = `
      <div class="stat-card">
        <div class="stat-label">CA du mois (TTC)</div>
        <div class="stat-value">${H.eur(caMonth)}</div>
        <div class="stat-sub">${monthInvs.length} facture(s) — ${this._monthLabel(m)} ${y}</div>
      </div>
      <div class="stat-card ${issued.length ? 'info' : ''}">
        <div class="stat-label">Factures impayées</div>
        <div class="stat-value">${issued.length}</div>
        <div class="stat-sub">${H.eur(sumIssued)} en attente · ${drafts.length} brouillon(s)</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">En retard</div>
        <div class="stat-value" style="${overdue.length ? 'color:var(--danger)' : ''}">${overdue.length}</div>
        <div class="stat-sub">${overdue.length ? H.eur(sumOvd) + ' à recouvrer' : 'Aucun retard'}</div>
      </div>`;
  },

  // ── Onglets ───────────────────────────────────────────
  switchTab(tab, el) {
    document.querySelectorAll('#pg-billing .tab').forEach(t => t.classList.remove('active'));
    if (el) el.classList.add('active');
    ['invoices', 'anomalies', 'tco'].forEach(t => {
      const div = document.getElementById('billing-tab-' + t);
      if (div) div.style.display = t === tab ? '' : 'none';
    });
    if (tab === 'anomalies') this._loadAnomalies();
  },

  // ── Tab : Factures ────────────────────────────────────
  _renderInvoicesTab() {
    document.getElementById('invoices-tbody').innerHTML = this._invoices.length
      ? this._invoices.map(inv => `<tr>
          <td class="mono" style="white-space:nowrap;font-size:12px">
            ${inv.type === 'CREDIT_NOTE' ? '<span style="font-size:10px;background:rgba(255,160,0,0.15);color:var(--warn);border-radius:3px;padding:1px 5px;margin-right:4px;vertical-align:middle;">AVOIR</span>' : ''}${inv.invoiceNumber}
          </td>
          <td style="font-size:12px">${this._period(inv.periodMonth, inv.periodYear)}</td>
          <td style="font-size:12px;max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${inv.clientName}">${inv.clientName}</td>
          <td class="mono" style="text-align:right">${H.eur(inv.totalHT)}</td>
          <td class="mono" style="text-align:right">${H.eur(inv.totalVAT)}</td>
          <td class="mono" style="text-align:right"><strong>${H.eur(inv.totalTTC)}</strong></td>
          <td>${this._statusPill(inv.status, inv.type)}</td>
          <td style="font-size:12px">${this._dueCell(inv)}</td>
          <td>${this._rowActions(inv)}</td>
        </tr>`).join('')
      : `<tr><td colspan="9">${H.empty('💰', 'Aucune facture — cliquez sur « + Générer »')}</td></tr>`;
  },

  // ── Tab : Anomalies ───────────────────────────────────
  async _loadAnomalies() {
    const body = document.getElementById('billing-anomalies-content');
    body.innerHTML = `<p style="color:var(--muted);font-size:13px;padding:16px 0">Chargement...</p>`;
    try {
      const now = new Date();
      const data = await API.get(
        `/invoices/anomalies?month=${now.getMonth() + 1}&year=${now.getFullYear()}`
      );
      const list = Array.isArray(data) ? data : (data.anomalies || []);
      if (!list.length) {
        body.innerHTML = `<div class="card"><div class="card-body" style="padding:24px">${H.empty('✅', 'Aucune anomalie détectée ce mois')}</div></div>`;
        return;
      }
      body.innerHTML = list.map(a => `
        <div class="card" style="margin-bottom:10px">
          <div class="card-header">
            <span>${this._anomalyIcon(a.type)}</span>
            <span class="card-title" style="font-size:14px">${this._anomalyLabel(a.type)}</span>
            <span style="margin-left:auto">${this._sevPill(a.severity)}</span>
          </div>
          <div style="padding:10px 16px 12px">
            <p style="margin:0 0 4px;font-size:13px">${a.message || ''}</p>
            ${a.vehicleId    ? `<div style="font-size:11px;color:var(--muted)">Véhicule : <span class="mono">${a.vehicleId}</span></div>` : ''}
            ${a.invoiceNumber ? `<div style="font-size:11px;color:var(--muted)">Facture : <span class="mono">${a.invoiceNumber}</span></div>` : ''}
          </div>
        </div>`).join('');
    } catch (e) {
      body.innerHTML = `<p style="color:var(--danger);font-size:13px">${e.message}</p>`;
    }
  },

  // ── Tab : TCO ─────────────────────────────────────────
  _populateVehicleSelect() {
    const sel = document.getElementById('billing-tco-vehicle');
    if (!sel) return;
    const opts = this._vehicles.map(v =>
      `<option value="${v.id}">${v.brand} ${v.model} — ${v.licensePlate}</option>`
    ).join('');
    sel.innerHTML = `<option value="">— Sélectionner un véhicule —</option>${opts}`;
    const y = new Date().getFullYear();
    const fromEl = document.getElementById('billing-tco-from');
    const toEl   = document.getElementById('billing-tco-to');
    if (fromEl && !fromEl.value) fromEl.value = `${y}-01-01`;
    if (toEl   && !toEl.value)   toEl.value   = `${y}-12-31`;
  },

  async renderTco(vehicleId) {
    if (!vehicleId) return;
    const body = document.getElementById('billing-tco-content');
    body.innerHTML = `<p style="color:var(--muted);font-size:13px">Chargement TCO...</p>`;
    const from = document.getElementById('billing-tco-from')?.value || `${new Date().getFullYear()}-01-01`;
    const to   = document.getElementById('billing-tco-to')?.value   || `${new Date().getFullYear()}-12-31`;
    try {
      const tco = await API.get(`/invoices/tco/${vehicleId}?from=${from}&to=${to}`);
      const v   = this._vehicles.find(v => v.id === vehicleId);
      const lbl = v ? `${v.brand} ${v.model} — ${v.licensePlate}` : vehicleId;
      const total = tco.tcoTotal ?? 0;
      const pct   = n => total > 0 ? Math.round((n / total) * 100) : 0;
      const bar   = (n, color) =>
        `<div class="progress-bar" style="margin-top:4px"><div class="progress-fill" style="width:${pct(n)}%;background:${color}"></div></div>`;

      body.innerHTML = `
        <div style="font-size:12px;color:var(--muted);margin-bottom:12px">
          ${H.date(from)} → ${H.date(to)} &nbsp;·&nbsp; <strong>${lbl}</strong>
        </div>
        <div class="stats-grid stats-grid-3" style="margin-bottom:16px">
          <div class="stat-card">
            <div class="stat-label">Facturation</div>
            <div class="stat-value" style="font-size:20px">${H.eur(tco.coutFacturation ?? 0)}</div>
            ${bar(tco.coutFacturation ?? 0, 'var(--accent)')}
          </div>
          <div class="stat-card">
            <div class="stat-label">Carburant</div>
            <div class="stat-value" style="font-size:20px">${H.eur(tco.coutCarburant ?? 0)}</div>
            ${bar(tco.coutCarburant ?? 0, 'var(--accent2)')}
          </div>
          <div class="stat-card">
            <div class="stat-label">Maintenance</div>
            <div class="stat-value" style="font-size:20px">${H.eur(tco.coutMaintenance ?? 0)}</div>
            ${bar(tco.coutMaintenance ?? 0, 'var(--warn)')}
          </div>
          <div class="stat-card">
            <div class="stat-label">Infractions</div>
            <div class="stat-value" style="font-size:20px">${H.eur(tco.coutInfractions ?? 0)}</div>
            ${bar(tco.coutInfractions ?? 0, 'var(--danger)')}
          </div>
          <div class="stat-card info">
            <div class="stat-label">TCO Total</div>
            <div class="stat-value">${H.eur(total)}</div>
            <div class="stat-sub">sur la période</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Coût / km</div>
            <div class="stat-value" style="font-size:20px">${tco.coutParKm != null ? tco.coutParKm.toFixed(3) + ' €/km' : '—'}</div>
          </div>
        </div>`;
    } catch (e) {
      body.innerHTML = `<p style="color:var(--danger);font-size:13px">Erreur : ${e.message}</p>`;
    }
  },

  // ── Catalogue de services VTC / Location ─────────────
  _serviceTemplates: [
    { label: 'Location véhicule mensuelle',        description: 'Location véhicule — forfait mensuel',          unitPrice: 800,  vatRate: 20 },
    { label: 'Mise à dispo. conducteur',           description: 'Mise à disposition conducteur — forfait mensuel', unitPrice: 2500, vatRate: 20 },
    { label: 'Prestation VTC à la course',         description: 'Prestation transport VTC',                     unitPrice: 45,   vatRate: 10 },
    { label: 'Carburant refacturé',                description: 'Remboursement carburant consommé',             unitPrice: 200,  vatRate: 20 },
    { label: 'Entretien / maintenance',            description: 'Entretien préventif et maintenance véhicule',  unitPrice: 150,  vatRate: 20 },
    { label: 'Assurance refacturée',               description: 'Quote-part assurance véhicule',               unitPrice: 120,  vatRate: 20 },
    { label: 'Nettoyage / préparation véhicule',   description: 'Nettoyage intérieur et extérieur véhicule',   unitPrice: 60,   vatRate: 20 },
    { label: 'Frais de gestion fleet',             description: 'Frais de gestion et suivi de flotte',         unitPrice: 50,   vatRate: 20 },
    { label: 'Abonnement télématique / GPS',       description: 'Abonnement suivi télématique et géolocalisation', unitPrice: 25, vatRate: 20 },
    { label: 'Péages et stationnement',            description: 'Remboursement péages et frais de stationnement', unitPrice: 80, vatRate: 20 },
    { label: 'Franchise sinistre refacturée',      description: 'Franchise sinistre à charge du locataire',    unitPrice: 500,  vatRate: 20 },
    { label: 'Majoration week-end / nuit',         description: 'Majoration tarifaire week-end / horaires décalés', unitPrice: 100, vatRate: 10 },
  ],

  // ── Modale : Générer une facture ──────────────────────
  openGenerate() {
    const now = new Date();
    const months = ['Janvier','Février','Mars','Avril','Mai','Juin',
                    'Juillet','Août','Septembre','Octobre','Novembre','Décembre'];
    this._genLines = [
      { description: 'Location véhicule — forfait mensuel', quantity: 1, unitPrice: 800, vatRate: 20 },
    ];
    Modal.open({
      icon: '📄',
      title: 'Nouvelle facture',
      wide: true,
      saveLabel: 'Générer le brouillon',
      body: `
        <div style="display:flex;gap:8px;margin-bottom:16px;">
          <button type="button" id="gen-mode-manual" class="btn btn-primary btn-sm" onclick="Pages.billing._setGenMode('manual')">✏️ Lignes manuelles</button>
          <button type="button" id="gen-mode-auto"   class="btn btn-ghost  btn-sm" onclick="Pages.billing._setGenMode('auto')">🚗 Auto (véhicules actifs)</button>
        </div>

        <!-- ── Informations client ── -->
        <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">Informations client</div>
        <div class="form-grid-2" style="margin-bottom:12px;">
          <div class="form-group" style="grid-column:1/-1">
            <label class="form-label">Nom du client *</label>
            <input class="form-input" id="gen-client-name" placeholder="ACME Transport SARL">
          </div>
          <div class="form-group" style="grid-column:1/-1">
            <label class="form-label">Adresse *</label>
            <input class="form-input" id="gen-client-address" placeholder="12 rue de la Paix, 75001 Paris">
          </div>
          <div class="form-group">
            <label class="form-label">SIRET</label>
            <input class="form-input" id="gen-client-siret" placeholder="12345678901234">
          </div>
          <div class="form-group">
            <label class="form-label">N° TVA intracommunautaire</label>
            <input class="form-input" id="gen-client-vat" placeholder="FR12345678901">
          </div>
          <div class="form-group">
            <label class="form-label">Email comptabilité</label>
            <input class="form-input" id="gen-client-email" type="email" placeholder="compta@acme.fr">
          </div>
          <div class="form-group">
            <label class="form-label">Délai de paiement (jours)</label>
            <input class="form-input" id="gen-payment-days" type="number" value="30" min="0" max="90">
          </div>
        </div>

        <!-- ── Période ── -->
        <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">Période de facturation</div>
        <div class="form-grid-2" style="margin-bottom:16px;">
          <div class="form-group">
            <label class="form-label">Mois *</label>
            <select class="form-input" id="gen-month">
              ${months.map((m, i) =>
                `<option value="${i+1}" ${i === now.getMonth() ? 'selected' : ''}>${m}</option>`
              ).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Année *</label>
            <input class="form-input" id="gen-year" type="number" value="${now.getFullYear()}" min="2020" max="2035">
          </div>
        </div>

        <!-- ── Lignes manuelles ── -->
        <div id="gen-lines-section">
          <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;">
            <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;">Lignes de facturation</div>
            <div style="display:flex;gap:6px;">
              <select class="form-input" id="gen-template-sel" style="font-size:11px;padding:4px 8px;"
                onchange="Pages.billing._addGenLineFromTemplate()">
                <option value="">+ Ajouter depuis un modèle…</option>
                ${this._serviceTemplates.map((t,i) => `<option value="${i}">${t.label}</option>`).join('')}
              </select>
              <button type="button" class="btn btn-ghost btn-sm" onclick="Pages.billing._addGenLine()">+ Ligne libre</button>
            </div>
          </div>
          <div class="table-wrap" style="margin-bottom:8px;">
            <table style="font-size:12px;">
              <thead>
                <tr>
                  <th style="min-width:200px;">Désignation</th>
                  <th style="width:60px;text-align:right;">Qté</th>
                  <th style="width:90px;text-align:right;">PU HT (€)</th>
                  <th style="width:70px;text-align:center;">TVA</th>
                  <th style="width:90px;text-align:right;">Montant HT</th>
                  <th style="width:32px;"></th>
                </tr>
              </thead>
              <tbody id="gen-lines-tbody"></tbody>
            </table>
          </div>
          <div id="gen-totals" style="text-align:right;font-size:13px;padding:8px 4px;border-top:1px solid var(--border);"></div>
        </div>

        <!-- ── Mode auto ── -->
        <div id="gen-auto-section" style="display:none;">
          <div class="ai-card" style="margin-top:0;">
            <div class="ai-tag">🚗 Mode automatique</div>
            <div class="ai-title">Une ligne par véhicule actif sera générée</div>
            <div style="font-size:12px;color:var(--muted);margin-top:4px;">Tarif unitaire configuré dans les paramètres société · prorata si acquisition en cours de mois</div>
            <div class="form-group" style="margin-top:12px;margin-bottom:0;">
              <label class="form-label">Taux TVA</label>
              <select class="form-input" id="gen-vat-auto" style="max-width:100px;">
                <option value="20" selected>20 %</option>
                <option value="10">10 %</option>
                <option value="0">0 %</option>
              </select>
            </div>
          </div>
        </div>`,
      onSave: async () => {
        const name    = document.getElementById('gen-client-name').value.trim();
        const address = document.getElementById('gen-client-address').value.trim();
        if (!name)    { Toast.warn('Nom du client requis'); return; }
        if (!address) { Toast.warn('Adresse client requise'); return; }

        const isManual = document.getElementById('gen-mode-manual').classList.contains('btn-primary');

        if (isManual && this._genLines.length === 0) {
          Toast.warn('Ajoutez au moins une ligne de facturation'); return;
        }
        if (isManual && this._genLines.some(l => !l.description.trim())) {
          Toast.warn('Toutes les lignes doivent avoir une désignation'); return;
        }

        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Génération...';
        try {
          const payload = {
            month:           parseInt(document.getElementById('gen-month').value),
            year:            parseInt(document.getElementById('gen-year').value),
            clientName:      name,
            clientAddress:   address,
            clientSiret:     document.getElementById('gen-client-siret').value.trim()    || undefined,
            clientVatNumber: document.getElementById('gen-client-vat').value.trim()      || undefined,
            clientEmail:     document.getElementById('gen-client-email').value.trim()    || undefined,
            paymentDays:     parseInt(document.getElementById('gen-payment-days').value) || 30,
          };
          if (isManual) {
            payload.customLines = this._genLines.map(l => ({
              description: l.description.trim(),
              quantity:    Number(l.quantity),
              unitPriceHT: Number(l.unitPrice),
              vatRate:     Number(l.vatRate),
            }));
          } else {
            payload.vatRate = parseInt(document.getElementById('gen-vat-auto').value) || 20;
          }

          const inv = await API.post('/invoices/generate', payload);
          await this.render();
          Modal.close();
          Toast.success(`✅ Facture ${inv.invoiceNumber} créée (BROUILLON)`);
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Générer le brouillon';
        }
      }
    });
    // Initialiser le tableau de lignes après ouverture de la modale
    setTimeout(() => this._renderGenLines(), 80);
  },

  _setGenMode(mode) {
    const isManual = mode === 'manual';
    document.getElementById('gen-mode-manual').className = `btn btn-sm ${isManual ? 'btn-primary' : 'btn-ghost'}`;
    document.getElementById('gen-mode-auto').className   = `btn btn-sm ${isManual ? 'btn-ghost'   : 'btn-primary'}`;
    document.getElementById('gen-lines-section').style.display = isManual ? '' : 'none';
    document.getElementById('gen-auto-section').style.display  = isManual ? 'none' : '';
  },

  _renderGenLines() {
    const tbody = document.getElementById('gen-lines-tbody');
    if (!tbody) return;
    const r2 = n => Math.round(n * 100) / 100;
    tbody.innerHTML = this._genLines.length ? this._genLines.map((l, i) => `
      <tr>
        <td><input class="form-input" style="width:100%;min-width:180px;font-size:11px;" value="${l.description.replace(/"/g,'&quot;')}"
            onchange="Pages.billing._genLineSet(${i},'description',this.value)"></td>
        <td><input class="form-input" style="width:56px;text-align:right;font-size:11px;" type="number" min="0.01" step="0.01" value="${l.quantity}"
            onchange="Pages.billing._genLineSet(${i},'quantity',+this.value)"></td>
        <td><input class="form-input" style="width:80px;text-align:right;font-size:11px;" type="number" min="0" step="0.01" value="${l.unitPrice}"
            onchange="Pages.billing._genLineSet(${i},'unitPrice',+this.value)"></td>
        <td style="text-align:center;">
          <select class="form-input" style="width:64px;font-size:11px;padding:4px;" onchange="Pages.billing._genLineSet(${i},'vatRate',+this.value)">
            <option value="0"   ${l.vatRate==0   ?'selected':''}>0 %</option>
            <option value="5.5" ${l.vatRate==5.5 ?'selected':''}>5,5 %</option>
            <option value="10"  ${l.vatRate==10  ?'selected':''}>10 %</option>
            <option value="20"  ${l.vatRate==20  ?'selected':''}>20 %</option>
          </select>
        </td>
        <td class="mono" style="text-align:right;white-space:nowrap;">${H.eur(r2(l.quantity * l.unitPrice))}</td>
        <td><button type="button" class="btn btn-ghost btn-sm" style="color:var(--danger);padding:2px 6px;"
            onclick="Pages.billing._removeGenLine(${i})">🗑</button></td>
      </tr>`).join('')
    : `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:16px;">Aucune ligne — utilisez les boutons ci-dessus</td></tr>`;
    this._updateGenTotals();
  },

  _genLineSet(i, field, value) {
    if (this._genLines[i]) this._genLines[i][field] = value;
    this._renderGenLines();
  },

  _removeGenLine(i) {
    this._genLines.splice(i, 1);
    this._renderGenLines();
  },

  _addGenLine(tpl = null) {
    this._genLines.push(tpl || { description: '', quantity: 1, unitPrice: 0, vatRate: 20 });
    this._renderGenLines();
    // Mettre le focus sur la nouvelle ligne
    setTimeout(() => {
      const rows = document.querySelectorAll('#gen-lines-tbody tr');
      const last = rows[rows.length - 1];
      if (last) last.querySelector('input')?.focus();
    }, 30);
  },

  _addGenLineFromTemplate() {
    const sel = document.getElementById('gen-template-sel');
    const idx = parseInt(sel.value);
    if (isNaN(idx)) return;
    const t = this._serviceTemplates[idx];
    this._addGenLine({ description: t.description, quantity: 1, unitPrice: t.unitPrice, vatRate: t.vatRate });
    sel.value = '';
  },

  _updateGenTotals() {
    const el = document.getElementById('gen-totals');
    if (!el) return;
    const r2 = n => Math.round(n * 100) / 100;
    const totalHT = r2(this._genLines.reduce((s, l) => s + l.quantity * l.unitPrice, 0));
    const vatMap  = {};
    this._genLines.forEach(l => {
      const ht = l.quantity * l.unitPrice;
      vatMap[l.vatRate] = r2((vatMap[l.vatRate] || 0) + r2(ht * l.vatRate / 100));
    });
    const totalVAT = r2(Object.values(vatMap).reduce((s, v) => s + v, 0));
    const totalTTC = r2(totalHT + totalVAT);
    el.innerHTML = `
      <div style="color:var(--muted);">Sous-total HT : <strong style="color:var(--text);">${H.eur(totalHT)}</strong></div>
      ${Object.entries(vatMap).filter(([,v]) => v > 0).map(([r,v]) =>
        `<div style="color:var(--muted);">TVA ${r} % : <strong style="color:var(--text);">${H.eur(v)}</strong></div>`
      ).join('')}
      <div style="font-size:17px;font-weight:800;border-top:2px solid var(--border);padding-top:8px;margin-top:8px;">
        Total TTC : ${H.eur(totalTTC)}
      </div>`;
  },

  // ── Modale : Détail facture ───────────────────────────
  openDetail(id) {
    const inv = this._invoices.find(i => i.id === id);
    if (!inv) return;

    const lines = (inv.lines || []).map(l => `
      <tr>
        <td style="font-size:12px">${l.description}</td>
        <td class="mono" style="text-align:right;white-space:nowrap">${
          l.prorataRatio != null && l.prorataRatio < 1
            ? `${l.quantity} <small style="color:var(--muted)">${Math.round(l.prorataRatio * 100)}%</small>`
            : l.quantity
        }</td>
        <td class="mono" style="text-align:right">${H.eur(l.unitPriceHT)}</td>
        <td class="mono" style="text-align:right">${l.vatRate}%</td>
        <td class="mono" style="text-align:right">${H.eur(l.lineHT)}</td>
        <td class="mono" style="text-align:right"><strong>${H.eur(l.lineTTC)}</strong></td>
      </tr>`).join('');

    // Ventilation TVA par taux
    const vatMap = {};
    (inv.lines || []).forEach(l => {
      if (!vatMap[l.vatRate]) vatMap[l.vatRate] = { base: 0, vat: 0 };
      vatMap[l.vatRate].base += l.lineHT;
      vatMap[l.vatRate].vat  += l.lineVAT;
    });
    const vatRows = Object.entries(vatMap).map(([rate, v]) => `
      <tr>
        <td style="font-size:12px">TVA ${rate}%</td>
        <td class="mono" style="text-align:right">${H.eur(v.base)}</td>
        <td class="mono" style="text-align:right"><strong>${H.eur(v.vat)}</strong></td>
      </tr>`).join('');

    const isCN = inv.type === 'CREDIT_NOTE';
    Modal.open({
      icon: isCN ? '↩️' : '💰',
      title: `${isCN ? '↩️ Avoir — ' : ''}${inv.invoiceNumber} — ${this._period(inv.periodMonth, inv.periodYear)}`,
      wide: true,
      onSave: null,
      body: `
        ${isCN && inv.originalInvoiceId ? `
          <div style="background:rgba(255,160,0,0.08);border:1px solid rgba(255,160,0,0.3);border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:12px;">
            <span style="color:var(--warn);font-weight:700;">↩️ Avoir</span>
            <span style="color:var(--muted);margin-left:8px;">Référence la facture <strong>${
              this._invoices.find(x => x.id === inv.originalInvoiceId)?.invoiceNumber || inv.originalInvoiceId
            }</strong></span>
          </div>` : ''}
        <div class="detail-grid" style="grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:14px">
          <div><div class="form-label">Statut</div><div>${this._statusPill(inv.status, inv.type)}</div></div>
          <div><div class="form-label">Date émission</div><div>${inv.issueDate ? H.date(inv.issueDate) : '—'}</div></div>
          <div><div class="form-label">Échéance</div><div>${inv.dueDate ? H.date(inv.dueDate) : '—'}</div></div>
          <div><div class="form-label">Client</div><div style="font-size:13px">${inv.clientName}</div></div>
          <div><div class="form-label">Adresse</div><div style="font-size:11px;color:var(--muted)">${inv.clientAddress}</div></div>
          <div><div class="form-label">TVA client</div><div class="mono" style="font-size:12px">${inv.clientVatNumber || '—'}</div></div>
        </div>
        <div class="divider"></div>
        <div class="table-wrap" style="margin-bottom:14px">
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th style="text-align:right">Qté / Ratio</th>
                <th style="text-align:right">PU HT</th>
                <th style="text-align:right">TVA</th>
                <th style="text-align:right">HT</th>
                <th style="text-align:right">TTC</th>
              </tr>
            </thead>
            <tbody>${lines || `<tr><td colspan="6" style="text-align:center;color:var(--muted);padding:16px">Aucune ligne de facturation</td></tr>`}</tbody>
          </table>
        </div>
        <div class="divider"></div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:end">
          <div>
            <div class="form-label" style="margin-bottom:8px">Ventilation TVA</div>
            <table style="width:100%;font-size:12px">
              <thead><tr><th>Taux</th><th style="text-align:right">Base HT</th><th style="text-align:right">Montant TVA</th></tr></thead>
              <tbody>${vatRows || '<tr><td colspan="3" style="color:var(--muted)">—</td></tr>'}</tbody>
            </table>
          </div>
          <div style="text-align:right;padding:8px 0">
            <div style="font-size:13px;color:var(--muted);margin-bottom:5px">Sous-total HT &nbsp;<strong style="color:var(--text);font-size:15px">${H.eur(inv.totalHT)}</strong></div>
            <div style="font-size:13px;color:var(--muted);margin-bottom:10px">TVA &nbsp;<strong style="color:var(--text);font-size:15px">${H.eur(inv.totalVAT)}</strong></div>
            <div style="font-size:20px;font-weight:800;border-top:2px solid var(--border);padding-top:10px">TOTAL TTC &nbsp;${H.eur(inv.totalTTC)}</div>
          </div>
        </div>`
    });

    // Footer personnalisé selon statut
    const isAvoir = inv.type === 'CREDIT_NOTE';
    document.getElementById('modalFooter').innerHTML = `
      <button class="btn btn-ghost btn-sm" onclick="Modal.close()">Fermer</button>
      ${!isAvoir && inv.status === 'DRAFT'
        ? `<button class="btn btn-primary btn-sm" onclick="Modal.close();Pages.billing.issueInvoice('${inv.id}','${inv.invoiceNumber}')">📤 Émettre</button>`
        : ''}
      ${!isAvoir && ['ISSUED','OVERDUE'].includes(inv.status)
        ? `<button class="btn btn-ghost btn-sm" onclick="Modal.close();Pages.billing.openReminder('${inv.id}')">📧 Relance</button>
           <button class="btn btn-ghost btn-sm" style="color:var(--warn)" onclick="Modal.close();Pages.billing.openCreditNote('${inv.id}')">↩️ Générer un avoir</button>`
        : ''}
      ${!isAvoir && inv.status === 'PAID'
        ? `<button class="btn btn-ghost btn-sm" style="color:var(--warn)" onclick="Modal.close();Pages.billing.openCreditNote('${inv.id}')">↩️ Générer un avoir</button>`
        : ''}
      ${!isAvoir
        ? `<button class="btn btn-ghost btn-sm" onclick="Pages.billing.generateAndDownload('${inv.id}','${inv.invoiceNumber}')">📥 Factur-X PDF</button>`
        : ''}`;
  },

  // ── Modale : Avoir (note de crédit) ──────────────────
  openCreditNote(id) {
    const inv = this._invoices.find(i => i.id === id);
    if (!inv) return;
    const lines = inv.lines || [];
    if (!lines.length) { Toast.warn('Cette facture n\'a pas de lignes'); return; }

    Modal.open({
      icon: '↩️',
      title: `Avoir sur ${inv.invoiceNumber}`,
      wide: true,
      saveLabel: "Générer l'avoir",
      body: `
        <div style="background:var(--surface2);border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:16px;font-size:12px;">
          <div style="color:var(--muted);margin-bottom:4px;">Facture originale</div>
          <div style="font-weight:700;">${inv.invoiceNumber} — ${inv.clientName}</div>
          <div style="color:var(--muted);">${this._period(inv.periodMonth, inv.periodYear)} · ${H.eur(inv.totalTTC)} TTC</div>
        </div>
        <div class="form-group" style="margin-bottom:16px;">
          <label class="form-label">Motif de l'avoir *</label>
          <input class="form-input" id="cn-motif" placeholder="Ex : Annulation de prestation, erreur de facturation…">
        </div>
        <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">
          Sélectionnez les lignes à créditer
        </div>
        <div class="table-wrap">
          <table style="font-size:12px;">
            <thead>
              <tr>
                <th style="width:28px;"><input type="checkbox" id="cn-check-all" onchange="Pages.billing._cnCheckAll(this.checked)"></th>
                <th>Désignation</th>
                <th style="text-align:right;width:56px;">Qté</th>
                <th style="text-align:right;width:90px;">PU HT</th>
                <th style="text-align:right;width:90px;">Montant HT</th>
                <th style="width:80px;text-align:right;">Qté à créditer</th>
              </tr>
            </thead>
            <tbody>
              ${lines.map((l, i) => `
                <tr>
                  <td><input type="checkbox" class="cn-line-check" data-idx="${i}" checked onchange="Pages.billing._cnUpdateTotals()"></td>
                  <td style="font-size:11px;">${l.description}</td>
                  <td class="mono" style="text-align:right;">${l.quantity}</td>
                  <td class="mono" style="text-align:right;">${H.eur(l.unitPriceHT)}</td>
                  <td class="mono" style="text-align:right;">${H.eur(l.lineHT)}</td>
                  <td><input type="number" class="form-input cn-line-qty" data-idx="${i}"
                        style="width:70px;text-align:right;font-size:11px;"
                        min="0.01" max="${l.quantity}" step="0.01" value="${l.quantity}"
                        onchange="Pages.billing._cnUpdateTotals()"></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div id="cn-totals" style="text-align:right;font-size:13px;padding:10px 4px;border-top:1px solid var(--border);margin-top:8px;"></div>`,
      onSave: async () => {
        const motif = document.getElementById('cn-motif').value.trim();
        if (!motif) { Toast.warn('Le motif de l\'avoir est requis'); return; }

        const checks  = Array.from(document.querySelectorAll('.cn-line-check'));
        const qtys    = Array.from(document.querySelectorAll('.cn-line-qty'));
        const selected = checks
          .map((cb, i) => cb.checked ? { originalLineId: lines[i].id, quantity: parseFloat(qtys[i].value) || lines[i].quantity } : null)
          .filter(Boolean);

        if (!selected.length) { Toast.warn('Sélectionnez au moins une ligne à créditer'); return; }

        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Génération...';
        try {
          const cn = await API.post(`/invoices/${id}/credit-note`, { lines: selected, motif });
          await this.render();
          Modal.close();
          Toast.success(`✅ Avoir ${cn.invoiceNumber} généré`);
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = "Générer l'avoir";
        }
      }
    });
    setTimeout(() => this._cnUpdateTotals(), 80);
  },

  _cnCheckAll(checked) {
    document.querySelectorAll('.cn-line-check').forEach(cb => { cb.checked = checked; });
    this._cnUpdateTotals();
  },

  _cnUpdateTotals() {
    const inv   = this._invoices.find(i => document.getElementById('cn-motif')); // cherche la facture active
    const lines = inv?.lines || [];
    const checks = Array.from(document.querySelectorAll('.cn-line-check'));
    const qtys   = Array.from(document.querySelectorAll('.cn-line-qty'));
    const r2 = n => Math.round(n * 100) / 100;

    let totalHT = 0, totalVAT = 0;
    checks.forEach((cb, i) => {
      if (!cb.checked || !lines[i]) return;
      const qty       = parseFloat(qtys[i].value) || lines[i].quantity;
      const lineHT    = r2(lines[i].unitPriceHT * qty * (lines[i].prorataRatio ?? 1));
      const lineVAT   = r2(lineHT * lines[i].vatRate / 100);
      totalHT  += lineHT;
      totalVAT += lineVAT;
    });
    totalHT  = r2(totalHT);
    totalVAT = r2(totalVAT);
    const totalTTC = r2(totalHT + totalVAT);

    const el = document.getElementById('cn-totals');
    if (el) el.innerHTML = `
      <div style="color:var(--muted);">Avoir HT : <strong style="color:var(--danger);">- ${H.eur(Math.abs(totalHT))}</strong></div>
      <div style="color:var(--muted);">TVA : <strong style="color:var(--danger);">- ${H.eur(Math.abs(totalVAT))}</strong></div>
      <div style="font-size:17px;font-weight:800;color:var(--danger);border-top:2px solid var(--border);padding-top:8px;margin-top:8px;">
        Avoir TTC : - ${H.eur(Math.abs(totalTTC))}
      </div>`;
  },

  // ── Action : Émettre (DRAFT → ISSUED) ────────────────
  issueInvoice(id, number) {
    Modal.open({
      icon: '📤',
      title: 'Émettre la facture',
      saveLabel: 'Émettre',
      body: `<p>Voulez-vous émettre la facture <strong>${number}</strong> ?</p>
             <p style="font-size:12px;color:var(--muted);margin-top:8px">Cette action est irréversible. La date d'émission et l'échéance seront figées.</p>`,
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Émission...';
        try {
          await API.post(`/invoices/${id}/issue`, {});
          await this.render();
          Modal.close();
          Toast.success(`✅ Facture ${number} émise`);
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Émettre';
        }
      }
    });
  },

  // ── Action : Marquer payée ────────────────────────────
  markPaid(id, number) {
    Modal.open({
      icon: '✅',
      title: 'Confirmer le paiement',
      saveLabel: 'Confirmer',
      body: `<p>Confirmez-vous le règlement de la facture <strong>${number}</strong> ?</p>`,
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await API.patch(`/invoices/${id}/mark-paid`, {});
          await this.render();
          Modal.close();
          Toast.success(`✅ Facture ${number} marquée payée`);
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Confirmer';
        }
      }
    });
  },

  // ── Action : Email de relance ─────────────────────────
  async openReminder(id) {
    try {
      const data = await API.get(`/invoices/${id}/reminder`);
      Modal.open({
        icon: '📧',
        title: 'Email de relance',
        wide: true,
        onSave: null,
        body: `
          <div style="margin-bottom:10px">
            <div class="form-label">À</div>
            <div class="mono" style="font-size:13px">${data.to || '—'}</div>
          </div>
          <div style="margin-bottom:12px">
            <div class="form-label">Objet</div>
            <strong style="font-size:13px">${data.subject || ''}</strong>
          </div>
          <div class="divider"></div>
          <pre style="font-size:12px;white-space:pre-wrap;background:var(--surface2);padding:14px;border-radius:8px;max-height:300px;overflow:auto;margin:0">${data.body || ''}</pre>
          ${data.meta?.isOverdue
            ? `<div style="margin-top:10px">${this._sevPill('URGENT')} Retard : <strong>${data.meta.daysLate || 0}</strong> jour(s)</div>`
            : ''}`
      });
      document.getElementById('modalFooter').innerHTML =
        `<button class="btn btn-ghost btn-sm" onclick="Modal.close()">Fermer</button>`;
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  // ── Action : Générer + télécharger Factur-X ──────────
  async generateAndDownload(id, number) {
    Toast.info(`⏳ Génération du PDF Factur-X...`);
    try {
      await API.post(`/invoices/${id}/facturx`, {});
      await this._downloadPdf(id, number);
      // Rafraîchit la liste pour que facturxPdfUrl apparaisse
      const invs = await API.get('/invoices').catch(() => this._invoices);
      this._invoices = invs;
      this._renderInvoicesTab();
      Toast.success(`✅ PDF ${number} téléchargé`);
    } catch (e) {
      Toast.warn('Erreur PDF : ' + e.message);
    }
  },

  downloadFacturX(id) {
    const inv = this._invoices.find(i => i.id === id);
    this.generateAndDownload(id, inv?.invoiceNumber || id);
  },

  // ── Action : Vérifier retards ─────────────────────────
  async checkOverdue() {
    try {
      const result  = await API.post('/invoices/check-overdue', {});
      const updated = result.updated ?? 0;
      await this.render();
      Toast[updated > 0 ? 'warn' : 'success'](
        updated > 0
          ? `🔄 ${updated} facture(s) passée(s) en RETARD`
          : '✅ Aucun nouveau retard détecté'
      );
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  // ── Téléchargement PDF (fetch + blob) ────────────────
  async _downloadPdf(id, number) {
    const res = await fetch(`${API.BASE}/invoices/${id}/download`, {
      headers: { Authorization: `Bearer ${API.getToken()}` },
    });
    if (!res.ok) throw new Error('Téléchargement échoué');
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${number || id}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  },

  // ── Helpers visuels ───────────────────────────────────
  _statusPill(s, type) {
    if (type === 'CREDIT_NOTE') return `<span class="pill pill-warn">↩️ Avoir</span>`;
    const m = { DRAFT: ['gray','Brouillon'], ISSUED: ['blue','Émise'], OVERDUE: ['red','En retard'], PAID: ['green','Payée'], CANCELLED: ['gray','Annulée'] };
    const [c, l] = m[s] || ['gray', s];
    return `<span class="pill pill-${c}">${l}</span>`;
  },

  _sevPill(s) {
    if (s === 'CRITICAL') return `<span class="pill pill-red">🔴 Critique</span>`;
    if (s === 'URGENT')   return `<span class="pill pill-warn">🟠 Urgent</span>`;
    return `<span class="pill pill-yellow">🟡 Attention</span>`;
  },

  _period(month, year) {
    const m = ['Jan','Fév','Mar','Avr','Mai','Jun','Jul','Aoû','Sep','Oct','Nov','Déc'];
    return `${m[(month || 1) - 1]} ${year}`;
  },

  _monthLabel(m) {
    return ['Janvier','Février','Mars','Avril','Mai','Juin','Juillet','Août','Septembre','Octobre','Novembre','Décembre'][(m || 1) - 1];
  },

  _dueCell(inv) {
    if (!inv.dueDate) return '—';
    const d    = new Date(inv.dueDate);
    const str  = H.date(inv.dueDate);
    const diff = Math.ceil((d.getTime() - Date.now()) / 86400000);
    if (inv.status === 'OVERDUE') {
      return `<span style="color:var(--danger)">${str}<br><small>+${-diff}j retard</small></span>`;
    }
    if (inv.status === 'ISSUED' && diff >= 0 && diff <= 7) {
      return `<span style="color:var(--warn)">${str}<br><small>${diff}j restant${diff > 1 ? 's' : ''}</small></span>`;
    }
    return str;
  },

  _rowActions(inv) {
    const id  = inv.id;
    const num = inv.invoiceNumber;
    const isAvoir = inv.type === 'CREDIT_NOTE';
    const btns = [
      `<button class="btn btn-ghost btn-sm" onclick="Pages.billing.openDetail('${id}')">👁 Voir</button>`,
    ];
    if (!isAvoir) {
      if (inv.status === 'DRAFT') {
        btns.push(`<button class="btn btn-ghost btn-sm" onclick="Pages.billing.issueInvoice('${id}','${num}')">📤 Émettre</button>`);
      }
      if (['ISSUED','OVERDUE'].includes(inv.status)) {
        btns.push(`<button class="btn btn-ghost btn-sm" onclick="Pages.billing.markPaid('${id}','${num}')">✅ Payée</button>`);
        btns.push(`<button class="btn btn-ghost btn-sm" onclick="Pages.billing.openReminder('${id}')">📧 Relance</button>`);
        btns.push(`<button class="btn btn-ghost btn-sm" style="color:var(--warn)" onclick="Pages.billing.openCreditNote('${id}')">↩️ Avoir</button>`);
      }
      if (inv.status === 'PAID') {
        btns.push(`<button class="btn btn-ghost btn-sm" style="color:var(--warn)" onclick="Pages.billing.openCreditNote('${id}')">↩️ Avoir</button>`);
      }
      btns.push(inv.facturxPdfUrl
        ? `<button class="btn btn-ghost btn-sm" onclick="Pages.billing.downloadFacturX('${id}')">📥 PDF</button>`
        : `<button class="btn btn-ghost btn-sm" onclick="Pages.billing.generateAndDownload('${id}','${num}')">🖨 Factur-X</button>`
      );
    }
    return `<div style="display:flex;gap:3px;flex-wrap:wrap">${btns.join('')}</div>`;
  },

  _anomalyIcon(type) {
    return { VEHICLE_NOT_BILLED: '🚗', VEHICLE_BILLED_TWICE: '⚠️', INVOICE_OVERDUE_NOT_FLAGGED: '⏰', DATA_CORRUPTION: '💥' }[type] || '⚠️';
  },

  _anomalyLabel(type) {
    return { VEHICLE_NOT_BILLED: 'Véhicule non facturé', VEHICLE_BILLED_TWICE: 'Double facturation',
             INVOICE_OVERDUE_NOT_FLAGGED: 'Retard non signalé', DATA_CORRUPTION: 'Corruption de données' }[type] || type;
  },
};
