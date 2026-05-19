// ══════════════════════════════════════════════════════
// auth.js — Authentication module
// ══════════════════════════════════════════════════════

const Auth = {
  currentUser: null,
  SESSION_KEY: 'fms_session',

  init() {
    const raw   = localStorage.getItem(this.SESSION_KEY);
    const token = localStorage.getItem('fleetos_token');
    // Session valide seulement si on a aussi le token JWT (auth API)
    if (raw && token) {
      try {
        this.currentUser = JSON.parse(raw);
        return true;
      } catch { /* session corrompue */ }
    }
    // Ancienne session localStorage sans token → on purge
    this.logout();
    return false;
  },

  login(email, password) {
    const users = DB.get('users');
    const user = users.find(u =>
      u.email.toLowerCase() === email.toLowerCase() && u.password === password
    );
    if (!user) return { ok: false, error: 'Email ou mot de passe incorrect.' };
    this.currentUser = user;
    localStorage.setItem(this.SESSION_KEY, JSON.stringify(user));
    return { ok: true, user };
  },

  register({ firstName, lastName, email, password, role, companyName }) {
    const users = DB.get('users');
    if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
      return { ok: false, error: 'Cet email est déjà utilisé.' };
    }
    const initials = ((firstName[0] || '') + (lastName[0] || '')).toUpperCase();
    const newUser = {
      id: DB.genId('usr'),
      firstName,
      lastName: lastName.toUpperCase(),
      email,
      password,
      role: role || 'fleet_manager',
      companyId: 'cmp-001',
      avatar: initials,
      createdAt: new Date().toISOString()
    };
    DB.insert('users', newUser);
    // If new company name provided, update company
    if (companyName) {
      const companies = DB.get('companies');
      if (companies[0]) { companies[0].name = companyName; DB.set('companies', companies); }
    }
    return { ok: true, user: newUser };
  },

  logout() {
    this.currentUser = null;
    localStorage.removeItem(this.SESSION_KEY);
  },

  updateProfile({ firstName, lastName, email, password }) {
    if (!this.currentUser) return;
    const changes = {};
    if (firstName) changes.firstName = firstName;
    if (lastName) changes.lastName = lastName.toUpperCase();
    if (email) changes.email = email;
    if (password && password.length >= 8) changes.password = password;
    changes.avatar = ((changes.firstName || this.currentUser.firstName)[0] + (changes.lastName || this.currentUser.lastName)[0]).toUpperCase();
    const updated = DB.update('users', this.currentUser.id, changes);
    this.currentUser = updated;
    localStorage.setItem(this.SESSION_KEY, JSON.stringify(updated));
    return updated;
  },

  can(action) {
    const role = this.currentUser?.role;
    const permissions = {
      admin: ['*'],
      fleet_manager: ['vehicles', 'drivers', 'fuel', 'maintenance', 'violations', 'claims', 'alerts', 'reports', 'settings'],
      driver: ['fuel_view', 'trips_view', 'profile']
    };
    const perms = permissions[role] || [];
    return perms.includes('*') || perms.includes(action);
  }
};
