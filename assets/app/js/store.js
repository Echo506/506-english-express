// Capa de datos: sesión con Google (Supabase Auth) y progreso del estudiante.
// Toda la app habla con este módulo; nunca con Supabase directamente.

import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_CDN } from "./config.js?v=8a57b9dd34";
import { engineLessons } from "./course.js?v=8a57b9dd34";

const PENDING_KEY = "506ee.v2.pending";
const listeners = new Set();

let backendPromise = null;
let state = null; // { user, profile, progress: { [lessonId]: { [activityId]: row } }, completions: Set }

// ------------------------------------------------------------------ backend
function getBackend() {
  if (!backendPromise) {
    backendPromise = window.__E506_BACKEND__
      ? Promise.resolve(window.__E506_BACKEND__)
      : createSupabaseBackend();
  }
  return backendPromise;
}

async function createSupabaseBackend() {
  const { createClient } = await import(SUPABASE_CDN);
  const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
  });

  const ok = ({ data, error }) => {
    if (error) throw error;
    return data;
  };

  return {
    async getUser() {
      const { data } = await supabase.auth.getSession();
      return data.session?.user || null;
    },
    onAuthChange(callback) {
      supabase.auth.onAuthStateChange((_event, session) => callback(session?.user || null));
    },
    async signIn(redirectTo) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, queryParams: { prompt: "select_account" } },
      });
      if (error) throw error;
    },
    async signOut() {
      await supabase.auth.signOut({ scope: "local" });
    },
    async fetchAll(userId) {
      const [profile, progress, completions] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId).maybeSingle().then(ok),
        supabase.from("activity_progress").select("lesson_id, activity_id, score, attempts, completed_at").eq("user_id", userId).then(ok),
        supabase.from("lesson_completions").select("lesson_id, completed_at").eq("user_id", userId).then(ok),
      ]);
      return { profile, progress, completions };
    },
    async upsertActivity(row) {
      ok(await supabase.from("activity_progress").upsert(row, { onConflict: "user_id,lesson_id,activity_id" }));
    },
    async insertCompletion(row) {
      const result = await supabase.from("lesson_completions").insert(row);
      if (result.error && result.error.code !== "23505") throw result.error; // 23505 = ya existía
    },
    async updateProfile(userId, patch) {
      ok(await supabase.from("profiles").update(patch).eq("id", userId));
    },
  };
}

// ------------------------------------------------------------------ estado
function emit() {
  listeners.forEach((listener) => listener(state));
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function displayName(user, profile) {
  const meta = user?.user_metadata || {};
  return profile?.full_name || meta.full_name || meta.name || user?.email || "Estudiante";
}

function buildState(user, data) {
  const progress = {};
  for (const row of data?.progress || []) {
    (progress[row.lesson_id] ||= {})[row.activity_id] = row;
  }
  const completions = new Set((data?.completions || []).map((row) => row.lesson_id));
  const profile = data?.profile || { selected_avatar: 1 };
  return {
    user,
    profile,
    name: displayName(user, profile),
    photo: profile?.avatar_url || user?.user_metadata?.avatar_url || "",
    progress,
    completions,
  };
}

export async function load({ force = false } = {}) {
  if (state && !force) return state;
  const backend = await getBackend();
  const user = await backend.getUser();
  if (!user) {
    state = buildState(null, null);
    emit();
    return state;
  }
  let data;
  let offline = false;
  try {
    data = await backend.fetchAll(user.id);
  } catch (error) {
    console.error("No se pudo cargar el progreso", error);
    data = { profile: null, progress: [], completions: [] };
    offline = true;
  }
  state = buildState(user, data);
  state.offline = offline;
  mergePending();
  emit();
  flushPending();
  return state;
}

export function getState() {
  return state;
}

export async function watchAuth() {
  const backend = await getBackend();
  backend.onAuthChange(async (user) => {
    const changed = (user?.id || null) !== (state?.user?.id || null);
    if (changed) await load({ force: true });
  });
}

// Google siempre vuelve a la portada del sitio (la única dirección permitida en Supabase);
// desde ahí se lleva al estudiante a la página en la que estaba.
const NEXT_KEY = "506ee.v2.next";

export async function signIn() {
  const backend = await getBackend();
  const home = new URL(document.body.dataset.root || "./", window.location.href);
  home.search = "";
  home.hash = "";
  try {
    sessionStorage.setItem(NEXT_KEY, window.location.href);
  } catch {
    /* sin almacenamiento: se queda en la portada */
  }
  await backend.signIn(home.toString());
}

export function takeReturnUrl() {
  try {
    const next = sessionStorage.getItem(NEXT_KEY);
    sessionStorage.removeItem(NEXT_KEY);
    if (next && new URL(next).origin === window.location.origin && next !== window.location.href) return next;
  } catch {
    /* ignorar */
  }
  return null;
}

export async function signOut() {
  const backend = await getBackend();
  await backend.signOut();
  state = buildState(null, null);
  emit();
}

// ------------------------------------------------------------------ progreso
export function lessonProgress(lessonId) {
  return state?.progress?.[lessonId] || {};
}

export function isLessonComplete(lessonId) {
  return Boolean(state?.completions?.has(lessonId));
}

/**
 * Guarda una actividad completada. Devuelve qué se desbloqueó.
 * Si no hay conexión, la guarda en una cola local y la reintenta después.
 */
export async function completeActivity(lessonId, activityId, { score = null, attempts = 1, answers = null } = {}, requiredActivities = 0) {
  if (!state?.user) throw new Error("not_authenticated");
  const previous = state.progress[lessonId]?.[activityId];
  const row = {
    user_id: state.user.id,
    lesson_id: lessonId,
    activity_id: activityId,
    score: score === null ? null : Math.round(score),
    attempts: Math.max(1, Math.min(999, attempts)),
    answers,
  };
  // Nunca empeorar una nota ya guardada.
  if (previous && previous.score !== null && row.score !== null && previous.score > row.score) {
    row.score = previous.score;
    row.attempts = previous.attempts;
  }
  (state.progress[lessonId] ||= {})[activityId] = { ...row, completed_at: new Date().toISOString() };

  const result = { lessonCompleted: false };
  const done = Object.keys(state.progress[lessonId]).length;
  if (requiredActivities && done >= requiredActivities && !state.completions.has(lessonId)) {
    state.completions.add(lessonId);
    result.lessonCompleted = true;
  }
  emit();

  queue({ kind: "activity", row });
  if (result.lessonCompleted) queue({ kind: "completion", row: { user_id: state.user.id, lesson_id: lessonId } });
  await flushPending();
  return result;
}

export async function selectAvatar(number) {
  if (!state?.user) return;
  const backend = await getBackend();
  const before = state.profile.selected_avatar;
  state.profile.selected_avatar = number;
  emit();
  try {
    await backend.updateProfile(state.user.id, { selected_avatar: number });
  } catch (error) {
    state.profile.selected_avatar = before;
    emit();
    throw error;
  }
}

// ------------------------------------------------------------------ cola sin conexión
function readPending() {
  try {
    return JSON.parse(localStorage.getItem(PENDING_KEY)) || [];
  } catch {
    return [];
  }
}

function writePending(items) {
  try {
    localStorage.setItem(PENDING_KEY, JSON.stringify(items));
  } catch {
    /* almacenamiento lleno o bloqueado: se reintenta en memoria */
  }
}

function queue(item) {
  const items = readPending();
  items.push(item);
  writePending(items);
}

// Aplica al estado lo que quedó pendiente de una sesión anterior.
function mergePending() {
  const userId = state?.user?.id;
  if (!userId) return;
  for (const item of readPending()) {
    if (item.row.user_id !== userId) continue;
    if (item.kind === "activity") {
      (state.progress[item.row.lesson_id] ||= {})[item.row.activity_id] ||= item.row;
    } else if (item.kind === "completion") {
      state.completions.add(item.row.lesson_id);
    }
  }
}

let flushing = null;
export function pendingCount() {
  return readPending().filter((item) => item.row.user_id === state?.user?.id).length;
}

export async function flushPending() {
  if (flushing) return flushing;
  flushing = (async () => {
    const backend = await getBackend();
    let items = readPending();
    while (items.length) {
      const [item] = items;
      try {
        if (item.kind === "activity") await backend.upsertActivity(item.row);
        else await backend.insertCompletion(item.row);
      } catch (error) {
        console.warn("Progreso pendiente de sincronizar", error);
        if (item.kind === "completion" && /Faltan|Primero/.test(error?.message || "")) {
          // El servidor rechazó la entrega: se descarta para no bloquear la cola.
          items.shift();
          writePending(items);
          continue;
        }
        break;
      }
      items.shift();
      writePending(items);
    }
    state && (state.pending = items.length);
    emit();
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

window.addEventListener("online", () => flushPending());

// Total de actividades del curso que ya usan la plataforma nueva.
export function courseTotals() {
  const lessons = engineLessons();
  const total = lessons.reduce((sum, lesson) => sum + lesson.activities, 0);
  const done = lessons.reduce((sum, lesson) => sum + Math.min(lesson.activities, Object.keys(lessonProgress(lesson.id)).length), 0);
  return { total, done };
}
