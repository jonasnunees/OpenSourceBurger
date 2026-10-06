-- Aplicar uma vez, com o proprietário, em uma branch de desenvolvimento do Neon.
BEGIN;
CREATE SCHEMA IF NOT EXISTS osb;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'osb_api') THEN
    CREATE ROLE osb_api NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='osb_api' AND
    (rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolbypassrls)) THEN
    RAISE EXCEPTION 'Unsafe existing osb_api role';
  END IF;
END $$;
REVOKE ALL ON SCHEMA osb FROM PUBLIC;
GRANT USAGE ON SCHEMA osb TO osb_api;

CREATE TABLE IF NOT EXISTS osb.products (
  id text PRIMARY KEY,
  category_id text NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  available boolean NOT NULL DEFAULT true,
  add_ons jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(add_ons) = 'array'),
  option_groups jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(option_groups) = 'array')
);
CREATE TABLE IF NOT EXISTS osb.profiles (
  id text PRIMARY KEY,
  name text NOT NULL,
  phone text,
  marketing boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS osb.addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text NOT NULL REFERENCES osb.profiles(id),
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS osb.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id text REFERENCES osb.profiles(id),
  data jsonb NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS addresses_user_idx ON osb.addresses(user_id, created_at, id);
CREATE INDEX IF NOT EXISTS orders_user_idx ON osb.orders(user_id, created_at DESC, id DESC);

ALTER TABLE osb.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE osb.products FORCE ROW LEVEL SECURITY;
ALTER TABLE osb.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE osb.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE osb.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE osb.addresses FORCE ROW LEVEL SECURITY;
ALTER TABLE osb.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE osb.orders FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS products_read ON osb.products;
CREATE POLICY products_read ON osb.products FOR SELECT TO osb_api USING (available);
DROP POLICY IF EXISTS profiles_read ON osb.profiles;
CREATE POLICY profiles_read ON osb.profiles FOR SELECT TO osb_api
  USING (id = nullif(current_setting('osb.user_id', true), ''));
DROP POLICY IF EXISTS addresses_read ON osb.addresses;
CREATE POLICY addresses_read ON osb.addresses FOR SELECT TO osb_api
  USING (user_id = nullif(current_setting('osb.user_id', true), ''));
DROP POLICY IF EXISTS orders_read ON osb.orders;
CREATE POLICY orders_read ON osb.orders FOR SELECT TO osb_api
  USING (user_id = nullif(current_setting('osb.user_id', true), ''));

REVOKE ALL ON ALL TABLES IN SCHEMA osb FROM PUBLIC, osb_api;
GRANT SELECT ON osb.products, osb.profiles, osb.addresses, osb.orders TO osb_api;
-- Escritas de checkout, cupons, perfis e endereços precisam de APIs validadas próprias.
-- Nenhum cliente pode alterar preços, totais, pontos, status ou dados de terceiros.
COMMIT;
