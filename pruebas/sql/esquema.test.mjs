import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Prueba supabase/esquema.sql en un Postgres en memoria (PGlite): sin internet y sin tocar Supabase.
const ESQUEMA = new URL('../../supabase/esquema.sql', import.meta.url);

test('esquema de Supabase: tablas y funciones at_* con formato de Airtable', async () => {

const db = new PGlite();
// Supabase trae estos roles; aquí se crean para que corran los grant/revoke.
await db.exec(`create role anon; create role authenticated; create role service_role;`);
await db.exec(readFileSync(ESQUEMA, 'utf8'));
await db.exec(readFileSync(ESQUEMA, 'utf8')); // se puede correr dos veces
const q = async (sql, params = []) => (await db.query(sql, params)).rows[0];
const ok = (c, m) => assert.ok(c, m);

await db.exec(`insert into platos (id, "Nombre", "Categoría", "Precio", "Orden", "Alérgenos") values
  ('recAAAAAAAAAAAAAA', 'Alitas', 'Alitas', 25000, 1, '{gluten}'),
  ('recBBBBBBBBBBBBBB', 'Gaseosa', 'Bebidas', 4000, 2, '{}');
  insert into platos ("Nombre", "Precio", "Activo") values ('Viejo', 1000, false);`);

let r = (await q(`select at_platos() r`)).r;
ok(r.records.length === 2 && r.records[0].fields['Alérgenos'][0] === 'gluten' && r.records[0].fields.Agotado === false, 'menú: solo activos');
r = (await q(`select at_platos($1) r`, [['recBBBBBBBBBBBBBB', 'recZZZZZZZZZZZZZZ']])).r;
ok(r.records.length === 1 && r.records[0].fields.Precio === 4000, 'platos por id');

r = (await q(`select at_crear('pedidos', $1) r`, [{ typecast: false, records: [{ fields: {
  'Código': 'ACDE', 'Mesa': 5, 'Tipo': 'mesa', 'Estado': 'borrador', 'Total': 29000,
  'Creado': new Date().toISOString(), 'Líneas JSON': '[]', 'Resumen': '1× Alitas', 'Inventado': 1 } }] }])).r;
const ped = r.records[0];
ok(/^rec[A-Za-z0-9]{14}$/.test(ped.id) && ped.fields['Código'] === 'ACDE' && !('Nota' in ped.fields), 'crear pedido (ignora campos que no existen, sin vacíos)');

r = (await q(`select at_crear('lineas_pedido', $1) r`, [{ records: [{ fields: {
  'Detalle': '1× Alitas', 'Pedido': [ped.id], 'Plato': ['recAAAAAAAAAAAAAA'], 'Cantidad': 1,
  'Precio unitario': 25000, 'Subtotal': 25000, 'Notas': '' } }] }])).r;
ok(r.records[0].fields.Pedido === ped.id, 'crear líneas con link en lista');

r = (await q(`select at_revisar_pedidos($1, 5) r`, [['ACDE', 'XXXX']])).r;
ok(r.records.length === 1, 'revisar códigos y mesa');
r = (await q(`select at_buscar_pedido('acde', 5) r`)).r;
ok(r.records[0]?.id === ped.id, 'buscar borrador por código y mesa');

r = (await q(`select at_actualizar('pedidos', $1, $2) r`, [ped.id, { typecast: false, fields: {
  'Estado': 'nuevo', 'Canal': 'telegram', 'Chat': '123', 'Confirmado': new Date().toISOString(), 'Nota': 'sin cebolla' } }])).r;
ok(r.fields.Estado === 'nuevo' && r.fields.Total === 29000 && r.fields.Nota === 'sin cebolla', 'actualizar solo lo que viene');
r = (await q(`select at_actualizar('pedidos', $1, $2) r`, [ped.id, { fields: { 'Nota': null } }])).r;
ok(!('Nota' in r.fields) && r.fields.Estado === 'nuevo', 'null borra el campo');

r = (await q(`select at_pedidos_cuenta('telegram', '123') r`)).r;
ok(r.records.length === 1, 'pedidos de la cuenta');

const ll = (await q(`select at_crear('llamados', $1) r`, [{ records: [{ fields: {
  'Detalle': 'Mesa 5 pide la cuenta', 'Mesa': 5, 'Tipo': 'cuenta', 'Estado': 'pendiente', 'Canal': 'telegram', 'Chat': '123' } }] }])).r.records[0];
await q(`select at_actualizar('llamados', $1, $2) r`, [ll.id, { fields: { 'Estado': 'atendido', 'Atendido': new Date().toISOString() } }]);
r = (await q(`select at_ultima_cuenta('telegram', '123') r`)).r;
ok(r.records[0]?.id === ll.id && r.records[0].fields.Creado, 'última cuenta atendida');
r = (await q(`select at_pedidos_cuenta('telegram', '123', $1) r`, [r.records[0].fields.Creado])).r;
ok(r.records.length === 0, 'la cuenta no suma lo de antes de la última cuenta');

try { await q(`select at_leer('pedidos', 'recNOEXISTE000000')`); ok(false, 'leer inexistente'); } catch (e) { ok(/NOT_FOUND/.test(e.message), 'leer inexistente da error'); }
try { await q(`select at_crear('pg_user', '{}')`); ok(false, 'tabla no permitida'); } catch (e) { ok(/no permitida/.test(e.message), 'tabla no permitida'); }
try { await q(`select at_actualizar('pedidos', $1, $2)`, [ped.id, { fields: { Estado: 'inventado' } }]); ok(false, 'estado raro'); } catch (e) { ok(/check/.test(e.message), 'estado no válido da error'); }
});
