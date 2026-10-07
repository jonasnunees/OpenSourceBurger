-- Dados ausentes permanecem nulos até serem cadastrados pela loja.
ALTER TABLE osb.store_settings ADD COLUMN phone text;
ALTER TABLE osb.store_settings ADD COLUMN address text;
