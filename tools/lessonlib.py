"""Ayudas comunes para escribir las entregas a partir del libro."""
import json
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "lessons"


def T(id, title, example, items, instruction="Haga ahora frases como en el ejemplo:", listen=None, ref=None, mode="text"):
    """Ejercicio de transformación (Práctica oral)."""
    return {
        "id": id, "type": "transform", "section": "Práctica oral", "title": title,
        "listen": listen or [], "example": example, "instruction": instruction,
        "items": [{"q": q, "a": a if isinstance(a, list) else [a]} for q, a in items],
        "ref": ref, "mode": mode,
    }


def R(id, title, text, lines):
    """Ejercicio de repetición / pronunciación."""
    return {"id": id, "type": "repeat", "section": "Práctica oral", "title": title, "text": text, "lines": lines}


def write(lessons):
    for lesson in lessons:
        path = OUT / f"{lesson['id']}.json"
        path.write_text(json.dumps(lesson, ensure_ascii=False, indent=1), encoding="utf-8")
        print(path.name, len(lesson["activities"]), "actividades")
