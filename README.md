# RavenLab Print

A sticker, business-card and loyalty-card printing storefront, inspired by StickerApp's layout. A static site ready for GitHub Pages (no build step).

## Pages
- **Home** `#/`: hero, sticker formats (Sheets / Die-cut / Bagged / Circle), all products, materials, library vs. custom design, business & loyalty cards, quantity discount chart, sample pack, use cases, how to order, FAQ.
- **Sticker configurator** `#/p/stickers`: format → stickers per bag (bagged only) → design (library or upload) → shape (circle 3–7 cm or custom W×H) → material (8) → quantity (50 → 10,000 + custom) with a live preview.
- **Business cards** `#/p/business` and **Loyalty cards** `#/p/loyalty`: size, paper (textured / glossy / cotton / coated), one or two sides, corners, stamp count (loyalty), design, quantity.
- **Library** `#/library`: categorized design collections.
- Cart + order via WhatsApp. Three languages: Arabic / English / Kurdish (Sorani).

Links can target a preset directly, for example:
`#/p/stickers?format=sheet` · `#/p/stickers?shape=circle` · `#/p/stickers?cat=coffee` · `#/p/stickers?mat=holo`

## Space hero
The home page opens with a realistic starfield (Milky Way band, nebulae, twinkling stars, occasional meteors) and stickers floating like they're in water: move the mouse to stir them, click to make a wave, and drag a sticker and throw it. It respects the "reduce motion" setting and pauses when off-screen.
To change the floating stickers: put a cut-out PNG/WebP sticker with a transparent background in `assets/fly/` and add its name to the `FLY` list in `app.js`.

## Dark mode
Moon/sun button in the header. Follows the device setting by default, and remembers the visitor's choice.

## Files
```
index.html
styles.css
app.js
assets/*.webp
```

## Edit prices
At the top of `app.js`, in `PRICING`:
- `stickerBase`: price of one 5×5 cm plain-paper sticker at 50 pcs.
- `cardBase`: price of one card at 50 pcs.
- `tierCurve`: how steep the quantity discount is.
- Each material's multiplier is in `STICKER_MATERIALS` and `CARD_MATERIALS` (`mult`).

## Add a library collection
Put the sheet image in `assets/` (e.g. `sheet-anime.webp`) and cut-out stickers from it in `assets/fly/`, then add an entry to `LIBRARY` in `app.js`:
```js
{ id: "anime", sheet: "sheet-anime", stk: ["anime-01", "anime-02", "anime-03"] }
```
Then add the category name `cat_anime` in each language inside `T`.

## WhatsApp
Change `WHATSAPP` at the top of `app.js`.

## Publish to GitHub Pages
Replace the old files in the repo root with these files (including the `assets` folder), then Settings → Pages → Deploy from a branch → `main` / root.
