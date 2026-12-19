-- Registra las entregas de la Unidad 3 en el catálogo (solo añade filas).
insert into public.course_lessons (id, unit, position, title, required_activities) values
  ('u3d1', 3, 1, 'Una cita', 12),
  ('u3d2', 3, 2, 'Una vida', 13),
  ('u3d3', 3, 3, 'Una tormenta en Nueva Orleans', 13),
  ('u3d4', 3, 4, 'The Blue Lagoon', 13),
  ('u3d5', 3, 5, 'En el aeropuerto', 12),
  ('u3r',  3, 6, 'Repaso de la Unidad 3', 18)
on conflict (id) do update
  set unit = excluded.unit, position = excluded.position,
      title = excluded.title, required_activities = excluded.required_activities;
