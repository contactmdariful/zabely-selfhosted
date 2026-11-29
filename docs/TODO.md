# Open items (tracked so nothing is lost)

| # | Item | Phase |
|---|---|---|
| 1 | `frontend/src/integrations/supabase/client.ts`: point to this site; fetch wrapper renames multipart field `""` → `"file"` for storage uploads | 3 |
| 2 | `frontend/src/lib/imageUtils.ts` only resizes URLs containing `supabase.co`; make it recognise this site's `/storage/v1/object/public/` URLs too (same thumbnails/LCP behaviour) | 3 |
| 3 | Re-sync `frontend/` from the live repo just before switch-over (live site keeps changing) | 6 |
| 4 | `POST /auth/v1/recover` + `/auth/v1/verify` (admin "forgot password" email) — needs SMTP settings on the host | 5 |
| 5 | Apache/LiteSpeed rule: serve `/storage/v1/object/public/*` straight from `storage/app/public` (skip PHP) + `php artisan storage:link` | 6 |
| 6 | 22 Edge Functions → Laravel (`/functions/v1/*`), cron via `schedule:run` | 4–5 |
