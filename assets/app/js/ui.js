// Componentes comunes: cabecera, pie, avisos, celebraciones y pantalla de acceso.

import * as store from "./store.js?v=8a57b9dd34";
import { snapshot, avatarSrc } from "./rewards.js?v=8a57b9dd34";

export const root = document.body.dataset.root || "../";

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") el.className = value;
    else if (key === "html") el.innerHTML = value;
    else if (key.startsWith("on") && typeof value === "function") el.addEventListener(key.slice(2), value);
    else if (value === true) el.setAttribute(key, "");
    else el.setAttribute(key, value);
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export function escapeHtml(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// ------------------------------------------------------------------ cabecera
// Fondo animado del sitio original (video + capa + cuadrícula + líneas de escaneo).
function renderBackground(isHome) {
  const video = h("video", { autoplay: true, muted: true, loop: true, playsinline: true, preload: "auto" },
    h("source", { src: `${root}assets/video/${isHome ? "dame_otra.mp4" : "crea_una_animacion_donde_la_ca.mp4"}`, type: "video/mp4" }));
  video.muted = true; // necesario para que el navegador permita la reproducción automática
  const layers = h("div", { class: isHome ? "bg-home" : "bg-course", "aria-hidden": "true" },
    h("div", { class: "video-bg" }, video),
    isHome ? h("div", { class: "video-overlay" }) : null,
    h("div", { class: "grid-overlay" }),
    h("div", { class: "scanlines" }));
  document.body.prepend(layers);
  video.play?.().catch(() => {});
}

export function renderShell(active = "") {
  renderBackground(document.body.dataset.page === "home");
  const header = h("header", { class: "app-header" },
    h("div", { class: "container header-inner" },
      h("a", { class: "brand", href: `${root}index.html`, "aria-label": "506 English Express, inicio" },
        h("span", { class: "brand-mark", "aria-hidden": "true" }, "⚡"),
        h("span", { class: "brand-text" }, "English ", h("strong", {}, "506"), " Express")),
      h("nav", { class: "main-nav", "aria-label": "Principal" },
        navLink("Inicio", `${root}index.html`, active === "home"),
        navLink("Curso", `${root}pages/units.html`, active === "course"),
        navLink("Recursos", `${root}pages/resources.html`, active === "resources"),
        navLink("Mi progreso", `${root}pages/progress.html`, active === "progress")),
      h("div", { class: "user-slot", id: "user-slot" }, h("span", { class: "skeleton-chip" }))));
  document.body.prepend(header);

  document.body.append(h("footer", { class: "app-footer" },
    h("div", { class: "container footer-inner" },
      h("span", {}, "506 English Express"),
      h("span", { class: "muted" }, "Curso basado en los libros Inglés Express 1 y 2"),
      h("span", { class: "footer-links" },
        h("a", { href: `${root}pages/units.html` }, "Ver el curso"),
        h("a", { href: `${root}pages/resources.html` }, "Recursos")))));

  document.body.append(h("div", { class: "toast-stack", id: "toast-stack", "aria-live": "polite" }));

  store.subscribe(renderUserSlot);
  store.subscribe(watchRewards);
}

function navLink(label, href, current) {
  return h("a", { href, class: current ? "is-active" : "", "aria-current": current ? "page" : null }, label);
}

function renderUserSlot(state) {
  const slot = document.getElementById("user-slot");
  if (!slot || !state) return;
  slot.replaceChildren();
  if (!state.user) {
    slot.append(googleButton("Entrar con Google", "button button-small"));
    return;
  }
  const snap = snapshot(state);
  const menu = h("div", { class: "user-menu", hidden: true, id: "user-menu" },
    h("div", { class: "user-menu-head" },
      h("strong", {}, state.name),
      h("span", { class: "muted" }, state.user.email || "")),
    h("a", { href: `${root}pages/progress.html` }, "Mi progreso y avatares"),
    h("a", { href: `${root}pages/units.html` }, "Continuar el curso"),
    h("button", { type: "button", onclick: async () => { await store.signOut(); toast("Sesión cerrada."); } }, "Cerrar sesión"));
  const chip = h("button", {
    type: "button", class: "user-chip", "aria-haspopup": "true", "aria-expanded": "false",
    onclick: (event) => {
      event.stopPropagation();
      const open = menu.hidden;
      menu.hidden = !open;
      chip.setAttribute("aria-expanded", String(open));
    },
  },
    h("img", { class: "chip-avatar", src: avatarSrc(snap.selected, root), alt: "" }),
    h("span", { class: "chip-text" },
      h("span", { class: "chip-name" }, state.name.split(" ")[0]),
      h("span", { class: "chip-level" }, `Nivel ${snap.level.number} · ${snap.xp} XP`)),
    state.pending ? h("span", { class: "chip-sync", title: "Progreso pendiente de sincronizar" }, "⟳") : null);
  slot.append(chip, menu);
}

document.addEventListener("click", () => {
  const menu = document.getElementById("user-menu");
  if (menu && !menu.hidden) {
    menu.hidden = true;
    document.querySelector(".user-chip")?.setAttribute("aria-expanded", "false");
  }
});

export function googleButton(label = "Continuar con Google", className = "button button-google") {
  return h("button", {
    type: "button", class: className,
    onclick: async (event) => {
      event.currentTarget.disabled = true;
      try {
        await store.signIn();
      } catch (error) {
        event.currentTarget.disabled = false;
        toast(`No se pudo abrir Google: ${error.message}`, "error");
      }
    },
  }, h("span", { class: "g-logo", "aria-hidden": "true" }, "G"), label);
}

// ------------------------------------------------------------------ avisos
export function toast(message, kind = "info", timeout = 4200) {
  const stack = document.getElementById("toast-stack");
  if (!stack) return;
  const item = h("div", { class: `toast toast-${kind}`, role: kind === "error" ? "alert" : "status" }, message);
  stack.append(item);
  while (stack.children.length > 3) stack.firstElementChild.remove();
  setTimeout(() => item.classList.add("is-leaving"), timeout);
  setTimeout(() => item.remove(), timeout + 400);
}

export function modal({ title, body, actions = [], className = "" }) {
  const close = () => {
    overlay.remove();
    previous?.focus?.();
  };
  const previous = document.activeElement;
  const dialog = h("div", { class: `modal ${className}`, role: "dialog", "aria-modal": "true", "aria-labelledby": "modal-title" },
    h("h2", { id: "modal-title" }, title),
    body,
    h("div", { class: "modal-actions" },
      actions.map((action) => h("button", {
        type: "button", class: action.primary ? "button" : "button button-ghost",
        onclick: async () => {
          if (action.onClick) await action.onClick();
          close();
        },
      }, action.label))));
  const overlay = h("div", { class: "modal-overlay", onclick: (event) => event.target === overlay && close() }, dialog);
  overlay.addEventListener("keydown", (event) => event.key === "Escape" && close());
  document.body.append(overlay);
  dialog.querySelector("button")?.focus();
  return close;
}

// ------------------------------------------------------------------ celebraciones
let lastSnapshot = null;
function watchRewards(state) {
  if (!state?.user) {
    lastSnapshot = null;
    return;
  }
  const current = snapshot(state);
  const key = `506ee.v2.seen.${state.user.id}`;
  if (!lastSnapshot) {
    try {
      lastSnapshot = JSON.parse(sessionStorage.getItem(key)) || current;
    } catch {
      lastSnapshot = current;
    }
  }
  if (current.avatars > lastSnapshot.avatars) {
    celebrateAvatar(current.avatars);
  } else if (current.level.number > lastSnapshot.level.number) {
    toast(`⭐ ¡Subiste al nivel ${current.level.number}: ${current.level.title}!`, "success", 6000);
  }
  lastSnapshot = current;
  try {
    sessionStorage.setItem(key, JSON.stringify(current));
  } catch {
    /* sin almacenamiento de sesión */
  }
}

function celebrateAvatar(number) {
  modal({
    title: "¡Nuevo avatar desbloqueado!",
    className: "modal-celebrate",
    body: h("div", { class: "celebrate-body" },
      h("img", { class: "celebrate-avatar", src: avatarSrc(number, root), alt: `Avatar ${number}` }),
      h("p", {}, `Desbloqueaste el avatar ${number} de 30. ¿Quieres usarlo en tu perfil?`)),
    actions: [
      { label: "Seguir aprendiendo" },
      {
        label: "Usar este avatar", primary: true,
        onClick: async () => {
          try {
            await store.selectAvatar(number);
            toast("Avatar actualizado.", "success");
          } catch {
            toast("No se pudo cambiar el avatar. Inténtalo desde Mi progreso.", "error");
          }
        },
      },
    ],
  });
}

// ------------------------------------------------------------------ acceso
export function loginGate(container, message = "Inicia sesión para hacer los ejercicios y guardar tu progreso.") {
  container.replaceChildren(
    h("section", { class: "panel gate" },
      h("div", { class: "gate-icon", "aria-hidden": "true" }, "🔐"),
      h("h1", {}, "Inicia sesión para continuar"),
      h("p", { class: "lead" }, message),
      h("ul", { class: "gate-benefits" },
        h("li", {}, "Tu avance se guarda en la nube y lo encuentras en cualquier dispositivo."),
        h("li", {}, "Ganas XP, subes de nivel y desbloqueas avatares."),
        h("li", {}, "Las entregas se abren en el orden de los libros.")),
      googleButton()));
}

export function lockedPanel(container, { title, text, href, cta }) {
  container.replaceChildren(
    h("section", { class: "panel gate" },
      h("div", { class: "gate-icon", "aria-hidden": "true" }, "🔒"),
      h("h1", {}, title),
      h("p", { class: "lead" }, text),
      h("a", { class: "button", href }, cta)));
}

export function progressBar(percent, label) {
  return h("div", { class: "bar", role: "progressbar", "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(percent), "aria-label": label },
    h("span", { class: "bar-fill", style: `width:${percent}%` }));
}
