// Motor de entregas: dibuja las actividades del libro y registra el progreso.

import * as store from "./store.js?v=8a57b9dd34";
import { findLesson, lessonUrl, unitUrl, parseLessonId } from "./course.js?v=8a57b9dd34";
import { lessonStatus, nextLesson, previousLesson } from "./path.js?v=8a57b9dd34";
import { isCorrect } from "./grading.js?v=8a57b9dd34";
import { h, root, toast, loginGate, lockedPanel, progressBar } from "./ui.js?v=8a57b9dd34";
import { XP } from "./config.js?v=8a57b9dd34";

const TYPE_LABELS = {
  dialogue: "Diálogo", vocabulary: "Vocabulario", phrases: "Expresiones", transform: "Práctica oral",
  respond: "Práctica oral", repeat: "Pronunciación", reading: "Lectura", song: "Canción", match: "Relacionar",
  fill: "Completar", choice: "Elegir", quiz: "Cuestionario", table: "Tabla", translate: "Traducción", idioms: "Expresiones",
  songref: "Canción", open: "Adivinanza", wordsearch: "Sopa de letras", crossword: "Crucigrama",
};

// ------------------------------------------------------------------ voz (pronunciación)
let voice = null;
function pickVoice() {
  const voices = window.speechSynthesis?.getVoices?.() || [];
  voice = voices.find((v) => v.lang === "en-US" && /Google|Samantha|Aria|Jenny/.test(v.name)) || voices.find((v) => v.lang?.startsWith("en-US")) || voices.find((v) => v.lang?.startsWith("en")) || null;
}
if ("speechSynthesis" in window) {
  pickVoice();
  window.speechSynthesis.onvoiceschanged = pickVoice;
}

export function speak(text) {
  if (!("speechSynthesis" in window)) {
    toast("Tu navegador no tiene lectura en voz alta.", "error");
    return;
  }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(String(text).replace(/[«»"“”]/g, ""));
  utterance.lang = "en-US";
  utterance.rate = 0.9;
  if (voice) utterance.voice = voice;
  window.speechSynthesis.speak(utterance);
}

function speakButton(text, label = "Escuchar") {
  return h("button", { type: "button", class: "icon-button", title: label, "aria-label": `${label}: ${text}`, onclick: () => speak(text) }, "🔊");
}

// ------------------------------------------------------------------ página
export async function renderLessonPage(main) {
  const lessonId = document.body.dataset.lesson;
  const meta = findLesson(lessonId);
  main.replaceChildren(h("div", { class: "loading" }, h("span", { class: "spinner" }), "Cargando la entrega…"));

  const state = await store.load();
  if (!state.user) {
    loginGate(main, `«${meta.lesson.title}» forma parte de la Unidad ${meta.unit.number}. Inicia sesión para hacer los ejercicios y guardar tu progreso.`);
    return;
  }

  const status = lessonStatus(state, lessonId);
  if (status === "locked") {
    const previous = previousLesson(lessonId);
    lockedPanel(main, {
      title: "Esta entrega todavía está bloqueada",
      text: `Las entregas se abren en el orden de los libros. Termina primero «${previous.title}».`,
      href: lessonUrl(previous.id, root),
      cta: `Ir a «${previous.title}»`,
    });
    return;
  }

  let lesson;
  try {
    const response = await fetch(`${root}data/lessons/${lessonId}.json`, { cache: "no-cache" });
    if (!response.ok) throw new Error(response.statusText);
    lesson = await response.json();
  } catch (error) {
    main.replaceChildren(h("section", { class: "panel gate" }, h("h1", {}, "No se pudo cargar la entrega"), h("p", {}, "Revisa tu conexión y vuelve a intentarlo."), h("button", { class: "button", onclick: () => location.reload() }, "Reintentar")));
    return;
  }
  if (lesson.activities.length !== meta.lesson.activities) {
    console.warn(`La entrega ${lessonId} tiene ${lesson.activities.length} actividades y course.js indica ${meta.lesson.activities}.`);
  }
  new LessonView(main, lesson, meta).mount();
}

class LessonView {
  constructor(main, lesson, meta) {
    this.main = main;
    this.lesson = lesson;
    this.meta = meta;
    this.cards = new Map();
    this.info = parseLessonId(lesson.id);
  }

  get done() {
    return store.lessonProgress(this.lesson.id);
  }

  isDone(activityId) {
    return Boolean(this.done[activityId]);
  }

  isUnlocked(index) {
    if (index === 0) return true;
    return this.lesson.activities.slice(0, index).every((activity) => this.isDone(activity.id));
  }

  mount() {
    const { lesson, info } = this;
    document.title = `${lesson.title} | 506 English Express`;
    const kicker = info.review ? `Unidad ${info.unit} · Repaso` : `Unidad ${info.unit} · Entrega ${info.delivery}`;

    this.progressText = h("span", { class: "progress-count" });
    this.progressBarSlot = h("div");
    this.toc = h("ol", { class: "toc-list" });
    this.list = h("div", { class: "activity-list" });
    this.completion = h("div", { class: "completion-slot" });

    this.main.replaceChildren(
      h("nav", { class: "breadcrumbs", "aria-label": "Ruta" },
        h("a", { href: `${root}pages/units.html` }, "Curso"), h("span", {}, "/"),
        h("a", { href: unitUrl(info.unit, root) }, `Unidad ${info.unit}`), h("span", {}, "/"),
        h("span", { "aria-current": "page" }, info.review ? "Repaso" : `Entrega ${info.delivery}`)),
      h("section", { class: "lesson-hero panel" },
        h("div", { class: "lesson-hero-main" },
          h("p", { class: "kicker" }, kicker),
          h("h1", {}, h("span", { class: "hero-icon", "aria-hidden": "true" }, lesson.icon || "📘"), lesson.title),
          h("p", { class: "lead" }, lesson.summary),
          h("p", { class: "book-ref" }, "📖 ", lesson.book)),
        h("div", { class: "lesson-hero-side" },
          h("div", { class: "progress-head" }, h("span", {}, "Progreso"), this.progressText),
          this.progressBarSlot)),
      h("div", { class: "lesson-layout" },
        h("aside", { class: "lesson-toc", "aria-label": "Actividades de la entrega" },
          h("details", { class: "toc-details", open: window.matchMedia("(min-width: 1001px)").matches },
            h("summary", { class: "toc-title" }, "En esta entrega"), this.toc)),
        h("div", { class: "lesson-main" }, this.list, this.completion)));

    lesson.activities.forEach((activity, index) => {
      const card = new ActivityCard(this, activity, index);
      this.cards.set(activity.id, card);
      this.list.append(card.el);
    });
    this.refresh();

    // Ir a la primera actividad pendiente.
    const firstPending = lesson.activities.find((activity) => !this.isDone(activity.id));
    if (firstPending && Object.keys(this.done).length) {
      requestAnimationFrame(() => this.cards.get(firstPending.id)?.el.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  refresh() {
    const total = this.lesson.activities.length;
    const count = this.lesson.activities.filter((activity) => this.isDone(activity.id)).length;
    const percent = Math.round((count / total) * 100);
    this.progressText.textContent = `${count} de ${total} actividades`;
    this.progressBarSlot.replaceChildren(progressBar(percent, "Progreso de la entrega"));

    this.toc.replaceChildren(...this.lesson.activities.map((activity, index) => {
      const done = this.isDone(activity.id);
      const unlocked = this.isUnlocked(index);
      return h("li", { class: done ? "is-done" : unlocked ? "is-open" : "is-locked" },
        h("a", { href: `#${activity.id}`, tabindex: unlocked ? null : "-1" },
          h("span", { class: "toc-status", "aria-hidden": "true" }, done ? "✓" : unlocked ? "•" : "🔒"),
          h("span", { class: "toc-text" }, h("small", {}, activity.section), activity.title)));
    }));

    this.lesson.activities.forEach((activity, index) => this.cards.get(activity.id).setState(this.isDone(activity.id), this.isUnlocked(index)));

    if (count === total) this.showCompletion();
  }

  async complete(activity, result = {}) {
    try {
      const outcome = await store.completeActivity(this.lesson.id, activity.id, result, this.lesson.activities.length);
      const xp = XP.perActivity + (result.score === 100 && result.attempts === 1 ? XP.perfectBonus : 0);
      toast(`✓ ${activity.title} · +${xp} XP`, "success", 2600);
      this.refresh();
      if (outcome.lessonCompleted) {
        this.completion.scrollIntoView({ behavior: "smooth", block: "center" });
      } else {
        const index = this.lesson.activities.indexOf(activity);
        const next = this.lesson.activities[index + 1];
        if (next) setTimeout(() => this.cards.get(next.id)?.el.scrollIntoView({ behavior: "smooth", block: "start" }), 450);
      }
    } catch (error) {
      console.error(error);
      toast("No se pudo guardar. Revisa tu conexión: lo intentaremos de nuevo automáticamente.", "error", 6000);
    }
  }

  showCompletion() {
    const next = nextLesson(this.lesson.id);
    const unitDone = this.info.review;
    this.completion.replaceChildren(
      h("section", { class: "panel completion" },
        h("div", { class: "completion-badge", "aria-hidden": "true" }, unitDone ? "🏆" : "🎉"),
        h("p", { class: "kicker" }, unitDone ? `¡Unidad ${this.info.unit} terminada!` : "¡Entrega completada!"),
        h("h2", {}, this.lesson.title),
        h("p", {}, unitDone
          ? `Terminaste toda la Unidad ${this.info.unit}. Ganaste +${XP.perLesson + XP.perUnit} XP extra y un avatar especial.`
          : `Ganaste +${XP.perLesson} XP extra y un nuevo avatar. Puedes repasar cualquier actividad cuando quieras.`),
        h("div", { class: "completion-actions" },
          next ? h("a", { class: "button", href: lessonUrl(next.id, root) }, `Siguiente: ${next.title} →`) : null,
          h("a", { class: "button button-ghost", href: `${root}pages/progress.html` }, "Ver mis avatares"),
          h("a", { class: "button button-ghost", href: unitUrl(this.info.unit, root) }, `Volver a la Unidad ${this.info.unit}`))));
  }
}

// ------------------------------------------------------------------ tarjeta de actividad
class ActivityCard {
  constructor(view, activity, index) {
    this.view = view;
    this.activity = activity;
    this.index = index;
    this.attempts = 0;
    this.firstScore = null;
    this.status = h("span", { class: "card-status" });
    this.body = h("div", { class: "card-body" });
    this.el = h("article", { class: "activity-card", id: activity.id, "data-type": activity.type },
      h("header", { class: "card-head" },
        h("div", {},
          h("p", { class: "card-kicker" }, `${String(index + 1).padStart(2, "0")} · ${activity.section}`),
          h("h2", {}, activity.title)),
        h("div", { class: "card-meta" }, h("span", { class: "type-pill" }, TYPE_LABELS[activity.type] || "Actividad"), this.status)),
      this.body);
    this.rendered = false;
  }

  setState(done, unlocked) {
    this.el.classList.toggle("is-done", done);
    this.el.classList.toggle("is-locked", !unlocked);
    this.status.textContent = done ? "✓ Completada" : unlocked ? "" : "🔒 Bloqueada";
    if (!unlocked) {
      this.body.replaceChildren(h("p", { class: "locked-note" }, "Completa la actividad anterior para abrir esta."));
      this.rendered = false;
      return;
    }
    if (!this.rendered) {
      this.body.replaceChildren(...this.render().filter(Boolean));
      this.rendered = true;
    }
    if (done) this.markDone();
  }

  markDone() {
    const actions = this.body.querySelector(".card-actions");
    if (actions && !actions.querySelector(".done-note")) {
      actions.querySelectorAll(".js-complete").forEach((button) => {
        button.textContent = "Completada ✓";
        button.disabled = true;
      });
      const saved = store.lessonProgress(this.view.lesson.id)[this.activity.id];
      if (saved?.score !== null && saved?.score !== undefined) actions.append(h("span", { class: "done-note" }, `Puntuación: ${saved.score}%`));
    }
  }

  complete(result) {
    return this.view.complete(this.activity, result);
  }

  feedback(text, kind = "info") {
    this.feedbackEl.textContent = text;
    this.feedbackEl.dataset.kind = kind;
  }

  actions(...buttons) {
    this.feedbackEl = h("p", { class: "feedback", "aria-live": "polite" });
    return h("div", { class: "card-actions" }, buttons, this.feedbackEl);
  }

  doneButton(label) {
    return h("button", { type: "button", class: "button js-complete", onclick: () => this.complete({ score: null }) }, label);
  }

  render() {
    const renderer = RENDERERS[this.activity.type];
    if (!renderer) return [h("p", {}, `Tipo de actividad desconocido: ${this.activity.type}`)];
    return renderer.call(this, this.activity);
  }

  // Corrección genérica de una lista de campos con respuestas aceptadas.
  gradedCheck(fields, { mode = "text", onAllCorrect, revealLabel = "Ver solución" } = {}) {
    const check = h("button", { type: "button", class: "button js-complete" }, "Comprobar");
    const reveal = h("button", { type: "button", class: "button button-ghost", hidden: true }, revealLabel);

    check.addEventListener("click", () => {
      this.attempts += 1;
      let correct = 0;
      for (const field of fields) {
        const ok = isCorrect(field.input.value, field.accepted, mode);
        field.wrap.classList.toggle("is-correct", ok);
        field.wrap.classList.toggle("is-wrong", !ok && field.input.value.trim() !== "");
        field.wrap.classList.toggle("is-empty", field.input.value.trim() === "");
        if (ok) correct += 1;
      }
      const score = Math.round((correct / fields.length) * 100);
      if (this.firstScore === null) this.firstScore = score;
      if (correct === fields.length) {
        this.feedback(this.attempts === 1 ? "¡Perfecto! Todo correcto al primer intento." : "¡Muy bien! Todo correcto.", "success");
        onAllCorrect?.();
        this.complete({ score: this.firstScore, attempts: this.attempts, answers: fields.map((f) => f.input.value) });
      } else {
        const empty = fields.filter((f) => !f.input.value.trim()).length;
        this.feedback(empty ? `Te faltan ${empty} respuesta(s). Llevas ${correct} de ${fields.length} correctas.` : `${correct} de ${fields.length} correctas. Revisa las marcadas en rojo.`, "error");
        reveal.hidden = false;
      }
    });

    reveal.addEventListener("click", () => {
      for (const field of fields) {
        if (!isCorrect(field.input.value, field.accepted, mode)) {
          field.input.value = field.accepted[0];
          field.wrap.classList.remove("is-wrong", "is-empty");
          field.wrap.classList.add("is-revealed");
        }
      }
      this.feedback("Estas son las respuestas correctas. Léelas en voz alta y pulsa «Comprobar» para continuar.", "info");
      reveal.hidden = true;
    });

    return [check, reveal];
  }
}

// ------------------------------------------------------------------ tipos de actividad
const RENDERERS = {
  dialogue(a) {
    const audio = a.audio
      ? audioPlayer(`${root}${a.audio}`, a.title)
      : h("div", { class: "notice" }, "🎧 El audio de este diálogo todavía no está en la plataforma. Puedes escuchar cada línea con el botón 🔊.");
    const lines = h("div", { class: "dialogue" }, a.lines.map((line) => {
      if (!line) return h("div", { class: "dialogue-break", "aria-hidden": "true" }, "· · ·");
      const [speaker, text] = line;
      if (!speaker) return h("p", { class: "dialogue-stage" }, text);
      return h("div", { class: "dialogue-line" },
        h("span", { class: "speaker" }, speaker),
        h("span", { class: "line-text", lang: "en" }, text),
        speakButton(text));
    }));
    const gist = h("details", { class: "gist" }, h("summary", {}, "Idea principal en español"), h("p", {}, a.gist));
    return [h("p", { class: "intro" }, a.intro), audio, lines, gist,
      this.actions(this.doneButton("Escuché y leí el diálogo"))];
  },

  vocabulary(a) {
    const grid = h("div", { class: "vocab-grid" }, a.groups.map((group) =>
      h("section", { class: "vocab-group" },
        h("h3", {}, group.title),
        h("dl", {}, group.items.map((item) => item === "—"
          ? h("div", { class: "vocab-sep", role: "separator" })
          : h("div", { class: "vocab-item" },
            h("dt", { lang: "en" }, h("button", { type: "button", class: "word", onclick: () => speak(item[0].replace(/\(.*?\)/g, "")) }, item[0])),
            h("dd", {}, item[1])))))));
    const toggle = h("label", { class: "switch" },
      h("input", { type: "checkbox", onchange: (event) => grid.classList.toggle("hide-translation", event.target.checked) }),
      h("span", {}, "Ocultar el español para practicar"));
    return [h("p", { class: "hint" }, "Toca una palabra para escuchar su pronunciación."), toggle, grid,
      this.actions(this.doneButton("Ya repasé el vocabulario"))];
  },

  phrases(a) {
    const groups = h("div", { class: "phrase-grid" }, a.groups.map((group) =>
      h("section", { class: "phrase-group" },
        h("h3", {}, group.title),
        h("ul", {}, group.items.map(([en, es]) => h("li", {},
          h("span", { class: "phrase-en", lang: "en" }, en), speakButton(en.replace(/\(\d\)|\*/g, "")),
          h("span", { class: "phrase-es" }, es)))))));
    const notes = a.notes?.length ? h("aside", { class: "remember" }, h("p", { class: "remember-title" }, "Recuerde…"), a.notes.map((note) => h("p", {}, note))) : null;
    return [groups, notes, this.actions(this.doneButton("Ya estudié estas expresiones"))];
  },

  transform(a) {
    const intro = [];
    if (a.listen?.length) intro.push(h("div", { class: "listen-box" }, h("span", { class: "label" }, "Escuche:"), a.listen.map((text) => h("p", { lang: "en" }, text, " ", speakButton(text)))));
    intro.push(h("div", { class: "example-box" },
      h("span", { class: "label" }, "Ejemplo"),
      h("p", { lang: "en" }, a.example.q, " → ", h("strong", {}, a.example.a), " ", speakButton(a.example.a))));
    const fields = a.items.map((item, i) => {
      const input = h("input", { type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", lang: "en", id: `${a.id}-${i}`, "aria-label": `Respuesta para: ${item.q}` });
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          const inputs = [...this.body.querySelectorAll("input[type=text]")];
          const next = inputs[inputs.indexOf(input) + 1];
          next ? next.focus() : this.body.querySelector(".js-complete")?.click();
        }
      });
      const wrap = h("div", { class: "answer-row" },
        h("label", { for: input.id, class: "prompt", lang: "en" }, h("span", { class: "num" }, `${i + 1}.`), item.q),
        h("div", { class: "answer-field" }, input, h("span", { class: "mark", "aria-hidden": "true" }), speakButton(item.a[0], "Escuchar la respuesta")));
      return { input, wrap, accepted: item.a };
    });
    return [...intro, h("p", { class: "instruction" }, a.instruction), h("div", { class: "answers" }, fields.map((f) => f.wrap)),
      a.ref ? h("p", { class: "grammar-ref" }, a.ref) : null,
      this.actions(...this.gradedCheck(fields, { mode: a.mode }))];
  },

  respond(a) {
    const fields = a.prompts.map((prompt, i) => {
      const input = h("input", { type: "text", autocomplete: "off", lang: "en", id: `${a.id}-${i}`, "aria-label": `Tu respuesta a: ${prompt}` });
      return { input, wrap: h("div", { class: "answer-row" }, h("label", { for: input.id, class: "prompt", lang: "en" }, prompt, " ", speakButton(prompt)), h("div", { class: "answer-field" }, input)) };
    });
    const button = h("button", { type: "button", class: "button js-complete" }, "Guardar mis respuestas");
    button.addEventListener("click", () => {
      const missing = fields.filter((f) => f.input.value.trim().length < 2).length;
      if (missing) return this.feedback(`Contesta todas las preguntas en inglés (faltan ${missing}).`, "error");
      this.complete({ score: null, answers: fields.map((f) => f.input.value) });
    });
    return [h("div", { class: "example-box" }, h("span", { class: "label" }, "Ejemplo"), h("p", { lang: "en" }, a.example.q, " → ", h("strong", {}, a.example.a))),
      h("p", { class: "instruction" }, a.instruction), h("div", { class: "answers" }, fields.map((f) => f.wrap)), this.actions(button)];
  },

  repeat(a) {
    const all = h("button", { type: "button", class: "button button-ghost", onclick: () => speak(a.lines.join(". ")) }, "🔊 Escuchar todo");
    return [h("p", { class: "intro" }, a.text),
      h("ul", { class: "repeat-list" }, a.lines.map((line) => h("li", {}, h("span", { lang: "en" }, line), speakButton(line)))),
      h("p", { class: "hint" }, "Escucha cada palabra, repítela en voz alta y compara tu pronunciación."),
      this.actions(all, this.doneButton("Ya lo practiqué"))];
  },

  reading(a) {
    const body = a.sections
      ? h("div", { class: "reading recipe", lang: a.lang || null }, a.sections.map((section) => h("section", {},
          h("h3", {}, section.title),
          h(section.title === "Instrucciones" ? "ol" : "ul", {}, section.lines.map((line) => h("li", {}, line))))))
      : h("div", { class: "reading" }, a.paragraphs.map((p) => h("p", {}, p)));
    return [a.intro ? h("p", { class: "intro" }, a.intro) : null, body,
      a.expressions?.length ? h("div", { class: "chips" }, h("span", { class: "label" }, a.sections ? "Vocabulario:" : "Expresiones del texto:"), a.expressions.map((text) => h("button", { type: "button", class: "chip", lang: "en", onclick: () => speak(text) }, text))) : null,
      a.sections ? null : h("p", { class: "source-note" }, "Resumen del texto del libro."),
      this.actions(this.doneButton("Ya lo leí"))];
  },

  songref(a) {
    return [h("p", { class: "credit" }, a.credit), h("p", {}, a.summary),
      this.actions(this.doneButton("Ya la escuché"))];
  },

  open(a) {
    const input = h("textarea", { id: `${a.id}-answer`, lang: "en", placeholder: a.placeholder || "", "aria-label": "Tu respuesta" });
    const solution = h("p", { class: "suggestion", hidden: true }, "Respuesta: ", h("strong", { lang: "en" }, a.answer));
    const reveal = h("button", { type: "button", class: "button js-complete" }, "Ver la respuesta");
    reveal.addEventListener("click", () => {
      if (input.value.trim().length < 3) return this.feedback("Escribe primero tu respuesta en inglés.", "error");
      solution.hidden = false;
      this.complete({ score: null, answers: [input.value] });
    });
    return [h("p", { class: "riddle", lang: "en" }, a.prompt, " ", speakButton(a.prompt)), input, solution, this.actions(reveal)];
  },

  wordsearch(a) {
    const rows = a.grid.length;
    const cols = a.grid[0].length;
    const found = new Set();
    let start = null;
    let revealed = false;
    const cells = [];
    const grid = h("div", { class: "ws-grid", role: "grid", "aria-label": "Sopa de letras", style: `grid-template-columns: repeat(${cols}, 1fr)` });
    a.grid.forEach((row, r) => [...row].forEach((letter, c) => {
      const cell = h("button", { type: "button", class: "ws-cell", "aria-label": `Fila ${r + 1}, columna ${c + 1}: ${letter}` }, letter);
      cell.addEventListener("click", () => pick(r, c));
      cells.push(cell);
      grid.append(cell);
    }));
    const at = (r, c) => cells[r * cols + c];
    const list = h("ul", { class: "ws-words" }, a.words.map(([label]) => h("li", { "data-word": label }, label)));

    const line = (r1, c1, r2, c2) => {
      const dr = Math.sign(r2 - r1);
      const dc = Math.sign(c2 - c1);
      const length = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1)) + 1;
      if (r1 !== r2 && c1 !== c2 && Math.abs(r2 - r1) !== Math.abs(c2 - c1)) return null;
      return Array.from({ length }, (_, i) => [r1 + dr * i, c1 + dc * i]);
    };
    const markWord = (path, label) => {
      found.add(label);
      path.forEach(([r, c]) => at(r, c).classList.add("is-found"));
      list.querySelector(`[data-word="${label}"]`)?.classList.add("is-found");
    };
    const locate = (word) => {
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]]) {
        const path = Array.from({ length: word.length }, (_, i) => [r + dr * i, c + dc * i]);
        if (path.every(([rr, cc], i) => rr >= 0 && rr < rows && cc >= 0 && cc < cols && a.grid[rr][cc] === word[i])) return path;
      }
      return null;
    };
    const finish = () => {
      const score = Math.round((found.size / a.words.length) * 100);
      this.complete({ score: revealed ? Math.min(score, this.firstScore ?? score) : 100, attempts: revealed ? 2 : 1, answers: [...found] });
    };
    const pick = (r, c) => {
      if (start === null) {
        start = [r, c];
        at(r, c).classList.add("is-start");
        this.feedback("Ahora toca la última letra de la palabra.", "info");
        return;
      }
      const [r1, c1] = start;
      at(r1, c1).classList.remove("is-start");
      start = null;
      const path = line(r1, c1, r, c);
      const text = path ? path.map(([rr, cc]) => a.grid[rr][cc]).join("") : "";
      const match = a.words.find(([label, word]) => !found.has(label) && (word === text || [...word].reverse().join("") === text));
      if (match) {
        markWord(path, match[0]);
        this.feedback(`¡Encontraste «${match[0]}»! (${found.size} de ${a.words.length})`, "success");
        if (found.size === a.words.length) finish();
      } else {
        this.feedback("Esa no es una de las palabras. Toca la primera letra y luego la última.", "error");
      }
    };
    const reveal = h("button", { type: "button", class: "button button-ghost" }, "Ver soluciones");
    reveal.addEventListener("click", () => {
      this.firstScore = Math.round((found.size / a.words.length) * 100);
      revealed = true;
      a.words.forEach(([label, word]) => !found.has(label) && markWord(locate(word) || [], label));
      finish();
    });
    return [h("p", { class: "instruction" }, a.instruction), h("p", { class: "hint" }, "Toca la primera letra de una palabra y luego la última."),
      h("div", { class: "ws-wrap" }, grid, list), this.actions(reveal)];
  },

  crossword(a) {
    const width = Math.max(...a.rows.map((row) => row.offset + row.answer.length));
    const keyCol = a.rows[0].offset;
    const grid = h("div", { class: "cw-grid", style: `grid-template-columns: 2.2rem repeat(${width}, minmax(0, 1fr))` });
    const fields = a.rows.map((row, r) => {
      const cells = [];
      grid.append(h("span", { class: "cw-num" }, String(row.n)));
      for (let c = 0; c < width; c++) {
        const inside = c >= row.offset && c < row.offset + row.answer.length;
        if (!inside) { grid.append(h("span", { class: "cw-void", "aria-hidden": "true" })); continue; }
        const cell = h("input", { type: "text", maxlength: "1", class: `cw-cell${c === keyCol ? " is-key" : ""}`, autocomplete: "off", autocapitalize: "characters", spellcheck: "false",
          "aria-label": `Palabra ${row.n}, letra ${c - row.offset + 1} de ${row.answer.length}` });
        cell.addEventListener("input", () => {
          cell.value = cell.value.slice(-1).toUpperCase();
          if (cell.value) cells[cells.indexOf(cell) + 1]?.focus();
        });
        cell.addEventListener("keydown", (event) => {
          if (event.key === "Backspace" && !cell.value) cells[cells.indexOf(cell) - 1]?.focus();
        });
        cells.push(cell);
        grid.append(cell);
      }
      const wrap = { classList: { toggle: (name, on) => cells.forEach((cell) => cell.classList.toggle(name, on)), add: (...names) => cells.forEach((cell) => cell.classList.add(...names)), remove: (...names) => cells.forEach((cell) => cell.classList.remove(...names)) } };
      const input = {
        get value() { return cells.every((cell) => cell.value) ? cells.map((cell) => cell.value).join("") : cells.map((cell) => cell.value).join("").trim(); },
        set value(v) { [...v].forEach((letter, i) => cells[i] && (cells[i].value = letter)); },
      };
      return { input, wrap, accepted: [row.answer] };
    });
    const clues = h("ol", { class: "cw-clues", lang: "en" }, a.rows.map((row) => h("li", { value: String(row.n) }, row.clue)));
    const key = h("p", { class: "suggestion", hidden: true }, "Palabra de la columna gris: ", h("strong", { lang: "en" }, a.keyLabel));
    const [check, reveal] = this.gradedCheck(fields, { onAllCorrect: () => (key.hidden = false), revealLabel: "Ver soluciones" });
    return [h("p", { class: "instruction" }, a.instruction), h("div", { class: "cw-wrap" }, h("div", { class: "cw-scroll" }, grid), clues), key, this.actions(check, reveal)];
  },

  song(a) {
    return [h("p", { class: "credit" }, a.credit),
      h("div", { class: "song" }, a.stanzas.map((stanza) => h("div", { class: "stanza" }, stanza.map(([en, es]) => h("div", { class: "song-line" }, h("span", { lang: "en" }, en), h("span", { class: "es" }, es)))))),
      this.actions(h("button", { type: "button", class: "button button-ghost", onclick: () => speak(a.stanzas[0].map((line) => line[0]).join(". ")) }, "🔊 Escuchar la primera estrofa"), this.doneButton("Ya leí la canción"))];
  },

  idioms(a) {
    return [h("div", { class: "idioms" }, a.items.map(([en, literal, meaning]) => h("div", { class: "idiom" },
      h("p", { class: "idiom-en", lang: "en" }, en, " ", speakButton(en)), h("p", { class: "idiom-literal" }, literal), h("p", { class: "idiom-meaning" }, meaning)))),
      this.actions(this.doneButton("Ya las aprendí"))];
  },

  match(a) {
    const images = (a.images || []).map((image) => h("figure", { class: "exercise-image" }, h("img", { src: `${root}${image.src}`, alt: image.alt, loading: "lazy" })));
    const notice = a.listening ? h("div", { class: "notice" }, "🎧 Este ejercicio usa una grabación del libro que todavía no está en la plataforma. Complétalo con lo que sepas: no se califica.") : null;
    const rows = a.left.map((label, i) => {
      const select = h("select", { id: `${a.id}-${i}`, "aria-label": label }, h("option", { value: "" }, "—"), a.options.map((option) => h("option", { value: option }, option)));
      return { input: select, wrap: h("div", { class: "match-row" }, h("label", { for: select.id }, label), select), accepted: a.answers ? [a.answers[i]] : null };
    });
    const list = h("div", { class: "match-list" }, rows.map((r) => r.wrap));
    let buttons;
    if (a.graded && a.answers) {
      buttons = this.gradedCheck(rows);
    } else {
      const save = h("button", { type: "button", class: "button js-complete" }, "Guardar respuestas");
      save.addEventListener("click", () => {
        if (rows.some((r) => !r.input.value)) return this.feedback("Completa todas las casillas.", "error");
        this.complete({ score: null, answers: rows.map((r) => r.input.value) });
      });
      buttons = [save];
    }
    const notes = a.notes?.length ? h("ol", { class: "match-notes", lang: "en" }, a.notes.map((note) => h("li", {}, note.replace(/^\d+\.\s*/, "")))) : null;
    return [a.instruction ? h("p", { class: "instruction" }, a.instruction) : null, notice, ...images, notes, list, this.actions(...buttons)];
  },

  fill(a) {
    const fields = [];
    const items = a.items.map((item, itemIndex) => {
      const parts = item.text.split(/\{(\d+)\}/);
      const line = h("p", { class: "fill-line", lang: "en" });
      parts.forEach((part, i) => {
        if (i % 2 === 0) {
          if (part) line.append(part);
          return;
        }
        const blank = Number(part) - 1;
        const input = h("input", { type: "text", class: "blank", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": `Espacio ${blank + 1} de la frase ${itemIndex + 1}` });
        input.style.width = `${Math.max(4, ...((item.a?.[blank] || ["xxxxxxxx"]).map((s) => s.length))) + 2}ch`;
        const wrap = h("span", { class: "blank-wrap" }, input);
        line.append(wrap);
        fields.push({ input, wrap, accepted: item.a?.[blank] || null });
      });
      return h("div", { class: "fill-item" }, item.label ? h("p", { class: "fill-label" }, item.label) : null, line);
    });
    const images = (a.images || []).map((image) => h("figure", { class: "exercise-image" }, h("img", { src: `${root}${image.src}`, alt: image.alt, loading: "lazy" })));
    let buttons;
    if (a.graded === false || fields.some((f) => !f.accepted)) {
      const save = h("button", { type: "button", class: "button js-complete" }, "Guardar respuestas");
      save.addEventListener("click", () => {
        const empty = fields.filter((f) => !f.input.value.trim()).length;
        if (empty) return this.feedback(`Te faltan ${empty} espacio(s).`, "error");
        this.complete({ score: null, answers: fields.map((f) => f.input.value) });
      });
      buttons = [save];
    } else {
      buttons = this.gradedCheck(fields);
    }
    const context = a.context?.length ? h("aside", { class: "doc-card", lang: "en" }, a.context.map((line, i) => h(i === 0 ? "h3" : "p", {}, line))) : null;
    return [a.instruction ? h("p", { class: "instruction" }, a.instruction) : null, ...images, context,
      a.graded === false ? h("p", { class: "hint" }, "Las soluciones de este ejercicio están en el anexo del libro: no se califica automáticamente.") : null,
      h("div", { class: "fill-list" }, items), this.actions(...buttons)];
  },

  choice(a) {
    const fields = a.items.map((item, i) => {
      const name = `${a.id}-${i}`;
      const group = h("fieldset", { class: "choice" },
        h("legend", { lang: "en" }, `${i + 1}. ${item.q}`),
        item.options.map((option, j) => h("label", { class: "option" }, h("input", { type: "radio", name, value: String(j) }), h("span", { lang: "en" }, option))));
      return {
        wrap: group, accepted: [String(item.a)],
        input: {
          get value() { return group.querySelector("input:checked")?.value || ""; },
          set value(v) { const radio = group.querySelector(`input[value="${v}"]`); if (radio) radio.checked = true; },
        },
      };
    });
    return [a.instruction ? h("p", { class: "instruction" }, a.instruction) : null, h("div", { class: "choice-list" }, fields.map((f) => f.wrap)), this.actions(...this.gradedCheck(fields))];
  },

  quiz(a) {
    const groups = a.questions.map((question, i) => h("fieldset", { class: "choice" },
      h("legend", { lang: "en" }, `${i + 1}. ${question.q}`),
      question.multi ? h("p", { class: "hint" }, "Puede haber varias respuestas.") : null,
      question.options.map((option, j) => h("label", { class: "option" }, h("input", { type: question.multi ? "checkbox" : "radio", name: `${a.id}-${i}`, value: String.fromCharCode(65 + j) }), h("span", { class: "letter" }, `${String.fromCharCode(65 + j)} · `), h("span", { lang: "en" }, option)))));
    const save = h("button", { type: "button", class: "button js-complete" }, "Guardar mis respuestas");
    save.addEventListener("click", () => {
      const answers = groups.map((g) => [...g.querySelectorAll("input:checked")].map((input) => input.value).join(","));
      if (answers.some((v) => !v)) return this.feedback("Responde todas las preguntas.", "error");
      this.complete({ score: null, answers });
    });
    return [h("p", { class: "instruction" }, a.instruction), h("p", { class: "hint" }, "Las soluciones están en el anexo del libro: este cuestionario no se califica automáticamente."), h("div", { class: "choice-list" }, groups), this.actions(save)];
  },

  table(a) {
    const inputs = [];
    const table = h("table", { class: "data-table" },
      h("thead", {}, h("tr", {}, a.columns.map((c) => h("th", { scope: "col" }, c)))),
      h("tbody", {}, a.rows.map((row) => h("tr", {}, row.map((cell, j) => {
        if (cell !== null) return j === 0 ? h("th", { scope: "row" }, cell) : h("td", {}, cell);
        const input = h("input", { type: "text", autocomplete: "off", "aria-label": `${row[0]}: ${a.columns[j]}` });
        inputs.push(input);
        return h("td", {}, input);
      })))));
    const save = h("button", { type: "button", class: "button js-complete" }, "Guardar respuestas");
    save.addEventListener("click", () => {
      const empty = inputs.filter((i) => !i.value.trim()).length;
      if (empty) return this.feedback(`Te faltan ${empty} casilla(s).`, "error");
      this.complete({ score: null, answers: inputs.map((i) => i.value) });
    });
    return [h("p", { class: "instruction" }, a.instruction),
      a.listening ? h("div", { class: "notice" }, "🎧 Este ejercicio usa una grabación del libro que todavía no está en la plataforma. No se califica.") : null,
      h("div", { class: "table-wrap" }, table), this.actions(save)];
  },

  translate(a) {
    const rows = a.items.map((item, i) => {
      const input = h("input", { type: "text", autocomplete: "off", id: `${a.id}-${i}`, "aria-label": `Traducción de: ${item.q}` });
      const suggestion = h("p", { class: "suggestion", hidden: true }, "Sugerencia: ", h("strong", {}, item.a.join(" / ")));
      return { input, suggestion, wrap: h("div", { class: "answer-row" }, h("label", { for: input.id, class: "prompt" }, h("span", { class: "num" }, `${i + 1}.`), item.q), h("div", { class: "answer-field" }, input), suggestion) };
    });
    const compare = h("button", { type: "button", class: "button button-ghost" }, "Comparar con la sugerencia");
    const done = h("button", { type: "button", class: "button js-complete", hidden: true }, "Ya comparé mis traducciones");
    compare.addEventListener("click", () => {
      const empty = rows.filter((r) => !r.input.value.trim()).length;
      if (empty) return this.feedback(`Traduce todas las frases antes de comparar (faltan ${empty}).`, "error");
      rows.forEach((r) => (r.suggestion.hidden = false));
      compare.hidden = true;
      done.hidden = false;
      this.feedback("Compara tus traducciones: hay varias formas correctas de decir lo mismo.", "info");
    });
    done.addEventListener("click", () => this.complete({ score: null, answers: rows.map((r) => r.input.value) }));
    return [h("p", { class: "instruction" }, "Traduzca:"), h("div", { class: "answers" }, rows.map((r) => r.wrap)),
      h("p", { class: "hint" }, "Las soluciones oficiales están en el anexo del libro; aquí verás una traducción sugerida."), this.actions(compare, done)];
  },
};

// ------------------------------------------------------------------ reproductor de audio
function audioPlayer(src, title) {
  const audio = h("audio", { preload: "metadata", src });
  const icon = h("span", { "aria-hidden": "true" }, "▶");
  const label = h("span", {}, "Reproducir");
  const play = h("button", { type: "button", class: "play" }, icon, label);
  const time = h("span", { class: "time" }, "0:00 / 0:00");
  const range = h("input", { type: "range", min: "0", max: "100", value: "0", step: "0.1", "aria-label": "Posición del audio" });
  const speed = h("select", { "aria-label": "Velocidad", class: "speed" }, ["0.75", "1", "1.25"].map((v) => h("option", { value: v, selected: v === "1" }, `${v}×`)));
  const fmt = (s) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");
  const update = () => {
    time.textContent = `${fmt(audio.currentTime)} / ${fmt(audio.duration)}`;
    if (audio.duration) range.value = String((audio.currentTime / audio.duration) * 100);
  };
  play.addEventListener("click", () => (audio.paused ? audio.play().catch(() => toast("No se pudo reproducir el audio.", "error")) : audio.pause()));
  audio.addEventListener("play", () => { icon.textContent = "❚❚"; label.textContent = "Pausar"; });
  audio.addEventListener("pause", () => { icon.textContent = "▶"; label.textContent = "Reproducir"; });
  audio.addEventListener("timeupdate", update);
  audio.addEventListener("loadedmetadata", update);
  audio.addEventListener("error", () => { time.textContent = "Audio no disponible"; play.disabled = true; });
  range.addEventListener("input", () => audio.duration && (audio.currentTime = (Number(range.value) / 100) * audio.duration));
  speed.addEventListener("change", () => (audio.playbackRate = Number(speed.value)));
  return h("div", { class: "audio-player", role: "group", "aria-label": `Audio: ${title}` }, audio, play, range, time, speed);
}
