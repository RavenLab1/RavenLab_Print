/* RavenLab Print — storefront core
   Static site (GitHub Pages). Files load in this order:
   data/library-fallback.js → data/pricing-fallback.js → i18n.js → app.js → space.js → admin.js → assistant.js
   Hash routes:
   #/                 home            #/s/<section>   home, scrolled to a section
   #/p/<product>?...  configurator    (sheet | logo | diecut | business | loyalty)
   #/library?cat=..   sticker library #/admin         admin panel (passcode)

   PRICES come from data/pricing.json (edited from the admin panel → Prices).
   Every price is read straight from the price tables; nothing is estimated.
   A combination without a price shows "Request a quote" instead.
*/
const WHATSAPP = "9647773685433";
const IMG = n => `assets/${n}.webp`;
const ADMIN_HASH = "12a2785ab60a0987d91759edd6c2d3f99e87a9df714743274d049bef118638f4";   // SHA-256 of 12345789 (data/config.json overrides)

const PRODUCTS = {
  sheet:    { kind: "sticker", img: "random-stickers", gallery: ["random-stickers", "sheet-pop", "sheet-vibes", "sheet-coder", "stickers-gray-pole-street"] },
  logo:     { kind: "sticker", img: "logo-hand-circle", gallery: ["logo-hand-circle", "logo-pile", "logo-hand-badge", "round-sizes", "circular-stickers", "custom-diecut"] },
  diecut:   { kind: "sticker", img: "pouch",           gallery: ["pouch", "logo-hand-heart", "bust-stickers", "stickers-ipad-desk", "coffee-stickers-gray-laptop", "office-sticker-bundles-black", "custom-diecut"] },
  business: { kind: "card", img: "pose-hand-fan",   gallery: ["pose-hand-fan", "biz-front-back", "biz-rounded", "biz-hand", "pose-rounded-stack", "pose-wood-stone", "pose-floating-duo"] },
  loyalty:  { kind: "card", loyalty: true, img: "loyalty-stamped", gallery: ["loyalty-stamped", "loyalty-counter2", "pose-loyalty-counter", "pose-loyalty-wood", "pose-loyalty-cork"] }
};
const PICK_MAIN = ["sheet", "logo", "business"];
const PICK_MORE = ["diecut", "loyalty", "sample"];
const LOGO_SHAPES = ["circle", "square", "rect", "rounded", "logo", "custom"];

/* ============================================================
   STATE + HELPERS
   ============================================================ */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} }
};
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
let pick = { cat: "all", q: "", limit: 18 };
let libView = { cat: "all", type: "all", q: "", limit: 24 };
let LIB = { categories: [], items: [] };
let PRICES = JSON.parse(JSON.stringify(window.FALLBACK_PRICES || {}));
let CONFIG = { adminHash: ADMIN_HASH, orderEndpoint: "" };
let DRAFT = null;   // admin draft: { library, pending, deleted, config, pricing }

const $ = s => document.querySelector(s);
const t = k => (T[lang] && T[lang][k] !== undefined) ? T[lang][k] : (T.en[k] !== undefined ? T.en[k] : k);
const tf = (k, vars) => { let s = t(k); for (const v in vars) s = s.split(`{${v}}`).join(vars[v]); return s; };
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
  return list.map((s, i) => [s, (i * 7919) % 101]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
}
async function loadData() {
  try { const r = await fetch("data/library.json", { cache: "no-cache" }); if (r.ok) { const j = await r.json(); if (j && Array.isArray(j.items)) LIB = j; } } catch {}
  if (!LIB.items.length && window.FALLBACK_LIB) LIB = window.FALLBACK_LIB;
  try { const r = await fetch("data/pricing.json", { cache: "no-cache" }); if (r.ok) { const j = await r.json(); if (j && j.products) PRICES = j; } } catch {}
  try {
    const r = await fetch("data/config.json", { cache: "no-cache" });
    if (r.ok) { const j = await r.json(); if (j && j.adminHash) CONFIG.adminHash = j.adminHash; if (j && j.orderEndpoint) CONFIG.orderEndpoint = j.orderEndpoint; }
  } catch {}
  const d = await IDB.get("draft");
  if (d && (d.library || d.pricing)) {
    DRAFT = d;
    if (d.library) LIB = d.library;
    if (d.pricing) PRICES = d.pricing;
    if (d.config && d.config.adminHash) CONFIG.adminHash = d.config.adminHash;
    if (d.config && d.config.orderEndpoint !== undefined) CONFIG.orderEndpoint = d.config.orderEndpoint;
  }
}

/* ============================================================
   PRICING — table lookups only
   ============================================================ */
const PP = p => (PRICES.products || {})[p] || {};
const POL = () => PRICES.policy || {};
const SMATS = () => PRICES.stickerMaterials || [];
const CMATS = () => PRICES.cardMaterials || [];
const MIMG = (m, d) => /\.\w+$/.test(m.img || "") ? src(m.img) : IMG(m.img || d);
const loc = o => o ? (o[lang] || o.en || o.ar || "") : "";
const matList = p => PRODUCTS[p] && PRODUCTS[p].kind === "card" ? CMATS() : SMATS();
const matObj = (p, id) => matList(p).find(m => m.id === id);
const matName = (p, id, L = lang) => { const m = matObj(p, id); return m ? (m.name[L] || m.name.en || id) : id; };
const sizes = () => Object.keys(PRICES.sizeMult || {}).map(Number).sort((a, b) => a - b);
const roundUp = v => { const r = PRICES.roundTo || 500; return Math.ceil(v / r) * r; };
const cell = (table, mat, qty) => {
  if (!table || !table.prices || !table.prices[mat]) return null;
  const i = (table.qty || []).indexOf(Number(qty));
  if (i < 0) return null;
  const v = table.prices[mat][i];
  return v === null || v === undefined || v === "" || isNaN(Number(v)) ? null : Number(v);
};
/* which price table applies to this configuration */
function tableFor(p, c) {
  const P = PP(p);
  if (p === "diecut") return c.pack === "raven" ? (P.pack || {}).table : P.table;
  if (p === "business" || p === "loyalty") return c.sides === "two" ? P.two : P.one;
  return P.table;
}
const qtyRows = (p, c) => ((tableFor(p, c) || {}).qty || []).slice();
/* materials that have at least one price for this product/configuration */
function matsFor(p, c) {
  const P = PP(p), list = matList(p);
  if (p === "business" || p === "loyalty") {
    const ok = id => [P.one, P.two].some(tb => tb && tb.prices && tb.prices[id] && tb.prices[id].some(v => v !== null && v !== ""));
    return list.filter(m => ok(m.id));
  }
  return list;
}
const designApplies = (p, c) => p === "logo" || PRODUCTS[p].kind === "card" || c.src === "custom";
/* → { total, unit } or { quote: reasonKey, vars } */
function priceOf(p, c, qty = c.qty) {
  const P = PP(p), q = Number(qty);
  const Q = (k, vars = {}) => ({ quote: k, vars });
  let base, mult = 1;
  if (p === "sheet") {
    base = cell(P.table, c.mat, q);
    if (base === null) return Q(qtyRows(p, c).includes(q) ? "q_combo" : "q_qty");
  } else if (p === "diecut") {
    if (c.pack === "white") return Q("q_white");
    if (c.sz === "custom") return Q("q_size");
    if (c.pack === "raven") {
      const pk = P.pack || {};
      if (Number(c.sz) !== Number(pk.size)) return Q("q_pack_size", { s: pk.size });
      if (Number(c.perPack) !== Number(pk.perPack)) return Q("q_pack_count", { n: pk.perPack });
      base = cell(pk.table, c.mat, q);
      if (base === null) return Q(qtyRows(p, c).includes(q) ? "q_pack_mat" : "q_qty");
    } else {
      base = cell(P.table, c.mat, q);
      if (base === null) return Q(qtyRows(p, c).includes(q) ? "q_combo" : "q_qty");
      mult = (PRICES.sizeMult || {})[c.sz];
      if (!mult) return Q("q_size");
    }
  } else if (p === "logo") {
    if (c.sz === "custom") return Q("q_size");
    const sm = (P.shapes || {})[c.shape];
    if (sm === null || sm === undefined) return Q("q_shape");
    base = cell(P.table, c.mat, q);
    if (base === null) return Q(qtyRows(p, c).includes(q) ? "q_combo" : "q_qty");
    const zm = (PRICES.sizeMult || {})[c.sz];
    if (!zm) return Q("q_size");
    mult = zm * Number(sm);
  } else {
    if (c.size === "custom") return Q("q_size");
    base = cell(c.sides === "two" ? P.two : P.one, c.mat, q);
    if (base === null) return Q(qtyRows(p, c).includes(q) ? "q_combo" : "q_qty");
    if (c.corners === "round") {
      const rc = P.roundCorners;
      if (rc === null || rc === undefined || rc === "") return Q("q_corners");
      mult = Number(rc);
    }
  }
  let total = mult === 1 ? base : roundUp(base * mult);
  if (designApplies(p, c)) {
    if (c.design === "complex") return Q("q_design", { x: fmt(POL().designComplexFrom || 0) });
    if (c.design === "simple") total += Number(POL().designSimple || 0);
  }
  return { total, unit: total / q };
}
function savingPct(p, c, q) {
  const rows = qtyRows(p, c);
  for (const r of rows) {
    const a = priceOf(p, Object.assign({}, c, { design: "ready" }), r);
    if (a.quote) continue;
    const b = priceOf(p, Object.assign({}, c, { design: "ready" }), q);
    if (b.quote) return 0;
    return Math.max(0, Math.round((1 - b.unit / a.unit) * 100));
  }
  return 0;
}
/* lowest priced option for "from" labels */
function fromPrice(p) {
  if (p === "sample") { const s = PP("sample").price; return s ? fmt(s) : null; }
  const c = defaultCfg(p);
  for (const q of qtyRows(p, c)) { const r = priceOf(p, Object.assign({}, c, { design: "ready" }), q); if (!r.quote) return fmt(r.total); }
  return null;
}
const unitWord = (p, c = {}) => p === "sheet" ? t("u_sheet") : p === "diecut" && c.pack === "raven" ? t("u_pack") : t("pcs");
const isWholesale = (p, q) => q >= Number(PP(p).wholesaleFrom || Infinity);
/* cart totals with the sales policy */
function cartTotals(items) {
  const sub = items.reduce((s, i) => s + Number(i.price || 0), 0), pol = POL();
  const free = sub >= Number(pol.freeDeliveryFrom || Infinity);
  const delivery = items.length ? (free ? 0 : Number(pol.delivery || 0)) : 0;
  return { sub, delivery, free, total: sub + delivery, belowMin: sub < Number(pol.minOrder || 0), minLeft: Math.max(0, Number(pol.minOrder || 0) - sub), freeLeft: Math.max(0, Number(pol.freeDeliveryFrom || 0) - sub) };
}

/* ---------- Config defaults ---------- */
function pickQty(p, c, want) {
  const rows = qtyRows(p, c), w = Number(want);
  if (rows.includes(w)) return w;
  const wf = Number(PP(p).wholesaleFrom);
  return rows.includes(wf) ? wf : (rows[0] || 1);
}
function defaultCfg(p, params = {}) {
  const base = { fileName: "", fileData: "", notes: "", design: "ready" };
  const smat = SMATS().some(m => m.id === params.mat) ? params.mat : (SMATS()[0] || {}).id;
  const szs = sizes(), sz = params.sz === "custom" ? "custom" : szs.includes(Number(params.sz)) ? Number(params.sz) : (szs[0] || 3);
  const ids = mode => String(params.items || params.item || "").split(",").filter(id => { const i = libItem(id); return i && i.formats.includes(mode); });
  let c;
  if (p === "sheet") c = Object.assign(base, { src: params.src === "custom" ? "custom" : "library", items: ids("sheet"), mat: smat });
  else if (p === "diecut") c = Object.assign(base, { src: params.src === "custom" ? "custom" : "library", items: ids("diecut"), mat: smat, sz,
    pack: ["none", "raven", "white"].includes(params.pack) ? params.pack : "none", perPack: Number((PP("diecut").pack || {}).perPack || 10), perPackOther: false });
  else if (p === "logo") c = Object.assign(base, { shape: LOGO_SHAPES.includes(params.shape) ? params.shape : "circle", sz, w: 5, h: 3, mat: smat });
  else {
    const P = PP(p), s0 = (P.sizes || [])[0] || { id: "90x50" };
    c = Object.assign(base, { size: (P.sizes || []).some(s => s.id === params.size) || params.size === "custom" ? params.size : s0.id,
      sides: params.sides === "two" ? "two" : params.sides === "one" ? "one" : (p === "loyalty" ? "two" : "one"),
      corners: params.corners === "round" ? "round" : "square", mat: "" });
    const mats = matsFor(p, c);
    c.mat = mats.some(m => m.id === params.mat) ? params.mat : (mats[0] || {}).id;
    if (p === "loyalty") Object.assign(c, { stamps: (P.stamps || []).includes(Number(params.stamps)) ? Number(params.stamps) : ((P.stamps || [10]).includes(10) ? 10 : (P.stamps || [10])[0]), addLogo: true, addQR: false });
  }
  c.qty = pickQty(p, c, params.qty);
  return c;
}
/* keep qty valid when options change the table */
function fixQty(p, c) { if (!c.customQty && !qtyRows(p, c).includes(Number(c.qty))) c.qty = pickQty(p, c, c.qty); }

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
const pickImg = { sheet: "random-stickers", logo: "logo-hand-circle", business: "pose-hand-fan" };
const priceTag = p => { const f = fromPrice(p); return f ? `${t("from")} <strong>${f}</strong>` : `<strong>${t("q_btn")}</strong>`; };
function bigCard(p) {
  return `<a class="big-pick" href="#/p/${p}">
    <span class="bp-img"><img src="${IMG(pickImg[p])}" alt="" loading="lazy"></span>
    <span class="bp-txt">
      <span class="bp-eb">${t(PRODUCTS[p].kind === "card" ? "eb_card" : "eb_sticker")}</span>
      <b>${t("p_" + p)}</b><small>${t("p_" + p + "_d")}</small>
      <span class="bp-foot"><em>${priceTag(p)}</em><span class="btn primary sm">${t("pick_cta")} ${arrow}</span></span>
    </span>
  </a>`;
}
function pickCard(p) {
  const href = p === "sample" ? "#/s/sample" : `#/p/${p}`;
  const img = p === "sample" ? "sample-envelope" : PRODUCTS[p].img;
  return `<a class="pick" href="${href}">
    <span class="pick-img"><img src="${IMG(img)}" alt="" loading="lazy"></span>
    <span class="pick-txt"><b>${t("p_" + p)}</b><small>${t("p_" + p + "_d")}</small><em>${priceTag(p)}</em></span>
  </a>`;
}
function policyStrip() {
  const p = POL();
  return `<div class="policy">
    <span>🚚 ${tf("pol_delivery", { x: fmt(p.delivery) })}</span>
    <span>🎁 ${tf("pol_free", { x: fmt(p.freeDeliveryFrom) })}</span>
    <span>🧾 ${tf("pol_min", { x: fmt(p.minOrder) })}</span>
    <span>🎨 ${t("pol_design")}</span>
  </div>`;
}

/* ============================================================
   HOME
   ============================================================ */
function viewHome() {
  const dc = defaultCfg("diecut"), rows = qtyRows("diecut", dc);
  const u0 = (priceOf("diecut", dc, rows[0]) || {}).unit || 1;
  const bars = rows.map((q, i) => {
    const r = priceOf("diecut", dc, q); if (r.quote) return "";
    const s = savingPct("diecut", dc, q);
    return `<div class="qbar"><span class="save">${s > 0 ? `-${s}%` : ""}</span><div class="bar" style="height:${30 + (r.unit / u0) * 110}px;opacity:${0.55 + i * 0.05}"></div><b>${num(q)}</b><small>${fmt(r.unit)}</small></div>`;
  }).join("");
  const sheets = LIB.items.filter(i => i.formats.includes("sheet")).slice(0, 6);
  const sample = PP("sample").price;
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
      ${policyStrip()}
      <div class="more-head"><h3>${t("more_title")}</h3><p>${t("more_sub")}</p></div>
      <div class="pick-grid">${PICK_MORE.map(pickCard).join("")}</div>
    </div>
  </section>

  <section class="section tight">
    <div class="shell promo-split">
      <a class="promo" href="#/s/materials">
        <img src="${IMG("bust-stickers")}" alt="" loading="lazy" style="object-position:center 38%">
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
      <div class="guide-grid">${[1, 2, 3, 4, 5, 6, 7, 8].map(i => `<div class="g-card"><span class="g-n">${i}</span><h3>${t("g" + i + "_t")}</h3><p>${t("g" + i + "_d")}</p></div>`).join("")}</div>
    </div>
  </section>

  <section class="section" id="materials">
    <div class="shell">
      <div class="sec-head"><div><span class="eyebrow">${t("mat_eyebrow")}</span><h2>${t("mat_title")}</h2><p>${tf("mat_sub", { n: SMATS().length, paper: (PRICES.paper || {}).name || "A4" })}</p></div>
        <a class="btn primary sm" href="#/p/sheet">${t("hero_cta")} ${arrow}</a></div>
      <div class="mat-grid">
        ${SMATS().map(m => `
          <a class="mat-card" href="#/p/sheet?mat=${m.id}">
            <div class="mat-photo"><img src="${MIMG(m, "mat-plain")}" alt="${esc(loc(m.name))}" loading="lazy"></div>
            <h4>${esc(loc(m.name))}</h4>
            <p>${esc(loc(m.desc))}</p>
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
            ${CMATS().map(m => `<div class="paper"><img class="pc" src="${MIMG(m, "paper-coated")}" alt=""><span><b>${esc(loc(m.name))}</b><small>${esc(loc(m.desc))}</small></span></div>`).join("")}
          </div>
          <div class="cards-hero" style="min-height:220px"><img src="${IMG("pose-loyalty-wood")}" alt="${esc(t("p_loyalty"))}" loading="lazy"></div>
          <div class="cards-ctas">
            <a class="card-cta bg-sky" href="#/p/business"><span>${t("p_business")}<small>${priceTag("business")}</small></span>${arrow}</a>
            <a class="card-cta bg-peach" href="#/p/loyalty"><span>${t("p_loyalty")}<small>${priceTag("loyalty")}</small></span>${arrow}</a>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="shell"><div class="qty-band"><h2>${t("qty_title")}</h2><p>${t("qty_sub")}</p><div class="qty-steps" style="grid-template-columns:repeat(${rows.length},minmax(0,1fr))">${bars}</div></div></div>
  </section>

  <section class="section tight" id="sample">
    <div class="shell sample">
      <div class="img"><img src="${IMG("sample-envelope")}" alt="" loading="lazy"></div>
      <div class="txt">
        <span class="eyebrow">${t("sample_eyebrow")}</span>
        <h2>${t("sample_t")}</h2>
        <p>${tf("sample_d", { n: SMATS().length })}</p>
        ${sample ? `<div class="price">${fmt(sample)}</div><button class="btn primary" data-act="add-sample" type="button">${t("sample_cta")}</button>`
          : `<a class="btn primary" href="${waLink(t("q_sample_msg"))}" target="_blank" rel="noopener">${t("q_btn")}</a>`}
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="shell">
      <div class="sec-head"><div><h2>${t("uses_title")}</h2></div></div>
      <div class="uses">
        <a class="use" href="#/p/logo"><img src="${IMG("logo-pile")}" alt="" loading="lazy"><div class="b"><h3>${t("use_biz_t")}</h3><p>${t("use_biz_d")}</p></div></a>
        <a class="use" href="#/p/logo?shape=circle"><img src="${IMG("round-sizes")}" alt="" loading="lazy"><div class="b"><h3>${t("use_events_t")}</h3><p>${t("use_events_d")}</p></div></a>
        <a class="use" href="#/p/diecut?pack=raven"><img src="${IMG("pouch")}" alt="" loading="lazy"><div class="b"><h3>${t("use_creators_t")}</h3><p>${t("use_creators_d")}</p></div></a>
      </div>
    </div>
  </section>

  <section class="section" id="how">
    <div class="shell">
      <div class="sec-head"><div><h2>${t("how_title")}</h2></div></div>
      <div class="steps">${[1, 2, 3, 4].map(i => `<div class="step"><div class="n">0${i}</div><h3>${t("step" + i)}</h3><p>${t("step" + i + "_d")}</p></div>`).join("")}</div>
      <div class="workshop"><img src="${IMG("logo-hand-heart")}" style="object-position:center 60%" alt="" loading="lazy"><div class="txt"><h3>${t("workshop_t")}</h3><p>${t("workshop_d")}</p></div></div>
    </div>
  </section>

  <section class="section" id="faq">
    <div class="shell faq-wrap">
      <div>
        <h2 class="faq-h">${t("faq_title")}</h2>
        <p class="muted">${t("faq_sub")}</p>
        <div class="help-card"><h3>${t("faq_help_t")}</h3><p>${t("faq_help_d")}</p><a class="btn wa sm" href="${waLink("")}" target="_blank" rel="noopener">${t("faq_help_cta")}</a></div>
      </div>
      <div class="faq">${[1, 2, 3, 4, 5, 6, 7].map(i => `<details ${i === 1 ? "open" : ""}><summary>${t("faq" + i + "_q")}</summary><p>${tf("faq" + i + "_a", { min: fmt(POL().minOrder), del: fmt(POL().delivery), free: fmt(POL().freeDeliveryFrom), ds: fmt(POL().designSimple), dc: fmt(POL().designComplexFrom) })}</p></details>`).join("")}</div>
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
        <div class="seg">${["all", "sheet", "diecut"].map(x => `<button type="button" class="${libView.type === x ? "on" : ""}" data-act="lib-type" data-val="${x}">${x === "all" ? t("type_all") : t("fmt_" + x)}</button>`).join("")}</div>
      </div>
      <div class="chips">${["all", ...LIB.categories.map(c => c.id)].map(id => `<button type="button" class="chip-btn ${libView.cat === id ? "active" : ""}" data-act="lib-cat" data-val="${esc(id)}">${id === "all" ? t("cat_all") : esc(catName(id))} <span>${count(id)}</span></button>`).join("")}</div>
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
    ${helpKey ? `<p class="opt-help">${tf(helpKey, { ds: fmt(POL().designSimple), dc: fmt(POL().designComplexFrom) })}</p>` : ""}${body}</div>`;
}
const qTag = `<small class="qtag">${"{q}"}</small>`;
function opt(set, val, active, inner, small, quote) {
  return `<button class="opt ${active ? "active" : ""} ${quote ? "is-quote" : ""}" type="button" data-set="${set}" data-val="${val}">${inner}${small ? `<small>${small}</small>` : ""}${quote ? `<small class="qtag">${t("q_short")}</small>` : ""}</button>`;
}
function qtyTable(p, c) {
  const rows = qtyRows(p, c);
  const list = rows.map(q => {
    const r = priceOf(p, c, q), s = r.quote ? 0 : savingPct(p, c, q);
    return `<button class="qrow ${!c.customQty && Number(c.qty) === q ? "active" : ""}" type="button" data-set="qty" data-val="${q}">
      <span class="radio"></span>
      <span><b>${num(q)}</b> ${unitWord(p, c)} ${isWholesale(p, q) ? `<span class="ws">${t("wholesale")}</span>` : ""}${r.quote ? "" : ` <span class="unit">· ${fmt(r.unit)} ${t("per_unit")}</span>`}</span>
      <span class="sv">${s > 0 ? `${t("save")} ${s}%` : ""}</span>
      <span class="tot">${r.quote ? t("q_short") : fmt(r.total)}</span>
    </button>`;
  }).join("");
  return `<div class="qty-table">${list}</div>
    <div class="custom-q"><input id="customQty" type="number" min="1" max="100000" inputmode="numeric" placeholder="${t("qty_other")}" value="${c.customQty ? c.qty : ""}">
    <button class="btn ${c.customQty ? "lime" : "ghost"} sm" type="button" data-act="custom-qty">${t("apply")}</button></div>
    <p class="file-tip">${tf("qty_note", { w: num(PP(p).wholesaleFrom || rows[0] || 1) })}</p>`;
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
function designOpts(c) {
  const p = POL();
  return `<div class="opts c3">
    ${opt("design", "ready", c.design === "ready", `<span class="emo">✅</span>${t("dz_ready")}`, t("dz_ready_s"))}
    ${opt("design", "simple", c.design === "simple", `<span class="emo">✏️</span>${t("dz_simple")}`, "+" + fmt(p.designSimple))}
    ${opt("design", "complex", c.design === "complex", `<span class="emo">🎨</span>${t("dz_complex")}`, tf("dz_complex_s", { x: fmt(p.designComplexFrom) }), true)}
  </div>`;
}
function materialOpts(p, c) {
  const list = matsFor(p, c), m = matObj(p, c.mat) || list[0] || { name: {}, desc: {} };
  return `<div class="swatches">${list.map(x => `
      <button class="sw ${c.mat === x.id ? "active" : ""}" type="button" data-set="mat" data-val="${x.id}" title="${esc(loc(x.name))}" aria-label="${esc(loc(x.name))}">
        <img src="${MIMG(x, "mat-plain")}" alt=""></button>`).join("")}</div>
    <div class="mat-info"><b>${esc(loc(m.name))}</b><p>${esc(loc(m.desc))}</p></div>`;
}
function cardMaterialOpts(p, c) {
  return `<div class="opts c2">${matsFor(p, c).map(m => `
      <button class="opt row ${c.mat === m.id ? "active" : ""}" type="button" data-set="mat" data-val="${m.id}">
        <img class="paper-thumb" src="${MIMG(m, "paper-coated")}" alt="">
        <span class="t">${esc(loc(m.name))}<small>${esc(loc(m.desc))}</small></span></button>`).join("")}</div>`;
}
function srcToggle(c) {
  return `<div class="opts c2">
      <button class="opt row ${c.src === "library" ? "active" : ""}" type="button" data-set="src" data-val="library"><span class="emo">📚</span><span class="t">${t("src_library")}<small>${t("src_library_s")}</small></span></button>
      <button class="opt row ${c.src === "custom" ? "active" : ""}" type="button" data-set="src" data-val="custom"><span class="emo">🎨</span><span class="t">${t("src_custom")}<small>${t("src_custom_s")}</small></span></button>
    </div>`;
}
function sizeOpts(c, withQuoteNote) {
  return `<div class="opts c6">${sizes().map(d => opt("sz", d, c.sz === d, `<span class="size-c"><span class="dot" style="width:${10 + d * 5}px;height:${10 + d * 5}px"></span></span>${d} ${t("cm")}`, (PRICES.sizeMult[d] !== 1 ? "×" + PRICES.sizeMult[d] : ""))).join("")}
    ${opt("sz", "custom", c.sz === "custom", `<span class="emo">📐</span>${t("sz_custom")}`, "", true)}</div>`;
}
/* library picker — multi-select for sheets and die-cut */
function pickGridHTML(mode) {
  const list = libFilter({ cat: pick.cat, type: mode, q: pick.q });
  if (!list.length) return `<p class="empty">${t("no_results")}</p>`;
  return `<div class="pgrid ${mode}">${list.slice(0, pick.limit).map(i => `
    <button type="button" class="pitem ${cfg.items.includes(i.id) ? "on" : ""}" data-pick="${esc(i.id)}" title="${esc(i.name)}">
      <span class="pimg"><img src="${src(i.img)}" alt="" loading="lazy"></span><span class="pname">${esc(i.name)}</span>
    </button>`).join("")}</div>
    ${list.length > pick.limit ? `<div class="more"><button class="btn ghost sm" type="button" data-act="pick-more">${t("show_more")} (${list.length - pick.limit})</button></div>` : ""}`;
}
function picker(mode) {
  const cats = LIB.categories.filter(c => LIB.items.some(i => i.cat === c.id && i.formats.includes(mode)));
  const tray = cfg.items.length
    ? `<div class="tray"><div class="tray-head"><b>${cfg.items.length} ${t("picked")}</b><button type="button" class="link" data-act="pick-clear">${t("clear")}</button></div>
       <div class="tray-row">${cfg.items.map(id => { const i = libItem(id); return i ? `<button type="button" class="tchip" data-pick="${esc(id)}" title="${esc(i.name)}"><img src="${src(i.img)}" alt=""><span>×</span></button>` : ""; }).join("")}</div>
       <p class="muted small">${t(mode === "sheet" ? "mix_note_sheet" : "mix_note")}</p></div>`
    : `<p class="pick-none">${t(mode === "sheet" ? "pick_none_sheet" : "pick_none")}</p>`;
  return `<div class="picker">${tray}
    <div class="pick-tools"><input id="pickSearch" type="search" placeholder="${t("search_ph")}" value="${esc(pick.q)}" autocomplete="off"></div>
    <div class="chips sm">${["all", ...cats.map(c => c.id)].map(id => `<button type="button" class="chip-btn ${pick.cat === id ? "active" : ""}" data-act="pick-cat" data-val="${esc(id)}">${id === "all" ? t("cat_all") : esc(catName(id))}</button>`).join("")}</div>
    <div id="pickGrid">${pickGridHTML(mode)}</div>
  </div>`;
}
const paper = () => PRICES.paper || { name: "A4", w: 210, h: 297 };

function sheetConfigurator(c) {
  let n = 0, html = "";
  const pp = paper();
  html += `<p class="per-sheet">📄 ${tf("sheet_info", { paper: pp.name, w: pp.w, h: pp.h, n: PP("sheet").stickersPerSheet || "10–25" })}</p>`;
  html += optBlock(++n, "st_design", c.src === "library" ? `${c.items.length} ${t("picked")}` : c.fileName, srcToggle(c) + `<div class="sub">${c.src === "library" ? picker("sheet") : uploadBox(c)}</div>`, "h_design");
  if (c.src === "custom") html += optBlock(++n, "st_design_fee", t("dz_" + c.design), designOpts(c), "h_design_fee");
  html += optBlock(++n, "st_material", loc((matObj("sheet", c.mat) || {}).name), materialOpts("sheet", c), "h_material");
  html += optBlock(++n, "st_qty", `${num(c.qty)} ${unitWord("sheet")}`, qtyTable("sheet", c), "h_qty");
  return html;
}
function logoConfigurator(c) {
  let n = 0, html = "";
  const sh = (PP("logo").shapes || {});
  html += optBlock(++n, "st_shape", t("shape_" + c.shape), `<div class="opts c3">${LOGO_SHAPES.map(s => {
    const m = sh[s], quote = m === null || m === undefined;
    return opt("shape", s, c.shape === s, `<span class="shape-ico sh-${s}"></span>${t("shape_" + s)}`, !quote && m !== 1 ? `+${Math.round((m - 1) * 100)}%` : "", quote);
  }).join("")}</div>`, "h_shape");
  html += optBlock(++n, "st_size", c.sz === "custom" ? t("sz_custom") : `${c.shape === "circle" ? "Ø " : ""}${c.sz} ${t("cm")}`, sizeOpts(c), "h_size_logo");
  html += optBlock(++n, "st_logo_design", c.fileName, uploadBox(c, "upload"), "h_file");
  html += optBlock(++n, "st_design_fee", t("dz_" + c.design), designOpts(c), "h_design_fee");
  html += optBlock(++n, "st_material", loc((matObj("logo", c.mat) || {}).name), materialOpts("logo", c), "h_material");
  html += optBlock(++n, "st_qty", `${num(c.qty)} ${unitWord("logo")}`, qtyTable("logo", c), "h_qty");
  return html;
}
function diecutConfigurator(c) {
  let n = 0, html = "";
  const pk = PP("diecut").pack || {};
  html += optBlock(++n, "st_design", c.src === "library" ? `${c.items.length} ${t("picked")}` : c.fileName, srcToggle(c) + `<div class="sub">${c.src === "library" ? picker("diecut") : uploadBox(c)}</div>`, "h_design");
  if (c.src === "custom") html += optBlock(++n, "st_design_fee", t("dz_" + c.design), designOpts(c), "h_design_fee");
  html += optBlock(++n, "st_pack", t("pk_" + c.pack), `<div class="opts c3">
      ${opt("pack", "none", c.pack === "none", `<span class="hd-ico hd-none"></span>${t("pk_none")}`, t("pk_none_s"))}
      ${opt("pack", "raven", c.pack === "raven", `<span class="hd-ico hd-raven"><i>R</i></span>${t("pk_raven")}`, tf("pk_raven_s", { n: pk.perPack || 10, s: pk.size || 3 }))}
      ${opt("pack", "white", c.pack === "white", `<span class="hd-ico hd-mine"><i>★</i></span>${t("pk_white")}`, t("pk_white_s"), true)}
    </div>`, "h_pack");
  if (c.pack !== "none") {
    html += optBlock(++n, "st_perpack", `${c.perPack}`, `<div class="opts c3">
      ${opt("perPack", pk.perPack || 10, !c.perPackOther, `<b class="big-n">${pk.perPack || 10}</b>`, t("stickers_per_bag"))}
      ${opt("perPack", "other", c.perPackOther, `<b class="big-n">…</b>`, t("perpack_other"), true)}
    </div>${c.perPackOther ? `<div class="custom-q"><input id="perPackInput" type="number" min="1" max="100" value="${c.perPack}" inputmode="numeric"></div>` : ""}`, "h_perpack");
  }
  html += optBlock(++n, "st_sticker_size", c.sz === "custom" ? t("sz_custom") : `${c.sz} ${t("cm")}`, sizeOpts(c), "h_stk_size");
  html += optBlock(++n, "st_material", loc((matObj("diecut", c.mat) || {}).name), materialOpts("diecut", c), "h_material");
  html += optBlock(++n, "st_qty", `${num(c.qty)} ${unitWord("diecut", c)}`, qtyTable("diecut", c), "h_qty");
  return html;
}
function cardConfigurator(p, c) {
  let n = 0, html = "";
  const P = PP(p), size = (P.sizes || []).find(s => s.id === c.size);
  html += optBlock(++n, "st_cardsize", size ? `${size.w} × ${size.h} ${t("mm")}` : t("sz_custom"), `<div class="opts c3">${(P.sizes || []).map(s =>
      opt("size", s.id, c.size === s.id, `<span class="card-ico" style="width:${s.w * .62}px;height:${s.h * .62}px"></span>${s.w} × ${s.h}`, t("mm"))).join("")}
      ${opt("size", "custom", c.size === "custom", `<span class="emo">📐</span>${t("sz_custom")}`, "", true)}</div>`, "h_cardsize");
  html += optBlock(++n, "st_material", loc((matObj(p, c.mat) || {}).name), cardMaterialOpts(p, c), "h_paper");
  const twoOK = !!(P.two && P.two.prices && P.two.prices[c.mat]), oneOK = !!(P.one && P.one.prices && P.one.prices[c.mat]);
  html += optBlock(++n, "st_sides", t("sides_" + c.sides), `<div class="opts c2">
      ${opt("sides", "one", c.sides === "one", `<span class="card-ico" style="width:52px;height:30px"></span>${t("sides_one")}`, "", !oneOK)}
      ${opt("sides", "two", c.sides === "two", `<span class="two-ico"><span class="card-ico" style="width:46px;height:27px"></span><span class="card-ico" style="width:46px;height:27px"></span></span>${t("sides_two")}`, "", !twoOK)}</div>`, "h_sides");
  const rq = P.roundCorners === null || P.roundCorners === undefined || P.roundCorners === "";
  html += optBlock(++n, "st_corners", t("corner_" + c.corners), `<div class="opts c2">
      ${opt("corners", "square", c.corners === "square", `<span class="corner-ico"></span>${t("corner_square")}`)}
      ${opt("corners", "round", c.corners === "round", `<span class="corner-ico r"></span>${t("corner_round")}`, !rq && Number(P.roundCorners) !== 1 ? `+${Math.round((P.roundCorners - 1) * 100)}%` : "", rq)}</div>`, "h_corners");
  if (P.stamps) {
    html += optBlock(++n, "st_stamps", String(c.stamps), `<div class="opts c5">${P.stamps.map(s => opt("stamps", s, c.stamps === s, `<b class="big-n">${s}</b>`)).join("")}</div>`, "h_stamps");
    html += optBlock(++n, "st_extras", [c.addLogo ? t("ex_logo") : "", c.addQR ? "QR" : ""].filter(Boolean).join(" + "), `<div class="opts c2">
      <button class="opt row ${c.addLogo ? "active" : ""}" type="button" data-toggle="addLogo"><span class="emo">🏷️</span><span class="t">${t("ex_logo")}<small>${t("ex_inc")}</small></span></button>
      <button class="opt row ${c.addQR ? "active" : ""}" type="button" data-toggle="addQR"><span class="emo">▣</span><span class="t">${t("ex_qr")}<small>${t("ex_inc")}</small></span></button></div>`, "h_extras");
  }
  html += optBlock(++n, "st_design", c.fileName, uploadBox(c), "h_file");
  html += optBlock(++n, "st_design_fee", t("dz_" + c.design), designOpts(c), "h_design_fee");
  html += optBlock(++n, "st_qty", `${num(c.qty)} ${t("pcs")}`, qtyTable(p, c), "h_qty");
  html += `<p class="file-tip">ℹ️ ${t("n_cards")}</p>`;
  return html;
}

/* ---------- live preview ---------- */
const MM = { };
function shapeBox(c, px) {
  let w = px, h = px, r = "50%";
  if (c.shape === "square") r = "6%";
  else if (c.shape === "rounded") r = "24%";
  else if (c.shape === "rect") { h = px * 0.62; r = "6%"; }
  else if (c.shape === "logo" || c.shape === "custom") r = "38% 52% 44% 56% / 52% 40% 58% 44%";
  return { w, h, r };
}
function stk(c, px, face) {
  const b = shapeBox(c, px);
  return `<div class="stk m-${c.mat}-s" style="width:${b.w}px;height:${b.h}px;border-radius:${b.r}">${face}<div class="fx"></div></div>`;
}
const dcut = (c, s, px) => `<div class="dcut m-${c.mat}-s" style="width:${px}px;height:${px}px"><img src="${s}" alt=""><div class="fx" style="-webkit-mask-image:url('${s}');mask-image:url('${s}')"></div></div>`;
const phFace = px => `<div class="face ph" style="font-size:${px / 3.2}px">R</div>`;
function previewStage(p, c) {
  const wrap = (inner, label) => `<div class="stage"><div class="stage-in">${inner}</div><span class="stage-hint">${t("preview_hint")}</span><span class="stage-label">${label}</span></div>`;
  const pp = paper();
  if (PRODUCTS[p].kind === "card") {
    const size = (PP(p).sizes || []).find(s => s.id === c.size) || { w: 90, h: 50 };
    const W = 320, H = W * size.h / size.w, art = c.fileData, loyal = PRODUCTS[p].loyalty;
    const card = cls => {
      const front = cls === "front";
      let body;
      if (art && front) body = `<div class="art" style="background-image:url('${art}')"></div>`;
      else if (front && loyal) body = `<div class="brandph">${c.addLogo ? "<b>LOGO</b>" : "<b>LOYALTY</b>"}<small>Your Brand</small></div><div class="stamps" style="grid-template-columns:repeat(${Math.ceil(c.stamps / 2)},1fr)">${"<span></span>".repeat(c.stamps)}</div>${c.addQR ? `<span class="qr-mini"></span>` : ""}`;
      else body = `<div class="brandph"><b>Your Brand</b><small>RavenLab Print</small></div>`;
      return `<div class="biz ${cls} ${c.corners === "round" ? "round" : ""} c-${c.mat}" style="width:${W}px;height:${H}px">${body}</div>`;
    };
    return `<div class="stage"><div class="stage-in" style="position:relative">${c.sides === "two" ? card("back") : ""}${card("front")}</div><span class="stage-hint">${t("preview_hint")}</span><span class="stage-label">${size.w} × ${size.h} mm</span></div>`;
  }
  if (p === "logo") {
    const face = px => c.fileData ? `<div class="face" style="background-image:url('${c.fileData}')"></div>` : phFace(px);
    const W = 250, H = W * pp.h / pp.w, sc = W / pp.w;             // px per mm
    const cm = c.sz === "custom" ? 5 : Number(c.sz);
    const b = shapeBox(c, cm * 10 * sc), g = 4 * sc;
    const cols = Math.max(1, Math.floor((W - 14) / (b.w + g))), rows = Math.max(1, Math.floor((H - 14) / (b.h + g)));
    const n = Math.min(cols * rows, 80);
    const cellH = c.shape === "logo" && c.fileData ? dcut(c, c.fileData, b.w) : stk(c, b.w, face(b.w)).replace('class="stk', 'class="stk mini');
    return wrap(`<div class="logo-sheet" style="width:${W}px;height:${H}px;grid-template-columns:repeat(${cols},${b.w}px);grid-auto-rows:${b.h}px;gap:${g}px">${Array.from({ length: n }, () => cellH).join("")}</div>`,
      `${c.sz === "custom" ? t("sz_custom") : c.sz + " cm"} · ≈${n}/${pp.name}`);
  }
  if (p === "sheet") {
    const H = 360, W = H * pp.w / pp.h, its = c.items.map(libItem).filter(Boolean);
    let inner;
    if (c.src === "library" && its.length) inner = `<div class="sheet-stack">${its.slice(0, 3).reverse().map((it, i, a) => `<div class="sheet-prev m-${c.mat}-s" style="width:${W}px;height:${H}px;--i:${a.length - 1 - i}"><img src="${src(it.img)}" alt=""><div class="fx"></div></div>`).join("")}</div>`;
    else if (c.fileData) inner = `<div class="sheet-prev m-${c.mat}-s" style="width:${W}px;height:${H}px"><img src="${c.fileData}" alt=""><div class="fx"></div></div>`;
    else inner = `<div class="sheet" style="grid-template-columns:repeat(3,72px)">${Array.from({ length: 12 }, () => stk(Object.assign({}, c, { shape: "rounded" }), 72, phFace(72))).join("")}</div>`;
    return wrap(inner, `${pp.name} · ${pp.w} × ${pp.h} mm · Kiss Cut`);
  }
  // die-cut
  let faces;
  if (c.src === "library" && c.items.length) faces = c.items.slice(0, 3).map(id => { const i = libItem(id); return i ? dcut(c, src(i.img), 150) : ""; });
  else if (c.src === "custom" && c.fileData) faces = [0, 1, 2].map(() => dcut(c, c.fileData, 150));
  else faces = [0, 1, 2].map(() => stk(Object.assign({}, c, { shape: "custom" }), 150, phFace(150)));
  const label = c.sz === "custom" ? t("sz_custom") : `${c.sz} cm`;
  if (c.pack === "none") return wrap(`<div class="loose">${faces.join("")}</div>`, label);
  const head = c.pack === "white" ? `<div class="bag-head mine"><span>YOUR LOGO</span></div>` : `<div class="bag-head"><span class="bm">R</span><span>RavenLab</span></div>`;
  return wrap(`<div class="bag">${head}<div class="stack">${faces.reverse().join("")}</div><div class="shine"></div><span class="count">× ${c.perPack}</span></div>`, label);
}

function summaryHTML(id, c) {
  const r = priceOf(id, c);
  const needPick = (id === "sheet" || id === "diecut") && c.src === "library" && !c.items.length;
  if (r.quote) {
    return `<div class="summary is-quote">
      <div class="q-head"><b>${t("q_title")}</b><small>${tf(r.quote, r.vars || {})}</small></div>
      <div class="sum-btns one"><button class="btn lime" type="button" data-act="quote">${t("q_btn")}</button></div>
      <div class="sum-note">${t("q_note")}</div></div>`;
  }
  const s = savingPct(id, c, c.qty);
  return `<div class="summary">
      <div class="sum-top">
        <div><small>${t("total")} · ${num(c.qty)} ${unitWord(id, c)}</small><div class="big">${fmt(r.total)}</div>${s > 0 ? `<span class="save-pill">${t("save")} ${s}%</span>` : ""}</div>
        <div class="per"><small>${t(id === "diecut" && c.pack === "raven" ? "unit_pack" : id === "sheet" ? "unit_sheet" : "unit")}</small>${fmt(r.unit)}</div>
      </div>
      <div class="sum-btns">
        <button class="btn lime" type="button" data-act="add-cart" ${needPick ? "disabled" : ""}>${t("add_cart")}</button>
        <button class="btn wa" type="button" data-act="order-now" ${needPick ? "disabled" : ""}>${t("order_wa")}</button>
      </div>
      <div class="sum-note">${needPick ? t(id === "sheet" ? "pick_none_sheet" : "pick_none") : tf("sum_policy", { del: fmt(POL().delivery), free: fmt(POL().freeDeliveryFrom) })}</div>
    </div>`;
}
function viewProduct(id) {
  const p = PRODUCTS[id], c = cfg;
  const title = t("p_" + id), lead = t("p_" + id + "_lead");
  const r = priceOf(id, c), rows = qtyRows(id, c);
  const thumbs = p.gallery;
  const main = galleryIdx === 0 ? previewStage(id, c) : `<img src="${IMG(thumbs[galleryIdx - 1])}" alt="${esc(title)}">`;
  const summary = summaryHTML(id, c);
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
          <div class="rating-free"><span class="badge soft">${t("hero_b1")}</span><span class="badge soft">${t("hero_b3")}</span>${rows.length ? `<span class="badge soft">${num(rows[0])} – ${num(rows[rows.length - 1])} ${unitWord(id, c)}</span>` : ""}</div>
          <div id="cfgBody">${body}</div>
          <div class="sum-mob">${summary}</div>
          <div class="trust-row"><div><i>✂</i>${t("trust1")}</div><div><i>👁</i>${t("trust2")}</div><div><i>✓</i>${t("trust3")}</div></div>
        </div>
      </div>
    </div>
  </section>
  <div class="mobile-bar"><div><small>${t("total")}</small><b>${r.quote ? t("q_short") : fmt(r.total)}</b></div>${r.quote
    ? `<button class="btn lime sm" type="button" data-act="quote">${t("q_btn")}</button>`
    : `<button class="btn lime sm" type="button" data-act="add-cart">${t("add_cart")}</button>`}</div>`;
}

/* ============================================================
   CART + WHATSAPP
   ============================================================ */
function describe(item) {
  const c = item.cfg || {}, rows = [], p = item.product;
  if (p === "sample") return rows;
  const P = PRODUCTS[p];
  if (!P) return rows;
  const file = () => rows.push([t("l_file"), c.fileName || t("file_later")]);
  const designs = mode => { const names = (c.items || []).map(id => (libItem(id) || {}).name || id); rows.push([t("l_items"), names.slice(0, 8).join("، ") + (names.length > 8 ? ` +${names.length - 8}` : "") + ` (${t("src_library")})`]); };
  const fee = () => { if (designApplies(p, c)) rows.push([t("l_design"), t("dz_" + (c.design || "ready"))]); };
  if (p === "sheet") {
    c.src === "library" ? designs("sheet") : file();
    rows.push([t("l_size"), `${paper().name} · ${paper().w}×${paper().h} ${t("mm")} · Kiss Cut`]);
  } else if (p === "logo") {
    rows.push([t("l_shape"), t("shape_" + c.shape)]);
    rows.push([t("l_size"), c.sz === "custom" ? t("sz_custom") : `${c.sz} ${t("cm")}`]);
    file();
  } else if (p === "diecut") {
    c.src === "library" ? designs("diecut") : file();
    rows.push([t("l_size"), c.sz === "custom" ? t("sz_custom") : `${c.sz} ${t("cm")}`]);
    rows.push([t("l_pack"), t("pk_" + c.pack) + (c.pack !== "none" ? ` · ${c.perPack} ${t("stickers_per_bag")}` : "")]);
  } else {
    const s = (PP(p).sizes || []).find(x => x.id === c.size);
    rows.push([t("l_size"), s ? `${s.w} × ${s.h} ${t("mm")}` : t("sz_custom")]);
    rows.push([t("l_sides"), t("sides_" + c.sides)]);
    rows.push([t("l_corners"), t("corner_" + c.corners)]);
    if (P.loyalty) { rows.push([t("l_stamps"), String(c.stamps)]); if (c.addLogo || c.addQR) rows.push([t("st_extras"), [c.addLogo ? t("ex_logo") : "", c.addQR ? t("ex_qr") : ""].filter(Boolean).join(" + ")]); }
    file();
  }
  rows.push([t("l_material"), matName(p, c.mat)]);
  fee();
  if (c.notes) rows.push([t("l_notes"), c.notes]);
  return rows;
}
const itemName = it => it.product === "sample" ? t("sample_name") : (PRODUCTS[it.product] ? t("p_" + it.product) : it.product);
function itemImg(it) {
  const c = it.cfg || {};
  if (it.product === "sample") return IMG("sample-envelope");
  if ((it.product === "sheet" || it.product === "diecut") && c.src === "library" && (c.items || [])[0]) { const i = libItem(c.items[0]); if (i) return src(i.img); }
  return PRODUCTS[it.product] ? IMG(PRODUCTS[it.product].img) : IMG("pouch");
}
const itemUnit = it => it.product === "sheet" ? t("u_sheet") : it.product === "diecut" && (it.cfg || {}).pack === "raven" ? t("u_pack") : t("pcs");
function itemText(it, i) {
  const lines = [`${i !== undefined ? `${i + 1}) ` : ""}*${itemName(it)}*`];
  describe(it).forEach(([k, v]) => lines.push(`• ${k}: ${v}`));
  lines.push(`• ${t("l_qty")}: ${num(it.qty)} ${itemUnit(it)}`);
  if (it.product !== "sample") lines.push(`• ${t("l_unit")}: ${fmt(it.price / it.qty)}`);
  lines.push(`• ${t("l_total")}: ${fmt(it.price)}`);
  return lines.join("\n");
}
function needsFiles(items) {
  return items.some(it => {
    const c = it.cfg || {};
    if (it.product === "sample") return false;
    if (it.product === "logo" || PRODUCTS[it.product].kind === "card") return true;
    return c.src === "custom";
  });
}
function snapshot() {
  const copy = JSON.parse(JSON.stringify(Object.assign({}, cfg, { fileData: "" })));
  const r = priceOf(cfgProduct, cfg);
  return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), product: cfgProduct, cfg: copy, qty: Number(cfg.qty), price: r.quote ? 0 : r.total };
}
function saveCart() { store.set("rl_cart", cart); renderCart(); }
function renderCart() {
  cart = cart.filter(it => (it.product === "sample" || PRODUCTS[it.product]) && it.cfg && (it.product === "sample" || it.cfg.design !== undefined) && Number(it.price) > 0);
  $("#cartCount").textContent = cart.length;
  const box = $("#cartItems");
  box.innerHTML = !cart.length
    ? `<div class="cart-empty"><div class="big">🛒</div><p>${t("cart_empty")}</p><a class="btn primary sm" href="#/s/pick" data-act="close-cart">${t("cart_shop")}</a></div>`
    : cart.map(it => `
      <div class="c-item">
        <img src="${itemImg(it)}" alt="">
        <div><h4>${esc(itemName(it))}</h4>
          <p>${describe(it).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(" · ")}</p>
          <p>${num(it.qty)} ${itemUnit(it)}</p>
          <div class="pr">${fmt(it.price)}</div></div>
        <button class="rm" type="button" data-act="rm" data-val="${it.id}" aria-label="Remove">×</button>
      </div>`).join("");
  const k = cartTotals(cart), pol = POL();
  $("#cartSum").innerHTML = cart.length ? `
    <div class="cs-row"><span>${t("c_subtotal")}</span><b>${fmt(k.sub)}</b></div>
    <div class="cs-row"><span>${t("c_delivery")}</span><b>${k.free ? `<em class="free">${t("c_free")}</em>` : fmt(k.delivery)}</b></div>
    <div class="cs-row tot"><span>${t("c_total")}</span><b>${fmt(k.total)}</b></div>
    ${k.belowMin ? `<p class="cs-warn">⚠️ ${tf("c_min", { x: fmt(pol.minOrder), y: fmt(k.minLeft) })}</p>`
      : !k.free ? `<p class="cs-info">🚚 ${tf("c_free_left", { x: fmt(k.freeLeft) })}</p>` : `<p class="cs-info">🎁 ${t("c_free_ok")}</p>`}` : "";
  const ok = cart.length && !k.belowMin;
  ["#sendCart", "#ravenOrder"].forEach(s => { $(s).disabled = !ok; $(s).style.opacity = ok ? 1 : .5; });
}
function openCart() { $("#cartDrawer").classList.add("open"); $("#backdrop").classList.add("open"); $("#cartDrawer").setAttribute("aria-hidden", "false"); }
function closeCart() { $("#cartDrawer").classList.remove("open"); $("#mobileMenu").classList.remove("open"); $("#backdrop").classList.remove("open"); $("#cartDrawer").setAttribute("aria-hidden", "true"); }
function openMenu() { $("#mobileMenu").classList.add("open"); $("#backdrop").classList.add("open"); }
function toast(msg) { const el = $("#toast"); el.textContent = msg; el.classList.add("show"); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("show"), 2400); }
function sendWhatsApp(items) {
  if (!items.length) return;
  const k = cartTotals(items);
  const parts = [t("wa_intro"), "", items.map((it, i) => itemText(it, items.length > 1 ? i : undefined)).join("\n\n"), "",
    `${t("c_subtotal")}: ${fmt(k.sub)}`, `${t("c_delivery")}: ${k.free ? t("c_free") : fmt(k.delivery)}`, `*${t("c_total")}: ${fmt(k.total)}*`];
  if (needsFiles(items)) parts.push("", t("wa_file_note"));
  parts.push("", `_${t("price_note")}_`);
  window.open(waLink(parts.join("\n")), "_blank", "noopener");
}
function sendQuote(p, c) {
  const r = priceOf(p, c);
  const tmp = { product: p, cfg: c, qty: c.qty, price: 0 };
  const lines = [t("q_wa_intro"), "", `*${t("p_" + p)}*`, ...describe(tmp).map(([k, v]) => `• ${k}: ${v}`), `• ${t("l_qty")}: ${num(c.qty)} ${unitWord(p, c)}`];
  if (r.quote) lines.push("", `(${tf(r.quote, r.vars || {})})`);
  if (needsFiles([tmp])) lines.push("", t("wa_file_note"));
  window.open(waLink(lines.join("\n")), "_blank", "noopener");
}

/* ---------- Theme (RavenLab is dark by default) ---------- */
let theme = store.get("rl_theme", null);
const isDark = () => theme ? theme === "dark" : true;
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
function refreshPicker() { const g = $("#pickGrid"); if (g) g.innerHTML = pickGridHTML(cfgProduct === "sheet" ? "sheet" : "diecut"); }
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
const NUMERIC = ["qty", "stamps"];
document.addEventListener("click", e => {
  const langBtn = e.target.closest(".lang-btn");
  if (langBtn) { setLang(langBtn.dataset.lang); return; }
  if (e.target.closest(".is-admin #app")) return;

  const pk = e.target.closest("[data-pick]");
  if (pk && cfg) {
    const id = pk.dataset.pick, i = cfg.items.indexOf(id);
    if (i >= 0) cfg.items.splice(i, 1); else cfg.items.push(id);
    galleryIdx = 0; refreshProduct(); return;
  }
  const tg = e.target.closest("[data-toggle]");
  if (tg && cfg) { cfg[tg.dataset.toggle] = !cfg[tg.dataset.toggle]; refreshProduct(); return; }
  const set = e.target.closest("[data-set]");
  if (set && cfg) {
    const k = set.dataset.set; let v = set.dataset.val;
    if (k === "sz") v = v === "custom" ? "custom" : Number(v);
    else if (k === "perPack") { if (v === "other") { cfg.perPackOther = true; } else { cfg.perPackOther = false; cfg.perPack = Number(v); } refreshProduct(); return; }
    else if (NUMERIC.includes(k)) v = Number(v);
    cfg[k] = v;
    if (k === "qty") cfg.customQty = false;
    if (k === "sides" || k === "pack" || k === "mat") fixQty(cfgProduct, cfg);
    if (k === "src" && v === "library" && cfgProduct !== "logo") cfg.design = "ready";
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
  else if (a === "custom-qty") {
    const q = Math.round(Number($("#customQty").value));
    if (q >= 1) { cfg.qty = Math.min(100000, q); cfg.customQty = !qtyRows(cfgProduct, cfg).includes(cfg.qty); refreshProduct(); }
  }
  else if (a === "add-cart") { const it = snapshot(); if (!it.price) return; cart.push(it); saveCart(); toast(t("added")); openCart(); }
  else if (a === "order-now") { const it = snapshot(); if (!it.price) return; sendWhatsApp([it]); }
  else if (a === "quote") sendQuote(cfgProduct, cfg);
  else if (a === "pick-cat") { pick.cat = v; pick.limit = 18; refreshProduct(); }
  else if (a === "pick-more") { pick.limit += 18; refreshPicker(); }
  else if (a === "pick-clear") { cfg.items = []; refreshProduct(); }
  else if (a === "lib-cat") { libView.cat = v; libView.limit = 24; document.querySelectorAll(".chips .chip-btn").forEach(b => b.classList.toggle("active", b.dataset.val === v)); $("#libGrid").innerHTML = libGridHTML(); }
  else if (a === "lib-type") { libView.type = v; libView.limit = 24; act.parentElement.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === act)); $("#libGrid").innerHTML = libGridHTML(); }
  else if (a === "lib-more") { libView.limit += 24; $("#libGrid").innerHTML = libGridHTML(); }
  else if (a === "add-sample") {
    const price = Number(PP("sample").price); if (!price) return;
    cart.push({ id: "s" + Date.now().toString(36), product: "sample", cfg: {}, qty: 1, price });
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
  if (e.target.id === "perPackInput") { cfg.perPack = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 1))); refreshProduct(); }
  else if (e.target.id === "fileInput") {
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
$("#backdrop").addEventListener("click", closeCart);
$("#burgerBtn").addEventListener("click", openMenu);
$("#sendCart").addEventListener("click", () => { if (!cartTotals(cart).belowMin) sendWhatsApp(cart); });
$("#ravenOrder").addEventListener("click", () => { if (!cart.length || cartTotals(cart).belowMin) return; closeCart(); if (typeof Assistant !== "undefined") Assistant.startFromCart(); });
$("#footerWa").href = waLink("");
$("#year").textContent = new Date().getFullYear();
window.addEventListener("hashchange", () => { closeCart(); render(true); });

applyStatic();
loadData().then(() => { applyStatic(); render(true); });
