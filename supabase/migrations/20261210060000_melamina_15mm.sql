-- El taller arma todo con melamina de 15 mm (Ivanna, 10 dic 2026).
-- Solo cambia el valor por defecto de módulos nuevos; no toca datos.
alter table public.studio_modules alter column board_mm set default 15;
