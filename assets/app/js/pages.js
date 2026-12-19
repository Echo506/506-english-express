// Páginas: inicio, mapa del curso, unidad y "Mi progreso".

import * as store from "./store.js?v=8a57b9dd34";
import { UNITS, lessonUrl, unitUrl } from "./course.js?v=8a57b9dd34";
import { lessonStatus, resumeLesson, unitProgress } from "./path.js?v=8a57b9dd34";
import { snapshot, avatarSrc, avatarRequirement, unitsCompleted } from "./rewards.js?v=8a57b9dd34";
import { LEVELS, TOTAL_AVATARS } from "./config.js?v=8a57b9dd34";
import { h, root, toast, googleButton, progressBar, loginGate } from "./ui.js?v=8a57b9dd34";
import { homeResources } from "./resources.js?v=8a57b9dd34";

const STATUS = {
  complete: { label: "Completada", icon: "✓", cls: "is-complete" },
  "in-progress": { label: "En curso", icon: "▶", cls: "is-progress" },
  available: { label: "Disponible", icon: "▶", cls: "is-available" },
  locked: { label: "Bloqueada", icon: "🔒", cls: "is-locked" },
  legacy: { label: "Versión anterior", icon: "↗", cls: "is-legacy" },
};

function legacyUrl(lessonId) {
  const [, unit, delivery] = /^u(\d)d(\d)$/.exec(lessonId);
  return `${root}pages/unit-${unit}-delivery-${delivery}.html`;
}

function lessonCard(state, unit, lesson, index) {
  const status = lesson.engine ? lessonStatus(state, lesson.id) : "legacy";
  const info = STATUS[status];
  const done = Object.keys(state?.progress?.[lesson.id] || {}).length;
  const href = lesson.engine ? lessonUrl(lesson.id, root) : legacyUrl(lesson.id);
  const label = lesson.review ? "Repaso" : `Entrega ${unit.number}.${index + 1}`;
  const body = [
    h("span", { class: "lesson-icon", "aria-hidden": "true" }, lesson.icon),
    h("span", { class: "lesson-card-text" },
      h("small", {}, label),
      h("strong", {}, lesson.title),
      lesson.engine && state?.user ? h("span", { class: "mini-bar" }, progressBar(Math.round((Math.min(done, lesson.activities) / lesson.activities) * 100), `Progreso de ${lesson.title}`)) : null),
    h("span", { class: `status-pill ${info.cls}` }, h("span", { "aria-hidden": "true" }, info.icon), " ", info.label),
  ];
  return status === "locked"
    ? h("div", { class: `lesson-card ${info.cls}`, "aria-disabled": "true" }, body)
    : h("a", { class: `lesson-card ${info.cls}`, href }, body);
}

// ------------------------------------------------------------------ inicio
export async function renderHome(main) {
  const state = await store.load();
  const hero = h("section", { class: "home-hero" },
    h("div", { class: "home-copy" },
      h("p", { class: "kicker" }, "English through real situations"),
      h("h1", {}, "Aprende inglés con ", h("span", { class: "accent" }, "506 English Express")),
      h("p", { class: "lead" }, "Un curso completo basado en los libros Inglés Express 1 y 2: diálogos reales, vocabulario, expresiones, práctica oral con corrección automática, cultura y canciones, en el mismo orden que el libro."),
      state.user ? null : h("div", { class: "hero-actions" }, googleButton("Empezar con Google"), h("a", { class: "button button-ghost", href: `${root}pages/units.html` }, "Ver el temario"))),
    state.user ? welcomeCard(state) : featureCard());

  const units = h("section", { class: "home-units" },
    h("div", { class: "section-head" }, h("h2", {}, "Tu ruta"), h("a", { href: `${root}pages/units.html` }, "Ver el curso completo →")),
    h("div", { class: "unit-strip" }, UNITS.map((unit) => {
      const progress = unitProgress(state, unit.number);
      return h("a", { class: `unit-tile tone-${unit.color}`, href: unitUrl(unit.number, root) },
        h("span", { class: "unit-num" }, String(unit.number).padStart(2, "0")),
        h("strong", {}, unit.title),
        h("small", {}, progress.migrated ? `${progress.done} de ${progress.total} entregas` : "En migración a la nueva plataforma"),
        progress.migrated && state.user ? progressBar(progress.percent, `Progreso de la Unidad ${unit.number}`) : null);
    })));

  const how = h("section", { class: "how" },
    h("h2", {}, "Cómo funciona"),
    h("div", { class: "how-grid" },
      howItem("📖", "Fiel al libro", "Cada entrega sigue el orden del libro: Contactos, Vocabulario, Cómo se dice, Práctica oral, Cultura y De todo un poco."),
      howItem("✅", "Corrección inmediata", "La práctica oral se corrige al momento y acepta las formas contraídas (I'm / I am)."),
      howItem("🔓", "Avance por etapas", "Las actividades y las entregas se abren a medida que completas las anteriores."),
      howItem("🏅", "XP y 30 avatares", "Ganas XP con cada actividad, subes de nivel y desbloqueas un avatar por cada entrega terminada.")));

  main.replaceChildren(hero, units, homeResources(), how);
}

function howItem(icon, title, text) {
  return h("article", { class: "how-item" }, h("span", { class: "how-icon", "aria-hidden": "true" }, icon), h("h3", {}, title), h("p", {}, text));
}

function featureCard() {
  return h("aside", { class: "panel feature-card" },
    h("div", { class: "avatar-stack" }, [1, 5, 12, 20, 30].map((n) => h("img", { src: avatarSrc(n, root), alt: "" }))),
    h("p", { class: "feature-big" }, "30 avatares"),
    h("p", {}, "Desbloquéalos al avanzar en el curso. Tu progreso se guarda en tu cuenta de Google y lo encuentras en cualquier dispositivo."));
}

function welcomeCard(state) {
  const snap = snapshot(state);
  const resume = resumeLesson(state);
  return h("aside", { class: "panel welcome-card" },
    h("div", { class: "welcome-head" },
      h("img", { class: "welcome-avatar", src: avatarSrc(snap.selected, root), alt: "Tu avatar" }),
      h("div", {}, h("p", { class: "kicker" }, `Nivel ${snap.level.number} · ${snap.level.title}`), h("h2", {}, `¡Hola, ${state.name.split(" ")[0]}!`))),
    h("div", { class: "xp-row" }, h("span", {}, `${snap.xp} XP`), h("span", { class: "muted" }, snap.level.next ? `${snap.level.toNext} XP para el nivel ${snap.level.number + 1}` : "Nivel máximo")),
    progressBar(snap.level.percent, "Progreso hacia el siguiente nivel"),
    resume
      ? h("a", { class: "button button-block", href: lessonUrl(resume.id, root) }, `Continuar: ${resume.title} →`)
      : h("a", { class: "button button-block", href: `${root}pages/units.html` }, "Ver el curso"),
    h("a", { class: "text-link", href: `${root}pages/progress.html` }, `Avatares: ${snap.avatars} de ${TOTAL_AVATARS} desbloqueados →`));
}

// ------------------------------------------------------------------ mapa del curso
export async function renderCourse(main) {
  const state = await store.load();
  main.replaceChildren(
    h("section", { class: "page-head" },
      h("p", { class: "kicker" }, "Curso completo"),
      h("h1", {}, "Unidades y entregas"),
      h("p", { class: "lead" }, "Cuatro unidades con cinco entregas cada una, en el orden de los libros. Termina una entrega para abrir la siguiente."),
      state.user ? null : h("div", { class: "notice" }, "Inicia sesión para hacer los ejercicios y guardar tu avance. ", googleButton("Entrar con Google", "button button-small"))),
    ...UNITS.map((unit) => unitSection(state, unit)));
}

function unitSection(state, unit) {
  const progress = unitProgress(state, unit.number);
  return h("section", { class: `unit-block tone-${unit.color}` },
    h("header", { class: "unit-block-head" },
      h("div", {},
        h("p", { class: "kicker" }, `Unidad ${unit.number} · ${unit.book}`),
        h("h2", {}, h("a", { href: unitUrl(unit.number, root) }, unit.title))),
      progress.migrated
        ? h("div", { class: "unit-block-progress" }, h("span", {}, `${progress.percent}%`), progressBar(progress.percent, `Progreso de la Unidad ${unit.number}`))
        : h("span", { class: "status-pill is-legacy" }, "En migración")),
    h("div", { class: "lesson-grid" }, unit.lessons.map((lesson, index) => lessonCard(state, unit, lesson, index))));
}

// ------------------------------------------------------------------ unidad
export async function renderUnit(main) {
  const number = Number(document.body.dataset.unit);
  const unit = UNITS.find((u) => u.number === number);
  const state = await store.load();
  const progress = unitProgress(state, number);
  main.replaceChildren(
    h("nav", { class: "breadcrumbs", "aria-label": "Ruta" }, h("a", { href: `${root}pages/units.html` }, "Curso"), h("span", {}, "/"), h("span", { "aria-current": "page" }, `Unidad ${number}`)),
    h("section", { class: `page-head unit-hero tone-${unit.color}` },
      h("p", { class: "kicker" }, `Unidad ${number} · ${unit.book}`),
      h("h1", {}, unit.title),
      h("p", { class: "lead" }, `${unit.lessons.filter((l) => !l.review).length} entregas${unit.lessons.some((l) => l.review) ? " y un repaso final" : ""}. Cada entrega sigue las secciones del libro: Contactos, Vocabulario, Cómo se dice, Práctica oral, Cultura y De todo un poco.`),
      state.user && progress.migrated ? h("div", { class: "unit-hero-progress" }, h("span", {}, `${progress.done} de ${progress.total} completadas`), progressBar(progress.percent, "Progreso de la unidad")) : null,
      state.user ? null : h("div", { class: "notice" }, "Inicia sesión para empezar. ", googleButton("Entrar con Google", "button button-small"))),
    h("div", { class: "lesson-grid lesson-grid-large" }, unit.lessons.map((lesson, index) => lessonCard(state, unit, lesson, index))));
}

// ------------------------------------------------------------------ mi progreso
export async function renderProgress(main) {
  const state = await store.load();
  if (!state.user) {
    loginGate(main, "Inicia sesión para ver tu nivel, tu XP y tus avatares.");
    return;
  }
  const draw = (current) => {
    const snap = snapshot(current);
    const activities = Object.values(current.progress).reduce((sum, lesson) => sum + Object.keys(lesson).length, 0);
    const scores = Object.values(current.progress).flatMap((lesson) => Object.values(lesson).map((row) => row.score)).filter((s) => s !== null && s !== undefined);
    const average = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

    main.replaceChildren(
      h("section", { class: "profile panel" },
        h("img", { class: "profile-avatar", src: avatarSrc(snap.selected, root), alt: "Tu avatar" }),
        h("div", { class: "profile-info" },
          h("p", { class: "kicker" }, `Nivel ${snap.level.number} de ${LEVELS.length} · ${snap.level.title}`),
          h("h1", {}, current.name),
          h("p", { class: "muted" }, current.user.email || ""),
          h("div", { class: "xp-row" }, h("strong", {}, `${snap.xp} XP`), h("span", { class: "muted" }, snap.level.next ? `${snap.level.toNext} XP para el nivel ${snap.level.number + 1}` : "¡Nivel máximo!")),
          progressBar(snap.level.percent, "Progreso hacia el siguiente nivel"))),
      h("section", { class: "stats" },
        stat("Actividades", activities),
        stat("Entregas", current.completions.size),
        stat("Unidades", unitsCompleted(current).length),
        stat("Nota media", average === null ? "—" : `${average}%`),
        stat("Avatares", `${snap.avatars}/${TOTAL_AVATARS}`)),
      h("section", { class: "panel" },
        h("div", { class: "section-head" }, h("h2", {}, "Avatares"), h("span", { class: "muted" }, "Elige uno de los que has desbloqueado.")),
        h("div", { class: "avatar-grid" }, Array.from({ length: TOTAL_AVATARS }, (_, i) => avatarTile(i + 1, snap)))),
      h("section", { class: "panel" },
        h("h2", {}, "Avance por unidad"),
        h("div", { class: "unit-progress-list" }, UNITS.map((unit) => {
          const progress = unitProgress(current, unit.number);
          return h("a", { class: "unit-progress-row", href: unitUrl(unit.number, root) },
            h("span", {}, `Unidad ${unit.number} · ${unit.title}`),
            progress.migrated ? progressBar(progress.percent, `Unidad ${unit.number}`) : h("span", { class: "muted" }, "En migración"),
            h("span", { class: "muted" }, progress.migrated ? `${progress.percent}%` : ""));
        }))));
  };
  draw(state);
  store.subscribe((next) => next?.user && draw(next));
}

function stat(label, value) {
  return h("div", { class: "stat" }, h("strong", {}, String(value)), h("span", {}, label));
}

function avatarTile(number, snap) {
  const unlocked = number <= snap.avatars;
  const selected = number === snap.selected;
  return h("button", {
    type: "button",
    class: `avatar-tile${unlocked ? "" : " is-locked"}${selected ? " is-selected" : ""}`,
    disabled: !unlocked,
    "aria-pressed": String(selected),
    "aria-label": unlocked ? `Avatar ${number}${selected ? ", seleccionado" : ""}` : `Avatar ${number}, bloqueado: ${avatarRequirement(number)}`,
    title: unlocked ? `Avatar ${number}` : avatarRequirement(number),
    onclick: async () => {
      try {
        await store.selectAvatar(number);
        toast("Avatar actualizado.", "success");
      } catch {
        toast("No se pudo cambiar el avatar.", "error");
      }
    },
  },
    h("img", { src: avatarSrc(number, root), alt: "", loading: "lazy" }),
    unlocked ? null : h("span", { class: "lock", "aria-hidden": "true" }, "🔒"),
    h("span", { class: "avatar-num" }, String(number)));
}
