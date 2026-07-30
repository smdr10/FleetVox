// ══════════════════════════════════════════════════════
// config.js — Configuration FleetOS (dev / production)
// ══════════════════════════════════════════════════════
// En production : remplacer BACKEND_URL par l'URL Railway réelle
// Exemple : 'https://fleetos-backend.up.railway.app/api'

const CONFIG = {
  API_URL: (() => {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:3000/api';
    }
    // ⬇ URL du backend Railway — à mettre à jour après déploiement
    return 'https://BACKEND_URL/api';
  })(),
};
