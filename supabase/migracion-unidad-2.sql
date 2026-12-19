-- Registra las entregas de la Unidad 2 en el catálogo (solo añade filas).
insert into public.course_lessons (id, unit, position, title, required_activities) values
  ('u2d1', 2, 1, 'En el hotel', 13),
  ('u2d2', 2, 2, 'Un magnate tejano', 12),
  ('u2d3', 2, 3, 'En el restaurante', 12),
  ('u2d4', 2, 4, 'De compras', 13),
  ('u2d5', 2, 5, 'Ocio californiano', 12),
  ('u2r',  2, 6, 'Repaso de la Unidad 2', 19)
on conflict (id) do update
  set unit = excluded.unit, position = excluded.position,
      title = excluded.title, required_activities = excluded.required_activities;
