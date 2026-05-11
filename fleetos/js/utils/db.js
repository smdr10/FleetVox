// ══════════════════════════════════════════════════════
// db.js — JSON localStorage store
// Simule une vraie BDD. En prod : remplacer par fetch() vers une API REST.
// ══════════════════════════════════════════════════════

const DB_PREFIX = 'fms_';

const DB = {
  // Seed initial data depuis les fichiers JSON embarqués (window.SEED_DATA)
  init() {
    if (!window.SEED_DATA) return;
    Object.entries(window.SEED_DATA).forEach(([key, data]) => {
      if (!localStorage.getItem(DB_PREFIX + key)) {
        localStorage.setItem(DB_PREFIX + key, JSON.stringify(data));
      }
    });
  },

  get(table) {
    try {
      return JSON.parse(localStorage.getItem(DB_PREFIX + table)) || [];
    } catch {
      return [];
    }
  },

  set(table, data) {
    localStorage.setItem(DB_PREFIX + table, JSON.stringify(data));
    return data;
  },

  find(table, id) {
    return this.get(table).find(r => r.id === id) || null;
  },

  findBy(table, field, value) {
    return this.get(table).filter(r => r[field] === value);
  },

  insert(table, record) {
    const rows = this.get(table);
    rows.unshift(record);
    this.set(table, rows);
    return record;
  },

  update(table, id, changes) {
    const rows = this.get(table);
    const idx = rows.findIndex(r => r.id === id);
    if (idx < 0) return null;
    rows[idx] = { ...rows[idx], ...changes, updatedAt: new Date().toISOString() };
    this.set(table, rows);
    return rows[idx];
  },

  delete(table, id) {
    const rows = this.get(table).filter(r => r.id !== id);
    this.set(table, rows);
  },

  // Generate unique IDs
  genId(prefix = 'rec') {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
  },

  // Reset all tables to seed data
  reset() {
    if (!window.SEED_DATA) return;
    Object.entries(window.SEED_DATA).forEach(([key, data]) => {
      localStorage.setItem(DB_PREFIX + key, JSON.stringify(data));
    });
  }
};
