# Moss Snake

An installable web app (PWA) version of the Moss Snake game. Works offline once installed.

## Files
- `index.html` – the game
- `manifest.webmanifest` – app name, colors and icons (lets browsers offer "Install")
- `sw.js` – service worker for offline play
- `icons/` – app icons

## Put it online (pick one)
**Netlify Drop:** go to app.netlify.com/drop, sign in, and drag this folder onto the page.

**GitHub Pages:** create a public repository, upload these files to it,
then Settings → Pages → Deploy from branch → `main` / root. Your link is
`https://<your-username>.github.io/<repo-name>/`.

The app must be served over https (both options do this) for installing to work.

## Install it
- **Android (Chrome):** open the link → ⋮ menu → Install app / Add to Home screen.
- **iPhone (Safari):** open the link → Share → Add to Home Screen.
- **Computer (Chrome/Edge):** open the link → install icon at the right of the address bar.

## Shared leaderboard (one-time setup)
The leaderboard and player names use a free Supabase database.
1. Create a free account and a new project at supabase.com.
2. In the project: **SQL Editor → New query**, paste all of `supabase/schema.sql`, click **Run**.
3. In **Project Settings → API Keys**, copy the **Project URL** and the **publishable** key
   (older projects call it the `anon` `public` key). Never use the secret / service_role key.
4. Put both into the top of `online.js` (`SUPABASE_URL`, `SUPABASE_KEY`).

Until those are filled in, the game works as before, with no name prompt or leaderboard.
Free Supabase projects pause after a week with no visits; reopen it from the Supabase dashboard if that happens.

## Sharing
The **Share** button in the app shows a QR code (`icons/qr.svg`) and copies the link.
Pasting the link into chat apps shows a preview card (`og.png`).

## Updating
After changing any file, change `CACHE = 'moss-snake-v1'` in `sw.js` to `v2`, `v3`…
so installed copies pick up the new version.
