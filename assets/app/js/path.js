// Ruta de aprendizaje: qué entregas están abiertas, en curso o terminadas.
// Regla: las entregas se abren una a una, en el orden de los libros.

import { UNITS, engineLessons } from "./course.js?v=8a57b9dd34";

export function lessonStatus(state, lessonId) {
  const lessons = engineLessons();
  const index = lessons.findIndex((lesson) => lesson.id === lessonId);
  if (index < 0) return "legacy";
  if (state?.completions?.has(lessonId)) return "complete";
  const unlocked = index === 0 || state?.completions?.has(lessons[index - 1].id);
  if (!unlocked) return "locked";
  const started = Object.keys(state?.progress?.[lessonId] || {}).length > 0;
  return started ? "in-progress" : "available";
}

export function previousLesson(lessonId) {
  const lessons = engineLessons();
  const index = lessons.findIndex((lesson) => lesson.id === lessonId);
  return index > 0 ? lessons[index - 1] : null;
}

export function nextLesson(lessonId) {
  const lessons = engineLessons();
  const index = lessons.findIndex((lesson) => lesson.id === lessonId);
  return index >= 0 && index < lessons.length - 1 ? lessons[index + 1] : null;
}

// Primera entrega sin terminar: a dónde lleva "Continuar".
export function resumeLesson(state) {
  return engineLessons().find((lesson) => !state?.completions?.has(lesson.id)) || null;
}

export function unitProgress(state, unitNumber) {
  const unit = UNITS.find((u) => u.number === unitNumber);
  const lessons = unit.lessons.filter((lesson) => lesson.engine);
  if (!lessons.length) return { migrated: false, percent: 0, done: 0, total: unit.lessons.length };
  const total = lessons.reduce((sum, lesson) => sum + lesson.activities, 0);
  const done = lessons.reduce((sum, lesson) => sum + Math.min(lesson.activities, Object.keys(state?.progress?.[lesson.id] || {}).length), 0);
  return {
    migrated: true,
    percent: total ? Math.round((done / total) * 100) : 0,
    done: lessons.filter((lesson) => state?.completions?.has(lesson.id)).length,
    total: lessons.length,
  };
}
