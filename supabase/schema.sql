-- =====================================================================
-- 506 English Express · Esquema de la plataforma v2
-- Ejecutar completo en Supabase → SQL Editor. Es idempotente: se puede
-- volver a ejecutar sin perder datos.
--
-- Modelo:
--   profiles            perfil del estudiante (nombre, avatar elegido)
--   course_lessons      catálogo de entregas y cuántas actividades exige cada una
--   activity_progress   una fila por actividad completada
--   lesson_completions  una fila por entrega terminada (validada en el servidor)
--
-- Reglas de recompensa (deben coincidir con assets/app/js/config.js):
--   * Avatar 1 desde el inicio.
--   * +1 avatar por cada entrega o repaso terminado (24 en total).
--   * +1 avatar especial por cada unidad terminada (4).
--   * +1 avatar final al terminar el curso.            → 30 avatares
-- =====================================================================

-- ---------------------------------------------------------------- tablas
create table if not exists public.profiles (
  id              uuid primary key references auth.users (id) on delete cascade,
  full_name       text,
  email           text,
  google_avatar   text,
  selected_avatar smallint not null default 1 check (selected_avatar between 1 and 30),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.course_lessons (
  id                  text primary key,               -- u1d1 … u4d5, u1r … u4r
  unit                smallint not null check (unit between 1 and 4),
  position            smallint not null,               -- 1..5 entregas, 6 = repaso
  title               text not null,
  required_activities smallint not null check (required_activities > 0)
);

create table if not exists public.activity_progress (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lesson_id    text not null references public.course_lessons (id) on delete cascade,
  activity_id  text not null check (activity_id ~ '^[a-z0-9-]{1,40}$'),
  score        smallint check (score between 0 and 100),
  attempts     smallint not null default 1 check (attempts between 1 and 999),
  answers      jsonb,
  completed_at timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  primary key (user_id, lesson_id, activity_id)
);

create table if not exists public.lesson_completions (
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  lesson_id    text not null references public.course_lessons (id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index if not exists activity_progress_user_idx on public.activity_progress (user_id, lesson_id);

-- ---------------------------------------------------------------- catálogo
-- Unidad 1 ya migrada. Las unidades 2–4 se añaden al migrarlas.
insert into public.course_lessons (id, unit, position, title, required_activities) values
  ('u1d1', 1, 1, 'Un cóctel en Nueva York', 12),
  ('u1d2', 1, 2, 'En el trabajo', 13),
  ('u1d3', 1, 3, 'En una calle de Nueva York', 12),
  ('u1d4', 1, 4, 'En el World Trade Center', 12),
  ('u1d5', 1, 5, 'Una entrevista', 11),
  ('u1r',  1, 6, 'Repaso de la Unidad 1', 18)
on conflict (id) do update
  set unit = excluded.unit, position = excluded.position,
      title = excluded.title, required_activities = excluded.required_activities;

-- ---------------------------------------------------------------- funciones
-- Mantiene updated_at.
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- Crea el perfil al registrarse con Google.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, email, google_avatar)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.email,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end $$;

-- Una entrega solo puede marcarse como terminada si el estudiante completó
-- todas sus actividades y la entrega anterior (bloqueo en el servidor).
create or replace function public.validate_lesson_completion() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  lesson   public.course_lessons;
  done     integer;
  previous text;
begin
  select * into lesson from public.course_lessons where id = new.lesson_id;

  select count(*) into done
  from public.activity_progress
  where user_id = new.user_id and lesson_id = new.lesson_id;

  if done < lesson.required_activities then
    raise exception 'Faltan actividades: % de %', done, lesson.required_activities;
  end if;

  -- entrega anterior en el orden del curso
  select id into previous
  from public.course_lessons
  where (unit, position) < (lesson.unit, lesson.position)
  order by unit desc, position desc
  limit 1;

  if previous is not null and not exists (
    select 1 from public.lesson_completions
    where user_id = new.user_id and lesson_id = previous
  ) then
    raise exception 'Primero debe terminar la entrega %', previous;
  end if;

  return new;
end $$;

-- Cuántos avatares tiene desbloqueados un estudiante.
create or replace function public.unlocked_avatars(uid uuid) returns integer
language sql stable security definer set search_path = public as $$
  -- Solo responde por el propio usuario (o dentro de un trigger del sistema).
  with guard as (select 1 where uid = auth.uid() or auth.uid() is null),
  done as (
    select l.unit, l.id
    from public.lesson_completions c
    join public.course_lessons l on l.id = c.lesson_id
    where c.user_id = uid and exists (select 1 from guard)
  ),
  units_done as (
    select u.unit
    from (select distinct unit from public.course_lessons) u
    where not exists (
      select 1 from public.course_lessons l
      where l.unit = u.unit and l.id not in (select id from done)
    )
  )
  select case when not exists (select 1 from guard) then 0 else least(
    30,
    1
    + (select count(*) from done)::int
    + (select count(*) from units_done)::int
    + case when (select count(*) from units_done) = 4 then 1 else 0 end
  ) end;
$$;

-- El avatar elegido debe estar desbloqueado.
create or replace function public.validate_selected_avatar() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.selected_avatar = 1 then
    return new;
  end if;
  if new.selected_avatar > public.unlocked_avatars(new.id) then
    raise exception 'El avatar % todavía está bloqueado', new.selected_avatar;
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- triggers
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists activity_progress_touch on public.activity_progress;
create trigger activity_progress_touch before update on public.activity_progress
  for each row execute function public.touch_updated_at();

drop trigger if exists lesson_completion_check on public.lesson_completions;
create trigger lesson_completion_check before insert on public.lesson_completions
  for each row execute function public.validate_lesson_completion();

drop trigger if exists profiles_avatar_check on public.profiles;
create trigger profiles_avatar_check before insert or update of selected_avatar on public.profiles
  for each row execute function public.validate_selected_avatar();

-- Perfiles de usuarios que ya existían antes de este esquema.
insert into public.profiles (id, full_name, email, google_avatar)
select id,
       coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name'),
       email,
       raw_user_meta_data ->> 'avatar_url'
from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------- seguridad (RLS)
alter table public.profiles           enable row level security;
alter table public.course_lessons     enable row level security;
alter table public.activity_progress  enable row level security;
alter table public.lesson_completions enable row level security;

drop policy if exists "perfil propio: leer"       on public.profiles;
drop policy if exists "perfil propio: actualizar" on public.profiles;
create policy "perfil propio: leer" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "perfil propio: actualizar" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "catálogo: leer" on public.course_lessons;
create policy "catálogo: leer" on public.course_lessons
  for select to anon, authenticated using (true);

drop policy if exists "progreso propio: leer"       on public.activity_progress;
drop policy if exists "progreso propio: crear"      on public.activity_progress;
drop policy if exists "progreso propio: actualizar" on public.activity_progress;
drop policy if exists "progreso propio: borrar"     on public.activity_progress;
create policy "progreso propio: leer" on public.activity_progress
  for select to authenticated using (user_id = (select auth.uid()));
create policy "progreso propio: crear" on public.activity_progress
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "progreso propio: actualizar" on public.activity_progress
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "progreso propio: borrar" on public.activity_progress
  for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "entregas propias: leer"  on public.lesson_completions;
drop policy if exists "entregas propias: crear" on public.lesson_completions;
create policy "entregas propias: leer" on public.lesson_completions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "entregas propias: crear" on public.lesson_completions
  for insert to authenticated with check (user_id = (select auth.uid()));

-- Solo el propio estudiante puede consultar sus avatares.
revoke all on function public.unlocked_avatars(uuid) from public, anon;
grant execute on function public.unlocked_avatars(uuid) to authenticated;
