// Estructura del curso: 4 unidades × (5 entregas + repaso), en el orden de los libros.
// "engine": true → la entrega usa la plataforma nueva (datos en data/lessons/<id>.json).
// "engine": false → página anterior, pendiente de migrar.

export const UNITS = [
  {
    number: 1,
    title: "Contactos y comunicación",
    book: "Libro 1 · págs. 8–53",
    color: "cyan",
    lessons: [
      { id: "u1d1", title: "Un cóctel en Nueva York", icon: "🍸", activities: 12, engine: true },
      { id: "u1d2", title: "En el trabajo", icon: "🎬", activities: 13, engine: true },
      { id: "u1d3", title: "En una calle de Nueva York", icon: "🚕", activities: 12, engine: true },
      { id: "u1d4", title: "En el World Trade Center", icon: "🏙️", activities: 12, engine: true },
      { id: "u1d5", title: "Una entrevista", icon: "🎙️", activities: 11, engine: true },
      { id: "u1r", title: "Repaso de la Unidad 1", icon: "🏆", activities: 18, engine: true, review: true },
    ],
  },
  {
    number: 2,
    title: "Viajes y situaciones sociales",
    book: "Libro 1 · págs. 56–101",
    color: "pink",
    lessons: [
      { id: "u2d1", title: "En el hotel", icon: "🏨", activities: 13, engine: true },
      { id: "u2d2", title: "Un magnate tejano", icon: "🤠", activities: 12, engine: true },
      { id: "u2d3", title: "En el restaurante", icon: "🌮", activities: 12, engine: true },
      { id: "u2d4", title: "De compras", icon: "🛍️", activities: 13, engine: true },
      { id: "u2d5", title: "Ocio californiano", icon: "🛼", activities: 12, engine: true },
      { id: "u2r", title: "Repaso de la Unidad 2", icon: "🏆", activities: 19, engine: true, review: true },
    ],
  },
  {
    number: 3,
    title: "Experiencias y comunicación",
    book: "Libro 2 · págs. 104–148",
    color: "green",
    lessons: [
      { id: "u3d1", title: "Una cita", icon: "💐", activities: 12, engine: true },
      { id: "u3d2", title: "Una vida", icon: "📖", activities: 13, engine: true },
      { id: "u3d3", title: "Una tormenta en Nueva Orleans", icon: "⛈️", activities: 13, engine: true },
      { id: "u3d4", title: "The Blue Lagoon", icon: "🎷", activities: 13, engine: true },
      { id: "u3d5", title: "En el aeropuerto", icon: "✈️", activities: 12, engine: true },
      { id: "u3r", title: "Repaso de la Unidad 3", icon: "🏆", activities: 18, engine: true, review: true },
    ],
  },
  {
    number: 4,
    title: "Situaciones reales y cultura",
    book: "Libro 2 · págs. 152–196",
    color: "amber",
    lessons: [
      { id: "u4d1", title: "Mensajes telefónicos", icon: "📞", activities: 12, engine: true },
      { id: "u4d2", title: "Una agencia de viajes", icon: "🧳", activities: 12, engine: true },
      { id: "u4d3", title: "En caso de apuro", icon: "🛋️", activities: 12, engine: true },
      { id: "u4d4", title: "En la autopista", icon: "🚗", activities: 12, engine: true },
      { id: "u4d5", title: "El 4 de Julio", icon: "🎆", activities: 12, engine: true },
      { id: "u4r", title: "Repaso de la Unidad 4", icon: "🏆", activities: 18, engine: true, review: true },
    ],
  },
];

export function parseLessonId(id) {
  const match = /^u(\d)(?:d(\d)|(r))$/.exec(id || "");
  if (!match) return null;
  return { unit: Number(match[1]), delivery: match[2] ? Number(match[2]) : null, review: Boolean(match[3]) };
}

export function lessonUrl(id, root = "../") {
  const info = parseLessonId(id);
  if (!info) return `${root}pages/units.html`;
  if (info.review) return `${root}pages/unit-${info.unit}-review.html`;
  return `${root}pages/unit-${info.unit}-delivery-${info.delivery}.html`;
}

export function unitUrl(unit, root = "../") {
  return `${root}pages/unit-${unit}.html`;
}

export function findLesson(id) {
  for (const unit of UNITS) {
    const index = unit.lessons.findIndex((lesson) => lesson.id === id);
    if (index >= 0) return { unit, lesson: unit.lessons[index], index };
  }
  return null;
}

// Todas las entregas que usan el motor nuevo, en orden.
export function engineLessons() {
  return UNITS.flatMap((unit) => unit.lessons.filter((l) => l.engine).map((l) => ({ ...l, unit: unit.number })));
}
