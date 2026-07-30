// ══════════════════════════════════════════════════════
// api.js — Client HTTP vers le backend NestJS
// ══════════════════════════════════════════════════════

const API = {
  BASE: (typeof CONFIG !== 'undefined' && CONFIG.API_URL) ? CONFIG.API_URL : 'http://localhost:3000/api',
  TOKEN_KEY: 'fleetos_token',

  getToken()        { return localStorage.getItem(this.TOKEN_KEY); },
  setToken(token)   { localStorage.setItem(this.TOKEN_KEY, token); },
  clearToken()      { localStorage.removeItem(this.TOKEN_KEY); },

  async request(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    const token = this.getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(this.BASE + path, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401) {
        // Token expiré ou absent — déconnexion propre
        this.clearToken();
        localStorage.removeItem('fms_session');
        document.getElementById('appScreen')?.classList.remove('visible');
        document.getElementById('authScreen').style.display = 'flex';
        Toast.warn('Session expirée — veuillez vous reconnecter.');
        throw new Error('Session expirée');
      }
      const msg = Array.isArray(data.message) ? data.message.join(', ') : (data.message || 'Erreur serveur');
      throw new Error(msg);
    }
    return data;
  },

  post(path, body)   { return this.request('POST',   path, body); },
  get(path)          { return this.request('GET',    path); },
  put(path, body)    { return this.request('PUT',    path, body); },
  patch(path, body)  { return this.request('PATCH',  path, body); },
  delete(path)       { return this.request('DELETE', path); },
};
