# Erika Roblox – Supabase setup

## 1. Database SQL

1. Open the `Erika-Roblox` project in Supabase.
2. Open **SQL Editor** → **New query**.
3. Paste the contents of `supabase/schema.sql` and run it.
4. Confirm the query succeeds and that `public.servers` exists in Table Editor.

The SQL creates/extends the table and configures RLS. It does not delete server rows. It replaces only the four policy names used by the earlier Erika setup.

## 2. Email authentication

In **Authentication → Providers → Email**, enable Email provider. Choose whether to require email confirmation.

In **Authentication → URL Configuration**, set the Site URL and add the exact local/production URLs used by the site to Redirect URLs. For local testing with `python -m http.server 8000`, add `http://localhost:8000/**`.

If email confirmation is enabled, users must click the confirmation email before a session is created. Configure SMTP/custom email delivery if you need reliable delivery beyond the project's default email limits.

## 3. Run the static website

Do not open `index.html` with `file://`. From this folder run:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000`.

## 4. Frontend configuration

`config.js` contains the Supabase Project URL and Publishable Key. A Publishable Key is intended for browser use; database security relies on RLS. Never put a Secret Key or `service_role` key in these files.

## 5. Data behavior

- Visitors who are not logged in continue to use the original `roblox_vip_servers_v1` localStorage collection.
- Signed-in users load and save their collection in `public.servers`.
- On first login, if local server data exists on this device, the site asks whether to import non-duplicate entries into the account. The original localStorage data is retained.
- On logout, the page returns to the original guest collection on that browser.

## 6. Important

The existing Roblox URL converter `toRobloxUri(raw)` was preserved unchanged. The Join link continues to use `joinBtn.href = item.uri`.
