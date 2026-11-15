-- V3: indexes found missing by the load test (load-test/LOAD-TEST.md).
-- Almost every signed-in request looks up "this account's services", and the
-- incident and signal lists look things up by service, so these lookups no
-- longer read the whole table as the number of accounts grows.
CREATE INDEX IF NOT EXISTS idx_services_owner ON public.services USING btree (owner, display_order);
CREATE INDEX IF NOT EXISTS idx_incidents_service ON public.incidents USING btree (service_id, display_order);
CREATE INDEX IF NOT EXISTS idx_signals_source ON public.signals USING btree (source, display_order);
