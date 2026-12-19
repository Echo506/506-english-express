// Punto de entrada común de todas las páginas de la plataforma.

import * as store from "./store.js?v=8a57b9dd34";
import { renderShell } from "./ui.js?v=8a57b9dd34";
import { renderLessonPage } from "./lesson.js?v=8a57b9dd34";
import { renderHome, renderCourse, renderUnit, renderProgress } from "./pages.js?v=8a57b9dd34";
import { renderResources } from "./resources.js?v=8a57b9dd34";

const page = document.body.dataset.page;
const ACTIVE = { home: "home", course: "course", unit: "course", lesson: "course", progress: "progress", resources: "resources" };

renderShell(ACTIVE[page]);
const main = document.getElementById("main");

const RENDER = { home: renderHome, course: renderCourse, unit: renderUnit, lesson: renderLessonPage, progress: renderProgress, resources: renderResources };

async function draw() {
  try {
    await RENDER[page](main);
  } catch (error) {
    console.error(error);
    main.innerHTML = '<section class="panel gate"><h1>Algo salió mal</h1><p>No se pudo cargar esta página. Recarga e inténtalo de nuevo.</p></section>';
  }
}

// Al volver de Google: regresar a la página desde la que se inició sesión.
const initial = await store.load();
const returnUrl = initial.user ? store.takeReturnUrl() : null;
if (returnUrl) {
  window.location.replace(returnUrl);
} else {
  await draw();
}

// Si la sesión cambia (inicio o cierre de sesión en otra pestaña), se vuelve a dibujar.
let lastUser = store.getState()?.user?.id || null;
store.subscribe((state) => {
  const userId = state?.user?.id || null;
  if (userId !== lastUser) {
    lastUser = userId;
    draw();
  }
});
store.watchAuth();
