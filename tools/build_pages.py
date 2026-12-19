"""Genera las páginas HTML de la plataforma (todas comparten main.js y app.css).

Uso: python3 tools/build_pages.py
"""
import hashlib
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS = ROOT / "assets" / "app" / "js"
CSS = ROOT / "assets" / "app" / "css" / "app.css"
IMPORT = re.compile(r'(from |import\()"(\./[\w-]+\.js)(\?v=\w+)?"')


def stamp_version():
    """Versiona los módulos para que el navegador nunca mezcle código viejo y nuevo tras una actualización."""
    digest = hashlib.sha256()
    sources = {path: IMPORT.sub(r'\1"\2"', path.read_text(encoding="utf-8")) for path in sorted(JS.glob("*.js"))}
    for path, text in sources.items():
        digest.update(path.name.encode() + text.encode())
    digest.update(CSS.read_bytes())
    version = digest.hexdigest()[:10]
    for path, text in sources.items():
        path.write_text(IMPORT.sub(rf'\1"\2?v={version}"', text), encoding="utf-8")
    return version


VERSION = stamp_version()

TEMPLATE = """<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#050914">
  <title>{title} | 506 English Express</title>
  <meta name="description" content="{description}">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E⚡%3C/text%3E%3C/svg%3E">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Orbitron:wght@600;700;800&family=Rajdhani:wght@500;600;700&display=swap">
  <link rel="stylesheet" href="{root}assets/app/css/app.css?v={version}">
  <script type="module" src="{root}assets/app/js/main.js?v={version}"></script>
</head>
<body data-page="{page}" data-root="{root}"{extra}>
  <a class="skip-link" href="#main">Saltar al contenido</a>
  <main id="main" class="container" tabindex="-1">
    <div class="loading"><span class="spinner"></span>Cargando…</div>
  </main>
  <noscript><p class="noscript">506 English Express necesita JavaScript para funcionar.</p></noscript>
</body>
</html>
"""


def page(path, title, description, page_type, extra=""):
    root = "./" if "/" not in path else "../"
    html = TEMPLATE.format(version=VERSION, title=title, description=description, page=page_type, root=root, extra=extra)
    (ROOT / path).write_text(html, encoding="utf-8")
    print("✓", path)


page("index.html", "Inicio", "Curso de inglés basado en los libros Inglés Express: diálogos, vocabulario, práctica oral, cultura, XP y avatares.", "home")
page("pages/units.html", "Curso", "Las cuatro unidades y sus entregas en el orden de los libros.", "course")
page("pages/resources.html", "Recursos", "From Zero to Hero, la Ruta del MEP y recursos adicionales para practicar fuera del curso.", "resources")
page("pages/progress.html", "Mi progreso", "Tu nivel, tu XP y tus avatares.", "progress")
page("pages/unit-2.html", "Unidad 2 · Viajes y situaciones sociales", "Unidad 2: hotel, negocios, restaurante, compras y ocio en California.", "unit", ' data-unit="2"')
page("pages/unit-3.html", "Unidad 3 · Experiencias y comunicación", "Unidad 3: teléfono, biografías, Nueva Orleans, jazz y aeropuertos.", "unit", ' data-unit="3"')
page("pages/unit-4.html", "Unidad 4 · Situaciones reales y cultura", "Unidad 4: mensajes, viajes, terapia, la autopista y el 4 de Julio.", "unit", ' data-unit="4"')
page("pages/unit-1.html", "Unidad 1 · Contactos y comunicación", "Unidad 1: saludos, presentaciones, trabajo, direcciones, teléfono y entrevistas.", "unit", ' data-unit="1"')

LESSONS = [
    ("u1d1", "pages/unit-1-delivery-1.html", "Un cóctel en Nueva York"),
    ("u1d2", "pages/unit-1-delivery-2.html", "En el trabajo"),
    ("u1d3", "pages/unit-1-delivery-3.html", "En una calle de Nueva York"),
    ("u1d4", "pages/unit-1-delivery-4.html", "En el World Trade Center"),
    ("u1d5", "pages/unit-1-delivery-5.html", "Una entrevista"),
    ("u1r", "pages/unit-1-review.html", "Repaso de la Unidad 1"),
    ("u2d1", "pages/unit-2-delivery-1.html", "En el hotel"),
    ("u2d2", "pages/unit-2-delivery-2.html", "Un magnate tejano"),
    ("u2d3", "pages/unit-2-delivery-3.html", "En el restaurante"),
    ("u2d4", "pages/unit-2-delivery-4.html", "De compras"),
    ("u2d5", "pages/unit-2-delivery-5.html", "Ocio californiano"),
    ("u2r", "pages/unit-2-review.html", "Repaso de la Unidad 2"),
    ("u3d1", "pages/unit-3-delivery-1.html", "Una cita"),
    ("u3d2", "pages/unit-3-delivery-2.html", "Una vida"),
    ("u3d3", "pages/unit-3-delivery-3.html", "Una tormenta en Nueva Orleans"),
    ("u3d4", "pages/unit-3-delivery-4.html", "The Blue Lagoon"),
    ("u3d5", "pages/unit-3-delivery-5.html", "En el aeropuerto"),
    ("u3r", "pages/unit-3-review.html", "Repaso de la Unidad 3"),
    ("u4d1", "pages/unit-4-delivery-1.html", "Mensajes telefónicos"),
    ("u4d2", "pages/unit-4-delivery-2.html", "Una agencia de viajes"),
    ("u4d3", "pages/unit-4-delivery-3.html", "En caso de apuro"),
    ("u4d4", "pages/unit-4-delivery-4.html", "En la autopista"),
    ("u4d5", "pages/unit-4-delivery-5.html", "El 4 de Julio"),
    ("u4r", "pages/unit-4-review.html", "Repaso de la Unidad 4"),
]
for lesson_id, path, title in LESSONS:
    page(path, title, f"Unidad {lesson_id[1]} · {title}. Ejercicios del libro con corrección automática.", "lesson", f' data-lesson="{lesson_id}"')
