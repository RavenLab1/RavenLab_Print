# RavenLab Print

A storefront for printing stickers, business cards and loyalty cards. A static site for GitHub Pages (no build step and no server).

## Files
```
index.html               page shell (header, footer, cart)
styles.css               all styles (light + dark)
i18n.js                  translations: Arabic / English / Kurdish
app.js                   core: products, price engine, configurators, library, cart, WhatsApp
space.js                 the space hero with floating stickers
admin.js                 admin panel (#/admin)
assistant.js             "Raven" assistant (crow button → side chat)
data/library.json        the sticker library (edited from the admin panel)
data/config.json         admin passcode hash + order endpoint URL
data/pricing.json        ALL prices, quantities, materials, sizes and sales policy (edited from admin → Prices)
data/pricing-fallback.js copy of pricing.json, used only if the JSON can't be fetched
apps-script/Code.gs      order receiver (Google Apps Script) — see "Where do the orders go?"
data/library-fallback.js copy of the library, used only when the site is opened as a local file
assets/                  images (assets/library/ = images uploaded from the admin panel)
```

## Products
Home page: three big products (sticker sheets, logo stickers, business cards), with die-cut stickers & packs, loyalty cards and the sample bag below. RavenLab competes on quality (print, cutting, materials, packaging), not on the lowest price.

- **Sticker sheets** `#/p/sheet`: A4 (210×297 mm) kiss-cut, ~10–25 stickers per sheet. Ready-made designs from the library (several collections in one order) or a custom design. Wholesale from 10.
- **Logo stickers** `#/p/logo`: circle (base), cut-to-logo (+15%), square / rectangle / rounded corners / custom shape (quote until priced in admin). Sizes 3–7 cm or custom (quote).
- **Die-cut stickers & packs** `#/p/diecut`: sizes 3–7 cm or custom (quote). Packaging: none (die-cut table) · RavenLab pack (10 × 3 cm stickers in a clear bag with a printed card — pack table, plain & holo) · white label (quote). Wholesale from 50.
- **Business cards** `#/p/business`: 90×50 / 85×55 / custom (quote), one or two sides, square or rounded corners (quote). Over 500 = quote; lamination not included.
- **Loyalty cards** `#/p/loyalty`: 5/6/8/10/12 stamps, logo + QR, only papers suitable for writing and stamping.
- **Sample bag**: quote until a price is set in admin.

Sticker materials: standard, coated, transparent, holographic, star holographic, vinyl. Card papers: jojo 300g, coated 300g, linen 300g, cotton 250g (all A4).

### How prices work
- Every price is read **directly from the tables** in `data/pricing.json` — nothing is estimated.
- Die-cut and logo tables are for **3 cm**; larger sizes multiply by the size multiplier (4 cm ×1.25, 5 ×1.6, 6 ×2.1, 7 ×2.8) and round **up** to the nearest 500. Same for shape multipliers.
- An empty cell / multiplier, or a quantity that isn't a table column, shows **"Request a quote"** (sends the specs on WhatsApp) instead of a price.
- Design: print-ready file free · simple custom design +5,000 · complex from 10,000 (quote).
- Cart: minimum order 15,000 (sending is disabled below it) · delivery 5,000 once per cart · free delivery when the subtotal reaches 75,000.

Every option has a "?" button explaining it, and the home page has an "Options guide" section.

## "Raven" assistant
The crow button at the corner of the screen opens a small chat:
- Replies in **Iraqi Arabic**, **English** or **Kurdish (Sorani)**, matching the language of each message.
- Answers questions about products, materials, sizes, files, proofs, delivery, payment, the library and the bag logo.
- Gives **prices from the same price tables** as the site (follow-ups like "What about 1000?" remember the product). Options without a price get a "Request a quote" button, never an invented price. Quantities outside the table list the available quantities.
- **Accepts uploads**: images, PDF, AI, PSD, SVG (📎 button or drag & drop) — up to 10 files, 15MB each, 25MB total.
- **Confirms orders** step by step: products (or the cart) → design files → name → phone (07XXXXXXXXX) → province → address → notes → review → confirm. Each order gets a number like `RL-20261217-153000` (same format as the invoice maker). The review shows subtotal, delivery and total, and orders below the minimum ask the customer to add more.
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
Admin panel → **Prices** tab (then "Publish to site"). You can edit:
- Sales policy: minimum order, delivery, free-delivery threshold, design fees, rounding, sample bag price, paper size.
- Size multipliers, logo shape multipliers, rounded-corner multiplier, wholesale starting quantities, stickers per pack, loyalty stamp options, card sizes.
- Sticker and card materials: names and descriptions in 3 languages, photo upload, add / remove.
- Every price table: add / remove quantity columns, edit any cell. **Leave a cell empty = "Request a quote".**

Publishing writes `data/pricing.json` and `data/pricing-fallback.js`. You can also download `pricing.json` as a backup.

## WhatsApp
Change `WHATSAPP` at the top of `app.js`.

## Publish to GitHub Pages
Replace the repository files with these files (including the `assets` and `data` folders), then Settings → Pages → Deploy from a branch → `main` / root.
