// Recursos fuera del curso: portales de práctica avanzada y herramientas complementarias.

import { h, root } from "./ui.js?v=8a57b9dd34";

export const PORTALS = [
  {
    id: "zero-to-hero",
    badge: "Advanced Practice",
    level: "A1–C2 Grammar",
    kicker: "From Zero to Hero",
    title: "Elite English Cyber Academy",
    text: "Practica gramática inglesa desde foundations hasta proficiency, por niveles y temas, con progreso guiado y un enfoque de precisión.",
    href: "https://echo506.github.io/elite-english-cyber-academy/",
    image: "assets/app/img/resources/zero-to-hero.webp",
    cta: "Entrar a la academia",
  },
  {
    id: "ruta-mep",
    badge: "School Support",
    level: "7.º–11.º · MEP",
    kicker: "Ruta del MEP",
    title: "Ruta Inglés Secundaria CR",
    text: "Refuerza reading, listening, vocabulario y gramática funcional de colegio con misiones, XP, rachas e insignias.",
    href: "https://echo506.github.io/ruta-ingles-secundaria-cr/",
    image: "assets/app/img/resources/ruta-mep.webp",
    cta: "Abrir la ruta",
  },
];

export const TOOLS = [
  {
    tag: "WhatsApp Channel",
    title: "Lecciones por WhatsApp",
    text: "Un canal con lecciones de distintos tópicos para repasar y mantener la práctica desde el celular.",
    href: "https://whatsapp.com/channel/0029VbDl6A0JZg44zJ0cko3B",
    image: "assets/app/img/resources/whatsapp.webp",
    cta: "Abrir canal",
  },
  {
    tag: "AI Assistant",
    title: "Teacher Assistant",
    text: "Un asistente conversacional para aclarar dudas, practicar estructuras y reforzar los temas del curso.",
    href: "https://gemini.google.com/gem/1Cy5Mshg47yysMhqPyCb9v4-H83jphDPp?usp=sharing",
    image: "assets/app/img/resources/teacher-assistant.webp",
    cta: "Abrir assistant",
  },
  {
    tag: "Study Notebook",
    title: "Notebook",
    text: "Apuntes, ideas y material de apoyo para reforzar tu estudio de forma organizada.",
    href: "https://notebook.google.com/notebook/b61892e4-9ec0-4d8f-9ce7-40adeabff56c",
    image: "assets/app/img/resources/notebook.webp",
    cta: "Abrir notebook",
  },
];

const external = { target: "_blank", rel: "noopener noreferrer" };

export function portalCard(portal) {
  return h("a", { class: "portal-card", href: portal.href, ...external, "aria-label": `${portal.title} (se abre en otra pestaña)` },
    h("div", { class: "portal-image" }, h("img", { src: `${root}${portal.image}`, alt: "", loading: "lazy", decoding: "async" })),
    h("div", { class: "portal-body" },
      h("div", { class: "portal-meta" }, h("span", { class: "portal-badge" }, portal.badge), h("span", { class: "muted" }, portal.level)),
      h("p", { class: "kicker" }, portal.kicker),
      h("h3", {}, portal.title),
      h("p", {}, portal.text),
      h("span", { class: "portal-link" }, `${portal.cta} ↗`)));
}

function toolCard(tool) {
  return h("a", { class: "tool-card", href: tool.href, ...external, "aria-label": `${tool.title} (se abre en otra pestaña)` },
    h("div", { class: "tool-image" }, h("img", { src: `${root}${tool.image}`, alt: "", loading: "lazy", decoding: "async" })),
    h("div", { class: "tool-body" },
      h("span", { class: "portal-badge" }, tool.tag),
      h("h3", {}, tool.title),
      h("p", {}, tool.text),
      h("span", { class: "portal-link" }, `${tool.cta} ↗`)));
}

// Bloque compacto para la portada.
export function homeResources() {
  return h("section", { class: "home-resources" },
    h("div", { class: "section-head" }, h("h2", {}, "Más allá del curso"), h("a", { href: `${root}pages/resources.html` }, "Ver todos los recursos →")),
    h("div", { class: "portal-grid" }, PORTALS.map(portalCard)));
}

export function renderResources(main) {
  main.replaceChildren(
    h("section", { class: "page-head" },
      h("p", { class: "kicker" }, "Recursos"),
      h("h1", {}, "Sigue practicando fuera del curso"),
      h("p", { class: "lead" }, "Rutas de práctica avanzada y herramientas que complementan las entregas. Se abren en otra pestaña; tu progreso en el curso no se pierde.")),
    h("section", { class: "resources-block", id: "rutas" },
      h("h2", {}, "Rutas de práctica"),
      h("div", { class: "portal-grid" }, PORTALS.map(portalCard))),
    h("section", { class: "resources-block", id: "herramientas" },
      h("h2", {}, "Recursos adicionales"),
      h("div", { class: "tool-grid" }, TOOLS.map(toolCard))));
}
