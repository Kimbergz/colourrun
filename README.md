# Warna-Warni ASPutra: ASPer Colour Run 2027 · registration site

What's in this folder:

| Path | What it is |
|---|---|
| `index.html` | Public site: 3D shirt and medal, packages, aturcara, form, payment step, pop-up, Story card |
| `semak/` | Status check page (registration number + last 4 digits of IC) |
| `waiver.html` | Health declaration, liability waiver and PDPA notice (**get your advisors to check the text**) |
| `admin/` | Admin pages: receipt queue, all registrations + CSV, shirt sizes, race-day kit check-in |
| `assets/js/config.js` | **The only file you edit**: Supabase keys, bank details, venue |
| `assets/img/duitnow-qr.png` | Placeholder. Replace with the persatuan's real DuitNow QR (same file name) |
| `supabase/` | Database setup and email function. **Do not upload this folder to GitHub** |

Until you put Supabase keys in `config.js`, the site runs in **demo mode** (yellow bar at the top): everything works, but saves only in your own browser. Good for testing the look.

---

## 1. Gmail account for sending emails (10 min)

The site emails people twice: when their receipt arrives, and when the committee approves or rejects it. Supabase can't send those by itself, so it sends them through a Gmail account.

1. Create a new Gmail just for the event, e.g. `asper22colourrun@gmail.com`.
2. Turn on **2-Step Verification**: myaccount.google.com → Security.
3. Create an **App password**: myaccount.google.com/apppasswords → name it `Supabase` → copy the 16-letter code. You'll paste it into Supabase in step 2.6.

Gmail allows roughly 500 emails a day, which is plenty here.

## 2. Supabase (20 min)

1. Go to **supabase.com** → Sign up (use GitHub or Google) → **New project**.
   Name: `colourrun`. Set a database password and save it somewhere. Region: **Southeast Asia (Singapore)**. Create.
2. Left menu **SQL Editor** → **New query** → open `supabase/schema.sql`, copy everything, paste, press **Run**. It should say *Success*.
   This creates the tables, the security rules, the receipt storage and the 10 admin emails.
3. **Authentication → Sign In / Providers**: keep **Email** on. Turn **off** "Allow new users to sign up". Only the people you add can log in.
4. **Authentication → Users → Add user → Create new user**, once for each admin:
   - Email: `AS260230@student.upm.edu.my` (and so on for all 10)
   - Password: `Password1`
   - Tick **Auto Confirm User**

   Everyone must choose their own password the first time they log in; the admin page won't open until they do.
5. **Edge Functions → Deploy a new function → Via Editor**. Name it exactly `send-email`. Delete the sample code, paste the whole of `supabase/functions/send-email/index.ts`, press **Deploy**.
   Then open the function's **Settings** (or Details) and turn **off** "Verify JWT" / "Enforce JWT verification". The function checks who's calling by itself.
6. **Edge Functions → Secrets** (or Project Settings → Edge Functions). Add:

   | Name | Value |
   |---|---|
   | `GMAIL_USER` | the event Gmail address |
   | `GMAIL_APP_PASSWORD` | the 16-letter app password |
   | `SITE_URL` | `https://kimbergz.github.io/colourrun/` |
   | `CONTACT_NAME` | `Wong Yu Wei` |
   | `CONTACT_PHONE` | `011-7279 5230` |

7. **Project Settings → API Keys**. Copy the **Project URL** and the **publishable** key (older projects call it **anon public**).
   Paste them into `assets/js/config.js` as `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
   ⚠️ Never copy the **secret** / **service_role** key anywhere.
8. **Authentication → URL Configuration → Site URL**: `https://kimbergz.github.io/colourrun/`

## 3. GitHub Pages (5 min)

1. github.com/new → Repository name `colourrun` → **Public** → Create repository.
2. Click **uploading an existing file**. Drag in everything from this folder **except the `supabase` folder** (keep the other folders as they are). Commit.
3. Repo **Settings → Pages** → Source: **Deploy from a branch** → Branch `main`, folder `/ (root)` → Save.
4. After a minute or two the site is live at **https://kimbergz.github.io/colourrun/** and the admin at **https://kimbergz.github.io/colourrun/admin/**.

To change something later (e.g. the QR), open the file on GitHub → pencil icon, or upload the new file with the same name.

## 4. Before you announce it

- [ ] Replace `assets/img/duitnow-qr.png` with the real QR, and fill `ACCOUNT_NAME`, `BANK`, `ACCOUNT_NO`, `VENUE` in `config.js`.
- [ ] Get Pn. Syazana / Pn. Nur Ain to check the wording in `waiver.html`.
- [ ] Test run: register yourself, upload a screenshot, check the "diterima" email arrives (check Spam too), log into `/admin`, approve it, check the "disahkan" email.
- [ ] Delete the test registration: SQL Editor → `delete from registrations where ref = 'WWA-0001';`

## Handy SQL (SQL Editor)

```sql
update settings set group_open = false;   -- close group pre-registration (RM35)
update settings set capacity = 600;       -- change the slot limit
insert into admins (email, name) values ('as26xxxx@student.upm.edu.my', 'Name');  -- add an admin (then also add them under Authentication → Users)
select ref, status, contact_name, amount from registrations order by created_at desc;  -- quick look
```

Forgot password: Authentication → Users → find the person → **Send password recovery**, or delete the user and add them again with `Password1`.
