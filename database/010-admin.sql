BEGIN;
CREATE TABLE osb.staff (user_id text PRIMARY KEY, role text NOT NULL CHECK(role IN ('admin','employee')));
CREATE TABLE osb.admin_audit (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, actor text NOT NULL, action text NOT NULL, data jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now());
ALTER TABLE osb.staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE osb.staff FORCE ROW LEVEL SECURITY;
ALTER TABLE osb.admin_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE osb.admin_audit FORCE ROW LEVEL SECURITY;
CREATE POLICY writer_access ON osb.staff TO osb_writer USING(true) WITH CHECK(true);
CREATE POLICY writer_access ON osb.admin_audit TO osb_writer USING(true) WITH CHECK(true);
GRANT SELECT,INSERT,UPDATE,DELETE ON osb.staff,osb.admin_audit TO osb_writer;
GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA osb TO osb_writer;
ALTER TABLE osb.order_events ADD COLUMN reason text;
CREATE INDEX orders_admin_period ON osb.orders(created_at DESC,id DESC);
CREATE FUNCTION osb.admin_action(p_action text, p jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,osb,pg_temp AS $$
DECLARE uid text:=osb.current_customer(); staff_role text; result jsonb; current_order osb.orders; start_day date; end_day date;
BEGIN
 SELECT role INTO staff_role FROM osb.staff WHERE user_id=uid FOR SHARE;
 IF staff_role IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action='session' THEN RETURN jsonb_build_object('role',staff_role); END IF;
 IF p_action NOT IN ('orders','status') AND staff_role<>'admin' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action IN ('orders','dashboard') THEN
  start_day:=(p->>'start')::date; end_day:=(p->>'end')::date;
  IF start_day IS NULL OR end_day IS NULL OR end_day<start_day OR end_day-start_day>366 THEN RAISE EXCEPTION 'INVALID_PERIOD' USING ERRCODE='22023'; END IF;
 END IF;
 IF p_action='orders' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') INTO result FROM (
   SELECT o.id,o.code,o.status,o.customer_name,o.customer_phone,o.fulfillment,o.address_snapshot,o.payment,o.notes,o.data,o.total_cents,o.created_at,
   (SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.created_at),'[]') FROM osb.order_events e WHERE e.order_id=o.id) AS history
   FROM osb.orders o WHERE o.created_at >= start_day::timestamp AT TIME ZONE 'America/Sao_Paulo' AND o.created_at < (end_day+1)::timestamp AT TIME ZONE 'America/Sao_Paulo'
   AND (coalesce(p->>'status','')='' OR o.status=p->>'status')
   ORDER BY o.created_at DESC,o.id DESC LIMIT 51 OFFSET coalesce((p->>'offset')::integer,0)
  ) t;
 ELSIF p_action='status' THEN
  SELECT * INTO current_order FROM osb.orders WHERE id=(p->>'id')::uuid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE='P0002'; END IF;
  IF current_order.status IS DISTINCT FROM p->>'previous' THEN RAISE EXCEPTION 'STALE_ORDER' USING ERRCODE='23505'; END IF;
  IF current_order.status IN ('completed','cancelled') THEN RAISE EXCEPTION 'FINAL_ORDER' USING ERRCODE='22023'; END IF;
  IF p->>'status'='cancelled' AND length(trim(coalesce(p->>'reason',''))) NOT BETWEEN 3 AND 300 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
  IF current_order.status='pending' AND p->>'status'='completed' THEN PERFORM osb.set_order_status(current_order.id,'preparing',uid); END IF;
  PERFORM osb.set_order_status(current_order.id,p->>'status',uid);
  UPDATE osb.order_events SET reason=p->>'reason' WHERE order_id=current_order.id AND status='cancelled' AND actor=uid;
  result:='{}';
 ELSIF p_action='coupons' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.expires_at DESC),'[]') INTO result FROM osb.coupons c;
 ELSIF p_action='save-coupon' THEN
  INSERT INTO osb.coupons(code,kind,amount,minimum_subtotal_cents,starts_at,expires_at,max_uses,per_user_limit,active)
   VALUES(upper(trim(p->>'code')),p->>'kind',(p->>'amount')::integer,(p->>'minimum')::integer,(p->>'start')::timestamptz,(p->>'end')::timestamptz,nullif(p->>'maxUses','')::integer,(p->>'perUser')::integer,(p->>'active')::boolean)
   ON CONFLICT(code) DO UPDATE SET kind=excluded.kind,amount=excluded.amount,minimum_subtotal_cents=excluded.minimum_subtotal_cents,starts_at=excluded.starts_at,expires_at=excluded.expires_at,max_uses=excluded.max_uses,per_user_limit=excluded.per_user_limit,active=excluded.active;
  result:='{}';
 ELSIF p_action='products' THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'available',available) ORDER BY name),'[]') INTO result FROM osb.products;
 ELSIF p_action='availability' THEN
  UPDATE osb.products SET available=(p->>'available')::boolean WHERE id=p->>'id';
  IF NOT FOUND THEN RAISE EXCEPTION 'NOT_FOUND' USING ERRCODE='P0002'; END IF;
  result:='{}';
 ELSIF p_action='staff' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(s)),'[]') INTO result FROM osb.staff s;
 ELSIF p_action='save-staff' THEN
  IF p->>'userId'=uid OR length(coalesce(p->>'userId','')) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'INVALID_STAFF' USING ERRCODE='22023'; END IF;
  IF p->>'role'='remove' THEN DELETE FROM osb.staff WHERE user_id=p->>'userId';
  ELSE INSERT INTO osb.staff(user_id,role) VALUES(p->>'userId',p->>'role') ON CONFLICT(user_id) DO UPDATE SET role=excluded.role; END IF;
  result:='{}';
 ELSIF p_action='audit' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') INTO result FROM (SELECT * FROM osb.admin_audit ORDER BY id DESC LIMIT 100) t;
 ELSIF p_action='dashboard' THEN
  WITH selected AS (SELECT * FROM osb.orders WHERE created_at >= start_day::timestamp AT TIME ZONE 'America/Sao_Paulo' AND created_at < (end_day+1)::timestamp AT TIME ZONE 'America/Sao_Paulo'),
  completed AS (SELECT * FROM selected WHERE status='completed')
  SELECT jsonb_build_object('total',coalesce((SELECT sum(total_cents) FROM completed),0),'count',(SELECT count(*) FROM completed),'cancelled',(SELECT count(*) FROM selected WHERE status='cancelled'),'pending',(SELECT count(*) FROM selected WHERE status NOT IN ('completed','cancelled')),
   'payments',coalesce((SELECT jsonb_agg(to_jsonb(t)) FROM (SELECT payment->>'method' AS label,sum(total_cents) AS value FROM completed GROUP BY 1) t),'[]'),
   'days',coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY label) FROM (SELECT (created_at AT TIME ZONE 'America/Sao_Paulo')::date AS label,sum(total_cents) AS value FROM completed GROUP BY 1) t),'[]'),
   'categories',coalesce((SELECT jsonb_agg(to_jsonb(t)) FROM (SELECT c.name AS label,round(sum(i.line_total_cents::numeric*(o.subtotal_cents-o.discount_cents)/nullif(o.subtotal_cents,0))) AS value FROM completed o JOIN osb.order_items i ON i.order_id=o.id JOIN osb.products pr ON pr.id=i.product_id JOIN osb.categories c ON c.id=pr.category_id GROUP BY c.name) t),'[]')) INTO result;
 ELSE RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE='22023'; END IF;
 IF p_action IN ('status','save-coupon','availability','save-staff') THEN INSERT INTO osb.admin_audit(actor,action,data) VALUES(uid,p_action,p); END IF;
 RETURN result;
END $$;
ALTER FUNCTION osb.admin_action(text,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.admin_action(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.admin_action(text,jsonb) TO osb_api;
COMMIT;
