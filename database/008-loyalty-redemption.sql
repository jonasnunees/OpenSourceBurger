BEGIN;

ALTER TABLE osb.loyalty_ledger DROP CONSTRAINT loyalty_ledger_reason_check;
ALTER TABLE osb.loyalty_ledger ADD CONSTRAINT loyalty_ledger_reason_check
  CHECK (reason IN ('completed','cancelled','redeemed','redemption-cancelled'));

-- Toda alteração de saldo usa o mesmo bloqueio por cliente, inclusive estornos de pedidos.
CREATE FUNCTION osb.lock_loyalty_customer() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
BEGIN
  PERFORM 1 FROM osb.profiles WHERE id=NEW.user_id FOR UPDATE;
  RETURN NEW;
END $$;
ALTER FUNCTION osb.lock_loyalty_customer() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.lock_loyalty_customer() FROM PUBLIC,osb_api;
CREATE TRIGGER loyalty_customer_lock BEFORE INSERT ON osb.loyalty_ledger
FOR EACH ROW EXECUTE FUNCTION osb.lock_loyalty_customer();

-- Mantém privadas as regras existentes de preço, validação e prevenção de pedidos duplicados.
ALTER FUNCTION osb.place_order(uuid,jsonb) RENAME TO place_order_without_reward;
REVOKE ALL ON FUNCTION osb.place_order_without_reward(uuid,jsonb) FROM PUBLIC,osb_api;
CREATE FUNCTION osb.place_order(p_request uuid,p_input jsonb) RETURNS osb.orders
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
DECLARE uid text := osb.current_customer(); result osb.orders; reward osb.rewards;
  existing boolean; balance bigint; reward_id text := p_input->>'rewardId';
BEGIN
  IF uid IS NOT NULL THEN
    PERFORM 1 FROM osb.profiles WHERE id=uid FOR UPDATE;
  END IF;
  -- Serialize retries before checking whether this request has already committed.
  PERFORM pg_advisory_xact_lock(hashtextextended(coalesce(uid,'guest')||p_request::text,0));
  SELECT EXISTS(SELECT FROM osb.orders WHERE coalesce(user_id,'')=coalesce(uid,'')
    AND request_key=p_request) INTO existing;
  result := osb.place_order_without_reward(p_request,p_input);
  IF existing OR reward_id IS NULL THEN RETURN result; END IF;
  IF uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED' USING ERRCODE='28000'; END IF;
  SELECT * INTO reward FROM osb.rewards WHERE id=reward_id AND available FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'REWARD_UNAVAILABLE' USING ERRCODE='22023'; END IF;
  SELECT coalesce(sum(points),0) INTO balance FROM osb.loyalty_ledger WHERE user_id=uid;
  IF balance < reward.required_points THEN
    RAISE EXCEPTION 'INSUFFICIENT_POINTS' USING ERRCODE='22023';
  END IF;
  INSERT INTO osb.loyalty_ledger(user_id,order_id,points,reason)
    VALUES(uid,result.id,-reward.required_points,'redeemed');
  UPDATE osb.orders SET data=data || jsonb_build_object('reward',jsonb_build_object(
    'id',reward.id,'name',reward.name,'requiredPoints',reward.required_points))
    WHERE id=result.id RETURNING * INTO result;
  RETURN result;
END $$;
ALTER FUNCTION osb.place_order(uuid,jsonb) OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.place_order(uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION osb.place_order(uuid,jsonb) TO osb_api;

CREATE FUNCTION osb.refund_order_reward() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog,osb,pg_temp AS $$
BEGIN
  IF NEW.status='cancelled' AND OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO osb.loyalty_ledger(user_id,order_id,points,reason)
      SELECT user_id,order_id,-points,'redemption-cancelled' FROM osb.loyalty_ledger
      WHERE order_id=NEW.id AND reason='redeemed' ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;
ALTER FUNCTION osb.refund_order_reward() OWNER TO osb_writer;
REVOKE ALL ON FUNCTION osb.refund_order_reward() FROM PUBLIC,osb_api;
CREATE TRIGGER refund_order_reward AFTER UPDATE OF status ON osb.orders
FOR EACH ROW EXECUTE FUNCTION osb.refund_order_reward();
COMMIT;
