// ══════════════════════════════════════════════════════
// config.js — Configuration FleetOS (dev / production)
// ══════════════════════════════════════════════════════

const CONFIG = {
  API_URL: (() => {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:3000/api';
    }
    return 'https://sm-drivers-fleet.onrender.com/api';
  })(),
};
