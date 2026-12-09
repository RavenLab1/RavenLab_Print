# RavenLab Print

A storefront for printing stickers, business cards and loyalty cards. A static site for GitHub Pages (no build step and no server).

## Files
```
index.html               page shell (header, footer, cart)
styles.css               all styles (light + dark)
i18n.js                  translations: Arabic / English / Kurdish
app.js                   core: products, prices, configurators, library, cart, WhatsApp
space.js                 the space hero with floating stickers
admin.js                 admin panel (#/admin)
data/library.json        the sticker library (edited from the admin panel)
data/config.json         admin passcode hash
data/library-fallback.js copy of the library, used only when the site is opened as a local file
assets/                  images (assets/library/ = images uploaded from the admin panel)
```

## Products
- **Circle & logo stickers** `#/p/logo`: customer's design, circular 3–7 cm or custom shape (W×H).
- **Sticker sheets** `#/p/sheet`: a sheet from the library or the customer's design. Sizes A6 / A5 / A4.
- **Die-cut stickers in bags** `#/p/diecut`: pick several stickers from the library or upload a design. Sticker size + stickers per bag.
- **Business cards** `#/p/business` and **Loyalty cards** `#/p/loyalty`.
- **Sample bag**: the same sticker on all 8 materials (our design or the customer's).

Every option has a "?" button explaining it, and the home page has an "Options guide" section.

## Admin panel
Open `yoursite/#/admin` (there's also a small "Admin" link in the footer).
Default passcode: **12345789**. Change it right away from the panel → Settings.

### One-time setup: connect GitHub (needed for publishing)
1. GitHub → Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token.
2. Repository access: **Only select repositories** → choose the site repository.
3. Repository permissions → **Contents: Read and write**. Everything else stays at No access.
4. Copy the token, then in the admin panel → Settings enter: owner (your GitHub username), repo (the repository name), branch (usually `main`), token. Press Save and then Test connection.

### Adding stickers
1. "Add stickers" tab → choose the category and the type (sheet / die-cut in bag).
2. Pick one or many images. Die-cut stickers work best as **PNG with a transparent background**.
3. The images are resized and converted to WebP automatically, and saved as a **draft** on your device.
4. Edit names, categories and types from the "Stickers" tab.
5. Press **Publish to site**: the images go into `assets/library/` and `data/library.json` is updated in the repository. GitHub Pages needs a minute or two to update.

Until you publish, only you (on the same device) see the changes, with a yellow "unpublished draft" label.
New die-cut stickers automatically show up among the floating stickers in the space hero.

### Security
The passcode only hides the panel (any code in a static site can be read). The real protection is the **GitHub token**: it's stored on your device only, and without it nobody can change the site. Don't share it, and if it leaks, revoke it from GitHub and create a new one.

## Edit prices
In `app.js`, under `PRICING`: `stickerBase`, `sheetBase` (per sheet size), `cardBase`, `tierCurve` (quantity discount), `bagExtra`, `samplePack`.
Material multipliers are in `STICKER_MATERIALS` and `CARD_MATERIALS`.

## WhatsApp
Change `WHATSAPP` at the top of `app.js`.

## Publish to GitHub Pages
Replace the repository files with these files (including the `assets` and `data` folders), then Settings → Pages → Deploy from a branch → `main` / root.
