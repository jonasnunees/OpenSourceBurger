BEGIN;
ALTER TABLE osb.products ADD COLUMN IF NOT EXISTS subcategory_id text;
ALTER TABLE osb.products ADD COLUMN IF NOT EXISTS subcategory_name text;
ALTER TABLE osb.products ADD COLUMN IF NOT EXISTS customizable boolean NOT NULL DEFAULT false;
ALTER TABLE osb.products ADD COLUMN IF NOT EXISTS starting_price boolean NOT NULL DEFAULT false;
COMMIT;
