// Recompensas: XP, niveles y avatares. Funciones puras a partir del estado.
// Las reglas de avatares coinciden con public.unlocked_avatars() en supabase/schema.sql.

import { XP, LEVELS, TOTAL_AVATARS } from "./config.js?v=8a57b9dd34";
import { UNITS } from "./course.js?v=8a57b9dd34";

export function avatarSrc(number, root = "../") {
  return `${root}assets/app/img/avatars/avatar-${String(number).padStart(2, "0")}.webp`;
}

// Unidades terminadas: todas sus entregas usan la plataforma nueva y están completas.
export function unitsCompleted(state) {
  return UNITS.filter(
    (unit) => unit.lessons.every((lesson) => lesson.engine) && unit.lessons.every((lesson) => state?.completions?.has(lesson.id))
  ).map((unit) => unit.number);
}

export function computeXp(state) {
  if (!state?.user) return 0;
  let xp = 0;
  for (const lesson of Object.values(state.progress || {})) {
    for (const row of Object.values(lesson)) {
      xp += XP.perActivity;
      if (row.score === 100 && row.attempts === 1) xp += XP.perfectBonus;
    }
  }
  xp += (state.completions?.size || 0) * XP.perLesson;
  xp += unitsCompleted(state).length * XP.perUnit;
  return xp;
}

export function levelFor(xp) {
  let index = 0;
  LEVELS.forEach((level, i) => {
    if (xp >= level.min) index = i;
  });
  const current = LEVELS[index];
  const next = LEVELS[index + 1] || null;
  const span = next ? next.min - current.min : 1;
  const into = next ? xp - current.min : 1;
  return {
    number: index + 1,
    title: current.title,
    xp,
    next: next ? next.min : null,
    toNext: next ? next.min - xp : 0,
    percent: next ? Math.round((into / span) * 100) : 100,
  };
}

export function unlockedAvatars(state) {
  if (!state?.user) return 1;
  const units = unitsCompleted(state).length;
  return Math.min(TOTAL_AVATARS, 1 + (state.completions?.size || 0) + units + (units === 4 ? 1 : 0));
}

// Qué hace falta para desbloquear el avatar n (para mostrarlo en la galería).
export function avatarRequirement(number) {
  if (number === 1) return "Disponible desde el inicio";
  if (number === TOTAL_AVATARS) return "Termina el curso completo";
  return `Termina ${number - 1} entrega${number - 1 === 1 ? "" : "s"} o unidades`;
}

export function snapshot(state) {
  const xp = computeXp(state);
  return {
    xp,
    level: levelFor(xp),
    avatars: unlockedAvatars(state),
    selected: Math.min(state?.profile?.selected_avatar || 1, unlockedAvatars(state)),
  };
}
