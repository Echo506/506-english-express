// Backend simulado para pruebas locales (sin Supabase). Se inyecta antes de cargar la app.
(() => {
  const KEY = "mock.db";
  const read = () => JSON.parse(localStorage.getItem(KEY) || '{"user":null,"profile":null,"progress":[],"completions":[]}');
  const write = (db) => localStorage.setItem(KEY, JSON.stringify(db));
  const listeners = [];
  window.__E506_BACKEND__ = {
    async getUser() { return read().user; },
    onAuthChange(cb) { listeners.push(cb); },
    async signIn(redirectTo) {
      const db = read();
      db.user = { id: "test-user", email: "estudiante@example.com", user_metadata: { full_name: "Ana Estudiante" } };
      db.profile = db.profile || { id: "test-user", full_name: "Ana Estudiante", selected_avatar: 1 };
      write(db); location.href = redirectTo;
    },
    async signOut() { const db = read(); db.user = null; write(db); },
    async fetchAll() { const db = read(); return { profile: db.profile, progress: db.progress, completions: db.completions }; },
    async upsertActivity(row) {
      if (window.__MOCK_OFFLINE__) throw new Error("offline");
      const db = read();
      db.progress = db.progress.filter((r) => !(r.lesson_id === row.lesson_id && r.activity_id === row.activity_id));
      db.progress.push(row); write(db);
    },
    async insertCompletion(row) {
      if (window.__MOCK_OFFLINE__) throw new Error("offline");
      const db = read(); if (!db.completions.some((c) => c.lesson_id === row.lesson_id)) db.completions.push(row); write(db);
    },
    async updateProfile(_id, patch) { const db = read(); Object.assign(db.profile, patch); write(db); },
  };
})();
