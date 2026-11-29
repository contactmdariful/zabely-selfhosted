# Rules for this repository

- Goal: the live Zabely.com, unchanged in design and behaviour, on React + Laravel + MySQL hosted on cPanel.
  Never redesign. `frontend/` changes only where it talks to Supabase.
- The live repo `contactmdariful/zabelycom` and its Supabase project are read-only sources. Never write to them from here.
- MySQL schema mirrors Supabase 1:1: same table and column names, same UUID ids (CHAR(36)). Every Supabase
  public table is in `SupabaseImportPlan::tables()`; `SchemaTest` fails if a table is missing from either side.
- Types: money DECIMAL(12,2); times UTC DATETIME(6) (DB session time_zone +00:00, display Asia/Dhaka in the UI);
  jsonb → JSON; unindexed text stays TEXT (lossless), indexed text becomes VARCHAR and the import fails loudly
  (MySQL strict mode) rather than truncating.
- Postgres partial unique indexes are STORED generated columns + unique index
  (orders.abandoned_phone_key, courier_status_events.accepted_event_key, courier_tracking_messages.dedupe_hash).
  Never write generated columns.
- Postgres defaults that are expressions (now()+24h, CURRENT_DATE in Dhaka, '{}' json) are set by the app.
- Order numbers come from `sequences` (name = order_number) with SELECT … FOR UPDATE inside the order transaction;
  the import sets it to the highest imported number.
- Staff-only data (products.cost_price, couriers.api_key/api_secret, customer phones in public views) must never
  appear in public API resources.
- cPanel limits: no long-running workers. Background work runs from one cron line
  (`* * * * * php artisan schedule:run`), queues are processed with `queue:work --stop-when-empty` from the scheduler.
- Packagist is unreachable from the agent sandbox: dependencies install and tests run in GitHub Actions (MySQL 8 service).
