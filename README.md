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
assistant.js             "Raven" assistant (crow button → side chat)
data/library.json        the sticker library (edited from the admin panel)
data/config.json         admin passcode hash + order endpoint URL
apps-script/Code.gs      order receiver (Google Apps Script) — see "Where do the orders go?"
data/library-fallback.js copy of the library, used only when the site is opened as a local file
assets/                  images (assets/library/ = images uploaded from the admin panel)
```

## Products
Home page: three big products (sticker sheets, circle sticker sheets, business cards), with the extra services (die-cut stickers in bags, loyalty cards, sample bag) below.

- **Circle sticker sheets** `#/p/logo`: customer's design, circular 3–7 cm or custom shape (W×H), printed and cut on A5 sheets.
- **Sticker sheets** `#/p/sheet`: a sheet from the library or the customer's design. Sizes A6 / A5 / A4.
- **Die-cut stickers in bags** `#/p/diecut`: pick several stickers from the library or upload a design. Sticker size + stickers per bag + **bag header logo** (RavenLab free / customer's logo +150 IQD per bag / no logo — `bagHeaderCustom` in PRICING).
- **Business cards** `#/p/business` and **Loyalty cards** `#/p/loyalty`.
- **Sample bag**: the same sticker on all 8 materials (our design or the customer's).

Every option has a "?" button explaining it, and the home page has an "Options guide" section.

## "Raven" assistant
The crow button at the corner of the screen opens a small chat:
- Replies in **Iraqi Arabic**, **English** or **Kurdish (Sorani)**, matching the language of each message.
- Answers questions about products, materials, sizes, files, proofs, delivery, payment, the library and the bag logo.
- Calculates **prices live** from the same table the site uses, and follow-ups like "What about 1000?" remember the product.
- **Accepts uploads**: images, PDF, AI, PSD, SVG (📎 button or drag & drop) — up to 10 files, 15MB each, 25MB total.
- **Confirms orders** step by step: products (or the cart) → design files → name → phone (07XXXXXXXXX) → province → address → notes → review → confirm. Each order gets a number like `RL-261213-AB12`.
- There's also a "Confirm with Raven" button in the cart.

### Where do the orders go?
The site has no server, so orders are sent to a small Google Apps Script (free) that:
- adds each order as a row in a Google Sheet named "RavenLab Orders" (created automatically)
- saves the customer's files in a Google Drive folder named after the order number
- emails you about every new order

**Setup (once, about 5 minutes):**
1. Open https://script.google.com → New project → paste the contents of `apps-script/Code.gs` → Save.
2. Deploy → New deployment → type **Web app** → Execute as: **Me** → Who has access: **Anyone** → Deploy → allow the permissions.
3. Copy the "Web app URL" (ends with `/exec`).
4. On the site: Admin panel → Settings → "Receiving orders" → paste the URL → Save → **Publish to site**.

### Linking to the RavenLab invoice maker (optional)
Every order Raven confirms can appear automatically in the invoice maker's history as "قيد التنفيذ" (in progress), with the same invoice-number format (`RL-YYYYMMDD-HHMMSS`), and the design files folder link in the notes.
In the Google Script: ⚙️ Project Settings → Script properties → add:
| Property | Value |
|---|---|
| `SUPABASE_URL` | `https://igbdpnbrdmkijhjsddra.supabase.co` |
| `SUPABASE_SECRET_KEY` | the secret key from Supabase → Project Settings → API Keys → Secret keys (`sb_secret_…`) |
| `SUPABASE_OWNER_ID` | your account's UID from Supabase → Authentication → Users |

Then run the `checkSupabase` function once from the editor to test the connection, and deploy a new version (Deploy → Manage deployments → Edit → New version).
- The default delivery price on invoices is 5,000 IQD (same as the invoice maker); edit it per order, or change `DEFAULT_DELIVERY` in the script.
- The secret key stays inside your Google account only; it never reaches the site or the customer. **Never put it in the site's files.**

Until you connect it (or if the connection fails), the order still gets a number and the customer sends it with one tap on WhatsApp, attaching the files in the same chat.

Note: the order URL is public (like any form), so someone could send a fake order. The script checks the order number format and the phone number, and you confirm every order with the customer anyway.

To connect a real AI model later for free-form answers: set `AI_ENDPOINT` at the top of `assistant.js` to your own server. **Never put an API key in the site's files.**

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
