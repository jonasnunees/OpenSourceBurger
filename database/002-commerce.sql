BEGIN;

-- A API tem acesso apenas a leituras e às funções de negócio abaixo.
-- O papel executor não pode fazer login nem ser assumido por osb_api.
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'osb_writer') THEN
    CREATE ROLE osb_writer NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END $$;
DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='osb_writer' AND
    (rolcanlogin OR rolsuper OR rolcreatedb OR rolcreaterole OR rolinherit OR rolbypassrls)) THEN
    RAISE EXCEPTION 'Unsafe existing osb_writer role';
  END IF;
END $$;
REVOKE osb_writer FROM osb_api;
GRANT osb_writer TO CURRENT_USER;
GRANT USAGE, CREATE ON SCHEMA osb TO osb_writer;

CREATE TABLE osb.categories (
  id text PRIMARY KEY, name text NOT NULL, position integer NOT NULL DEFAULT 0,
  points_per_real integer NOT NULL DEFAULT 1 CHECK (points_per_real BETWEEN 0 AND 2)
);
ALTER TABLE osb.products ADD COLUMN position integer NOT NULL DEFAULT 0;
-- Não descartar produtos já cadastrados na etapa anterior.
INSERT INTO osb.categories(id,name) SELECT DISTINCT category_id, category_id FROM osb.products;
ALTER TABLE osb.products ADD CONSTRAINT products_category_fk FOREIGN KEY (category_id) REFERENCES osb.categories(id);
CREATE INDEX products_category_position ON osb.products(category_id,position,id) WHERE available;
ALTER TABLE osb.profiles ADD COLUMN birth_date date CHECK (birth_date <= CURRENT_DATE);
ALTER TABLE osb.profiles ADD COLUMN terms_accepted_at timestamptz;
ALTER TABLE osb.profiles ADD COLUMN created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE osb.profiles ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE osb.addresses ADD COLUMN is_primary boolean NOT NULL DEFAULT false;
ALTER TABLE osb.addresses ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
CREATE UNIQUE INDEX addresses_one_primary ON osb.addresses(user_id) WHERE is_primary;

CREATE TABLE osb.store_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id), accepting_orders boolean NOT NULL DEFAULT false,
  time_zone text NOT NULL DEFAULT 'America/Sao_Paulo', name text NOT NULL DEFAULT 'Open Source Burger',
  delivery_minutes integer NOT NULL DEFAULT 30 CHECK (delivery_minutes > 0),
  pickup_minutes integer NOT NULL DEFAULT 20 CHECK (pickup_minutes > 0)
);
INSERT INTO osb.store_settings(id) VALUES (true);
CREATE TABLE osb.opening_hours (
  weekday integer PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6),
  opens_at time NOT NULL, closes_at time NOT NULL, enabled boolean NOT NULL DEFAULT true
);
CREATE TABLE osb.delivery_areas (
  id text PRIMARY KEY, neighborhood text NOT NULL, city text NOT NULL, state text NOT NULL CHECK (state ~ '^[A-Z]{2}$'),
  fee_cents integer NOT NULL CHECK (fee_cents >= 0), available boolean NOT NULL DEFAULT true
);
CREATE TABLE osb.coupons (
  code text PRIMARY KEY CHECK (code ~ '^[A-Z0-9_-]{1,40}$'),
  kind text NOT NULL CHECK (kind IN ('fixed','percent')),
  amount integer NOT NULL CHECK (amount > 0),
  maximum_discount_cents integer CHECK (maximum_discount_cents > 0),
  minimum_subtotal_cents integer NOT NULL DEFAULT 0 CHECK (minimum_subtotal_cents >= 0),
  starts_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
  max_uses integer CHECK (max_uses > 0), per_user_limit integer NOT NULL DEFAULT 1 CHECK (per_user_limit > 0),
  active boolean NOT NULL DEFAULT true,
  CHECK (expires_at > starts_at), CHECK (kind <> 'percent' OR amount <= 100)
);
ALTER TABLE osb.orders ADD COLUMN code text UNIQUE;
ALTER TABLE osb.orders ADD COLUMN status text NOT NULL DEFAULT 'pending'
  CHECK (status IN ('pending','preparing','out-for-delivery','completed','cancelled'));
ALTER TABLE osb.orders ADD COLUMN fulfillment text CHECK (fulfillment IN ('delivery','pickup','local'));
ALTER TABLE osb.orders ADD COLUMN customer_name text;
ALTER TABLE osb.orders ADD COLUMN customer_phone text;
ALTER TABLE osb.orders ADD COLUMN address_snapshot jsonb;
ALTER TABLE osb.orders ADD COLUMN payment jsonb;
ALTER TABLE osb.orders ADD COLUMN notes text CHECK (char_length(notes) <= 300);
ALTER TABLE osb.orders ADD COLUMN subtotal_cents integer CHECK (subtotal_cents >= 0);
ALTER TABLE osb.orders ADD COLUMN delivery_fee_cents integer CHECK (delivery_fee_cents >= 0);
ALTER TABLE osb.orders ADD COLUMN discount_cents integer CHECK (discount_cents >= 0 AND discount_cents <= subtotal_cents);
ALTER TABLE osb.orders ADD COLUMN total_cents integer;
ALTER TABLE osb.orders ADD COLUMN coupon_code text REFERENCES osb.coupons(code);
ALTER TABLE osb.orders ADD COLUMN request_key uuid;
ALTER TABLE osb.orders ADD COLUMN request_hash text;
ALTER TABLE osb.orders ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE osb.orders ADD CONSTRAINT orders_total_check
  CHECK (total_cents = subtotal_cents + delivery_fee_cents - discount_cents);
CREATE UNIQUE INDEX orders_request_key ON osb.orders(coalesce(user_id,''), request_key);
CREATE INDEX orders_status_created ON osb.orders(status, created_at);
CREATE INDEX orders_coupon ON osb.orders(coupon_code) WHERE coupon_code IS NOT NULL;
CREATE TABLE osb.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), order_id uuid NOT NULL REFERENCES osb.orders(id),
  product_id text NOT NULL REFERENCES osb.products(id), name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  unit_price_cents integer NOT NULL CHECK (unit_price_cents >= 0),
  selections jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(selections) = 'array'),
  notes text NOT NULL DEFAULT '' CHECK (char_length(notes) <= 300),
  points_per_real integer NOT NULL CHECK (points_per_real BETWEEN 0 AND 2),
  line_total_cents integer GENERATED ALWAYS AS (unit_price_cents * quantity) STORED
);
CREATE INDEX order_items_order ON osb.order_items(order_id);
CREATE TABLE osb.coupon_uses (
  order_id uuid PRIMARY KEY REFERENCES osb.orders(id), code text NOT NULL REFERENCES osb.coupons(code),
  user_id text NOT NULL REFERENCES osb.profiles(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX coupon_uses_code_user ON osb.coupon_uses(code,user_id);
CREATE TABLE osb.order_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, order_id uuid NOT NULL REFERENCES osb.orders(id),
  status text NOT NULL, actor text NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX order_events_order ON osb.order_events(order_id,created_at);
CREATE TABLE osb.loyalty_ledger (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, user_id text NOT NULL REFERENCES osb.profiles(id),
  order_id uuid NOT NULL REFERENCES osb.orders(id), points integer NOT NULL,
  reason text NOT NULL CHECK (reason IN ('completed','cancelled')), created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(order_id,reason)
);
CREATE INDEX loyalty_user_created ON osb.loyalty_ledger(user_id,created_at);
CREATE TABLE osb.rewards (
  id text PRIMARY KEY, name text NOT NULL, required_points integer NOT NULL CHECK (required_points > 0),
  available boolean NOT NULL DEFAULT true
);
CREATE TABLE osb.reviews (
  order_id uuid PRIMARY KEY REFERENCES osb.orders(id), user_id text NOT NULL REFERENCES osb.profiles(id),
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5), comment text NOT NULL CHECK (char_length(comment) <= 1000),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviews_user ON osb.reviews(user_id);

-- FORCE RLS também para tabelas operacionais; executor interno tem políticas explícitas.
DO $$ DECLARE tab text; BEGIN
  FOREACH tab IN ARRAY ARRAY['categories','products','profiles','addresses','store_settings','opening_hours',
    'delivery_areas','coupons','orders','order_items','coupon_uses','order_events','loyalty_ledger','rewards','reviews'] LOOP
    EXECUTE format('ALTER TABLE osb.%I ENABLE ROW LEVEL SECURITY',tab);
    EXECUTE format('ALTER TABLE osb.%I FORCE ROW LEVEL SECURITY',tab);
    EXECUTE format('CREATE POLICY writer_access ON osb.%I TO osb_writer USING (true) WITH CHECK (true)',tab);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON osb.%I TO osb_writer',tab);
  END LOOP;
  FOREACH tab IN ARRAY ARRAY['categories','store_settings','opening_hours','delivery_areas'] LOOP
    EXECUTE format('CREATE POLICY public_read ON osb.%I FOR SELECT TO osb_api USING (true)',tab);
    EXECUTE format('GRANT SELECT ON osb.%I TO osb_api',tab);
  END LOOP;
END $$;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA osb TO osb_writer;
CREATE POLICY rewards_read ON osb.rewards FOR SELECT TO osb_api USING (available);
CREATE POLICY loyalty_read ON osb.loyalty_ledger FOR SELECT TO osb_api
  USING (user_id = nullif(current_setting('osb.user_id',true),''));
CREATE POLICY reviews_read ON osb.reviews FOR SELECT TO osb_api
  USING (user_id = nullif(current_setting('osb.user_id',true),''));
CREATE POLICY items_read ON osb.order_items FOR SELECT TO osb_api
  USING (EXISTS (SELECT FROM osb.orders o WHERE o.id = order_id));
GRANT SELECT ON osb.rewards,osb.loyalty_ledger,osb.reviews,osb.order_items TO osb_api;

CREATE FUNCTION osb.current_customer() RETURNS text LANGUAGE sql STABLE SECURITY INVOKER
  SET search_path = pg_catalog,osb,pg_temp AS $$ SELECT nullif(current_setting('osb.user_id',true),'') $$;

CREATE FUNCTION osb.save_profile(p_name text,p_phone text,p_birth date,p_marketing boolean,p_accept_terms boolean)
RETURNS osb.profiles LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE uid text := osb.current_customer(); result osb.profiles;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE='28000'; END IF;
  IF coalesce(length(trim(p_name)),0) NOT BETWEEN 3 AND 150 OR coalesce(p_phone,'') !~ '^[0-9]{10,11}$'
    OR p_birth > CURRENT_DATE - INTERVAL '5 years' OR p_birth IS NULL THEN
    RAISE EXCEPTION 'INVALID_PROFILE' USING ERRCODE='22023'; END IF;
  IF NOT EXISTS (SELECT FROM osb.profiles WHERE id=uid) AND p_accept_terms IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'TERMS_REQUIRED' USING ERRCODE='22023'; END IF;
  INSERT INTO osb.profiles(id,name,phone,birth_date,marketing,terms_accepted_at)
  VALUES(uid,trim(p_name),p_phone,p_birth,coalesce(p_marketing,false),now())
  ON CONFLICT(id) DO UPDATE SET name=excluded.name,phone=excluded.phone,birth_date=excluded.birth_date,
    marketing=excluded.marketing,updated_at=now() RETURNING * INTO result;
  RETURN result;
END $$;

CREATE FUNCTION osb.save_address(p_id uuid,p_data jsonb,p_primary boolean) RETURNS osb.addresses
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE uid text := osb.current_customer(); result osb.addresses;
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE='28000'; END IF;
  -- Trava o perfil: duas requisições não podem criar dois endereços principais.
  PERFORM 1 FROM osb.profiles WHERE id=uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'PROFILE_REQUIRED' USING ERRCODE='22023'; END IF;
  IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR coalesce(p_data->>'postalCode','') !~ '^[0-9]{8}$'
    OR coalesce(p_data->>'state','') !~ '^[A-Z]{2}$' OR length(p_data::text)>4000
    OR EXISTS (SELECT FROM unnest(ARRAY['recipient','street','number','neighborhood','city']) k
      WHERE length(trim(coalesce(p_data->>k,'')))=0) THEN
    RAISE EXCEPTION 'INVALID_ADDRESS' USING ERRCODE='22023'; END IF;
  IF p_id IS NOT NULL AND NOT EXISTS(SELECT FROM osb.addresses WHERE id=p_id AND user_id=uid) THEN
    RAISE EXCEPTION 'ADDRESS_NOT_FOUND' USING ERRCODE='P0002'; END IF;
  IF p_primary OR NOT EXISTS(SELECT FROM osb.addresses WHERE user_id=uid AND is_primary) THEN
    UPDATE osb.addresses SET is_primary=false WHERE user_id=uid;
    p_primary := true;
  END IF;
  INSERT INTO osb.addresses(id,user_id,data,is_primary) VALUES(coalesce(p_id,gen_random_uuid()),uid,p_data,coalesce(p_primary,false))
    ON CONFLICT(id) DO UPDATE SET data=excluded.data,is_primary=excluded.is_primary,updated_at=now()
    RETURNING * INTO result;
  IF NOT EXISTS(SELECT FROM osb.addresses WHERE user_id=uid AND is_primary) THEN
    UPDATE osb.addresses SET is_primary=true WHERE id=result.id;
    result.is_primary := true;
  END IF;
  RETURN result;
END $$;

CREATE FUNCTION osb.delete_address(p_id uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE uid text := osb.current_customer(); BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE='28000'; END IF;
  PERFORM 1 FROM osb.profiles WHERE id=uid FOR UPDATE;
  DELETE FROM osb.addresses WHERE id=p_id AND user_id=uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'ADDRESS_NOT_FOUND' USING ERRCODE='P0002'; END IF;
  IF NOT EXISTS(SELECT FROM osb.addresses WHERE user_id=uid AND is_primary) THEN
    UPDATE osb.addresses SET is_primary=true WHERE id=(SELECT id FROM osb.addresses
      WHERE user_id=uid ORDER BY created_at,id LIMIT 1);
  END IF;
  RETURN true;
END $$;

CREATE FUNCTION osb.is_open() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog,osb,pg_temp AS $$
  SELECT coalesce((SELECT accepting_orders AND EXISTS (
    SELECT FROM osb.opening_hours h CROSS JOIN LATERAL (SELECT now() AT TIME ZONE s.time_zone AS local_time) t
    WHERE h.enabled AND ((h.closes_at >= h.opens_at AND h.weekday=extract(dow FROM t.local_time)
      AND t.local_time::time BETWEEN h.opens_at AND h.closes_at)
      OR (h.closes_at < h.opens_at AND ((h.weekday=extract(dow FROM t.local_time) AND t.local_time::time>=h.opens_at)
        OR ((h.weekday+1)%7=extract(dow FROM t.local_time) AND t.local_time::time<=h.closes_at)))))
    FROM osb.store_settings s WHERE id),false)
$$;

CREATE FUNCTION osb.coupon_discount(p_code text,p_subtotal integer) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE c osb.coupons; uid text := osb.current_customer(); discount integer; BEGIN
  IF p_subtotal IS NULL OR p_subtotal < 0 THEN RAISE EXCEPTION 'INVALID_SUBTOTAL' USING ERRCODE='22023'; END IF;
  IF p_code IS NULL OR p_code='' THEN RETURN 0; END IF;
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE='28000'; END IF;
  SELECT * INTO c FROM osb.coupons WHERE code=upper(trim(p_code)) FOR UPDATE;
  IF NOT FOUND OR NOT c.active OR now() < c.starts_at OR now() >= c.expires_at OR p_subtotal < c.minimum_subtotal_cents
    OR (c.max_uses IS NOT NULL AND (SELECT count(*) FROM osb.coupon_uses WHERE code=c.code)>=c.max_uses)
    OR (SELECT count(*) FROM osb.coupon_uses WHERE code=c.code AND user_id=uid)>=c.per_user_limit THEN
    RAISE EXCEPTION 'INVALID_COUPON' USING ERRCODE='22023'; END IF;
  discount := CASE WHEN c.kind='fixed' THEN c.amount ELSE round(p_subtotal::numeric*c.amount/100)::integer END;
  RETURN least(p_subtotal,discount,coalesce(c.maximum_discount_cents,discount));
END $$;

CREATE FUNCTION osb.place_order(p_request uuid,p_input jsonb) RETURNS osb.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE uid text := osb.current_customer(); result osb.orders; product osb.products;
  item jsonb; selected jsonb; choice jsonb; grp jsonb; option jsonb; picked integer;
  qty integer; unit_price integer; subtotal integer := 0; fee integer := 0; discount integer := 0;
  items jsonb := '[]'; mode text := p_input->>'fulfillment'; addr jsonb; customer osb.profiles;
  coupon text := nullif(upper(trim(p_input->>'couponCode')),''); area osb.delivery_areas;
  request_hash text := md5(p_input::text); multiplier integer;
BEGIN
  IF p_request IS NULL OR jsonb_typeof(p_input) IS DISTINCT FROM 'object' OR length(p_input::text)>64000 THEN
    RAISE EXCEPTION 'INVALID_ORDER' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(coalesce(uid,'guest')||p_request::text,0));
  SELECT * INTO result FROM osb.orders WHERE coalesce(user_id,'')=coalesce(uid,'') AND request_key=p_request;
  IF FOUND THEN
    IF result.request_hash<>request_hash THEN RAISE EXCEPTION 'REQUEST_CONFLICT' USING ERRCODE='22023'; END IF;
    RETURN result;
  END IF;
  IF NOT osb.is_open() THEN RAISE EXCEPTION 'STORE_CLOSED' USING ERRCODE='22023'; END IF;
  IF mode IS NULL OR mode NOT IN ('delivery','pickup','local') OR length(coalesce(p_input->>'notes',''))>300 THEN
    RAISE EXCEPTION 'INVALID_ORDER' USING ERRCODE='22023'; END IF;
  IF uid IS NOT NULL THEN
    SELECT * INTO customer FROM osb.profiles WHERE id=uid;
    IF NOT FOUND THEN RAISE EXCEPTION 'PROFILE_REQUIRED' USING ERRCODE='22023'; END IF;
  ELSE
    customer.name := p_input->'customer'->>'name'; customer.phone := p_input->'customer'->>'phone';
  END IF;
  IF coalesce(length(trim(customer.name)),0) NOT BETWEEN 3 AND 150 OR coalesce(customer.phone,'') !~ '^[0-9]{10,11}$' THEN
    RAISE EXCEPTION 'INVALID_CUSTOMER' USING ERRCODE='22023'; END IF;
  IF mode='delivery' THEN
    addr := p_input->'address';
    SELECT * INTO area FROM osb.delivery_areas WHERE id=p_input->>'deliveryAreaId' AND available FOR SHARE;
    IF NOT FOUND OR jsonb_typeof(addr) IS DISTINCT FROM 'object' OR length(addr::text)>4000
      OR lower(trim(coalesce(addr->>'city','')))<>lower(area.city) OR addr->>'state' IS DISTINCT FROM area.state
      OR lower(trim(coalesce(addr->>'neighborhood','')))<>lower(area.neighborhood)
      OR coalesce(addr->>'postalCode','') !~ '^[0-9]{8}$' OR coalesce(length(trim(addr->>'street')),0)=0
      OR coalesce(length(trim(addr->>'number')),0)=0 THEN RAISE EXCEPTION 'INVALID_DELIVERY' USING ERRCODE='22023'; END IF;
    fee := area.fee_cents;
  END IF;
  IF coalesce(p_input->'payment'->>'method','') NOT IN ('cash','pix','credit-card','debit-card','at-store')
    OR (mode='delivery' AND p_input->'payment'->>'method'='at-store')
    OR (p_input->'payment'->>'method' IN ('credit-card','debit-card') AND
      coalesce(p_input->'payment'->>'brand','') NOT IN ('Visa','Mastercard','Elo','Hipercard','Amex','Cabal')) THEN
    RAISE EXCEPTION 'INVALID_PAYMENT' USING ERRCODE='22023'; END IF;
  IF jsonb_typeof(p_input->'items') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_ITEMS' USING ERRCODE='22023'; END IF;
  IF jsonb_array_length(p_input->'items') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'INVALID_ITEMS' USING ERRCODE='22023'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_input->'items') LOOP
    IF coalesce(item->>'quantity','') !~ '^[0-9]{1,2}$' OR length(coalesce(item->>'notes',''))>300 THEN
      RAISE EXCEPTION 'INVALID_ITEM' USING ERRCODE='22023'; END IF;
    qty := (item->>'quantity')::integer;
    IF qty NOT BETWEEN 1 AND 99 THEN RAISE EXCEPTION 'INVALID_QUANTITY' USING ERRCODE='22023'; END IF;
    SELECT * INTO product FROM osb.products WHERE id=item->>'productId' AND available FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'PRODUCT_UNAVAILABLE' USING ERRCODE='22023'; END IF;
    selected := coalesce(item->'selectionIds','[]');
    IF jsonb_typeof(selected)<>'array' OR jsonb_array_length(selected)>100 OR
      (SELECT count(DISTINCT value) FROM jsonb_array_elements_text(selected))<>jsonb_array_length(selected) THEN
      RAISE EXCEPTION 'INVALID_SELECTION' USING ERRCODE='22023'; END IF;
    unit_price := product.price_cents; choice := '[]';
    FOR grp IN SELECT value FROM jsonb_array_elements(product.option_groups) LOOP
      SELECT count(*) INTO picked FROM jsonb_array_elements(grp->'options') o
        WHERE selected ? (o->>'id');
      IF picked < (grp->>'minSelections')::integer OR picked > (grp->>'maxSelections')::integer
        OR (picked>1 AND EXISTS(SELECT FROM jsonb_array_elements(grp->'options') o
          WHERE selected ? (o->>'id') AND coalesce((o->>'exclusive')::boolean,false))) THEN
        RAISE EXCEPTION 'INVALID_SELECTION' USING ERRCODE='22023'; END IF;
      FOR option IN SELECT value FROM jsonb_array_elements(grp->'options') o WHERE selected ? (o->>'id') LOOP
        IF coalesce((grp->>'replacesBasePrice')::boolean,false) THEN unit_price := (option->>'price')::integer;
        ELSE unit_price := unit_price + (option->>'price')::integer; END IF;
        choice := choice || jsonb_build_array(option);
      END LOOP;
    END LOOP;
    FOR option IN SELECT value FROM jsonb_array_elements(product.add_ons) o WHERE selected ? (o->>'id') LOOP
      IF coalesce((option->>'available')::boolean,true)=false THEN RAISE EXCEPTION 'INVALID_SELECTION' USING ERRCODE='22023'; END IF;
      unit_price := unit_price+(option->>'price')::integer; choice := choice||jsonb_build_array(option);
    END LOOP;
    IF jsonb_array_length(choice)<>jsonb_array_length(selected) THEN RAISE EXCEPTION 'INVALID_SELECTION' USING ERRCODE='22023'; END IF;
    SELECT points_per_real INTO multiplier FROM osb.categories WHERE id=product.category_id;
    subtotal := subtotal+unit_price*qty;
    items := items || jsonb_build_array(jsonb_build_object('productId',product.id,'name',product.name,
      'quantity',qty,'unitPrice',unit_price,'selections',choice,'notes',coalesce(item->>'notes',''),'multiplier',multiplier));
  END LOOP;
  discount := osb.coupon_discount(coupon,subtotal);
  IF p_input->'payment'->>'method'='cash' AND p_input->'payment' ? 'changeFor' AND
    (coalesce(p_input->'payment'->>'changeFor','') !~ '^[0-9]{1,9}$' OR (p_input->'payment'->>'changeFor')::numeric < subtotal+fee-discount) THEN
    RAISE EXCEPTION 'INVALID_CHANGE' USING ERRCODE='22023'; END IF;
  INSERT INTO osb.orders(user_id,data,code,fulfillment,customer_name,customer_phone,address_snapshot,payment,notes,
    subtotal_cents,delivery_fee_cents,discount_cents,total_cents,coupon_code,request_key,request_hash)
    VALUES(uid,jsonb_build_object('items',items,'totals',jsonb_build_object('subtotal',subtotal,'deliveryFee',fee,
      'discount',discount,'total',subtotal+fee-discount)),
      'OSB-'||to_char(now() AT TIME ZONE 'America/Sao_Paulo','YYMMDD')||'-'||replace(gen_random_uuid()::text,'-',''),
      mode,trim(customer.name),customer.phone,addr,p_input->'payment',p_input->>'notes',subtotal,fee,discount,
      subtotal+fee-discount,coupon,p_request,request_hash) RETURNING * INTO result;
  INSERT INTO osb.order_items(order_id,product_id,name,quantity,unit_price_cents,selections,notes,points_per_real)
    SELECT result.id,i->>'productId',i->>'name',(i->>'quantity')::integer,(i->>'unitPrice')::integer,
      i->'selections',i->>'notes',(i->>'multiplier')::integer FROM jsonb_array_elements(items) i;
  IF coupon IS NOT NULL THEN INSERT INTO osb.coupon_uses(order_id,code,user_id) VALUES(result.id,coupon,uid); END IF;
  INSERT INTO osb.order_events(order_id,status,actor) VALUES(result.id,'pending',coalesce(uid,'guest'));
  RETURN result;
END $$;

-- Somente operador/proprietário pode alterar status; nunca conceder à API pública.
CREATE FUNCTION osb.set_order_status(p_order uuid,p_status text,p_actor text) RETURNS osb.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE result osb.orders; earned integer; BEGIN
  SELECT * INTO result FROM osb.orders WHERE id=p_order FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE='P0002'; END IF;
  IF p_status=result.status THEN RETURN result; END IF;
  IF NOT ((result.status='pending' AND p_status IN ('preparing','cancelled'))
    OR (result.status='preparing' AND p_status IN ('out-for-delivery','completed','cancelled'))
    OR (result.status='out-for-delivery' AND p_status IN ('completed','cancelled'))
    OR (result.status='completed' AND p_status='cancelled')) OR
    (p_status='out-for-delivery' AND result.fulfillment<>'delivery') THEN
    RAISE EXCEPTION 'INVALID_STATUS_TRANSITION' USING ERRCODE='22023'; END IF;
  UPDATE osb.orders SET status=p_status,updated_at=now() WHERE id=p_order RETURNING * INTO result;
  INSERT INTO osb.order_events(order_id,status,actor) VALUES(p_order,p_status,p_actor);
  IF result.user_id IS NOT NULL AND p_status='completed' THEN
    SELECT coalesce(sum(floor(line_total_cents::numeric*points_per_real/100)),0) INTO earned FROM osb.order_items WHERE order_id=p_order;
    INSERT INTO osb.loyalty_ledger(user_id,order_id,points,reason) VALUES(result.user_id,p_order,earned,'completed') ON CONFLICT DO NOTHING;
  ELSIF p_status='cancelled' THEN
    INSERT INTO osb.loyalty_ledger(user_id,order_id,points,reason)
      SELECT user_id,order_id,-points,'cancelled' FROM osb.loyalty_ledger WHERE order_id=p_order AND reason='completed'
      ON CONFLICT DO NOTHING;
    DELETE FROM osb.coupon_uses WHERE order_id=p_order;
  END IF;
  RETURN result;
END $$;

CREATE FUNCTION osb.review_order(p_order uuid,p_rating integer,p_comment text) RETURNS osb.reviews
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE uid text := osb.current_customer(); result osb.reviews; BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE='28000'; END IF;
  IF NOT EXISTS(SELECT FROM osb.orders WHERE id=p_order AND user_id=uid AND status='completed') THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND' USING ERRCODE='P0002'; END IF;
  INSERT INTO osb.reviews(order_id,user_id,rating,comment) VALUES(p_order,uid,p_rating,p_comment) RETURNING * INTO result;
  RETURN result;
END $$;

-- Dono sem login, caminho fixo e EXECUTE revogado de PUBLIC para cada função.
DO $$ DECLARE fn record; BEGIN
  FOR fn IN SELECT p.oid::regprocedure AS signature FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='osb' LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC',fn.signature);
    IF fn.signature::text NOT LIKE '%current_customer%' THEN
      EXECUTE format('ALTER FUNCTION %s OWNER TO osb_writer',fn.signature);
    END IF;
  END LOOP;
END $$;
GRANT EXECUTE ON FUNCTION osb.current_customer(),osb.save_profile(text,text,date,boolean,boolean),
  osb.save_address(uuid,jsonb,boolean),osb.delete_address(uuid),osb.place_order(uuid,jsonb),
  osb.review_order(uuid,integer,text) TO osb_api;
GRANT EXECUTE ON FUNCTION osb.coupon_discount(text,integer) TO osb_api;
GRANT EXECUTE ON FUNCTION osb.current_customer() TO osb_writer;
-- O proprietário administrativo recebe a operação de status; nenhuma credencial dessa conta vai à API.
GRANT EXECUTE ON FUNCTION osb.set_order_status(uuid,text,text) TO CURRENT_USER;
REVOKE CREATE ON SCHEMA osb FROM osb_writer;
COMMIT;
