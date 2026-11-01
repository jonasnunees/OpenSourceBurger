BEGIN;
-- A rota pública da loja consulta a situação atual de funcionamento com as permissões da API.
GRANT EXECUTE ON FUNCTION osb.is_open() TO osb_api;
COMMIT;
