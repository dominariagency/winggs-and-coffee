-- Carta de Demo Wings: los platos que había en Airtable (exportados el 30-nov-2026).
-- Cómo se usa: Supabase → SQL Editor → pegar → Run. Borra los platos que haya y los vuelve a crear
-- (no borra si ya hay pedidos con líneas de esos platos: en ese caso cambiar los platos a mano).
-- Las fotos están en menu/fotos/ y viajan con la página del menú.
begin;
delete from platos where not exists (select 1 from lineas_pedido l where l."Plato" = platos.id);
insert into platos ("Nombre", "Categoría", "Descripción", "Ingredientes", "Alérgenos", "Precio", "Foto", "Agotado", "Activo", "Orden") values
  ('Alitas BBQ (8 und)', 'Alitas', 'Bañadas en salsa BBQ ahumada, con ajonjolí.', 'Alitas de pollo, salsa BBQ, ajonjolí.', '{"Sésamo"}', 24900, '[{"url":"fotos/alitas-bbq.jpg","filename":"alitas-bbq.jpg"}]'::jsonb, false, true, 1),
  ('Alitas Búfalo (8 und)', 'Alitas', 'Picantes, en salsa búfalo. Vienen con dip de queso azul y apio.', 'Alitas de pollo, salsa picante, mantequilla, dip de queso azul, apio.', '{"Lácteos","Apio"}', 24900, '[{"url":"fotos/alitas-bufalo.jpg","filename":"alitas-bufalo.jpg"}]'::jsonb, false, true, 2),
  ('Alitas Miel Mostaza (8 und)', 'Alitas', 'Dulces y suaves, glaseadas con miel y mostaza.', 'Alitas de pollo, miel, mostaza.', '{"Mostaza"}', 24900, '[{"url":"fotos/alitas-miel-mostaza.jpg","filename":"alitas-miel-mostaza.jpg"}]'::jsonb, false, true, 3),
  ('Alitas Limón Pimienta (8 und)', 'Alitas', 'Secas y crocantes, con limón y pimienta negra.', 'Alitas de pollo, limón, pimienta negra, ajo, mantequilla.', '{"Lácteos"}', 24900, '[{"url":"fotos/alitas-limon-pimienta.jpg","filename":"alitas-limon-pimienta.jpg"}]'::jsonb, false, true, 4),
  ('Papas a la francesa', 'Acompañantes', 'Crocantes, con sal.', 'Papa, aceite vegetal, sal.', '{}', 8900, '[{"url":"fotos/papas-francesa.jpg","filename":"papas-francesa.jpg"}]'::jsonb, false, true, 5),
  ('Aros de cebolla', 'Acompañantes', 'Apanados y dorados.', 'Cebolla, harina de trigo, huevo, apanado.', '{"Gluten","Huevo"}', 9900, '[{"url":"fotos/aros-cebolla.jpg","filename":"aros-cebolla.jpg"}]'::jsonb, false, true, 6),
  ('Papas con queso y tocineta', 'Acompañantes', 'Cubiertas con queso fundido y tocineta.', 'Papa, queso cheddar, tocineta, cebollín.', '{"Lácteos"}', 14900, '[{"url":"fotos/papas-queso-tocineta.jpg","filename":"papas-queso-tocineta.jpg"}]'::jsonb, false, true, 7),
  ('Combo Pareja', 'Combos', '16 alitas (BBQ y búfalo), papas grandes y 2 gaseosas.', 'Alitas de pollo, salsa BBQ, ajonjolí, salsa búfalo, dip de queso azul, apio, papas a la francesa, 2 gaseosas.', '{"Lácteos","Sésamo","Apio"}', 59900, '[{"url":"fotos/combo-pareja.jpg","filename":"combo-pareja.jpg"}]'::jsonb, false, true, 8),
  ('Limonada natural', 'Bebidas', 'Recién hecha.', 'Limón, agua, azúcar, hielo.', '{}', 6900, '[{"url":"fotos/limonada-natural.jpg","filename":"limonada-natural.jpg"}]'::jsonb, false, true, 9),
  ('Gaseosa 400 ml', 'Bebidas', 'Cola, naranja o limón: indica el sabor en las notas.', 'Gaseosa, hielo.', '{}', 4900, '[{"url":"fotos/gaseosa.jpg","filename":"gaseosa.jpg"}]'::jsonb, false, true, 10);
commit;
