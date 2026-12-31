# Putting the live demo online

The site runs as one program (website + API) plus a PostgreSQL database. This is the demo-only
set-up: visitors use "Explore the live demo", and new accounts and payments are off.

The plan: **Vercel** runs the app and **Neon** holds the database, both on their free plans.
Render also works, see the end.

## Steps

1. **Database.** Sign in at [neon.com](https://neon.com) (you can use your GitHub account), create a
   project in the **Singapore** region, press **Connect** and copy the connection string. It starts
   with `postgresql://` and contains a password: never put it in a file or a chat.
2. **Secrets.** Run this in PowerShell. It makes two random secrets and puts three settings on your
   clipboard, without showing them:

   ```powershell
   $r=[Security.Cryptography.RandomNumberGenerator]::Create(); $s={$b=New-Object byte[] 48; $r.GetBytes($b); ($b|ForEach-Object{$_.ToString('x2')}) -join ''}; "PORT=8080`nJWT_SECRET=$(& $s)`nALERT_SECRET=$(& $s)" | Set-Clipboard
   ```
3. **App.** Sign in at [vercel.com](https://vercel.com) with GitHub on the **Hobby** (free) plan.
   Choose **Add New > Project** and import `root-cause-engine`. Leave the root folder and the
   framework ("Container") as they are.
4. **Settings.** Open **Environment Variables**, click the first name box and paste: Vercel fills in
   the three settings. Add one more called `DATABASE_URL` and paste the connection string from step 1.
5. Press **Deploy**. When it is done, open the address and click "Explore the live demo".

From then on, every upload to GitHub (UPLOAD-TO-GITHUB.bat) also updates the site.

## Good to know

- **Sleep:** Vercel stops the app after 5 quiet minutes, so the first visit after that has to wait
  for it to start. Open the site shortly before you show it to someone.
- **Free limits:** Vercel's free plan includes 4 hours of active CPU time a month, and going over it
  can take the site offline for up to 30 days. Don't use a pinger to keep the site awake: it would
  use up that time, and Neon's free hours too.
- **Demo only:** real monitoring needs an app that never sleeps, so use a paid, always-on host for that.
- **Own domain:** set `PUBLIC_URL` to the new address (for example `https://example.com`).
- **Admin account:** none is created. To have one, set `ADMIN_EMAIL` and, once, `ADMIN_INITIAL_PASSWORD`
  (16+ characters), then remove the password again.
- **Opening sign-ups later:** set `SIGNUP_ENABLED=true` on the server and build with
  `VITE_SIGNUP_ENABLED=true`. First set up email (`SMTP_*`) and go through the checklist in
  `SECURITY-AUDIT.md`.

## The files

| File | What it does |
| --- | --- |
| `Dockerfile` | Builds the website and the server into one image |
| `deploy/start.sh` | Turns the host's settings (`PORT`, `DATABASE_URL`) into the app's own |
| `vercel.json` | Tells Vercel to run that image, in Singapore |
| `render.yaml` | The same for Render |

## Using Render instead

On [render.com](https://render.com) choose **New > Blueprint**, pick this repository and paste the
Neon connection string when it asks for `DATABASE_URL`; it makes up the secrets itself. Its free app
sleeps after 15 quiet minutes. Waking took about 1 min 50 s in a local test limited to 0.1 CPU and 512 MB.
