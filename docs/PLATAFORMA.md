# Plataforma v2 · cómo está hecha

## Piezas

| Archivo | Qué hace |
|---|---|
| `assets/app/js/config.js` | Supabase, XP por actividad, niveles y número de avatares |
| `assets/app/js/course.js` | Las 4 unidades y sus entregas, en el orden de los libros |
| `assets/app/js/store.js` | Sesión con Google y progreso (con cola sin conexión) |
| `assets/app/js/path.js` | Qué entrega está abierta, en curso o bloqueada |
| `assets/app/js/rewards.js` | XP, niveles y avatares desbloqueados |
| `assets/app/js/lesson.js` | Dibuja cada tipo de ejercicio y lo corrige |
| `assets/app/js/grading.js` | Corrección tolerante (mayúsculas, acentos, contracciones) |
| `assets/app/js/pages.js` | Inicio, curso, unidad y Mi progreso |
| `assets/app/css/app.css` | Diseño de toda la plataforma |
| `data/lessons/<id>.json` | Contenido de cada entrega, transcrito del libro |
| `supabase/schema.sql` | Tablas, reglas de seguridad y validaciones del servidor |
| `tools/build_unit1.py` | Genera los JSON de la Unidad 1 |
| `tools/build_pages.py` | Genera las páginas HTML |

## Reglas de progreso y recompensas

- Las actividades de una entrega se abren una a una; las entregas, también.
- 10 XP por actividad (+5 si una actividad corregida sale perfecta al primer intento),
  +50 XP por entrega terminada y +200 XP por unidad terminada.
- Avatares: 1 al empezar, 1 por cada entrega o repaso terminado, 1 especial por unidad
  y el último al terminar el curso (30 en total).
- El servidor comprueba que una entrega tenga todas sus actividades y que la anterior
  esté terminada, y que el avatar elegido esté desbloqueado.

## Migrar otra unidad

1. Crear `tools/build_unitN.py` con el contenido del libro (copiar el de la Unidad 1).
2. En `course.js`, marcar sus entregas con `engine: true` y el número de actividades.
3. Añadir sus entregas a `course_lessons` en `supabase/schema.sql` y volver a ejecutarlo.
4. Añadir sus páginas en `tools/build_pages.py` y ejecutar los dos scripts.
