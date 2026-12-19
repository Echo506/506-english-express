-- Registra las entregas de la Unidad 4 en el catálogo (solo añade filas).
insert into public.course_lessons (id, unit, position, title, required_activities) values
  ('u4d1', 4, 1, 'Mensajes telefónicos', 12),
  ('u4d2', 4, 2, 'Una agencia de viajes', 12),
  ('u4d3', 4, 3, 'En caso de apuro', 12),
  ('u4d4', 4, 4, 'En la autopista', 12),
  ('u4d5', 4, 5, 'El 4 de Julio', 12),
  ('u4r', 4, 6, 'Repaso de la Unidad 4', 18)
on conflict (id) do update
  set unit = excluded.unit, position = excluded.position,
      title = excluded.title, required_activities = excluded.required_activities;
