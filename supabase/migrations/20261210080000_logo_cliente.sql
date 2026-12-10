-- Logo del cliente en Modular Studio (Ivanna, 10 dic 2026).
-- Imagen PNG pequeña guardada en el diseño (base64). Solo agrega una columna.
alter table public.studio_spaces
  add column if not exists logo_data text
  check (logo_data is null or (logo_data like 'data:image/png;base64,%' and length(logo_data) <= 400000));
