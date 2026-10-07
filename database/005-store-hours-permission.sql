BEGIN;
-- The public store endpoint reads current opening status using the API role.
GRANT EXECUTE ON FUNCTION osb.is_open() TO osb_api;
COMMIT;
