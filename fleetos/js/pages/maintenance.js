// ══════════════════════════════════════════════════════
// pages/maintenance.js — connecté à l'API backend
// ══════════════════════════════════════════════════════

Pages.maintenance = {
  _cache: [],
  _currentFilter: 'all',

  async render(filter) {
    if (filter !== undefined) this._currentFilter = filter;
    const status = this._currentFilter !== 'all' ? this._currentFilter : undefined;
    const url = '/maintenance' + (status ? '?status=' + status : '');

    try {
      this._cache = await API.get(url);
    } catch (e) {
      this._cache = [];
      Toast.warn('Impossible de charger les maintenances : ' + e.message);
    }

    // Badge nb-maint = ordres non terminés
    const pending = this._cache.filter(m => m.status !== 'DONE');
    const nbEl = document.getElementById('nb-maint');
    if (nbEl) nbEl.textContent = pending.length;

    this._renderTable();
    this._renderAI();
  },

  filterTab(f, el) {
    document.querySelectorAll('#pg-maintenance .tab').forEach(t => t.classList.remove('active'));
    if (el) el.classList.add('active');
    this.render(f);
  },

  _renderTable() {
    const tbody = document.getElementById('maint-tbody');
    if (!tbody) return;

    tbody.innerHTML = this._cache.length
      ? this._cache.map(m => {
          const v = m.vehicle;
          const typePill = m.type === 'PREVENTIVE'
            ? '<span class="pill pill-blue">Préventif</span>'
            : '<span class="pill pill-warn">Curatif</span>';
          const aiTag = m.aiPredicted
            ? '<span class="pill pill-green" style="font-size:10px;">🤖 IA</span>'
            : '<span style="font-size:11px;color:var(--muted)">Manuel</span>';

          // Boutons de transition de statut
          const ackBadge = m.acknowledgedAt
            ? `<span class="pill pill-green" style="font-size:10px;">Lu ${H.date(m.acknowledgedAt)}</span>`
            : m.driverId ? `<span class="pill pill-warn" style="font-size:10px;">Non lu</span>` : '';

          let actionBtns = '';
          if (m.status === 'PLANNED') {
            actionBtns = `<button class="btn btn-ghost btn-sm" onclick="Pages.maintenance.transition('${m.id}','IN_PROGRESS')">▶ Démarrer</button>`;
          } else if (m.status === 'IN_PROGRESS') {
            actionBtns = `<button class="btn btn-ghost btn-sm" onclick="Pages.maintenance.transition('${m.id}','DONE')" style="color:var(--accent)">✓ Terminer</button>`;
          }
          actionBtns += ` <button class="btn btn-ghost btn-sm" onclick="Pages.maintenance.openEdit('${m.id}')">✏️</button>`;

          const attach = H.attachLink(m.attachmentUrl);

          const driverBadge = m.driver ? `<div style="font-size:10px;color:var(--muted);">👤 ${H.esc(m.driver.firstName)} ${H.esc(m.driver.lastName)}</div>` : '';

          return `<tr>
            <td><strong>${v ? v.licensePlate : '—'}</strong><div style="font-size:10px;color:var(--muted)">${v ? v.brand + ' ' + v.model : ''}</div>${driverBadge}</td>
            <td>${typePill}</td>
            <td style="font-size:13px;">${m.label}</td>
            <td style="font-size:12px;">${m.garageName || '<span style="color:var(--muted)">—</span>'}</td>
            <td class="mono">${H.date(m.scheduledAt)}</td>
            <td class="mono">${m.completedAt ? H.date(m.completedAt) : '<span style="color:var(--muted)">—</span>'}</td>
            <td><strong>${m.totalCost ? H.eur(m.totalCost) : '<span style="color:var(--muted)">—</span>'}</strong></td>
            <td>${aiTag}</td>
            <td>${H.pill(m.status)} ${ackBadge}</td>
            <td>${attach}</td>
            <td style="white-space:nowrap;">${actionBtns}</td>
            <td><button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="Pages.maintenance.confirmDelete('${m.id}')">🗑</button></td>
          </tr>`;
        }).join('')
      : `<tr><td colspan="12">${H.empty('🔧', 'Aucun ordre de réparation')}</td></tr>`;
  },

  _renderAI() {
    const el = document.getElementById('maint-ai');
    if (!el) return;

    // Véhicules à risque depuis le cache vehicles (si dispo) sinon on les charge
    API.get('/vehicles').then(vehicles => {
      const atRisk = vehicles.filter(v => v.aiRiskScore > 0)
        .sort((a, b) => b.aiRiskScore - a.aiRiskScore);

      el.innerHTML = atRisk.length
        ? atRisk.map(v => `
            <div class="ai-card">
              <div class="ai-tag">${v.aiRiskScore > 75 ? '⚡ Risque élevé' : '⚠️ Risque modéré'}</div>
              <div class="ai-title">${v.licensePlate} — ${v.aiRiskPart || 'Surveillance requise'}</div>
              <div class="ai-desc">${v.brand} ${v.model} · Score : ${v.aiRiskScore}%</div>
              <div class="risk-bar"><div class="risk-fill ${H.riskClass(v.aiRiskScore)}" style="width:${v.aiRiskScore}%"></div></div>
              <button class="btn btn-ghost btn-sm" style="margin-top:8px;width:100%;"
                onclick="App.openAddMaintenance('${v.id}','${v.aiRiskPart || ''}',${v.aiRiskScore})">
                + Créer OR préventif
              </button>
            </div>`).join('')
        : H.empty('🤖', 'Aucune prédiction IA active');
    }).catch(() => {});
  },

  async transition(id, newStatus) {
    try {
      await API.patch('/maintenance/' + id, { status: newStatus });
      await this.render();
      const labels = { IN_PROGRESS: 'démarrée', DONE: 'terminée' };
      Toast.success(`✅ Maintenance ${labels[newStatus] || 'mise à jour'}`);
    } catch (e) {
      Toast.warn('Erreur : ' + e.message);
    }
  },

  openEdit(id) {
    const m = this._cache.find(x => x.id === id);
    if (!m) return;
    Modal.open({
      icon: '✏️', title: `Modifier — ${m.label}`,
      body: `
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Libellé</label>
            <input class="form-input" id="em-label" value="${m.label}"/></div>
          <div class="form-group"><label class="form-label">Statut</label>
            <select class="form-input" id="em-status">
              <option value="PLANNED"     ${m.status === 'PLANNED'     ? 'selected' : ''}>Planifié</option>
              <option value="IN_PROGRESS" ${m.status === 'IN_PROGRESS' ? 'selected' : ''}>En cours</option>
              <option value="DONE"        ${m.status === 'DONE'        ? 'selected' : ''}>Terminé</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label class="form-label">Garage</label>
            <input class="form-input" id="em-garage" value="${m.garageName || ''}"/></div>
          <div class="form-group"><label class="form-label">Date planifiée</label>
            <input class="form-input" id="em-sched" type="date" value="${m.scheduledAt ? m.scheduledAt.slice(0,10) : ''}"/></div>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label class="form-label">MO (€)</label>
            <input class="form-input" id="em-labor" type="number" value="${m.laborCost || ''}"/></div>
          <div class="form-group"><label class="form-label">Pièces (€)</label>
            <input class="form-input" id="em-parts" type="number" value="${m.partsCost || ''}"/></div>
          <div class="form-group"><label class="form-label">Total (€)</label>
            <input class="form-input" id="em-total" type="number" value="${m.totalCost || ''}"/></div>
        </div>
        <div class="form-group"><label class="form-label">Description</label>
          <input class="form-input" id="em-desc" value="${m.description || ''}"/></div>`,
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Enregistrement...';
        try {
          await API.patch('/maintenance/' + id, {
            label:      document.getElementById('em-label').value.trim(),
            status:     document.getElementById('em-status').value,
            garageName: document.getElementById('em-garage').value.trim() || null,
            scheduledAt: document.getElementById('em-sched').value || null,
            laborCost:  parseFloat(document.getElementById('em-labor').value) || null,
            partsCost:  parseFloat(document.getElementById('em-parts').value) || null,
            totalCost:  parseFloat(document.getElementById('em-total').value) || null,
            description: document.getElementById('em-desc').value.trim() || null,
          });
          await this.render();
          Modal.close();
          Toast.success('✅ Maintenance mise à jour');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Enregistrer';
        }
      }
    });
  },

  confirmDelete(id) {
    const m = this._cache.find(x => x.id === id);
    Modal.open({
      icon: '🗑', title: 'Supprimer cet ordre',
      body: `<p style="margin:0;line-height:1.6">Supprimer <strong>${m?.label || 'cet ordre'}</strong> ?<br>
             <span style="color:var(--danger);font-size:13px;">Cette action est irréversible.</span></p>`,
      saveLabel: 'Supprimer',
      onSave: async () => {
        const btn = document.getElementById('modalSaveBtn');
        btn.disabled = true; btn.textContent = 'Suppression...';
        btn.style.background = 'var(--danger)';
        try {
          await API.delete('/maintenance/' + id);
          await this.render();
          Modal.close();
          Toast.success('🗑 Ordre supprimé');
        } catch (e) {
          Toast.warn('Erreur : ' + e.message);
          btn.disabled = false; btn.textContent = 'Supprimer';
        }
      }
    });
  },
};
