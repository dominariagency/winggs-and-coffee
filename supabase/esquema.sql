-- Demo Wings · base de datos en Supabase (reemplaza a Airtable desde el 30-nov-2026).
--
-- Cómo se usa: Supabase → SQL Editor → pegar todo este archivo → Run. Se puede correr otra vez
-- sin dañar nada (crea lo que falte y reemplaza las funciones).
--
-- Idea: los flujos de n8n se escribieron para Airtable y leen `{ id, fields: { 'Código', 'Estado', … } }`.
-- Para no reescribirlos, las columnas se llaman igual que los campos de Airtable y las funciones
-- `at_*` devuelven ese mismo formato. Los ids también tienen el formato de Airtable (`rec` + 14
-- letras o números): la página, el bot y el panel los validan así.
--
-- Seguridad: RLS prendido y sin políticas. Solo n8n entra, con la clave `service_role`, que se
-- pega en la credencial de n8n (nunca en la página ni en este repo).

-- ─────────────────────────── ids con formato de Airtable ───────────────────────────
create or replace function wings_nuevo_id() returns text
language sql volatile as $$
  select 'rec' || string_agg(substr('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
                                    1 + floor(random() * 62)::int, 1), '')
  from generate_series(1, 14);
$$;

-- ─────────────────────────────────── tablas ───────────────────────────────────
create table if not exists platos (
  id            text primary key default wings_nuevo_id() check (id ~ '^rec[A-Za-z0-9]{14}$'),
  "Nombre"      text not null,
  "Categoría"   text,
  "Descripción" text,
  "Ingredientes" text,
  "Alérgenos"   text[] not null default '{}',
  "Precio"      numeric(12, 0) not null check ("Precio" >= 0),
  -- Igual que un adjunto de Airtable: [{ "url": "…", "thumbnails": { "large": { "url": "…" } } }]
  "Foto"        jsonb not null default '[]',
  "Agotado"     boolean not null default false,
  "Activo"      boolean not null default true,
  "Orden"       numeric not null default 9999,
  "Creado"      timestamptz not null default now()
);

create table if not exists pedidos (
  id            text primary key default wings_nuevo_id() check (id ~ '^rec[A-Za-z0-9]{14}$'),
  "Código"      text not null check ("Código" ~ '^[A-Z0-9]{4}$'),
  "Mesa"        integer,
  "Tipo"        text not null default 'mesa' check ("Tipo" in ('mesa', 'domicilio')),
  "Estado"      text not null default 'borrador'
                check ("Estado" in ('borrador', 'nuevo', 'en preparación', 'en camino', 'entregado', 'cancelado')),
  "Total"       numeric(12, 0) not null default 0,
  "Domicilio"   numeric(12, 0),
  "Líneas JSON" text,
  "Resumen"     text,
  "Canal"       text check ("Canal" in ('telegram', 'whatsapp', 'prueba')),
  "Chat"        text,
  "Cliente"     text,
  "Nota"        text,
  "Dirección"   text,
  "Teléfono"    text,
  "Pago"        text check ("Pago" in ('efectivo', 'QR')),
  "Creado"      timestamptz not null default now(),
  "Confirmado"  timestamptz,
  "Actualizado" timestamptz
);
create index if not exists pedidos_codigo on pedidos ("Código");
create index if not exists pedidos_chat on pedidos ("Canal", "Chat", "Creado" desc);
create index if not exists pedidos_mesa on pedidos ("Mesa", "Estado", "Creado" desc);

create table if not exists lineas_pedido (
  id                text primary key default wings_nuevo_id() check (id ~ '^rec[A-Za-z0-9]{14}$'),
  "Detalle"         text,
  "Pedido"          text not null references pedidos (id) on delete cascade,
  "Plato"           text references platos (id) on delete set null,
  "Cantidad"        integer not null check ("Cantidad" > 0),
  "Precio unitario" numeric(12, 0) not null,
  "Subtotal"        numeric(12, 0) not null,
  "Notas"           text,
  "Creado"          timestamptz not null default now()
);
create index if not exists lineas_pedido_pedido on lineas_pedido ("Pedido");

create table if not exists llamados (
  id         text primary key default wings_nuevo_id() check (id ~ '^rec[A-Za-z0-9]{14}$'),
  "Detalle"  text,
  "Mesa"     integer,
  "Tipo"     text not null check ("Tipo" in ('cuenta', 'mesero')),
  "Estado"   text not null default 'pendiente' check ("Estado" in ('pendiente', 'atendido')),
  "Canal"    text check ("Canal" in ('telegram', 'whatsapp', 'prueba')),
  "Chat"     text,
  "Cliente"  text,
  "Creado"   timestamptz not null default now(),
  "Atendido" timestamptz
);
create index if not exists llamados_chat on llamados ("Canal", "Chat", "Tipo", "Creado" desc);

alter table platos        enable row level security;
alter table pedidos       enable row level security;
alter table lineas_pedido enable row level security;
alter table llamados      enable row level security;

-- Los proyectos nuevos de Supabase ya no le dan permisos solos a service_role (lo vimos el 30-nov).
grant select, insert, update, delete on platos, pedidos, lineas_pedido, llamados to service_role;

-- ────────────────────── formato de Airtable para n8n ──────────────────────
-- Un registro: { id, createdTime, fields } sin los campos vacíos (Airtable no manda los vacíos).
create or replace function at_registro(fila jsonb) returns jsonb
language sql immutable as $$
  select jsonb_build_object(
    'id', fila ->> 'id',
    'createdTime', fila -> 'Creado',
    'fields', jsonb_strip_nulls(fila - 'id'));
$$;

create or replace function at_tabla(p_tabla text) returns regclass
language plpgsql stable as $$
begin
  if p_tabla not in ('platos', 'pedidos', 'lineas_pedido', 'llamados') then
    raise exception 'Tabla no permitida: %', p_tabla using errcode = '22023';
  end if;
  return p_tabla::regclass;
end $$;

-- Las columnas de la tabla que vienen en `fields` (lo demás se ignora). Sale `"c1", "c2"` o,
-- con prefijo, `n."c1", n."c2"`, para armar el insert o el update.
create or replace function at_columnas(t regclass, f jsonb, prefijo text default '') returns text
language sql stable as $$
  select string_agg(prefijo || quote_ident(attname), ', ' order by attnum)
  from pg_attribute
  where attrelid = t and attnum > 0 and not attisdropped and attname <> 'id' and f ? attname;
$$;

-- Crear: recibe el mismo cuerpo que el POST de Airtable { records: [{ fields }] } → { records }.
-- En lineas_pedido, 'Pedido' y 'Plato' pueden venir como lista de un id (así los manda Airtable).
create or replace function at_crear(p_tabla text, p_cuerpo jsonb) returns jsonb
language plpgsql volatile as $$
declare
  t regclass := at_tabla(p_tabla);
  r jsonb;
  f jsonb;
  fila jsonb;
  salida jsonb := '[]';
begin
  for r in select * from jsonb_array_elements(coalesce(p_cuerpo -> 'records', '[]')) loop
    f := coalesce(r -> 'fields', '{}');
    if p_tabla = 'lineas_pedido' then
      if jsonb_typeof(f -> 'Pedido') = 'array' then f := f || jsonb_build_object('Pedido', f -> 'Pedido' ->> 0); end if;
      if jsonb_typeof(f -> 'Plato') = 'array' then f := f || jsonb_build_object('Plato', f -> 'Plato' ->> 0); end if;
    end if;
    -- Solo se escriben los campos que vienen: lo demás toma el valor por defecto (id nuevo, Creado = ahora, …).
    if at_columnas(t, f) is null then
      execute format('insert into %s default values returning to_jsonb(%s.*)', t, t) into fila;
    else
      execute format('insert into %s (%s) select %s from jsonb_populate_record(null::%s, $1) n returning to_jsonb(%s.*)',
        t, at_columnas(t, f), at_columnas(t, f, 'n.'), t, t) using f into fila;
    end if;
    salida := salida || jsonb_build_array(at_registro(fila));
  end loop;
  return jsonb_build_object('records', salida);
end $$;

-- Leer uno: igual que GET /tabla/<id>. Si no existe, error (como el 404 de Airtable).
create or replace function at_leer(p_tabla text, p_id text) returns jsonb
language plpgsql stable as $$
declare
  t regclass := at_tabla(p_tabla);
  fila jsonb;
begin
  execute format('select to_jsonb(x.*) from %s x where id = $1', t) using p_id into fila;
  if fila is null then raise exception 'NOT_FOUND: % %', p_tabla, p_id using errcode = 'P0002'; end if;
  return at_registro(fila);
end $$;

-- Cambiar uno: igual que PATCH /tabla/<id> { fields }. Solo cambian los campos que vienen; uno en null se borra.
create or replace function at_actualizar(p_tabla text, p_id text, p_cuerpo jsonb) returns jsonb
language plpgsql volatile as $$
declare
  t regclass := at_tabla(p_tabla);
  f jsonb := coalesce(p_cuerpo -> 'fields', '{}');
  fila jsonb;
begin
  if at_columnas(t, f) is null then return at_leer(p_tabla, p_id); end if;
  execute format('update %s x set (%s) = (select %s from jsonb_populate_record(null::%s, $1) n) where x.id = $2 returning to_jsonb(x.*)',
    t, at_columnas(t, f), at_columnas(t, f, 'n.'), t)
    using f, p_id into fila;
  if fila is null then raise exception 'NOT_FOUND: % %', p_tabla, p_id using errcode = 'P0002'; end if;
  return at_registro(fila);
end $$;

-- ─────────────────────── las búsquedas que hacían los flujos ───────────────────────
-- Platos: los activos (menú) o los de una lista de ids (para recalcular precios). → { records }
create or replace function at_platos(p_ids text[] default null) returns jsonb
language sql stable as $$
  select jsonb_build_object('records', coalesce(jsonb_agg(at_registro(to_jsonb(p.*)) order by p."Orden", p."Nombre"), '[]'))
  from platos p
  where case when p_ids is null then p."Activo" else p.id = any (p_ids) end;
$$;

-- Antes de crear un pedido: los abiertos que ya usan algún código candidato, y además
-- · con p_mesa: los borradores de esa mesa de la última hora (tope de 3), o
-- · con p_canal y p_chat: los domicilios de ese chat de la última hora (tope y pedido repetido).
create or replace function at_revisar_pedidos(p_codigos text[], p_mesa integer default null,
                                              p_canal text default null, p_chat text default null) returns jsonb
language sql stable as $$
  select jsonb_build_object('records', coalesce(jsonb_agg(at_registro(to_jsonb(p.*))), '[]'))
  from pedidos p
  where (p."Código" = any (p_codigos) and p."Estado" not in ('entregado', 'cancelado'))
     or (p_mesa is not null and p."Mesa" = p_mesa and p."Estado" = 'borrador' and p."Creado" > now() - interval '1 hour')
     or (p_chat is not null and p."Tipo" = 'domicilio' and p."Canal" = p_canal and p."Chat" = p_chat
         and p."Creado" > now() - interval '1 hour');
$$;

-- El bot de mesas busca el borrador por código y mesa (de las últimas 2 horas, el más nuevo).
create or replace function at_buscar_pedido(p_codigo text, p_mesa integer) returns jsonb
language sql stable as $$
  select jsonb_build_object('records', coalesce(jsonb_agg(at_registro(to_jsonb(x.*))), '[]'))
  from (select * from pedidos
        where "Código" = upper(p_codigo) and "Mesa" = p_mesa and "Creado" > now() - interval '2 hours'
        order by "Creado" desc limit 1) x;
$$;

-- La cuenta: la última cuenta ya atendida de ese chat (últimas 4 horas).
create or replace function at_ultima_cuenta(p_canal text, p_chat text) returns jsonb
language sql stable as $$
  select jsonb_build_object('records', coalesce(jsonb_agg(at_registro(to_jsonb(x.*))), '[]'))
  from (select * from llamados
        where "Canal" = p_canal and "Chat" = p_chat and "Tipo" = 'cuenta' and "Estado" = 'atendido'
          and "Creado" > now() - interval '4 hours'
        order by "Creado" desc limit 1) x;
$$;

-- La cuenta: los pedidos de mesa confirmados de ese chat (4 horas, y después de la última cuenta).
create or replace function at_pedidos_cuenta(p_canal text, p_chat text, p_desde timestamptz default null) returns jsonb
language sql stable as $$
  select jsonb_build_object('records', coalesce(jsonb_agg(at_registro(to_jsonb(x.*)) order by x."Confirmado"), '[]'))
  from (select * from pedidos
        where "Canal" = p_canal and "Chat" = p_chat and "Tipo" = 'mesa'
          and "Estado" in ('nuevo', 'en preparación', 'en camino', 'entregado')
          and "Confirmado" > now() - interval '4 hours'
          and (p_desde is null or "Confirmado" > p_desde)
        order by "Confirmado" limit 20) x;
$$;

-- Nadie fuera de n8n (service_role) puede llamar las funciones.
revoke all on function wings_nuevo_id(), at_registro(jsonb), at_tabla(text), at_columnas(regclass, jsonb, text), at_crear(text, jsonb),
  at_leer(text, text), at_actualizar(text, text, jsonb), at_platos(text[]),
  at_revisar_pedidos(text[], integer, text, text), at_buscar_pedido(text, integer),
  at_ultima_cuenta(text, text), at_pedidos_cuenta(text, text, timestamptz)
  from public, anon, authenticated;
grant execute on function wings_nuevo_id(), at_registro(jsonb), at_tabla(text), at_columnas(regclass, jsonb, text), at_crear(text, jsonb),
  at_leer(text, text), at_actualizar(text, text, jsonb), at_platos(text[]),
  at_revisar_pedidos(text[], integer, text, text), at_buscar_pedido(text, integer),
  at_ultima_cuenta(text, text), at_pedidos_cuenta(text, text, timestamptz)
  to service_role;
