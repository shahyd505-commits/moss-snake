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

## Updating
After changing any file, change `CACHE = 'moss-snake-v1'` in `sw.js` to `v2`, `v3`…
so installed copies pick up the new version.
