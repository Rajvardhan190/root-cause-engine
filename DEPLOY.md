# Putting the live demo online

The site runs as one program (website + API) plus a PostgreSQL database. This is the demo-only
set-up: visitors use "Explore the live demo", and new accounts and payments are off.

| File | What it does |
| --- | --- |
| `Dockerfile` | Builds the website and the server into one image |
| `deploy/start.sh` | Turns the host's settings (`PORT`, `DATABASE_URL`) into the app's own |
| `render.yaml` | Tells Render how to run it, and has it make up the secrets |

## Steps

1. **Database:** on neon.com create a project in the Singapore region and copy its connection string
   (it starts with `postgresql://`). Treat it like a password: never put it in a file or a chat.
2. **App:** on render.com choose New > Blueprint and pick this GitHub repository. Paste the
   connection string when it asks for `DATABASE_URL`.
3. Wait for the first build, open the address Render gives you, and click "Explore the live demo".

## Good to know

- **Free plan:** the app sleeps after 15 quiet minutes. Waking took about 1 min 50 s in a local test
  limited to 0.1 CPU and 512 MB; with 0.5 CPU it took about 20 s. A paid plan doesn't sleep.
- **Don't keep the free app awake with a pinger:** the database would then never rest either, and
  would use up Neon's free monthly hours.
- **Own domain:** set `PUBLIC_URL` to the new address (for example `https://example.com`).
- **Admin account:** none is created. To have one, set `ADMIN_EMAIL` and, once, `ADMIN_INITIAL_PASSWORD`
  (16+ characters), then remove the password again.
- **Opening sign-ups later:** set `SIGNUP_ENABLED=true` on the server and build with
  `VITE_SIGNUP_ENABLED=true`. First set up email (`SMTP_*`) and go through the checklist in
  `SECURITY-AUDIT.md`.
