-- Guide San Juan del Sur · esquema, RLS y storage
-- Modelo: las tablas editoriales son privadas (solo el administrador).
-- El público lee únicamente "public_*", que se escriben al publicar. Un borrador
-- nunca llega a búsquedas, sitemap, API ni medios públicos.

create extension if not exists pgcrypto;

-- ───────── Administrador único ─────────
create table app_admin (user_id uuid primary key references auth.users(id) on delete cascade);
alter table app_admin enable row level security; -- sin políticas: nadie lo lee vía API

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from app_admin where user_id = auth.uid())
$$;

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ───────── Catálogos ─────────
create table zones (
  key text primary key,
  sort int not null default 0,
  name jsonb not null,               -- {es,en,fr,de,it,pt}
  description jsonb not null default '{}',
  image text,                        -- foto de destino (no de un negocio)
  image_alt jsonb not null default '{}'
);

create table categories (
  key text primary key,
  section text not null check (section in ('hotels','restaurants','recreation','shops')),
  sort int not null default 0,
  name jsonb not null
);

create table sources (
  id text primary key,
  topic text not null,
  label text not null,
  url text not null,
  checked_on date not null,
  note text
);

create table settings (key text primary key, value jsonb not null, updated_at timestamptz not null default now());
create trigger settings_touch before update on settings for each row execute function touch_updated_at();

-- ───────── Negocios ─────────
create table businesses (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft' check (status in ('draft','published','retired','archived')),
  name text not null,
  slugs jsonb not null,              -- {es:"hotel-x", en:"hotel-x"}; es obligatorio
  zone_key text references zones(key) on update cascade,
  summary jsonb not null default '{}',
  story jsonb not null default '{}',
  address jsonb not null default '{}', -- dirección y referencias locales
  location_confirmed boolean not null default false,
  lat numeric, lng numeric,
  map_url text,
  website text,
  season_exceptions jsonb not null default '{}',
  services text[] not null default '{}',
  payment_methods text[] not null default '{}',
  accessibility jsonb not null default '{}',
  details jsonb not null default '{}',      -- campos por rubro (cocina, check-in…)
  menu_pdf_media_id uuid,
  locales text[] not null default '{es}',   -- traducciones aprobadas para publicar
  seo_title jsonb not null default '{}',
  seo_description jsonb not null default '{}',
  is_test boolean not null default false,
  has_unpublished_changes boolean not null default true,
  first_published_at timestamptz,           -- alta editorial real («Recién incorporado»)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (slugs ? 'es')
);
create trigger businesses_touch before update on businesses for each row execute function touch_updated_at();
create unique index businesses_slug_es on businesses ((slugs->>'es'));
create unique index businesses_slug_en on businesses ((slugs->>'en')) where slugs ? 'en';
create unique index businesses_slug_fr on businesses ((slugs->>'fr')) where slugs ? 'fr';
create unique index businesses_slug_de on businesses ((slugs->>'de')) where slugs ? 'de';
create unique index businesses_slug_it on businesses ((slugs->>'it')) where slugs ? 'it';
create unique index businesses_slug_pt on businesses ((slugs->>'pt')) where slugs ? 'pt';
create index businesses_status on businesses (status);

create table business_categories (
  business_id uuid not null references businesses(id) on delete cascade,
  category_key text not null references categories(key) on update cascade,
  primary key (business_id, category_key)
);
create index business_categories_cat on business_categories (category_key);

create table business_hours (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  day smallint not null check (day between 0 and 6), -- 0 = lunes
  opens time, closes time,
  closed boolean not null default false
);
create index business_hours_b on business_hours (business_id);

create table menu_categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  name jsonb not null,
  sort int not null default 0
);
create index menu_categories_b on menu_categories (business_id);

-- Habitaciones, platos, experiencias y productos
create table offer_items (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  kind text not null check (kind in ('room','dish','experience','product')),
  menu_category_id uuid references menu_categories(id) on delete set null,
  name jsonb not null,
  description jsonb not null default '{}',
  price numeric(12,2) check (price is null or price >= 0),
  currency text not null default 'USD' check (currency in ('USD','NIO','EUR')),
  unit text,                          -- night, room, bed, person, group, dish, unit, day, hour
  occupancy jsonb not null default '{}',
  attributes jsonb not null default '{}', -- capacidad, camas, aire, duración, nivel…
  available boolean not null default true,
  price_reviewed_on date,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index offer_items_b on offer_items (business_id, kind, sort);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id) on delete cascade,
  body text not null,
  lang text not null default 'es',
  review_date date not null,
  author_display text not null,        -- nombre autorizado o iniciales
  provenance text not null,            -- cómo se obtuvo
  rating smallint check (rating between 1 and 5),
  provided_by_business boolean not null default false,
  evidence text,                       -- privado: autorización o evidencia
  status text not null default 'draft' check (status in ('draft','published')),
  created_at timestamptz not null default now()
);
create index reviews_b on reviews (business_id);

-- ───────── Medios ─────────
create table media (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('image','video','pdf','captions')),
  original_path text not null,         -- bucket privado "media"
  variants jsonb not null default '{}', -- {"480":"<id>/w480.webp",...} o {"file":"<id>/video.mp4"}
  mime text not null,
  size_bytes bigint not null,
  width int, height int,
  alt jsonb not null default '{}',
  poster_id uuid references media(id) on delete restrict,
  captions_id uuid references media(id) on delete restrict,
  captions_lang text,
  is_public boolean not null default false, -- copiado al bucket público
  created_at timestamptz not null default now()
);

create table media_links (
  id uuid primary key default gen_random_uuid(),
  media_id uuid not null references media(id) on delete restrict, -- no borrar en uso
  entity_type text not null check (entity_type in ('business','post','offer_item')),
  entity_id uuid not null,
  sort int not null default 0,
  is_cover boolean not null default false,
  caption jsonb not null default '{}'
);
create index media_links_entity on media_links (entity_type, entity_id, sort);
create index media_links_media on media_links (media_id);
alter table businesses add constraint businesses_menu_pdf_fk foreign key (menu_pdf_media_id) references media(id) on delete restrict;

-- ───────── Publicaciones ─────────
create table posts (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'draft' check (status in ('draft','published','retired','archived')),
  kind text not null default 'article' check (kind in ('article','beaches','food','itinerary','news','event')),
  slugs jsonb not null,
  title jsonb not null,
  description jsonb not null default '{}',
  body jsonb not null default '{}',     -- texto con "## Subtítulo" y párrafos
  cover_media_id uuid references media(id) on delete restrict,
  author text not null default 'Guide San Juan del Sur',
  published_on date not null default current_date,
  event_start timestamptz, event_end timestamptz,
  commercial_cta boolean not null default false,
  locales text[] not null default '{es}',
  is_test boolean not null default false,
  has_unpublished_changes boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (slugs ? 'es'),
  check (event_end is null or event_start is null or event_end >= event_start)
);
create trigger posts_touch before update on posts for each row execute function touch_updated_at();
create unique index posts_slug_es on posts ((slugs->>'es'));
create unique index posts_slug_en on posts ((slugs->>'en')) where slugs ? 'en';
create unique index posts_slug_fr on posts ((slugs->>'fr')) where slugs ? 'fr';
create unique index posts_slug_de on posts ((slugs->>'de')) where slugs ? 'de';
create unique index posts_slug_it on posts ((slugs->>'it')) where slugs ? 'it';
create unique index posts_slug_pt on posts ((slugs->>'pt')) where slugs ? 'pt';

create table post_businesses (
  post_id uuid not null references posts(id) on delete cascade,
  business_id uuid not null references businesses(id) on delete cascade,
  primary key (post_id, business_id)
);

-- ───────── Contenido editorial del destino ─────────
create table guide_sections (
  key text primary key,
  sort int not null default 0,
  title jsonb not null,
  body jsonb not null default '{}',   -- párrafos separados por línea en blanco
  link_section text,                  -- hotels | restaurants | recreation | shops | zones
  link_zone text references zones(key) on update cascade,
  image text,
  image_alt jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create trigger guide_touch before update on guide_sections for each row execute function touch_updated_at();

create table price_refs (
  id uuid primary key default gen_random_uuid(),
  sort int not null default 0,
  label jsonb not null,
  provider text not null,
  amount_usd numeric(12,2),           -- null => «Consultar precio»
  is_from boolean not null default false,
  approx boolean not null default false,
  original_amount numeric(12,2),
  original_currency text check (original_currency in ('USD','NIO','EUR')),
  rate numeric(12,4),                 -- C$ por US$1
  rate_source_id text references sources(id),
  unit jsonb not null default '{}',
  note jsonb not null default '{}',
  source_id text references sources(id),
  reviewed_on date not null,
  status text not null default 'published' check (status in ('published','retired'))
);

-- ───────── Proyecciones públicas (solo contenido publicado) ─────────
create table public_businesses (
  id uuid primary key references businesses(id) on delete cascade,
  slugs jsonb not null,
  locales text[] not null,
  sections text[] not null,
  categories text[] not null,
  zone_key text,
  name text not null,
  price_from_usd numeric(12,2),
  first_published_at timestamptz not null,
  updated_at timestamptz not null default now(),
  search_text text not null default '',   -- normalizado sin tildes para búsqueda
  data jsonb not null,
  media_ids uuid[] not null default '{}'
);
create unique index pub_b_slug_es on public_businesses ((slugs->>'es'));
create index pub_b_sections on public_businesses using gin (sections);
create index pub_b_zone on public_businesses (zone_key);
create index pub_b_new on public_businesses (first_published_at desc);

create table public_posts (
  id uuid primary key references posts(id) on delete cascade,
  slugs jsonb not null,
  locales text[] not null,
  kind text not null,
  published_on date not null,
  event_start timestamptz, event_end timestamptz,
  business_ids uuid[] not null default '{}',
  updated_at timestamptz not null default now(),
  search_text text not null default '',
  data jsonb not null,
  media_ids uuid[] not null default '{}'
);
create unique index pub_p_slug_es on public_posts ((slugs->>'es'));
create index pub_p_date on public_posts (published_on desc);

-- Redirecciones 301 al cambiar un slug publicado
create table slug_redirects (
  entity text not null check (entity in ('business','post')),
  locale text not null,
  old_slug text not null,
  entity_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (entity, locale, old_slug)
);

create or replace function track_slug_change() returns trigger language plpgsql as $$
declare l text;
begin
  for l in select jsonb_object_keys(old.slugs) loop
    if (new.slugs->>l) is distinct from (old.slugs->>l) then
      insert into slug_redirects (entity, locale, old_slug, entity_id)
      values (tg_argv[0], l, old.slugs->>l, new.id)
      on conflict (entity, locale, old_slug) do update set entity_id = excluded.entity_id;
    end if;
  end loop;
  return new;
end $$;
create trigger pub_b_slugs after update of slugs on public_businesses for each row execute function track_slug_change('business');
create trigger pub_p_slugs after update of slugs on public_posts for each row execute function track_slug_change('post');

-- ───────── RLS ─────────
do $$
declare t text;
begin
  foreach t in array array['zones','categories','sources','settings','businesses','business_categories','business_hours',
    'menu_categories','offer_items','reviews','media','media_links','posts','post_businesses','guide_sections',
    'price_refs','public_businesses','public_posts','slug_redirects']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('create policy admin_all on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
  end loop;
  -- lectura anónima solo de catálogos y proyecciones publicadas
  foreach t in array array['zones','categories','sources','guide_sections','public_businesses','public_posts','slug_redirects']
  loop
    execute format('create policy public_read on %I for select to anon, authenticated using (true)', t);
  end loop;
end $$;
create policy public_read on price_refs for select to anon, authenticated using (status = 'published');
create policy public_read on settings for select to anon, authenticated using (key in ('season','exchange_rate','emergency'));

-- Permisos explícitos (no dependen de «Grant API access to new tables automatically»).
-- RLS sigue decidiendo qué filas ve o modifica cada rol.
grant usage on schema public to anon, authenticated;
grant select on zones, categories, sources, settings, guide_sections, price_refs, public_businesses, public_posts, slug_redirects to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on app_admin from anon, authenticated;
grant execute on function is_admin() to anon, authenticated;

-- ───────── Storage ─────────
-- "media": originales y borradores (privado). "public-media": solo copias de medios publicados.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
 ('media', 'media', false, 52428800, array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm','application/pdf','text/vtt']),
 ('public-media', 'public-media', true, 52428800, array['image/webp','image/jpeg','image/png','video/mp4','video/webm','application/pdf','text/vtt'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Solo el administrador lista, sube, mueve o borra. El bucket público se sirve por URL
-- sin política de lectura anónima (no se puede listar).
create policy media_admin on storage.objects for all to authenticated
  using (bucket_id in ('media','public-media') and is_admin())
  with check (bucket_id in ('media','public-media') and is_admin());
