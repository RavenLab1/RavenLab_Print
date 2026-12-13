/* RavenLab Print — storefront core
   Static site (GitHub Pages). Files load in this order: i18n.js → app.js → space.js → admin.js
   Hash routes:
   #/                 home            #/s/<section>   home, scrolled to a section
   #/p/<product>?...  configurator    (logo | sheet | diecut | business | loyalty)
   #/library?cat=..   sticker library #/admin         admin panel (passcode)
*/
const WHATSAPP = "9647773685433";
const IMG = n => `assets/${n}.webp`;

/* SHA-256 of the admin passcode (default 12345789). data/config.json overrides it —
   change the passcode from the admin panel → Settings. */
const ADMIN_HASH = "12a2785ab60a0987d91759edd6c2d3f99e87a9df714743274d049bef118638f4";

/* ============================================================
   PRICING — edit these to change every price on the site (IQD)
   ============================================================ */
const PRICING = {
  stickerBase: 350,                                  // ONE 5×5 cm plain sticker at 50 pcs
  sheetBase: { a6: 1250, a5: 2000, a4: 3250 },       // ONE plain sheet at 50 sheets
  cardBase: 450,                                     // ONE standard card (one side) at 50 pcs
  tierCurve: 0.33,                                   // bigger = steeper quantity discount
  bagExtra: { 5: 60, 10: 40, 20: 25 },               // packing cost per sticker, by stickers per bag
  designService: 15000,                              // card design by RavenLab
  samplePack: 5000, sampleCustom: 2000,              // sample bag (+ custom design)
  bagHeaderCustom: 150,                              // per bag, when the customer's own logo is printed on the bag header
  roundTo: 250
};
const QTYS = [50, 100, 200, 300, 500, 1000, 2000, 3000, 5000, 10000];
const STICKER_MATERIALS = [
  { id: "plain",  mult: 1.00, badge: "b_cheapest" },
  { id: "glossy", mult: 1.20, badge: "b_popular" },
  { id: "coated", mult: 1.12 },
  { id: "vinyl",  mult: 1.45, badge: "b_durable" },
  { id: "pet",    mult: 1.55 },
  { id: "clear",  mult: 1.40 },
  { id: "holo",   mult: 1.80, badge: "b_special" },
  { id: "glow",   mult: 1.90, badge: "b_special" }
];
const CARD_MATERIALS = [
  { id: "textured", mult: 1.20 },
  { id: "glossy",   mult: 1.00 },
  { id: "cotton",   mult: 1.35, badge: "b_premium" },
  { id: "coated",   mult: 0.95, badge: "b_cheapest" }
];
const CIRCLE_SIZES = [3, 4, 5, 6, 7];
const DIECUT_SIZES = [4, 5, 6, 7, 8, 10];
const SHEET_SIZES = [{ id: "a6", w: 10, h: 15 }, { id: "a5", w: 15, h: 21 }, { id: "a4", w: 21, h: 30 }];
const CARD_SIZES = [{ id: "std", w: 9, h: 5, f: 1 }, { id: "eu", w: 8.5, h: 5.5, f: 1 }, { id: "sq", w: 6.5, h: 6.5, f: 0.95 }];
const PRODUCTS = {
  logo:     { kind: "sticker", img: "round-sizes",     gallery: ["round-sizes", "custom-diecut", "circular-stickers", "mat-holo", "cutter"] },
  sheet:    { kind: "sticker", img: "random-stickers", gallery: ["random-stickers", "sheet-pop", "sheet-vibes", "sheet-coder", "stickers-gray-pole-street"] },
  diecut:   { kind: "sticker", img: "pouch",           gallery: ["pouch", "stickers-ipad-desk", "coffee-stickers-gray-laptop", "office-sticker-bundles-black", "custom-diecut"] },
  business: { kind: "card", img: "pose-hand-fan",   gallery: ["pose-hand-fan", "biz-front-back", "biz-rounded", "biz-hand", "pose-rounded-stack", "pose-wood-stone", "pose-floating-duo"] },
  loyalty:  { kind: "card", loyalty: true, img: "loyalty-stamped", gallery: ["loyalty-stamped", "loyalty-counter2", "pose-loyalty-counter", "pose-loyalty-wood", "pose-loyalty-cork"] }
};
const PICK_MAIN = ["sheet", "logo", "business"];          // the three big products
const PICK_MORE = ["diecut", "loyalty", "sample"];         // extra services under them
const PICK_ORDER = ["sheet", "logo", "diecut", "business", "loyalty"];

/* ============================================================
   STATE + HELPERS
   ============================================================ */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
/* tiny IndexedDB key-value store (admin drafts with images) */
const IDB = {
  _db: null,
  open() {
    if (this._db) return Promise.resolve(this._db);
    return new Promise(res => {
      try {
        const r = indexedDB.open("ravenlab", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("kv");
        r.onsuccess = () => { this._db = r.result; res(this._db); };
        r.onerror = () => res(null);
      } catch { res(null); }
    });
  },
  async get(k) { const db = await this.open(); if (!db) return null; return new Promise(res => { try { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result ?? null); q.onerror = () => res(null); } catch { res(null); } }); },
  async set(k, v) { const db = await this.open(); if (!db) return false; return new Promise(res => { try { const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").put(v, k); tx.oncomplete = () => res(true); tx.onerror = () => res(false); } catch { res(false); } }); },
  async del(k) { const db = await this.open(); if (!db) return; return new Promise(res => { try { const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").delete(k); tx.oncomplete = () => res(); tx.onerror = () => res(); } catch { res(); } }); }
};

let lang = store.get("rl_lang", "ar");
if (!T[lang]) lang = "ar";
let cart = store.get("rl_cart", []);
if (!Array.isArray(cart)) cart = [];
let cfg = null, cfgProduct = null, galleryIdx = 0;
let pick = { cat: "all", q: "", limit: 18 };        // library picker inside configurators
let libView = { cat: "all", type: "all", q: "", limit: 24 };
let sampleDesign = "ours";
let LIB = { categories: [], items: [] };
let CONFIG = { adminHash: ADMIN_HASH, orderEndpoint: "" };
let DRAFT = null;   // admin draft: { library, pending: {path: dataURL}, deleted: [], config }

const $ = s => document.querySelector(s);
const t = k => (T[lang] && T[lang][k] !== undefined) ? T[lang][k] : (T.en[k] !== undefined ? T.en[k] : k);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = n => `${Math.round(Number(n) || 0).toLocaleString("en-US")} ${t("currency")}`;
const num = n => Number(n).toLocaleString("en-US");
const arrow = `<span class="arrow">→</span>`;
const waLink = text => `https://wa.me/${WHATSAPP}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/* ---------- Library ---------- */
const src = p => (DRAFT && DRAFT.pending && DRAFT.pending[p]) || p;
const libItem = id => LIB.items.find(i => i.id === id);
const catName = id => { const c = LIB.categories.find(x => x.id === id); return c ? (c.name[lang] || c.name.en || c.name.ar || id) : id; };
function libFilter({ cat = "all", type = "all", q = "" }) {
  const qq = q.trim().toLowerCase();
  return LIB.items.filter(i =>
    (cat === "all" || i.cat === cat) &&
    (type === "all" || (i.formats || []).includes(type)) &&
    (!qq || i.name.toLowerCase().includes(qq) || catName(i.cat).toLowerCase().includes(qq)));
}
function flyList() {
  const list = LIB.items.filter(i => (i.formats || []).includes("diecut")).map(i => src(i.img));
  // stable shuffle so different categories mix
  return list.map((s, i) => [s, (i * 7919) % 101]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
}
async function loadLibrary() {
  try {
    const r = await fetch("data/library.json", { cache: "no-cache" });
    if (r.ok) { const j = await r.json(); if (j && Array.isArray(j.items)) LIB = j; }
  } catch {}
  if (!LIB.items.length && window.FALLBACK_LIB) LIB = window.FALLBACK_LIB;
  try {
    const r = await fetch("data/config.json", { cache: "no-cache" });
    if (r.ok) { const j = await r.json(); if (j && j.adminHash) CONFIG.adminHash = j.adminHash; if (j && j.orderEndpoint) CONFIG.orderEndpoint = j.orderEndpoint; }
  } catch {}
  const d = await IDB.get("draft");
  if (d && d.library) { DRAFT = d; LIB = d.library; if (d.config && d.config.adminHash) CONFIG.adminHash = d.config.adminHash; if (d.config && d.config.orderEndpoint !== undefined) CONFIG.orderEndpoint = d.config.orderEndpoint; }
}

/* ---------- Pricing ---------- */
const matOf = c => STICKER_MATERIALS.find(m => m.id === c.mat) || STICKER_MATERIALS[0];
function unitPrice(p, c, q) {
  const tier = Math.pow(q / 50, -PRICING.tierCurve);
  if (p === "logo") {
    const area = c.shape === "circle" ? c.d * c.d : Math.max(1, c.w) * Math.max(1, c.h);
    return PRICING.stickerBase * Math.pow(area / 25, 0.55) * matOf(c).mult * tier;
  }
  if (p === "sheet") return PRICING.sheetBase[c.sheet] * matOf(c).mult * tier;
  if (p === "diecut") return (PRICING.stickerBase * Math.pow(c.ssize * c.ssize / 25, 0.55) * matOf(c).mult * 1.05 + (PRICING.bagExtra[c.bag] || 0)) * tier
    + (c.header === "mine" ? PRICING.bagHeaderCustom / c.bag : 0);
  const mat = CARD_MATERIALS.find(m => m.id === c.mat) || CARD_MATERIALS[0];
  const size = CARD_SIZES.find(s => s.id === c.size) || CARD_SIZES[0];
  let u = PRICING.cardBase * mat.mult * size.f * tier;
  if (c.sides === "two") u *= 1.25;
  if (c.corners === "round") u *= 1.08;
  return u;
}
function totalPrice(p, c, q) {
  let total = unitPrice(p, c, q) * q;
  if (PRODUCTS[p].kind === "card" && c.design === "service") total += PRICING.designService;
  return Math.max(PRICING.roundTo, Math.round(total / PRICING.roundTo) * PRICING.roundTo);
}
const savingPct = (p, c, q) => Math.round((1 - unitPrice(p, c, q) / unitPrice(p, c, 50)) * 100);
const fromPrice = (p, preset = {}) => fmt(totalPrice(p, Object.assign(defaultCfg(p), preset), 50));
const unitWord = p => p === "sheet" ? t("u_sheet") : t("pcs");

/* ---------- Config defaults ---------- */
function defaultCfg(p, params = {}) {
  const q = Math.round(Number(params.qty)); const qty = q >= 10 && q <= 100000 ? q : 100;
  const base = { mat: STICKER_MATERIALS.some(m => m.id === params.mat) ? params.mat : "plain", qty, fileName: "", fileData: "", notes: "" };
  if (p === "logo") {
    const d = Number(params.d);
    return Object.assign(base, { shape: params.shape === "custom" ? "custom" : "circle", d: CIRCLE_SIZES.includes(d) ? d : 5, w: 5, h: 5 });
  }
  if (p === "sheet") {
    const it = libItem(params.item);
    const first = LIB.items.find(i => (i.formats || []).includes("sheet"));
    return Object.assign(base, { src: params.src === "custom" ? "custom" : "library", item: it && it.formats.includes("sheet") ? it.id : (first ? first.id : ""), sheet: SHEET_SIZES.some(x => x.id === params.sheet) ? params.sheet : "a5" });
  }
  if (p === "diecut") {
    const ids = String(params.items || "").split(",").filter(id => { const i = libItem(id); return i && i.formats.includes("diecut"); });
    const ss = Number(params.ssize), bg = Number(params.bag);
    return Object.assign(base, { src: params.src === "custom" ? "custom" : "library", items: ids, ssize: DIECUT_SIZES.includes(ss) ? ss : 5, bag: [5, 10, 20].includes(bg) ? bg : 10,
      header: ["raven", "mine", "none"].includes(params.header) ? params.header : "raven", headerName: "", headerData: "" });
  }
  return { size: CARD_SIZES.some(x => x.id === params.size) ? params.size : "std", sides: params.sides === "one" ? "one" : "two",
    mat: CARD_MATERIALS.some(m => m.id === params.mat) ? params.mat : "textured", corners: params.corners === "round" ? "round" : "square",
    design: "mine", stamps: 10, qty, fileName: "", fileData: "", notes: "" };
}

/* ============================================================
   SHARED UI
   ============================================================ */
function renderMega() {
  const items = ["sheet", "logo", "diecut"].map(p => ({ href: `#/p/${p}`, img: PRODUCTS[p].img, n: `p_${p}`, d: `p_${p}_d` }))
    .concat([{ href: "#/library", img: "sheet-vibes", n: "p_library", d: "p_library_d" }]);
  $("#megaMenu").innerHTML = items.map(i => `
    <a class="mega-item" href="${i.href}"><img src="${IMG(i.img)}" alt="" loading="lazy"><span><b>${t(i.n)}</b><small>${t(i.d)}</small></span></a>`).join("");
  $("#mobileMenuBody").innerHTML = `
    <div class="mm-label">${t("nav_stickers")}</div>
    ${items.map(i => `<a href="${i.href}">${t(i.n)}</a>`).join("")}
    <div class="mm-label">${t("menu_more")}</div>
    <a href="#/p/business">${t("nav_business")}</a>
    <a href="#/p/loyalty">${t("nav_loyalty")}</a>
    <a href="#/s/guide">${t("guide_eyebrow")}</a>
    <a href="#/s/materials">${t("nav_materials")}</a>
    <a href="#/s/faq">${t("nav_faq")}</a>
    <div class="mm-label">${t("menu_lang")}</div>
    <div class="lang-switch">
      <button class="lang-btn ${lang === "ar" ? "active" : ""}" data-lang="ar" type="button">عربي</button>
      <button class="lang-btn ${lang === "en" ? "active" : ""}" data-lang="en" type="button">EN</button>
      <button class="lang-btn ${lang === "ku" ? "active" : ""}" data-lang="ku" type="button">کوردی</button>
    </div>`;
}
const pickImg = { sheet: "random-stickers", logo: "round-sizes", business: "pose-hand-fan" };
const pickPrice = p => p === "sample" ? fmt(PRICING.samplePack) : fromPrice(p, p === "sheet" ? { sheet: "a6" } : p === "logo" ? { d: 3 } : {});
function bigCard(p) {
  return `<a class="big-pick" href="#/p/${p}">
    <span class="bp-img"><img src="${IMG(pickImg[p])}" alt="" loading="lazy"></span>
    <span class="bp-txt">
      <span class="bp-eb">${t(PRODUCTS[p].kind === "card" ? "eb_card" : "eb_sticker")}</span>
      <b>${t("p_" + p)}</b><small>${t("p_" + p + "_d")}</small>
      <span class="bp-foot"><em>${t("from")} <strong>${pickPrice(p)}</strong></em><span class="btn primary sm">${t("pick_cta")} ${arrow}</span></span>
    </span>
  </a>`;
}
function pickCard(p) {
  const href = p === "sample" ? "#/s/sample" : `#/p/${p}`;
  const img = p === "sample" ? "sample-envelope" : PRODUCTS[p].img;
  const price = pickPrice(p);
  return `<a class="pick" href="${href}">
    <span class="pick-img"><img src="${IMG(img)}" alt="" loading="lazy"></span>
    <span class="pick-txt"><b>${t("p_" + p)}</b><small>${t("p_" + p + "_d")}</small><em>${t("from")} ${price}</em></span>
  </a>`;
}

/* ============================================================
   HOME
   ============================================================ */
function viewHome() {
  const c0 = defaultCfg("logo");
  const bars = QTYS.map((q, i) => {
    const u = unitPrice("logo", c0, q), s = savingPct("logo", c0, q);
    return `<div class="qbar"><span class="save">${s > 0 ? `-${s}%` : ""}</span><div class="bar" style="height:${30 + (u / unitPrice("logo", c0, 50)) * 110}px;opacity:${0.55 + i * 0.045}"></div><b>${num(q)}</b><small>${fmt(u)}</small></div>`;
  }).join("");
  const sheets = LIB.items.filter(i => i.formats.includes("sheet")).slice(0, 6);
  return `
  <section class="space" id="space">
    <canvas id="spaceCanvas" aria-hidden="true"></canvas>
    <div class="space-content">
      <h1>${t("hero_title")}</h1>
      <p class="hero-sub">${t("hero_sub")}</p>
      <div class="hero-actions">
        <a class="btn lime" href="#/s/pick">${t("hero_cta")} ${arrow}</a>
        <a class="btn glass" href="#/library">${t("hero_cta2")}</a>
      </div>
      <div class="hero-badges"><span>${t("hero_b1")}</span><span>${t("hero_b2")}</span><span>${t("hero_b3")}</span></div>
    </div>
    <div class="space-hint"><span class="hand">👆</span>${t("space_hint")}</div>
  </section>

  <section class="section tight" id="pick">
    <div class="shell">
      <div class="sec-head"><div><h2>${t("pick_title")}</h2><p>${t("pick_sub")}</p></div></div>
      <div class="big-grid">${PICK_MAIN.map(bigCard).join("")}</div>
      <div class="more-head"><h3>${t("more_title")}</h3><p>${t("more_sub")}</p></div>
      <div class="pick-grid">${PICK_MORE.map(pickCard).join("")}</div>
    </div>
  </section>

  <section class="section tight">
    <div class="shell promo-split">
      <a class="promo" href="#/s/materials">
        <img src="${IMG("mat-holo")}" alt="" loading="lazy">
        <div class="txt"><h3>${t("promo_mat_t")}</h3><p>${t("promo_mat_d")}</p><span class="btn white sm">${t("promo_mat_cta")} ${arrow}</span></div>
      </a>
      <a class="promo" href="#/library">
        <img src="${IMG("sheet-vibes")}" alt="" loading="lazy" style="object-position:center 30%">
        <div class="txt"><h3>${t("promo_lib_t")}</h3><p>${t("promo_lib_d")}</p><span class="btn lime sm">${t("promo_lib_cta")} ${arrow}</span></div>
      </a>
    </div>
  </section>

  <section class="section" id="guide">
    <div class="shell">
      <div class="sec-head"><div><span class="eyebrow">${t("guide_eyebrow")}</span><h2>${t("guide_title")}</h2><p>${t("guide_sub")}</p></div></div>
      <div class="guide-grid">
        ${[1, 2, 3, 4, 5, 6, 7, 8].map(i => `<div class="g-card"><span class="g-n">${i}</span><h3>${t("g" + i + "_t")}</h3><p>${t("g" + i + "_d")}</p></div>`).join("")}
      </div>
    </div>
  </section>

  <section class="section" id="materials">
    <div class="shell">
      <div class="sec-head"><div><span class="eyebrow">${t("mat_eyebrow")}</span><h2>${t("mat_title")}</h2><p>${t("mat_sub")}</p></div>
        <a class="btn primary sm" href="#/p/logo">${t("hero_cta")} ${arrow}</a></div>
      <div class="mat-grid">
        ${STICKER_MATERIALS.map(m => `
          <a class="mat-card" href="#/p/logo?mat=${m.id}">
            <div class="mat-photo"><img src="${IMG("mat-" + m.id)}" alt="${esc(t("m_" + m.id))}" loading="lazy"></div>
            <h4>${t("m_" + m.id)} ${m.badge ? `<span class="badge ${m.badge === "b_special" ? "dark" : ""}">${t(m.badge)}</span>` : ""}</h4>
            <p>${t("m_" + m.id + "_d")}</p>
          </a>`).join("")}
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="shell">
      <div class="sec-head"><div><span class="eyebrow">${t("choose_eyebrow")}</span><h2>${t("choose_title")}</h2></div></div>
      <div class="choice-split">
        <div class="choice bg-lime">
          <h3>${t("lib_t")}</h3><p>${t("lib_d")}</p>
          <div><a class="btn primary sm" href="#/library">${t("promo_lib_cta")} ${arrow}</a></div>
          <div class="mini-grid">${sheets.map(s => `<a href="#/p/sheet?item=${encodeURIComponent(s.id)}" title="${esc(s.name)}"><img src="${src(s.img)}" alt="${esc(s.name)}" loading="lazy"></a>`).join("")}</div>
        </div>
        <div class="choice dark">
          <h3>${t("custom_t")}</h3><p>${t("custom_d")}</p>
          <div><a class="btn lime sm" href="#/p/logo">${t("upload")} ${arrow}</a></div>
          <a class="upload-demo" href="#/p/logo"><span class="icon">↑</span><b>${t("upload_demo")}</b><small>${t("upload_demo_s")}</small></a>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="cards">
    <div class="shell">
      <div class="sec-head"><div><span class="eyebrow">${t("cards_eyebrow")}</span><h2>${t("cards_title")}</h2><p>${t("cards_sub")}</p></div></div>
      <div class="cards-wrap">
        <div class="cards-hero"><img src="${IMG("pose-hand-fan")}" alt="${esc(t("p_business"))}" loading="lazy"></div>
        <div class="cards-side">
          <div class="paper-grid">
            ${CARD_MATERIALS.map(m => `<div class="paper"><img class="pc" src="${IMG("paper-" + m.id)}" alt=""><span><b>${t("cm_" + m.id)}</b><small>${t("cm_" + m.id + "_d")}</small></span></div>`).join("")}
          </div>
          <div class="cards-hero" style="min-height:220px"><img src="${IMG("pose-loyalty-wood")}" alt="${esc(t("p_loyalty"))}" loading="lazy"></div>
          <div class="cards-ctas">
            <a class="card-cta bg-sky" href="#/p/business"><span>${t("p_business")}<small>${t("from")} ${fromPrice("business")}</small></span>${arrow}</a>
            <a class="card-cta bg-peach" href="#/p/loyalty"><span>${t("p_loyalty")}<small>${t("from")} ${fromPrice("loyalty")}</small></span>${arrow}</a>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="shell"><div class="qty-band"><h2>${t("qty_title")}</h2><p>${t("qty_sub")}</p><div class="qty-steps">${bars}</div></div></div>
  </section>

  <section class="section tight" id="sample">
    <div class="shell sample">
      <div class="img"><img src="${IMG("sample-envelope")}" alt="" loading="lazy"></div>
      <div class="txt">
        <span class="eyebrow">${t("sample_eyebrow")}</span>
        <h2>${t("sample_t")}</h2>
        <p>${t("sample_d")}</p>
        <div class="seg" role="radiogroup">
          <button type="button" class="${sampleDesign === "ours" ? "on" : ""}" data-act="sample-design" data-val="ours">${t("sample_ours")}</button>
          <button type="button" class="${sampleDesign === "mine" ? "on" : ""}" data-act="sample-design" data-val="mine">${t("sample_mine")}</button>
        </div>
        <div class="price" id="samplePrice">${fmt(PRICING.samplePack + (sampleDesign === "mine" ? PRICING.sampleCustom : 0))}</div>
        <button class="btn primary" data-act="add-sample" type="button">${t("sample_cta")}</button>
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="shell">
      <div class="sec-head"><div><h2>${t("uses_title")}</h2></div></div>
      <div class="uses">
        <a class="use" href="#/p/logo"><img src="${IMG("pose-loyalty-counter")}" alt="" loading="lazy"><div class="b"><h3>${t("use_biz_t")}</h3><p>${t("use_biz_d")}</p></div></a>
        <a class="use" href="#/p/logo?shape=circle"><img src="${IMG("round-sizes")}" alt="" loading="lazy"><div class="b"><h3>${t("use_events_t")}</h3><p>${t("use_events_d")}</p></div></a>
        <a class="use" href="#/p/diecut"><img src="${IMG("pouch")}" alt="" loading="lazy"><div class="b"><h3>${t("use_creators_t")}</h3><p>${t("use_creators_d")}</p></div></a>
      </div>
    </div>
  </section>

  <section class="section" id="how">
    <div class="shell">
      <div class="sec-head"><div><h2>${t("how_title")}</h2></div></div>
      <div class="steps">${[1, 2, 3, 4].map(i => `<div class="step"><div class="n">0${i}</div><h3>${t("step" + i)}</h3><p>${t("step" + i + "_d")}</p></div>`).join("")}</div>
      <div class="workshop"><img src="${IMG("cutter")}" alt="" loading="lazy"><div class="txt"><h3>${t("workshop_t")}</h3><p>${t("workshop_d")}</p></div></div>
    </div>
  </section>

  <section class="section" id="faq">
    <div class="shell faq-wrap">
      <div>
        <h2 class="faq-h">${t("faq_title")}</h2>
        <p class="muted">${t("faq_sub")}</p>
        <div class="help-card"><h3>${t("faq_help_t")}</h3><p>${t("faq_help_d")}</p><a class="btn wa sm" href="${waLink("")}" target="_blank" rel="noopener">${t("faq_help_cta")}</a></div>
      </div>
      <div class="faq">${[1, 2, 3, 4, 5, 6].map(i => `<details ${i === 1 ? "open" : ""}><summary>${t("faq" + i + "_q")}</summary><p>${t("faq" + i + "_a")}</p></details>`).join("")}</div>
    </div>
  </section>`;
}

/* ============================================================
   LIBRARY PAGE
   ============================================================ */
function libCard(i) {
  const f = i.formats || [];
  return `<div class="lib-item">
    <a class="img ${f.includes("sheet") ? "is-sheet" : ""}" href="${f.includes("sheet") ? `#/p/sheet?item=${encodeURIComponent(i.id)}` : `#/p/diecut?items=${encodeURIComponent(i.id)}`}"><img src="${src(i.img)}" alt="${esc(i.name)}" loading="lazy"></a>
    <div class="b">
      <h3>${esc(i.name)}</h3>
      <small>${esc(catName(i.cat))} · ${f.map(x => t("fmt_" + x)).join(" / ")}</small>
      <div class="lib-acts">
        ${f.includes("sheet") ? `<a class="btn primary sm" href="#/p/sheet?item=${encodeURIComponent(i.id)}">${t("order_sheet")}</a>` : ""}
        ${f.includes("diecut") ? `<a class="btn ${f.includes("sheet") ? "ghost" : "primary"} sm" href="#/p/diecut?items=${encodeURIComponent(i.id)}">${t("order_diecut")}</a>` : ""}
      </div>
    </div>
  </div>`;
}
function libGridHTML() {
  const list = libFilter(libView);
  if (!list.length) return `<p class="empty">${t("no_results")}</p>`;
  return `<div class="lib-grid">${list.slice(0, libView.limit).map(libCard).join("")}</div>
    ${list.length > libView.limit ? `<div class="more"><button class="btn ghost" type="button" data-act="lib-more">${t("show_more")} (${list.length - libView.limit})</button></div>` : ""}`;
}
function viewLibrary(params) {
  if (params.cat && LIB.categories.some(c => c.id === params.cat)) libView.cat = params.cat;
  else if (!params.cat) libView.cat = "all";
  const count = id => LIB.items.filter(i => id === "all" || i.cat === id).length;
  return `
  <section class="pp">
    <div class="shell">
      <div class="crumbs"><a href="#/">${t("nav_home")}</a><span class="sep">/</span><span>${t("nav_library")}</span></div>
      <div class="lib-hero">
        <div><h1>${t("lib_page_t")}</h1><p>${t("lib_page_d")}</p></div>
        <div class="lib-hero-acts"><a class="btn lime" href="#/p/logo">${t("lib_custom_cta")} ${arrow}</a></div>
      </div>
      <div class="lib-tools">
        <input id="libSearch" type="search" placeholder="${t("search_ph")}" value="${esc(libView.q)}" autocomplete="off">
        <div class="seg">
          ${["all", "sheet", "diecut"].map(x => `<button type="button" class="${libView.type === x ? "on" : ""}" data-act="lib-type" data-val="${x}">${x === "all" ? t("type_all") : t("fmt_" + x)}</button>`).join("")}
        </div>
      </div>
      <div class="chips">
        ${["all", ...LIB.categories.map(c => c.id)].map(id => `<button type="button" class="chip-btn ${libView.cat === id ? "active" : ""}" data-act="lib-cat" data-val="${esc(id)}">${id === "all" ? t("cat_all") : esc(catName(id))} <span>${count(id)}</span></button>`).join("")}
      </div>
      <div id="libGrid">${libGridHTML()}</div>
    </div>
  </section>`;
}

/* ============================================================
   CONFIGURATOR
   ============================================================ */
function optBlock(n, titleKey, value, body, helpKey) {
  return `<div class="opt-block"><div class="opt-title"><span class="num">${n}</span><span class="ttl">${t(titleKey)}</span><span class="val">${esc(value || "")}</span>
    ${helpKey ? `<button class="help-btn" type="button" data-act="help" aria-label="${t("help")}" title="${t("help")}">?</button>` : ""}</div>
    ${helpKey ? `<p class="opt-help">${t(helpKey)}</p>` : ""}${body}</div>`;
}
function qtyTable(p, c) {
  const rows = QTYS.map(q => {
    const s = savingPct(p, c, q);
    return `<button class="qrow ${Number(c.qty) === q ? "active" : ""}" type="button" data-set="qty" data-val="${q}">
      <span class="radio"></span>
      <span><b>${num(q)}</b> ${unitWord(p)} <span class="unit">· ${fmt(unitPrice(p, c, q))} ${t("per_unit")}</span></span>
      <span class="sv">${s > 0 ? `${t("save")} ${s}%` : ""}</span>
      <span class="tot">${fmt(totalPrice(p, c, q))}</span>
    </button>`;
  }).join("");
  const custom = !QTYS.includes(Number(c.qty));
  return `<div class="qty-table">${rows}</div>
    <div class="custom-q"><input id="customQty" type="number" min="10" max="100000" inputmode="numeric" placeholder="${t("qty_custom")}" value="${custom ? c.qty : ""}">
    <button class="btn ${custom ? "lime" : "ghost"} sm" type="button" data-act="custom-qty">${t("apply")}</button></div>`;
}
function uploadBox(c, labelKey = "upload") {
  return `<label class="upl ${c.fileName ? "has" : ""}">
      <span class="icon">${c.fileName ? "✓" : "↑"}</span>
      <span><b>${c.fileName ? esc(c.fileName) : t(labelKey)}</b><small>${c.fileName ? t("upload_has") : t("upload_hint")}</small></span>
      <input type="file" id="fileInput" accept="image/*,.pdf,.ai,.psd,.eps,.svg">
    </label>
    <p class="file-tip">${t("h_file")}</p>
    <div class="field" style="margin-top:10px"><label for="notesInput">${t("notes")}</label><textarea id="notesInput" rows="2" placeholder="${t("notes_ph")}">${esc(c.notes)}</textarea></div>`;
}
function materialOpts(c) {
  const m = matOf(c), extra = Math.round((m.mult - 1) * 100);
  return `<div class="swatches">${STICKER_MATERIALS.map(x => `
      <button class="sw ${c.mat === x.id ? "active" : ""}" type="button" data-set="mat" data-val="${x.id}" title="${esc(t("m_" + x.id))}" aria-label="${esc(t("m_" + x.id))}">
        <img src="${IMG("mat-" + x.id)}" alt="">${x.badge === "b_cheapest" ? `<span class="sw-tag">${t("b_cheapest")}</span>` : ""}</button>`).join("")}</div>
    <div class="mat-info"><b>${t("m_" + m.id)}</b>${m.badge ? ` <span class="badge ${m.badge === "b_special" ? "dark" : ""}">${t(m.badge)}</span>` : ""}
      ${extra > 0 ? `<span class="mat-extra">+${extra}%</span>` : ""}<p>${t("m_" + m.id + "_d")}</p></div>`;
}
function srcToggle(c) {
  return `<div class="opts c2">
      <button class="opt row ${c.src === "library" ? "active" : ""}" type="button" data-set="src" data-val="library"><span class="emo">📚</span><span class="t">${t("src_library")}<small>${t("src_library_s")}</small></span></button>
      <button class="opt row ${c.src === "custom" ? "active" : ""}" type="button" data-set="src" data-val="custom"><span class="emo">🎨</span><span class="t">${t("src_custom")}<small>${t("src_custom_s")}</small></span></button>
    </div>`;
}
/* library picker (single for sheets, multi for die-cut) */
function pickGridHTML(mode) {
  const list = libFilter({ cat: pick.cat, type: mode, q: pick.q });
  if (!list.length) return `<p class="empty">${t("no_results")}</p>`;
  const sel = id => mode === "sheet" ? cfg.item === id : cfg.items.includes(id);
  return `<div class="pgrid ${mode}">${list.slice(0, pick.limit).map(i => `
    <button type="button" class="pitem ${sel(i.id) ? "on" : ""}" data-pick="${esc(i.id)}" title="${esc(i.name)}">
      <span class="pimg"><img src="${src(i.img)}" alt="" loading="lazy"></span><span class="pname">${esc(i.name)}</span>
    </button>`).join("")}</div>
    ${list.length > pick.limit ? `<div class="more"><button class="btn ghost sm" type="button" data-act="pick-more">${t("show_more")} (${list.length - pick.limit})</button></div>` : ""}`;
}
function picker(mode) {
  const cats = LIB.categories.filter(c => LIB.items.some(i => i.cat === c.id && i.formats.includes(mode)));
  let tray = "";
  if (mode === "diecut") {
    tray = cfg.items.length
      ? `<div class="tray"><div class="tray-head"><b>${cfg.items.length} ${t("picked")}</b><button type="button" class="link" data-act="pick-clear">${t("clear")}</button></div>
         <div class="tray-row">${cfg.items.map(id => { const i = libItem(id); return i ? `<button type="button" class="tchip" data-pick="${esc(id)}" title="${esc(i.name)}"><img src="${src(i.img)}" alt=""><span>×</span></button>` : ""; }).join("")}</div>
         <p class="muted small">${t("mix_note")}</p></div>`
      : `<p class="pick-none">${t("pick_none")}</p>`;
  }
  return `<div class="picker">
    ${tray}
    <div class="pick-tools">
      <input id="pickSearch" type="search" placeholder="${t("search_ph")}" value="${esc(pick.q)}" autocomplete="off">
    </div>
    <div class="chips sm">${["all", ...cats.map(c => c.id)].map(id => `<button type="button" class="chip-btn ${pick.cat === id ? "active" : ""}" data-act="pick-cat" data-val="${esc(id)}">${id === "all" ? t("cat_all") : esc(catName(id))}</button>`).join("")}</div>
    <div id="pickGrid">${pickGridHTML(mode)}</div>
  </div>`;
}

function sheetRows(c) {
  return `<div class="optlist">${SHEET_SIZES.map(s => `
      <button class="orow ${c.sheet === s.id ? "active" : ""}" type="button" data-set="sheet" data-val="${s.id}">
        <span class="paper-ico" style="width:${s.w * 1.25}px;height:${s.h * 1.25}px"></span><b>${t("ss_" + s.id)}</b><small>${t("ss_" + s.id + "_d")}</small><span class="dim">${s.w} × ${s.h} ${t("cm")}</span></button>`).join("")}</div>`;
}
/* how many stickers fit on one A5 sheet (rough, for the info line) */
function perSheet(c) {
  const w = c.shape === "circle" ? c.d : Math.max(1, c.w), h = c.shape === "circle" ? c.d : Math.max(1, c.h), g = 0.5;
  return Math.max(1, Math.floor((15 - 1) / (w + g))) * Math.max(1, Math.floor((21 - 1) / (h + g)));
}
function logoConfigurator(c) {
  let n = 0, html = "";
  html += optBlock(++n, "st_shape", t("shape_" + c.shape), `<div class="opts c2">
      <button class="opt ${c.shape === "circle" ? "active" : ""}" type="button" data-set="shape" data-val="circle"><span class="shape-ico c"></span>${t("shape_circle")}<small>${t("shape_circle_s")}</small></button>
      <button class="opt ${c.shape === "custom" ? "active" : ""}" type="button" data-set="shape" data-val="custom"><span class="shape-ico s"></span>${t("shape_custom")}<small>${t("shape_custom_s")}</small></button>
    </div>`, "h_shape");
  html += optBlock(++n, "st_size", c.shape === "circle" ? `Ø ${c.d} ${t("cm")}` : `${c.w} × ${c.h} ${t("cm")}`, c.shape === "circle"
    ? `<div class="opts c5">${CIRCLE_SIZES.map(d => `<button class="opt ${c.d === d ? "active" : ""}" type="button" data-set="d" data-val="${d}"><span class="size-c"><span class="dot" style="width:${12 + d * 5}px;height:${12 + d * 5}px"></span></span>${d} ${t("cm")}</button>`).join("")}</div>`
    : `<div class="dims">
        <div class="field"><label for="wInput">${t("width")}</label><input id="wInput" type="number" min="1" max="30" step="0.5" value="${c.w}"></div>
        <span class="x">×</span>
        <div class="field"><label for="hInput">${t("height")}</label><input id="hInput" type="number" min="1" max="30" step="0.5" value="${c.h}"></div>
      </div>`, c.shape === "circle" ? "h_size_logo" : "h_shape");
  html += `<p class="per-sheet">${t("per_sheet").replace("{n}", perSheet(c))}</p>`;
  html += optBlock(++n, "st_logo_design", c.fileName, uploadBox(c, "upload"), "h_file");
  html += optBlock(++n, "st_material", t("m_" + c.mat), materialOpts(c), "h_material");
  html += optBlock(++n, "st_qty", `${num(c.qty)} ${unitWord("logo")}`, qtyTable("logo", c), "h_qty");
  return html;
}
function sheetConfigurator(c) {
  let n = 0, html = "";
  const it = libItem(c.item);
  html += optBlock(++n, "st_design", c.src === "library" ? (it ? it.name : "") : c.fileName, srcToggle(c) + `<div class="sub">${c.src === "library" ? picker("sheet") : uploadBox(c)}</div>`, "h_design");
  html += optBlock(++n, "st_sheet_size", `${t("ss_" + c.sheet)}`, sheetRows(c), "h_sheet_size");
  html += optBlock(++n, "st_material", t("m_" + c.mat), materialOpts(c), "h_material");
  html += optBlock(++n, "st_qty", `${num(c.qty)} ${unitWord("sheet")}`, qtyTable("sheet", c), "h_qty");
  return html;
}
function diecutConfigurator(c) {
  let n = 0, html = "";
  html += optBlock(++n, "st_design", c.src === "library" ? `${c.items.length} ${t("picked")}` : c.fileName, srcToggle(c) + `<div class="sub">${c.src === "library" ? picker("diecut") : uploadBox(c)}</div>`, "h_design");
  html += optBlock(++n, "st_stk_size", `${c.ssize} ${t("cm")}`, `<div class="opts c6">${DIECUT_SIZES.map(d => `
      <button class="opt ${c.ssize === d ? "active" : ""}" type="button" data-set="ssize" data-val="${d}"><span class="size-c"><span class="dot sq" style="width:${10 + d * 4}px;height:${10 + d * 4}px"></span></span>${d} ${t("cm")}</button>`).join("")}</div>`, "h_stk_size");
  html += optBlock(++n, "st_bag", `${c.bag} ${t("stickers_per_bag")}`, `<div class="opts c3">${[5, 10, 20].map(b => `
      <button class="opt ${c.bag === b ? "active" : ""}" type="button" data-set="bag" data-val="${b}"><b class="big-n">${b}</b><small>${t("stickers_per_bag")}</small></button>`).join("")}</div>`, "h_bag");
  html += optBlock(++n, "st_header", t("hd_" + c.header), `<div class="opts c3">
      ${["raven", "mine", "none"].map(h => `<button class="opt ${c.header === h ? "active" : ""}" type="button" data-set="header" data-val="${h}">
        <span class="hd-ico hd-${h}">${h === "raven" ? "<i>R</i>" : h === "mine" ? "<i>★</i>" : ""}</span>${t("hd_" + h)}<small>${t("hd_" + h + "_s")}</small></button>`).join("")}
    </div>${c.header === "mine" ? `<div class="sub"><label class="upl ${c.headerName ? "has" : ""}">
      <span class="icon">${c.headerName ? "✓" : "↑"}</span>
      <span><b>${c.headerName ? esc(c.headerName) : t("upload_header")}</b><small>${c.headerName ? t("upload_has") : t("upload_header_s")}</small></span>
      <input type="file" id="headerInput" accept="image/*,.pdf,.ai,.svg"></label></div>` : ""}`, "h_header");
  html += optBlock(++n, "st_material", t("m_" + c.mat), materialOpts(c), "h_material");
  html += optBlock(++n, "st_qty", `${num(c.qty)} ${unitWord("diecut")}`, qtyTable("diecut", c), "h_qty");
  return html;
}
function cardConfigurator(p, c) {
  let n = 0, html = "";
  const size = CARD_SIZES.find(s => s.id === c.size);
  html += optBlock(++n, "st_cardsize", `${size.w} × ${size.h} ${t("cm")}`, `<div class="opts c3">${CARD_SIZES.map(s => `
      <button class="opt ${c.size === s.id ? "active" : ""}" type="button" data-set="size" data-val="${s.id}">
        <span class="card-ico" style="width:${s.w * 7}px;height:${s.h * 7}px"></span>${t("cs_" + s.id)}<small>${s.w} × ${s.h} ${t("cm")}</small></button>`).join("")}</div>`, "h_cardsize");
  html += optBlock(++n, "st_material", t("cm_" + c.mat), `<div class="opts c2">${CARD_MATERIALS.map(m => `
      <button class="opt row ${c.mat === m.id ? "active" : ""}" type="button" data-set="mat" data-val="${m.id}">
        ${m.badge ? `<span class="badge tagb">${t(m.badge)}</span>` : ""}
        <img class="paper-thumb" src="${IMG("paper-" + m.id)}" alt="">
        <span class="t">${t("cm_" + m.id)}<small>${t("cm_" + m.id + "_d")}</small></span></button>`).join("")}</div>`, "h_paper");
  html += optBlock(++n, "st_sides", t("sides_" + c.sides), `<div class="opts c2">
      <button class="opt ${c.sides === "one" ? "active" : ""}" type="button" data-set="sides" data-val="one"><span class="card-ico" style="width:52px;height:30px"></span>${t("sides_one")}</button>
      <button class="opt ${c.sides === "two" ? "active" : ""}" type="button" data-set="sides" data-val="two"><span class="two-ico"><span class="card-ico" style="width:46px;height:27px"></span><span class="card-ico" style="width:46px;height:27px"></span></span>${t("sides_two")}</button></div>`, "h_sides");
  html += optBlock(++n, "st_corners", t("corner_" + c.corners), `<div class="opts c2">
      <button class="opt ${c.corners === "square" ? "active" : ""}" type="button" data-set="corners" data-val="square"><span class="corner-ico"></span>${t("corner_square")}</button>
      <button class="opt ${c.corners === "round" ? "active" : ""}" type="button" data-set="corners" data-val="round"><span class="corner-ico r"></span>${t("corner_round")}</button></div>`, "h_corners");
  if (PRODUCTS[p].loyalty) {
    html += optBlock(++n, "st_stamps", String(c.stamps), `<div class="opts c3">${[6, 8, 10].map(s => `
      <button class="opt ${c.stamps === s ? "active" : ""}" type="button" data-set="stamps" data-val="${s}"><b class="big-n">${s}</b></button>`).join("")}</div>`, "h_stamps");
  }
  html += optBlock(++n, "st_design", c.design === "service" ? t("design_service") : (c.fileName || t("design_mine")), `<div class="opts c2">
      <button class="opt row ${c.design === "mine" ? "active" : ""}" type="button" data-set="design" data-val="mine"><span class="emo">🎨</span><span class="t">${t("design_mine")}<small>${t("design_mine_s")}</small></span></button>
      <button class="opt row ${c.design === "service" ? "active" : ""}" type="button" data-set="design" data-val="service"><span class="emo">✏️</span><span class="t">${t("design_service")}<small>${t("design_service_s")}</small></span></button>
    </div><div class="sub">${uploadBox(c)}</div>`, "h_card_design");
  html += optBlock(++n, "st_qty", `${num(c.qty)} ${t("pcs")}`, qtyTable(p, c), "h_qty");
  return html;
}

/* ---------- live preview ---------- */
function stk(c, px, face) {
  let w = px, h = px;
  if (c.shape === "custom") { const r = Math.max(0.2, Math.min(5, c.w / c.h)); if (r >= 1) h = px / r; else w = px * r; }
  return `<div class="stk ${c.shape === "circle" ? "circle" : "rect"} m-${c.mat}-s" style="width:${w}px;height:${h}px">${face}<div class="fx"></div></div>`;
}
const dcut = (c, s, px) => `<div class="dcut m-${c.mat}-s" style="width:${px}px;height:${px}px"><img src="${s}" alt=""><div class="fx" style="-webkit-mask-image:url('${s}');mask-image:url('${s}')"></div></div>`;
const phFace = px => `<div class="face ph" style="font-size:${px / 3.2}px">R</div>`;
function previewStage(p, c) {
  const dark = c.mat === "glow";
  const wrap = (inner, label) => `<div class="stage ${dark ? "dark" : ""}"><div class="stage-in">${inner}</div><span class="stage-hint">${t("preview_hint")}</span><span class="stage-label">${label}</span></div>`;
  if (PRODUCTS[p].kind === "card") {
    const size = CARD_SIZES.find(s => s.id === c.size);
    const W = 320, H = W * size.h / size.w, art = c.fileData, loyal = PRODUCTS[p].loyalty;
    const card = cls => {
      const front = cls === "front";
      let body;
      if (art && front) body = `<div class="art" style="background-image:url('${art}')"></div>`;
      else if (front && loyal) body = `<div class="brandph"><b>LOYALTY</b><small>Your Brand</small></div><div class="stamps" style="grid-template-columns:repeat(${Math.ceil(c.stamps / 2)},1fr)">${"<span></span>".repeat(c.stamps)}</div>`;
      else body = `<div class="brandph"><b>Your Brand</b><small>RavenLab Print</small></div>`;
      return `<div class="biz ${cls} ${c.corners === "round" ? "round" : ""} c-${c.mat}" style="width:${W}px;height:${H}px">${body}</div>`;
    };
    return `<div class="stage"><div class="stage-in" style="position:relative">${c.sides === "two" ? card("back") : ""}${card("front")}</div><span class="stage-hint">${t("preview_hint")}</span><span class="stage-label">${size.w} × ${size.h} cm</span></div>`;
  }
  if (p === "logo") {
    const face = px => c.fileData ? `<div class="face" style="background-image:url('${c.fileData}')"></div>` : phFace(px);
    const W = 260, H = 364, sc = W / 15;                // A5 sheet drawn at 260×364 px
    const sw = (c.shape === "circle" ? c.d : c.w) * sc, sh = (c.shape === "circle" ? c.d : c.h) * sc, g = 0.5 * sc;
    const cols = Math.max(1, Math.floor((W - sc) / (sw + g))), rows = Math.max(1, Math.floor((H - sc) / (sh + g)));
    const n = Math.min(cols * rows, 60), px = Math.max(sw, sh);
    const cell = stk(c, px, face(px)).replace('class="stk', 'class="stk mini');
    return wrap(`<div class="logo-sheet" style="width:${W}px;height:${H}px;grid-template-columns:repeat(${cols},${sw}px);grid-auto-rows:${sh}px;gap:${g}px">${Array.from({ length: n }, () => cell).join("")}</div>`,
      (c.shape === "circle" ? `Ø ${c.d} cm` : `${c.w} × ${c.h} cm`) + ` · ≈${n}/A5`);
  }
  if (p === "sheet") {
    const s = SHEET_SIZES.find(x => x.id === c.sheet), it = libItem(c.item);
    const H = 360, W = H * s.w / s.h;
    let inner;
    if (c.src === "library" && it) inner = `<div class="sheet-prev m-${c.mat}-s" style="width:${W}px;height:${H}px"><img src="${src(it.img)}" alt=""><div class="fx"></div></div>`;
    else if (c.fileData) inner = `<div class="sheet-prev m-${c.mat}-s" style="width:${W}px;height:${H}px"><img src="${c.fileData}" alt=""><div class="fx"></div></div>`;
    else inner = `<div class="sheet" style="grid-template-columns:repeat(2,96px)">${Array.from({ length: 6 }, () => stk(Object.assign({}, c, { shape: "circle" }), 96, phFace(96))).join("")}</div>`;
    return wrap(inner, `${t("ss_" + c.sheet)} · ${s.w} × ${s.h} cm`);
  }
  // diecut in a bag
  let faces;
  if (c.src === "library" && c.items.length) faces = c.items.slice(0, 3).map(id => { const i = libItem(id); return i ? dcut(c, src(i.img), 150) : ""; });
  else if (c.src === "custom" && c.fileData) faces = [0, 1, 2].map(() => dcut(c, c.fileData, 150));
  else faces = [0, 1, 2].map(() => stk(Object.assign({}, c, { shape: "custom", w: 5, h: 5 }), 150, phFace(150)));
  const head = c.header === "none" ? `<div class="bag-head none"></div>`
    : c.header === "mine" ? `<div class="bag-head mine">${c.headerData ? `<img src="${c.headerData}" alt="">` : `<span>YOUR LOGO</span>`}</div>`
    : `<div class="bag-head"><span class="bm">R</span><span>RavenLab</span></div>`;
  return wrap(`<div class="bag">${head}<div class="stack">${faces.reverse().join("")}</div><div class="shine"></div><span class="count">× ${c.bag}</span></div>`, `${c.ssize} cm`);
}

function viewProduct(id) {
  const p = PRODUCTS[id], c = cfg;
  const title = t("p_" + id), lead = t(p.kind === "sticker" ? "p_" + id + "_lead" : "p_" + id + "_d");
  const tot = totalPrice(id, c, c.qty), per = unitPrice(id, c, c.qty);
  const thumbs = p.gallery;
  const main = galleryIdx === 0 ? previewStage(id, c) : `<img src="${IMG(thumbs[galleryIdx - 1])}" alt="${esc(title)}">`;
  const summary = `<div class="summary">
      <div class="sum-top">
        <div><small>${t("total")} · ${num(c.qty)} ${unitWord(id)}</small><div class="big">${fmt(tot)}</div></div>
        <div class="per"><small>${t("unit")}</small>${fmt(per)}</div>
      </div>
      <div class="sum-btns">
        <button class="btn lime" type="button" data-act="add-cart">${t("add_cart")}</button>
        <button class="btn wa" type="button" data-act="order-now">${t("order_wa")}</button>
      </div>
      <div class="sum-note">${t("price_note")}</div>
    </div>`;
  const body = id === "logo" ? logoConfigurator(c) : id === "sheet" ? sheetConfigurator(c) : id === "diecut" ? diecutConfigurator(c) : cardConfigurator(id, c);
  const others = p.kind === "sticker" ? ["sheet", "logo", "diecut"] : ["business", "loyalty"];
  return `
  <section class="pp">
    <div class="shell">
      <div class="crumbs"><a href="#/">${t("nav_home")}</a><span class="sep">/</span>${p.kind === "sticker" ? `<a href="#/s/pick">${t("nav_stickers")}</a><span class="sep">/</span>` : ""}<span>${title}</span></div>
      <div class="type-tabs">${others.map(o => `<a class="${o === id ? "on" : ""}" href="#/p/${o}"><img src="${IMG(PRODUCTS[o].img)}" alt=""><span>${t("p_" + o)}</span></a>`).join("")}</div>
      <div class="pp-grid">
        <div class="gallery">
          <div class="g-wrap">
          <div class="g-main"><div id="gMain">${main}</div>
            <div class="g-nav"><button type="button" data-act="gal-step" data-val="-1" aria-label="Previous">‹</button><button type="button" data-act="gal-step" data-val="1" aria-label="Next">›</button></div>
          </div>
          <div class="g-thumbs">
            <button class="g-thumb pv ${galleryIdx === 0 ? "active" : ""}" type="button" data-act="gal" data-val="0">${t("preview")}</button>
            ${thumbs.map((im, i) => `<button class="g-thumb ${galleryIdx === i + 1 ? "active" : ""}" type="button" data-act="gal" data-val="${i + 1}"><img src="${IMG(im)}" alt=""></button>`).join("")}
          </div>
          </div>
          <div class="sum-desk">${summary}</div>
        </div>
        <div class="cfg">
          <span class="pp-eb">${t(p.kind === "card" ? "eb_card" : "eb_sticker")}</span>
          <h1>${title}</h1>
          <p class="lead">${lead}</p>
          <div class="rating-free"><span class="badge soft">${t("hero_b1")}</span><span class="badge soft">${t("hero_b3")}</span><span class="badge soft">50 – 10,000</span></div>
          <div id="cfgBody">${body}</div>
          <div class="sum-mob">${summary}</div>
          <div class="trust-row"><div><i>✂</i>${t("trust1")}</div><div><i>👁</i>${t("trust2")}</div><div><i>✓</i>${t("trust3")}</div></div>
        </div>
      </div>
    </div>
  </section>
  <div class="mobile-bar"><div><small>${t("total")}</small><b>${fmt(tot)}</b></div><button class="btn lime sm" type="button" data-act="add-cart">${t("add_cart")}</button></div>`;
}

/* ============================================================
   CART + WHATSAPP
   ============================================================ */
function describe(item) {
  const c = item.cfg, rows = [];
  if (item.product === "sample") { rows.push([t("l_sample_design"), c.design === "mine" ? t("sample_mine") : t("sample_ours")]); return rows; }
  const P = PRODUCTS[item.product];
  if (!P) return rows;
  const file = () => rows.push([t("l_file"), c.fileName || t("file_later")]);
  if (item.product === "logo") {
    rows.push([t("l_shape"), t("shape_" + c.shape)]);
    rows.push([t("l_size"), c.shape === "circle" ? `${c.d} ${t("cm")}` : `${c.w} × ${c.h} ${t("cm")}`]);
    file();
    rows.push([t("l_material"), t("m_" + c.mat)]);
  } else if (item.product === "sheet") {
    const s = SHEET_SIZES.find(x => x.id === c.sheet);
    if (c.src === "library") { const it = libItem(c.item); rows.push([t("l_sheet"), `${it ? it.name : c.item} (${t("src_library")})`]); } else file();
    rows.push([t("l_size"), `${t("ss_" + c.sheet)} · ${s.w} × ${s.h} ${t("cm")}`]);
    rows.push([t("l_material"), t("m_" + c.mat)]);
  } else if (item.product === "diecut") {
    if (c.src === "library") {
      const names = c.items.map(id => (libItem(id) || {}).name || id);
      rows.push([t("l_items"), names.slice(0, 8).join("، ") + (names.length > 8 ? ` +${names.length - 8}` : "")]);
    } else file();
    rows.push([t("l_size"), `${c.ssize} ${t("cm")}`]);
    rows.push([t("l_bag"), `${c.bag} ${t("stickers_per_bag")}`]);
    rows.push([t("l_header"), t("hd_" + (c.header || "raven")) + (c.header === "mine" ? ` (${c.headerName || t("file_later")})` : "")]);
    rows.push([t("l_material"), t("m_" + c.mat)]);
  } else {
    const s = CARD_SIZES.find(x => x.id === c.size);
    rows.push([t("l_size"), `${s.w} × ${s.h} ${t("cm")}`]);
    rows.push([t("l_material"), t("cm_" + c.mat)]);
    rows.push([t("l_sides"), t("sides_" + c.sides)]);
    rows.push([t("l_corners"), t("corner_" + c.corners)]);
    if (P.loyalty) rows.push([t("l_stamps"), String(c.stamps)]);
    rows.push([t("l_design"), c.design === "service" ? t("design_service") : t("design_mine")]);
    if (c.design === "mine") file();
  }
  if (c.notes) rows.push([t("l_notes"), c.notes]);
  return rows;
}
const itemName = it => it.product === "sample" ? t("sample_name") : (PRODUCTS[it.product] ? t("p_" + it.product) : it.product);
function itemImg(it) {
  if (it.product === "sample") return IMG("sample-envelope");
  if (it.product === "sheet" && it.cfg.src === "library") { const i = libItem(it.cfg.item); if (i) return src(i.img); }
  if (it.product === "diecut" && it.cfg.src === "library" && it.cfg.items[0]) { const i = libItem(it.cfg.items[0]); if (i) return src(i.img); }
  return PRODUCTS[it.product] ? IMG(PRODUCTS[it.product].img) : IMG("pouch");
}
function itemText(it, i) {
  const lines = [`${i !== undefined ? `${i + 1}) ` : ""}*${itemName(it)}*`];
  describe(it).forEach(([k, v]) => lines.push(`• ${k}: ${v}`));
  const uw = it.product === "sheet" ? t("u_sheet") : t("pcs");
  lines.push(`• ${t("l_qty")}: ${num(it.qty)} ${uw}`);
  if (it.product !== "sample") lines.push(`• ${t("l_unit")}: ${fmt(it.price / it.qty)}`);
  lines.push(`• ${t("l_total")}: ${fmt(it.price)}`);
  return lines.join("\n");
}
function needsFiles(items) {
  return items.some(it => {
    const c = it.cfg || {};
    if (it.product === "sample") return c.design === "mine";
    if (it.product === "logo") return true;
    if (it.product === "diecut" && c.header === "mine") return true;
    if (it.product === "sheet" || it.product === "diecut") return c.src === "custom";
    return c.design === "mine";
  });
}
function snapshot() {
  const copy = JSON.parse(JSON.stringify(Object.assign({}, cfg, { fileData: "", headerData: "" })));
  return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), product: cfgProduct, cfg: copy, qty: Number(cfg.qty), price: totalPrice(cfgProduct, cfg, Number(cfg.qty)) };
}
function saveCart() { store.set("rl_cart", cart); renderCart(); }
function renderCart() {
  cart = cart.filter(it => it.product === "sample" || PRODUCTS[it.product]);   // drop items from older site versions
  $("#cartCount").textContent = cart.length;
  const box = $("#cartItems");
  box.innerHTML = !cart.length
    ? `<div class="cart-empty"><div class="big">🛒</div><p>${t("cart_empty")}</p><a class="btn primary sm" href="#/s/pick" data-act="close-cart">${t("cart_shop")}</a></div>`
    : cart.map(it => `
      <div class="c-item">
        <img src="${itemImg(it)}" alt="">
        <div><h4>${esc(itemName(it))}</h4>
          <p>${describe(it).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(" · ")}</p>
          <p>${num(it.qty)} ${it.product === "sheet" ? t("u_sheet") : t("pcs")}</p>
          <div class="pr">${fmt(it.price)}</div></div>
        <button class="rm" type="button" data-act="rm" data-val="${it.id}" aria-label="Remove">×</button>
      </div>`).join("");
  $("#cartTotal").textContent = fmt(cart.reduce((s, i) => s + Number(i.price || 0), 0));
  $("#sendCart").disabled = !cart.length;
  $("#sendCart").style.opacity = cart.length ? 1 : .5;
  $("#ravenOrder").disabled = !cart.length; $("#ravenOrder").style.opacity = cart.length ? 1 : .5;
}
function openCart() { $("#cartDrawer").classList.add("open"); $("#backdrop").classList.add("open"); $("#cartDrawer").setAttribute("aria-hidden", "false"); }
function closeCart() { $("#cartDrawer").classList.remove("open"); $("#mobileMenu").classList.remove("open"); $("#backdrop").classList.remove("open"); $("#cartDrawer").setAttribute("aria-hidden", "true"); }
function openMenu() { $("#mobileMenu").classList.add("open"); $("#backdrop").classList.add("open"); }
function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("show"), 2400); }
function sendWhatsApp(items) {
  if (!items.length) return;
  const total = items.reduce((s, i) => s + i.price, 0);
  const parts = [t("wa_intro"), "", items.map((it, i) => itemText(it, items.length > 1 ? i : undefined)).join("\n\n")];
  if (items.length > 1) parts.push("", `*${t("cart_total")}: ${fmt(total)}*`);
  if (needsFiles(items)) parts.push("", t("wa_file_note"));
  parts.push("", `_${t("price_note")}_`);
  window.open(waLink(parts.join("\n")), "_blank", "noopener");
}

/* ---------- Theme ---------- */
let theme = store.get("rl_theme", null);
const isDark = () => theme ? theme === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches);
function applyTheme() {
  const dark = isDark();
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const b = $("#themeBtn");
  if (b) { const l = t(dark ? "theme_light" : "theme_dark"); b.setAttribute("aria-label", l); b.title = l; b.classList.toggle("is-dark", dark); }
}

/* ============================================================
   ROUTER + RENDER
   ============================================================ */
function parseHash() {
  const raw = (location.hash || "#/").slice(1);
  const [path, qs] = raw.split("?");
  return { path: path || "/", params: Object.fromEntries(new URLSearchParams(qs || "")) };
}
function render(scrollTop = true) {
  const { path, params } = parseHash();
  const app = $("#app");
  document.body.classList.remove("has-bar", "is-admin");
  if (typeof Space !== "undefined") Space.stop();
  // links from the previous version of the site
  if (path === "/p/stickers") {
    const to = params.format === "sheet" ? "sheet" : (params.format === "pack" || params.format === "diecut") ? "diecut" : "logo";
    location.replace(`#/p/${to}`); return;
  }
  if (path.startsWith("/p/")) {
    const id = path.slice(3);
    if (!PRODUCTS[id]) { location.replace("#/"); return; }
    if (cfgProduct !== id || scrollTop) { cfgProduct = id; cfg = defaultCfg(id, params); galleryIdx = 0; pick = { cat: "all", q: "", limit: 18 }; }
    app.innerHTML = viewProduct(id);
    document.body.classList.add("has-bar");
    document.title = `${t("p_" + id)} — RavenLab Print`;
  } else if (path.startsWith("/library")) {
    cfgProduct = null;
    app.innerHTML = viewLibrary(params);
    document.title = `${t("lib_page_t")} — RavenLab Print`;
  } else if (path.startsWith("/admin")) {
    cfgProduct = null;
    document.body.classList.add("is-admin");
    document.title = "Admin — RavenLab Print";
    if (typeof Admin !== "undefined") Admin.render(app); else app.innerHTML = "";
  } else {
    cfgProduct = null;
    app.innerHTML = viewHome();
    document.title = "RavenLab Print";
    if (typeof Space !== "undefined") Space.start();
    const sec = path.startsWith("/s/") ? path.slice(3) : null;
    if (sec && scrollTop) { requestAnimationFrame(() => { const el = document.getElementById(sec); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); }); renderDraftBanner(); return; }
  }
  renderDraftBanner();
  if (scrollTop) window.scrollTo(0, 0);
}
function refreshProduct() { const y = window.scrollY; $("#app").innerHTML = viewProduct(cfgProduct); window.scrollTo(0, y); }
function refreshPicker() {
  const g = $("#pickGrid"); if (!g) return;
  g.innerHTML = pickGridHTML(cfgProduct === "sheet" ? "sheet" : "diecut");
}
function renderDraftBanner() {
  let b = $("#draftBanner");
  const show = DRAFT && !location.hash.startsWith("#/admin");
  if (!show) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement("a"); b.id = "draftBanner"; b.className = "draft-banner"; document.body.appendChild(b); }
  b.href = "#/admin"; b.textContent = `● ${t("draft_banner")} · ${t("draft_open")}`;
}
function applyStatic() {
  document.documentElement.lang = lang === "ku" ? "ckb" : lang;
  document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll(".lang-btn").forEach(b => b.classList.toggle("active", b.dataset.lang === lang));
  renderMega(); renderCart(); applyTheme();
  if (typeof Assistant !== "undefined") Assistant.refresh();
}
function setLang(l) {
  lang = T[l] ? l : "ar"; store.set("rl_lang", lang);
  applyStatic();
  if (cfgProduct) refreshProduct(); else render(false);
}

/* ============================================================
   EVENTS
   ============================================================ */
const NUMERIC = ["d", "bag", "qty", "stamps", "ssize"];
document.addEventListener("click", e => {
  const langBtn = e.target.closest(".lang-btn");
  if (langBtn) { setLang(langBtn.dataset.lang); return; }
  if (e.target.closest(".is-admin #app")) return;   // admin handles its own clicks

  const pk = e.target.closest("[data-pick]");
  if (pk && cfg) {
    const id = pk.dataset.pick;
    if (cfgProduct === "sheet") cfg.item = id;
    else { const i = cfg.items.indexOf(id); if (i >= 0) cfg.items.splice(i, 1); else cfg.items.push(id); }
    galleryIdx = 0; refreshProduct(); return;
  }
  const set = e.target.closest("[data-set]");
  if (set && cfg) {
    const k = set.dataset.set; let v = set.dataset.val;
    if (NUMERIC.includes(k)) v = Number(v);
    cfg[k] = v;
    if (k !== "qty") galleryIdx = 0;
    refreshProduct(); return;
  }
  const act = e.target.closest("[data-act]");
  if (!act) { if (e.target.closest("#mobileMenu a")) closeCart(); return; }
  const a = act.dataset.act, v = act.dataset.val;
  if (a === "gal") {
    galleryIdx = Number(v);
    $("#gMain").innerHTML = galleryIdx === 0 ? previewStage(cfgProduct, cfg) : `<img src="${IMG(PRODUCTS[cfgProduct].gallery[galleryIdx - 1])}" alt="">`;
    document.querySelectorAll(".g-thumb").forEach((b, i) => b.classList.toggle("active", i === galleryIdx));
  }
  else if (a === "gal-step") {
    const n = PRODUCTS[cfgProduct].gallery.length + 1;
    const b = document.querySelectorAll(".g-thumb")[(galleryIdx + Number(v) + n) % n];
    if (b) b.click();
  }
  else if (a === "help") act.closest(".opt-block").classList.toggle("show-help");
  else if (a === "custom-qty") { const q = Math.round(Number($("#customQty").value)); if (q >= 10) { cfg.qty = Math.min(100000, q); refreshProduct(); } }
  else if (a === "add-cart") { cart.push(snapshot()); saveCart(); toast(t("added")); openCart(); }
  else if (a === "order-now") sendWhatsApp([snapshot()]);
  else if (a === "pick-cat") { pick.cat = v; pick.limit = 18; refreshProduct(); }
  else if (a === "pick-more") { pick.limit += 18; refreshPicker(); }
  else if (a === "pick-clear") { cfg.items = []; refreshProduct(); }
  else if (a === "lib-cat") { libView.cat = v; libView.limit = 24; document.querySelectorAll(".chips .chip-btn").forEach(b => b.classList.toggle("active", b.dataset.val === v)); $("#libGrid").innerHTML = libGridHTML(); }
  else if (a === "lib-type") { libView.type = v; libView.limit = 24; act.parentElement.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === act)); $("#libGrid").innerHTML = libGridHTML(); }
  else if (a === "lib-more") { libView.limit += 24; $("#libGrid").innerHTML = libGridHTML(); }
  else if (a === "sample-design") {
    sampleDesign = v; act.parentElement.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === act));
    $("#samplePrice").textContent = fmt(PRICING.samplePack + (v === "mine" ? PRICING.sampleCustom : 0));
  }
  else if (a === "add-sample") {
    cart.push({ id: "s" + Date.now().toString(36), product: "sample", cfg: { design: sampleDesign }, qty: 1, price: PRICING.samplePack + (sampleDesign === "mine" ? PRICING.sampleCustom : 0) });
    saveCart(); toast(t("added")); openCart();
  }
  else if (a === "rm") { cart = cart.filter(i => i.id !== v); saveCart(); }
  else if (a === "close-cart" || a === "close-menu") closeCart();
});
document.addEventListener("input", e => {
  if (e.target.id === "pickSearch") { pick.q = e.target.value; pick.limit = 18; refreshPicker(); }
  else if (e.target.id === "libSearch") { libView.q = e.target.value; libView.limit = 24; $("#libGrid").innerHTML = libGridHTML(); }
  else if (e.target.id === "notesInput" && cfg) cfg.notes = e.target.value.slice(0, 300);
});
document.addEventListener("change", e => {
  if (!cfg || e.target.closest(".is-admin #app")) return;
  if (e.target.id === "wInput" || e.target.id === "hInput") {
    cfg[e.target.id === "wInput" ? "w" : "h"] = Math.min(30, Math.max(1, Number(e.target.value) || 5));
    galleryIdx = 0; refreshProduct();
  } else if (e.target.id === "headerInput") {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    cfg.headerName = f.name; cfg.headerData = "";
    if (f.type.startsWith("image/") && f.size < 15 * 1024 * 1024) {
      const r = new FileReader();
      r.onload = () => { cfg.headerData = r.result; galleryIdx = 0; refreshProduct(); };
      r.readAsDataURL(f);
    } else refreshProduct();
  } else if (e.target.id === "fileInput") {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    cfg.fileName = f.name; cfg.fileData = "";
    if (f.type.startsWith("image/") && f.size < 15 * 1024 * 1024) {
      const r = new FileReader();
      r.onload = () => { cfg.fileData = r.result; galleryIdx = 0; refreshProduct(); };
      r.readAsDataURL(f);
    } else refreshProduct();
  }
});
document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeCart();
  if (e.key === "Enter" && e.target.id === "customQty") { e.preventDefault(); const b = $('[data-act="custom-qty"]'); if (b) b.click(); }
});

$("#cartBtn").addEventListener("click", openCart);
$("#themeBtn").addEventListener("click", () => { theme = isDark() ? "light" : "dark"; store.set("rl_theme", theme); applyTheme(); });
if (window.matchMedia) { const mq = matchMedia("(prefers-color-scheme: dark)"); if (mq.addEventListener) mq.addEventListener("change", () => { if (!theme) applyTheme(); }); }
$("#backdrop").addEventListener("click", closeCart);
$("#burgerBtn").addEventListener("click", openMenu);
$("#sendCart").addEventListener("click", () => sendWhatsApp(cart));
$("#ravenOrder").addEventListener("click", () => { if (!cart.length) return; closeCart(); if (typeof Assistant !== "undefined") Assistant.startFromCart(); });
$("#footerWa").href = waLink("");
$("#year").textContent = new Date().getFullYear();
window.addEventListener("hashchange", () => { closeCart(); render(true); });

applyStatic();
loadLibrary().then(() => { applyStatic(); render(true); });
