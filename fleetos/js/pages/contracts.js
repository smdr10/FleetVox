// ══════════════════════════════════════════════════════
// pages/contracts.js — Module Contrats FleetOS
// ══════════════════════════════════════════════════════

Pages.contracts = {
  _cache: [],

  async render() {
    try {
      this._cache = await API.get('/contracts');
    } catch (e) {
      this._cache = [];
      Toast.warn('Impossible de charger les contrats : ' + e.message);
    }
    try { this._renderStats(); } catch (_) {}
    try { this._renderTable(); } catch (_) {}
    try { await this._renderDocs(); } catch (_) {}
    try { await this._renderDriverDocs(); } catch (_) {}
  },

  _renderStats() {
    const el = document.getElementById('contracts-stats');
    if (!el) return;
    const total    = this._cache.length;
    const drafts   = this._cache.filter(c => c.status === 'DRAFT').length;
    const pending  = this._cache.filter(c => c.status === 'PENDING_SIGNATURE').length;
    const signed   = this._cache.filter(c => c.status === 'SIGNED').length;
    const revenue  = this._cache.filter(c => c.status === 'SIGNED').reduce((s, c) => s + (c.amount || 0), 0);

    el.innerHTML = `
      <div class="stat-card">
        <div class="stat-label">Total contrats</div>
        <div class="stat-value">${total}</div>
        <div class="stat-sub">${drafts} brouillon${drafts > 1 ? 's' : ''}</div>
        <div class="stat-icon">📋</div>
      </div>
      <div class="stat-card warn">
        <div class="stat-label">En attente signature</div>
        <div class="stat-value">${pending}</div>
        <div class="stat-sub">Partie B non signée</div>
        <div class="stat-icon">✍️</div>
      </div>
      <div class="stat-card info">
        <div class="stat-label">Contrats signés</div>
        <div class="stat-value">${signed}</div>
        <div class="stat-sub">PDF disponible</div>
        <div class="stat-icon">✅</div>
      </div>
      <div class="stat-card">
        <div class="stat-label">Valeur totale (signés)</div>
        <div class="stat-value">${H.eur(revenue)}</div>
        <div class="stat-sub">Loyers / Prix de vente</div>
        <div class="stat-icon">💶</div>
      </div>`;
  },

  _renderTable() {
    const tbody = document.getElementById('contracts-tbody');
    if (!tbody) return;

    const statusLabel = {
      DRAFT:              { label: 'Brouillon',         cls: 'badge-neutral' },
      PENDING_SIGNATURE:  { label: 'En attente sign.', cls: 'badge-warn' },
      SIGNED:             { label: 'Signé',             cls: 'badge-success' },
      CANCELLED:          { label: 'Annulé',            cls: 'badge-danger' },
    };
    const typeLabel = {
      LOA:             'LOA',
      LLD:             'LLD',
      CREDIT_CLASSIQUE:'Crédit classique',
      CREDIT_BAIL:     'Crédit-bail',
      VENTE:           'Vente',
    };
    const typeColor = {
      LOA:             '#6366f1',
      LLD:             '#0ea5e9',
      CREDIT_CLASSIQUE:'#f59e0b',
      CREDIT_BAIL:     '#8b5cf6',
      VENTE:           '#10b981',
    };

    tbody.innerHTML = this._cache.length
      ? this._cache.map(c => {
          const st  = statusLabel[c.status] || { label: c.status, cls: 'badge-neutral' };
          const veh = c.vehicle;
          const color = typeColor[c.type] || '#888';
          const insp = c.inspection;
          const inspBadge = insp?.depAt && insp?.retAt
            ? '<span style="font-size:10px;color:var(--accent);">✅ Complet</span>'
            : insp?.depAt
              ? '<span style="font-size:10px;color:var(--warn);">🔄 Retour manquant</span>'
              : '<span style="font-size:10px;color:var(--muted);">—</span>';
          return `<tr>
            <td><span class="mono" style="font-size:12px;">${c.contractNumber}</span></td>
            <td><span style="background:${color}22;color:${color};padding:3px 8px;border-radius:4px;font-size:11px;font-weight:700;">${typeLabel[c.type] || c.type}</span></td>
            <td>${veh ? `<span class="mono">${veh.licensePlate}</span> ${veh.brand} ${veh.model}` : '—'}</td>
            <td style="max-width:130px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c.partyBName}</td>
            <td>${H.eur(c.amount)}</td>
            <td style="font-size:11px;">${H.date(c.startDate)}${c.endDate ? ' → ' + H.date(c.endDate) : ''}</td>
            <td><span class="badge ${st.cls}">${st.label}</span></td>
            <td style="white-space:nowrap;">
              <button class="btn btn-ghost btn-xs" onclick="Pages.contracts.openInspection('${c.id}')">📋 État des lieux</button>
              ${inspBadge}
            </td>
            <td>
              ${c.status === 'DRAFT' ? `<button class="btn btn-ghost btn-xs" onclick="Pages.contracts.openEdit('${c.id}')">✏️</button>` : ''}
              ${c.status === 'DRAFT' ? `<button class="btn btn-ghost btn-xs" onclick="Pages.contracts.signPartyA('${c.id}')">✍️ Signer (A)</button>` : ''}
              ${c.status === 'PENDING_SIGNATURE' ? `<button class="btn btn-ghost btn-xs" onclick="Pages.contracts.sendToPartyB('${c.id}')">📤 Envoyer</button>` : ''}
              ${c.status === 'SIGNED' && c.pdfUrl ? `<a class="btn btn-ghost btn-xs" href="${API.BASE.replace('/api','')}${c.pdfUrl}" target="_blank">⬇️ PDF</a>` : ''}
              ${c.status === 'SIGNED' && !c.pdfUrl ? `<button class="btn btn-ghost btn-xs" onclick="Pages.contracts.generatePdf('${c.id}')">📄 PDF</button>` : ''}
            </td>
            <td><button class="btn btn-ghost btn-xs" style="color:var(--danger);" onclick="Pages.contracts.confirmDelete('${c.id}','${c.contractNumber}')">🗑</button></td>
          </tr>`;
        }).join('')
      : `<tr><td colspan="10" style="text-align:center;padding:40px;color:var(--muted);">📋 Aucun contrat — <button class="btn btn-ghost btn-sm" onclick="App.openAddContract()">Créer le premier</button></td></tr>`;
  },

  async _renderDocs() {
    const tbody = document.getElementById('docs-tbody');
    if (!tbody) return;
    try {
      const vehicles = await API.get('/vehicles');
      const docLink = (url, label) => url
        ? `<a href="${API.BASE.replace('/api','')}${url}" target="_blank" title="${label}"
             style="display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--accent);text-decoration:none;background:rgba(0,229,160,0.08);border-radius:4px;padding:2px 7px;border:1px solid rgba(0,229,160,0.2);">
             📎 ${label}
           </a>`
        : `<span style="color:var(--danger);font-size:11px;" title="${label} manquant">⚠ manquant</span>`;

      tbody.innerHTML = vehicles.length
        ? vehicles.map(v => `<tr>
            <td>${v.brand} ${v.model}</td>
            <td><span class="mono">${v.licensePlate}</span></td>
            <td>${v.insuranceExpiry ? H.date(v.insuranceExpiry) : '<span style="color:var(--muted)">—</span>'}</td>
            <td>${v.ctExpiry ? H.date(v.ctExpiry) : '<span style="color:var(--muted)">—</span>'}</td>
            <td>${v.critAir || '<span style="color:var(--muted)">—</span>'}</td>
            <td style="font-size:11px;">${v.acquisitionType || '—'}</td>
            <td style="display:flex;flex-wrap:wrap;gap:4px;padding:6px 0;">
              ${docLink(v.carteGriseUrl, 'Carte grise')}
              ${docLink(v.controleTechniqueUrl, 'CT')}
              ${docLink(v.assuranceUrl, 'Assurance')}
            </td>
          </tr>`).join('')
        : `<tr><td colspan="7" style="text-align:center;padding:30px;color:var(--muted);">Aucun véhicule</td></tr>`;
    } catch { tbody.innerHTML = ''; }
  },

  async _renderDriverDocs() {
    const tbody = document.getElementById('driver-docs-tbody');
    if (!tbody) return;
    try {
      const drivers = Pages.drivers?._cache?.length ? Pages.drivers._cache : await API.get('/drivers');
      const docLink = (url, label) => url
        ? `<a href="${API.BASE.replace('/api','')}${url}" target="_blank" title="${label}"
             style="display:inline-flex;align-items:center;gap:4px;font-size:11px;color:var(--accent);text-decoration:none;background:rgba(0,229,160,0.08);border-radius:4px;padding:2px 7px;border:1px solid rgba(0,229,160,0.2);">
             📎 ${label}
           </a>`
        : `<span style="color:var(--danger);font-size:11px;" title="${label} manquant">⚠ manquant</span>`;

      tbody.innerHTML = drivers.length
        ? drivers.map(d => `<tr>
            <td>${d.firstName} ${d.lastName}</td>
            <td><span class="mono">${d.licenseNumber}</span></td>
            <td>${d.licenseCategory || '<span style="color:var(--muted)">—</span>'}</td>
            <td>${d.licenseExpiresAt ? H.date(d.licenseExpiresAt) : '<span style="color:var(--muted)">—</span>'}</td>
            <td style="display:flex;flex-wrap:wrap;gap:4px;padding:6px 0;">
              ${docLink(d.identityDocUrl, "Pièce d'identité")}
              ${docLink(d.licenseDocUrl,  'Permis')}
            </td>
          </tr>`).join('')
        : `<tr><td colspan="5" style="text-align:center;padding:30px;color:var(--muted);">Aucun conducteur</td></tr>`;
    } catch { tbody.innerHTML = ''; }
  },

  // ── Signature Partie A ─────────────────────────────────────────────

  async signPartyA(id) {
    const c = this._cache.find(x => x.id === id);
    const name = Auth?.currentUser ? `${Auth.currentUser.firstName} ${Auth.currentUser.lastName}` : 'Partie A';
    Modal.open({
      icon: '✍️',
      title: 'Signature Partie A — ' + name,
      body: `
        <p style="font-size:13px;color:var(--muted);margin-bottom:12px;">Dessinez votre signature dans le cadre ci-dessous.</p>
        <canvas id="sig-canvas" width="480" height="150"
          style="border:2px solid var(--border);border-radius:8px;background:#fff;cursor:crosshair;display:block;margin:auto;touch-action:none;"></canvas>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">
          <button class="btn btn-ghost btn-sm" onclick="Pages.contracts._clearCanvas('sig-canvas')">✕ Effacer</button>
          <span style="font-size:11px;color:var(--muted);">${name} · ${new Date().toLocaleDateString('fr-FR')}</span>
        </div>`,
      onSave: async () => {
        const canvas = document.getElementById('sig-canvas');
        const data = canvas.toDataURL('image/png');
        if (this._isCanvasBlank(canvas)) { Toast.warn('Veuillez dessiner votre signature.'); return; }
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await API.post(`/contracts/${id}/sign/party-a`, { signatureData: data });
          await this.render();
          Modal.close();
          Toast.success('✅ Contrat signé — envoyez-le maintenant à la Partie B');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Confirmer ma signature';
        }
      },
      saveLabel: 'Confirmer ma signature',
    });
    setTimeout(() => this._initCanvas('sig-canvas'), 120);
  },

  // ── Envoi Partie B ─────────────────────────────────────────────────

  async sendToPartyB(id) {
    const btn = document.querySelector(`[onclick="Pages.contracts.sendToPartyB('${id}')"]`);
    if (btn) { btn.disabled = true; btn.textContent = '...'; }
    try {
      const res = await API.post(`/contracts/${id}/send-to-party-b`, {});
      const token = res.token;
      const defaultBase = window.location.origin;

      const buildUrl = () => {
        const base = (document.getElementById('signing-base-url')?.value || defaultBase).replace(/\/$/, '');
        return `${base}/sign.html?token=${token}`;
      };

      const updatePreview = () => {
        const url = buildUrl();
        const box = document.getElementById('signing-url-box');
        const testLink = document.getElementById('signing-test-link');
        if (box) box.textContent = url;
        if (testLink) testLink.href = url;
      };

      Modal.open({
        icon: '📤',
        title: 'Lien de signature Partie B',
        body: `
          <p style="font-size:13px;margin-bottom:12px;">Envoyez ce lien à la Partie B pour qu'elle signe le contrat :</p>

          <div style="background:var(--card-bg);border:1px solid var(--border);border-radius:8px;padding:12px;font-family:monospace;font-size:12px;word-break:break-all;user-select:all;margin-bottom:8px;" id="signing-url-box">${defaultBase}/sign.html?token=${token}</div>

          <p style="font-size:11px;color:var(--muted);margin-bottom:12px;">⏱ Lien valable 72h · Expire le ${new Date(res.expiresAt).toLocaleString('fr-FR')}</p>

          <div style="display:flex;gap:8px;margin-bottom:16px;">
            <button class="btn btn-primary btn-sm" onclick="navigator.clipboard.writeText(document.getElementById('signing-url-box').textContent.trim()).then(()=>Toast.success('✅ Lien copié !'))">📋 Copier</button>
            <a id="signing-test-link" class="btn btn-ghost btn-sm" href="${defaultBase}/sign.html?token=${token}" target="_blank">🔗 Tester</a>
          </div>

          <details style="border-top:1px solid var(--border);padding-top:12px;">
            <summary style="font-size:12px;color:var(--muted);cursor:pointer;user-select:none;">🌐 Partager via internet (ngrok) — optionnel</summary>
            <div style="margin-top:10px;">
              <p style="font-size:12px;color:var(--muted);margin-bottom:8px;">
                Pour que la Partie B puisse ouvrir le lien depuis son téléphone ou ordinateur,
                lancez <strong>ngrok</strong> dans un terminal :
              </p>
              <div style="background:#0d1117;border-radius:6px;padding:10px 12px;font-family:monospace;font-size:12px;color:#00e5a0;margin-bottom:10px;">
                ngrok http 3000
              </div>
              <p style="font-size:12px;color:var(--muted);margin-bottom:6px;">Puis collez votre URL ngrok ici (ex: <span style="font-family:monospace;color:var(--accent)">https://abc123.ngrok-free.app</span>) :</p>
              <div style="display:flex;gap:8px;align-items:center;">
                <input id="signing-base-url" class="form-input" style="font-size:12px;font-family:monospace;flex:1;" placeholder="https://xxxx.ngrok-free.app" oninput="Pages.contracts._updateSigningPreview()"/>
                <button class="btn btn-ghost btn-sm" onclick="Pages.contracts._updateSigningPreview()">Mettre à jour</button>
              </div>
            </div>
          </details>`,
        saveLabel: null,
      });

      this._updateSigningPreview = updatePreview;
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '📤 Envoyer'; }
    }
  },

  // ── Génération PDF ─────────────────────────────────────────────────

  async generatePdf(id) {
    try {
      const res = await API.post(`/contracts/${id}/generate-pdf`, {});
      await this.render();
      Toast.success('PDF généré');
      window.open(`${API.BASE.replace('/api','')}${res.pdfUrl}`, '_blank');
    } catch (e) {
      Toast.warn('Erreur génération PDF : ' + e.message);
    }
  },

  // ── Suppression ────────────────────────────────────────────────────

  async confirmDelete(id, num) {
    Modal.open({
      icon: '🗑',
      title: 'Supprimer le contrat',
      body: `<p>Supprimer le contrat <strong>${num}</strong> ? Cette action est irréversible.</p>`,
      onSave: async () => {
        try {
          await API.delete(`/contracts/${id}`);
          await this.render();
          Modal.close();
          Toast.success('Contrat supprimé');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
        }
      },
      saveLabel: 'Supprimer',
    });
  },

  // ── Modifier un brouillon ──────────────────────────────────────────

  async openEdit(id) {
    const c = this._cache.find(x => x.id === id);
    if (!c) return;
    App.openAddContract(c);
  },

  // ── Canvas helpers ─────────────────────────────────────────────────

  _initCanvas(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    let drawing = false;

    const pos = (e) => {
      const r = canvas.getBoundingClientRect();
      const src = e.touches ? e.touches[0] : e;
      return { x: src.clientX - r.left, y: src.clientY - r.top };
    };

    canvas.addEventListener('mousedown',  (e) => { drawing = true; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); });
    canvas.addEventListener('mousemove',  (e) => { if (!drawing) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
    canvas.addEventListener('mouseup',    () => drawing = false);
    canvas.addEventListener('mouseleave', () => drawing = false);
    canvas.addEventListener('touchstart', (e) => { e.preventDefault(); drawing = true; const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); });
    canvas.addEventListener('touchmove',  (e) => { e.preventDefault(); if (!drawing) return; const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); });
    canvas.addEventListener('touchend',   () => drawing = false);
  },

  _clearCanvas(canvasId) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
  },

  _isCanvasBlank(canvas) {
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    return !data.some(v => v !== 0);
  },

  // ══════════════════════════════════════════════════════
  // ÉTAT DES LIEUX
  // ══════════════════════════════════════════════════════

  _inspDamages: { dep: {}, ret: {} },

  async openInspection(contractId) {
    const c = this._cache.find(x => x.id === contractId);
    if (!c) return;

    let insp = null;
    try { insp = await API.get(`/contracts/${contractId}/inspection`); } catch (_) {}

    this._inspDamages = {
      dep: insp?.depDamages ? { ...insp.depDamages } : {},
      ret: insp?.retDamages ? { ...insp.retDamages } : {},
    };

    const veh = c.vehicle;
    const hasInsp = !!insp?.depAt;

    Modal.open({
      icon: '📋',
      title: `État des lieux — ${c.contractNumber}`,
      wide: true,
      saveLabel: 'Enregistrer',
      body: `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;">
          <div style="font-size:12px;color:var(--muted);">
            ${veh ? `<span class="mono">${veh.licensePlate}</span> ${veh.brand} ${veh.model} &nbsp;·&nbsp;` : ''}
            ${c.partyBName}
            ${hasInsp ? '&nbsp;<span style="color:var(--accent);">✅ État des lieux existant</span>' : ''}
          </div>
          ${hasInsp ? `<button type="button" class="btn btn-ghost btn-sm" onclick="Pages.contracts._downloadInspectionPdf('${contractId}')" style="white-space:nowrap;">⬇️ Télécharger PDF</button>` : ''}
        </div>

        <div style="display:flex;gap:0;border-bottom:2px solid var(--border);margin-bottom:16px;">
          <button type="button" id="insp-tab-dep" onclick="Pages.contracts._inspSwitchTab('dep')"
            style="padding:8px 20px;font-size:13px;font-weight:700;border:none;background:none;cursor:pointer;border-bottom:3px solid var(--accent);color:var(--text);margin-bottom:-2px;">
            🚗 Départ
          </button>
          <button type="button" id="insp-tab-ret" onclick="Pages.contracts._inspSwitchTab('ret')"
            style="padding:8px 20px;font-size:13px;font-weight:600;border:none;background:none;cursor:pointer;border-bottom:3px solid transparent;color:var(--muted);margin-bottom:-2px;">
            🏁 Retour
          </button>
        </div>

        <div id="insp-panel-dep">${this._inspPanel('dep', insp)}</div>
        <div id="insp-panel-ret" style="display:none;">${this._inspPanel('ret', insp)}</div>`,
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await this._saveInspection(contractId);
          await this.render();
          Modal.close();
          Toast.success('✅ État des lieux enregistré');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Enregistrer';
        }
      }
    });

    setTimeout(() => {
      this._initCanvas('insp-dep-sig');
      this._initCanvas('insp-ret-sig');
      this._inspApplyDamages('dep', insp?.depDamages);
      this._inspApplyDamages('ret', insp?.retDamages);
      if (insp?.depSignature) this._inspRestoreSig('insp-dep-sig', insp.depSignature);
      if (insp?.retSignature) this._inspRestoreSig('insp-ret-sig', insp.retSignature);
    }, 120);
  },

  _inspSwitchTab(phase) {
    ['dep', 'ret'].forEach(p => {
      document.getElementById(`insp-panel-${p}`).style.display = p === phase ? '' : 'none';
      const tab = document.getElementById(`insp-tab-${p}`);
      tab.style.borderBottomColor = p === phase ? 'var(--accent)' : 'transparent';
      tab.style.color      = p === phase ? 'var(--text)'  : 'var(--muted)';
      tab.style.fontWeight = p === phase ? '700' : '600';
    });
  },

  _inspPanel(phase, d) {
    const pre = phase;
    const v   = d || {};
    const atVal = v[`${pre}At`] ? new Date(v[`${pre}At`]).toISOString().slice(0, 16) : '';

    const radio = (name, options, current) => options.map(([val, lbl]) =>
      `<label style="display:flex;align-items:center;gap:4px;cursor:pointer;font-size:12px;">
        <input type="radio" name="${name}" value="${val}" ${current === val ? 'checked' : ''}> ${lbl}
      </label>`).join('');

    const fuelBtn = (val, lbl) => {
      const sel = v[`${pre}FuelLevel`] === val;
      return `<label style="display:flex;align-items:center;gap:4px;cursor:pointer;font-size:12px;
        background:var(--surface2);border:1.5px solid ${sel ? 'var(--accent)' : 'var(--border)'};
        border-radius:6px;padding:4px 10px;">
        <input type="radio" name="insp-${pre}-fuel" value="${val}" ${sel ? 'checked' : ''} style="margin:0;"> ${lbl}
      </label>`;
    };

    const chk = (id, lbl, checked) =>
      `<label style="display:flex;align-items:center;gap:6px;cursor:pointer;font-size:12px;">
        <input type="checkbox" id="${id}" ${checked ? 'checked' : ''}> ${lbl}
      </label>`;

    return `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:14px;">
        <div class="form-group">
          <label class="form-label">Date & heure</label>
          <input class="form-input" id="insp-${pre}-at" type="datetime-local" value="${atVal}">
        </div>
        <div class="form-group">
          <label class="form-label">Km au compteur</label>
          <input class="form-input" id="insp-${pre}-km" type="number" min="0" value="${v[`${pre}Km`] || ''}">
        </div>
      </div>

      <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">Propreté</div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;">
        <div>
          <div class="form-label">Intérieur</div>
          <div style="display:flex;gap:10px;margin-top:4px;">
            ${radio(`insp-${pre}-int`, [['PROPRE','Propre'],['MOYEN','Moyen'],['SALE','Sale']], v[`${pre}InteriorClean`])}
          </div>
        </div>
        <div>
          <div class="form-label">Extérieur</div>
          <div style="display:flex;gap:10px;margin-top:4px;">
            ${radio(`insp-${pre}-ext`, [['PROPRE','Propre'],['MOYEN','Moyen'],['SALE','Sale']], v[`${pre}ExteriorClean`])}
          </div>
        </div>
      </div>

      <div class="form-label" style="margin-bottom:6px;">Carburant</div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">
        ${fuelBtn('PLEIN','Plein')}${fuelBtn('TROIS_QUARTS','3/4')}${fuelBtn('DEMI','2/4')}${fuelBtn('QUART','1/4')}${fuelBtn('VIDE','Vide')}
      </div>

      <div class="form-label" style="margin-bottom:6px;">Pneus</div>
      <div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
        ${radio(`insp-${pre}-tire`, [['BON','Bon'],['HERNIE','Hernie'],['COUPURE','Coupure'],['PAD','PAD']], v[`${pre}TireState`])}
      </div>
      <div style="display:flex;gap:16px;margin-bottom:14px;align-items:center;">
        <div class="form-group" style="margin-bottom:0;">
          <label class="form-label">Nb enjoliveurs</label>
          <input class="form-input" id="insp-${pre}-tirec" type="number" min="0" max="4" value="${v[`${pre}TireCount`] ?? ''}" style="width:70px;">
        </div>
        ${chk(`insp-${pre}-spare`, 'Roue de secours', v[`${pre}SpareWheel`])}
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:14px;">
        <div>
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">Documents</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${chk(`insp-${pre}-doc-keys`, 'Clé du véhicule',     v[`${pre}DocKeys`])}
            ${chk(`insp-${pre}-doc-reg`,  'Carte grise',          v[`${pre}DocRegistration`])}
            ${chk(`insp-${pre}-doc-ins`,  'Assurance',            v[`${pre}DocInsurance`])}
            ${chk(`insp-${pre}-doc-acc`,  'Constat accident',     v[`${pre}DocAccidentReport`])}
            ${chk(`insp-${pre}-doc-svc`,  'Carnet d\'entretien',  v[`${pre}DocServiceBook`])}
            ${chk(`insp-${pre}-doc-man`,  'Guide de conduite',    v[`${pre}DocManual`])}
          </div>
        </div>
        <div>
          <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">Équipements</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${chk(`insp-${pre}-eq-gps`,  'GPS',              v[`${pre}EquipGps`])}
            ${chk(`insp-${pre}-eq-vest`, 'Gilet & Triangle', v[`${pre}EquipVest`])}
            ${chk(`insp-${pre}-eq-jack`, 'Crick',            v[`${pre}EquipJack`])}
            ${chk(`insp-${pre}-eq-scr`,  'Raclette',         v[`${pre}EquipScraper`])}
          </div>
        </div>
      </div>

      <div style="border-top:1px solid var(--border);padding-top:14px;margin-bottom:14px;">
        <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">État de la carrosserie</div>
        <div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap;align-items:center;">
          <span style="font-size:11px;color:var(--muted);">Cliquez sur une zone :</span>
          <span style="background:#fed7aa;border-radius:4px;padding:2px 8px;font-size:11px;font-weight:600;">-- Rayure</span>
          <span style="background:#fca5a5;border-radius:4px;padding:2px 8px;font-size:11px;font-weight:600;">✕ Choc / tôle</span>
          <span style="background:#bfdbfe;border-radius:4px;padding:2px 8px;font-size:11px;font-weight:600;">/ Bris vitre</span>
          <span style="font-size:10px;color:var(--muted);">(clic suivant = effacer)</span>
        </div>
        <div style="display:flex;justify-content:center;">
          ${this._carSvg(pre)}
        </div>
      </div>

      <div class="form-group" style="margin-bottom:14px;">
        <label class="form-label">Observations</label>
        <textarea class="form-input" id="insp-${pre}-obs" rows="2" style="resize:vertical;">${v[`${pre}Observations`] || ''}</textarea>
      </div>

      <div style="border-top:1px solid var(--border);padding-top:14px;">
        <div style="font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;">Signature</div>
        <canvas id="insp-${pre}-sig" width="440" height="120"
          style="border:2px solid var(--border);border-radius:8px;background:#fff;cursor:crosshair;display:block;touch-action:none;"></canvas>
        <button type="button" class="btn btn-ghost btn-sm" style="margin-top:4px;"
          onclick="Pages.contracts._clearCanvas('insp-${pre}-sig')">✕ Effacer signature</button>
      </div>`;
  },

  _carSvg(phase) {
    const p = phase;
    const z = (id, tag, attrs, lx, ly, lbl) =>
      `<${tag} ${attrs} id="cz-${id}-${p}" onclick="Pages.contracts._inspClickZone('${id}','${p}')"
        fill="#e5e7eb" stroke="#9ca3af" stroke-width="1.5" style="cursor:pointer;"/>`
      + `<text x="${lx}" y="${ly}" text-anchor="middle" font-size="6" fill="#6b7280" pointer-events="none">${lbl}</text>`;

    return `<svg viewBox="0 0 200 335" style="width:190px;height:320px;flex-shrink:0;">
      ${z('avant','path','d="M72,4 Q100,0 128,4 L123,32 Q100,28 77,32 Z"', 100,20,'AVANT')}
      ${z('capot','rect','x="72" y="30" width="56" height="68" rx="2"', 100,67,'CAPOT')}
      <rect x="76" y="96" width="48" height="14" fill="#bfdbfe" stroke="#93c5fd" stroke-width="1" rx="1"/>
      ${z('toit','rect','x="70" y="108" width="60" height="98" rx="2"', 100,160,'TOIT')}
      <rect x="76" y="204" width="48" height="14" fill="#bfdbfe" stroke="#93c5fd" stroke-width="1" rx="1"/>
      ${z('coffre','rect','x="72" y="216" width="56" height="66" rx="2"', 100,252,'COFFRE')}
      ${z('arriere','path','d="M77,280 Q100,286 123,280 L118,308 Q100,314 82,308 Z"', 100,298,'ARRIÈRE')}
      ${z('retro_g','rect','x="44" y="108" width="26" height="14" rx="2"', 57,118,'Rét.G')}
      ${z('aile_avg','rect','x="44" y="38" width="28" height="68" rx="2"', 58,74,'A.AVG')}
      ${z('p_avg','rect','x="44" y="120" width="28" height="48" rx="2"', 58,147,'P.AVG')}
      ${z('p_arg','rect','x="44" y="167" width="28" height="48" rx="2"', 58,194,'P.ARG')}
      ${z('aile_arg','rect','x="44" y="214" width="28" height="67" rx="2"', 58,250,'A.ARG')}
      ${z('retro_d','rect','x="130" y="108" width="26" height="14" rx="2"', 143,118,'Rét.D')}
      ${z('aile_avd','rect','x="128" y="38" width="28" height="68" rx="2"', 142,74,'A.AVD')}
      ${z('p_avd','rect','x="128" y="120" width="28" height="48" rx="2"', 142,147,'P.AVD')}
      ${z('p_ard','rect','x="128" y="167" width="28" height="48" rx="2"', 142,194,'P.ARD')}
      ${z('aile_ard','rect','x="128" y="214" width="28" height="67" rx="2"', 142,250,'A.ARD')}
    </svg>`;
  },

  _inspClickZone(zone, phase) {
    const damages = this._inspDamages[phase];
    const cycle   = ['', 'scratch', 'dent', 'crack'];
    const current = damages[zone] || '';
    const next    = cycle[(cycle.indexOf(current) + 1) % cycle.length];
    if (next === '') delete damages[zone]; else damages[zone] = next;
    this._inspColorZone(zone, phase, next);
  },

  _inspColorZone(zone, phase, type) {
    const el = document.getElementById(`cz-${zone}-${phase}`);
    if (!el) return;
    const colors = { '': '#e5e7eb', scratch: '#fed7aa', dent: '#fca5a5', crack: '#bfdbfe' };
    el.setAttribute('fill', colors[type] || '#e5e7eb');
  },

  _inspApplyDamages(phase, damages) {
    if (!damages) return;
    Object.entries(damages).forEach(([zone, type]) => this._inspColorZone(zone, phase, type));
  },

  _inspRestoreSig(canvasId, dataUrl) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !dataUrl) return;
    const img = new Image();
    img.onload = () => canvas.getContext('2d').drawImage(img, 0, 0);
    img.src = dataUrl;
  },

  async _saveInspection(contractId) {
    const g   = id => document.getElementById(id);
    const rad = name => document.querySelector(`[name="${name}"]:checked`)?.value || null;
    const chk = id => g(id)?.checked ?? false;
    const int = id => { const v = parseInt(g(id)?.value); return isNaN(v) ? null : v; };

    const sigDep = g('insp-dep-sig');
    const sigRet = g('insp-ret-sig');

    await API.put(`/contracts/${contractId}/inspection`, {
      depAt:               g('insp-dep-at')?.value   || null,
      depKm:               int('insp-dep-km'),
      depInteriorClean:    rad('insp-dep-int'),
      depExteriorClean:    rad('insp-dep-ext'),
      depFuelLevel:        rad('insp-dep-fuel'),
      depTireState:        rad('insp-dep-tire'),
      depTireCount:        int('insp-dep-tirec'),
      depSpareWheel:       chk('insp-dep-spare'),
      depDocKeys:          chk('insp-dep-doc-keys'),
      depDocRegistration:  chk('insp-dep-doc-reg'),
      depDocInsurance:     chk('insp-dep-doc-ins'),
      depDocAccidentReport:chk('insp-dep-doc-acc'),
      depDocServiceBook:   chk('insp-dep-doc-svc'),
      depDocManual:        chk('insp-dep-doc-man'),
      depEquipGps:         chk('insp-dep-eq-gps'),
      depEquipVest:        chk('insp-dep-eq-vest'),
      depEquipJack:        chk('insp-dep-eq-jack'),
      depEquipScraper:     chk('insp-dep-eq-scr'),
      depObservations:     g('insp-dep-obs')?.value  || null,
      depSignature:        (sigDep && !this._isCanvasBlank(sigDep)) ? sigDep.toDataURL() : null,
      depDamages:          Object.keys(this._inspDamages.dep).length ? this._inspDamages.dep : null,

      retAt:               g('insp-ret-at')?.value   || null,
      retKm:               int('insp-ret-km'),
      retInteriorClean:    rad('insp-ret-int'),
      retExteriorClean:    rad('insp-ret-ext'),
      retFuelLevel:        rad('insp-ret-fuel'),
      retTireState:        rad('insp-ret-tire'),
      retTireCount:        int('insp-ret-tirec'),
      retSpareWheel:       chk('insp-ret-spare'),
      retDocKeys:          chk('insp-ret-doc-keys'),
      retDocRegistration:  chk('insp-ret-doc-reg'),
      retDocInsurance:     chk('insp-ret-doc-ins'),
      retDocAccidentReport:chk('insp-ret-doc-acc'),
      retDocServiceBook:   chk('insp-ret-doc-svc'),
      retDocManual:        chk('insp-ret-doc-man'),
      retEquipGps:         chk('insp-ret-eq-gps'),
      retEquipVest:        chk('insp-ret-eq-vest'),
      retEquipJack:        chk('insp-ret-eq-jack'),
      retEquipScraper:     chk('insp-ret-eq-scr'),
      retObservations:     g('insp-ret-obs')?.value  || null,
      retSignature:        (sigRet && !this._isCanvasBlank(sigRet)) ? sigRet.toDataURL() : null,
      retDamages:          Object.keys(this._inspDamages.ret).length ? this._inspDamages.ret : null,
    });
  },

  async _downloadInspectionPdf(contractId) {
    const btn = document.querySelector(`button[onclick*="_downloadInspectionPdf('${contractId}')"]`);
    if (btn) { btn.disabled = true; btn.textContent = '⏳ Génération...'; }
    try {
      const token = API.getToken() || '';
      const res = await fetch(`${API.BASE}/contracts/${contractId}/inspection/pdf`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`Erreur ${res.status}`);
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      const c    = this._cache.find(x => x.id === contractId);
      a.href     = url;
      a.download = `etat-des-lieux-${c?.contractNumber || contractId}.pdf`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
      Toast.success('✅ PDF téléchargé');
    } catch (e) {
      Toast.warn('Erreur téléchargement PDF : ' + e.message);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '⬇️ Télécharger PDF'; }
    }
  },
};
