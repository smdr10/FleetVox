// ══════════════════════════════════════════════════════
// pages/alerts.js
// ══════════════════════════════════════════════════════
Pages.alerts = {
  render() {
    const alerts = DB.get('alerts');
    const newCount = alerts.filter(a => a.status === 'new').length;
    document.getElementById('nb-alerts').textContent = alerts.length;
    document.getElementById('nb-notif').textContent = alerts.length;

    document.getElementById('alerts-tbody').innerHTML = alerts.map(a => {
      const v = DB.find('vehicles', a.vehicleId) || {};
      const d = a.driverId ? DB.find('drivers', a.driverId) : null;
      return `<tr>
        <td>${H.sevPill(a.severity)}</td>
        <td style="font-size:12px;"><code>${a.type}</code></td>
        <td style="font-size:12px;max-width:220px;">${a.description}</td>
        <td><span class="mono">${v.licensePlate || '—'}</span></td>
        <td style="font-size:12px;">${d ? `${d.firstName} ${d.lastName}` : '—'}</td>
        <td class="mono" style="font-size:11px;">${H.datetime(a.triggeredAt)}</td>
        <td>${H.pill(a.status)}</td>
        <td style="white-space:nowrap;">
          ${a.status !== 'resolved' ? `<button class="btn btn-ghost btn-sm" onclick="Pages.alerts.resolve('${a.id}')">✓ Résoudre</button>` : ''}
        </td>
      </tr>`;
    }).join('') || `<tr><td colspan="8">${H.empty('✅','Aucune alerte')}</td></tr>`;
  },

  resolve(id) {
    DB.update('alerts', id, { status: 'resolved' });
    this.render();
    Pages.dashboard.render();
    Toast.success('✅ Alerte résolue');
  }
};

