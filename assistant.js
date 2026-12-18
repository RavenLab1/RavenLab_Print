/* RavenLab Print — "Raven" assistant (crow button → side chat)
   • Answers questions about stickers, cards, prices, materials, sizes, files, delivery and ordering.
   • Replies in Iraqi Arabic, English or Kurdish (Sorani), matching each message.
   • Confirms orders step by step: products → design files → name → phone → province → address → review.
   • Customers can upload images / PDF / AI files in the chat (📎 or drag & drop).
   • Confirmed orders are sent to CONFIG.orderEndpoint (Google Apps Script — see apps-script/Code.gs),
     which saves them to a Google Sheet + Drive folder and emails you. Without it (or if it fails)
     the order still gets a number and the customer sends it on WhatsApp with one tap.
   • Prices come from the price tables in data/pricing.json (priceOf() in app.js), so they always match the site.
     Options without a price are never estimated: Raven offers "request a quote" instead.
   • AI_ENDPOINT (optional): your own AI proxy for free-form answers later. Never put API keys here. */
const Assistant = (() => {
  const AI_ENDPOINT = "";
  const MAX_FILE = 15 * 1024 * 1024, MAX_TOTAL = 25 * 1024 * 1024, MAX_FILES = 10;
  let isOpen = false, busy = false, msgs = [], ctx = {}, lastQuote = null;
  let O = null;          // order being confirmed
  let FILES = [];        // files uploaded before an order was started
  try { msgs = JSON.parse(sessionStorage.getItem("rl_ai") || "[]"); if (!Array.isArray(msgs)) msgs = []; } catch { msgs = []; }
  const save = () => { try { sessionStorage.setItem("rl_ai", JSON.stringify(msgs.slice(-40))); } catch {} };

  /* ---------- language + text helpers ---------- */
  const detect = s => /[ەۆێڵڕیک]/.test(s) ? "ku" : /[؀-ۿ]/.test(s) ? "ar" : "en";
  const siteL = () => lang === "en" ? "en" : lang === "ku" ? "ku" : "ar";
  const tr = (k, L) => (T[L] || T.en)[k] ?? T.en[k] ?? k;
  const trf = (k, vars, L) => { let s = tr(k, L); for (const v in vars || {}) s = s.split(`{${v}}`).join(vars[v]); return s; };
  const money = (n, L) => `${Math.round(n).toLocaleString("en-US")} ${L === "en" ? "IQD" : "د.ع"}`;
  const A = (L, ar, en, ku) => L === "ar" ? ar : L === "ku" ? (ku ?? ar) : en;
  const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩", FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
  const fold = s => String(s).toLowerCase()
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/ؤ/g, "و").replace(/ئ/g, "ي")
    .replace(/[گک]/g, "ك").replace(/ڤ/g, "ف").replace(/ی/g, "ي").replace(/ە/g, "ه").replace(/ۆ/g, "و").replace(/ێ/g, "ي").replace(/ڵ/g, "ل").replace(/ڕ/g, "ر")
    .replace(/[٠-٩]/g, d => AR_DIGITS.indexOf(d)).replace(/[۰-۹]/g, d => FA_DIGITS.indexOf(d));
  const norm = s => " " + fold(s).replace(/(\d),(\d{3})/g, "$1$2").replace(/[،,؟?!.:;"'()«»\-_/]/g, " ").replace(/\s+/g, " ").trim() + " ";
  const has = (s, list) => list.some(k => s.includes(fold(k)));
  const pol = () => POL();
  const mname = (p, id, L) => matName(p, id, L);
  const sep = L => L === "en" ? ", " : "، ";

  /* ---------- understanding ---------- */
  const PRODUCT_WORDS = [
    ["sample", ["عينه", "عينات", "سامبل", "sample", "نموونە"]],
    ["loyalty", ["ولاء", "اختام", " ختم", "loyalty", "stamp", "دڵسۆزی", "مۆر"]],
    ["business", ["بزنس", "business", "كارت", " كرت", "كروت", "بطاقه", "بطاقات", "visit card", " card", "بازرگانی"]],
    ["diecut", ["كيس", "اكياس", "مقطع", "مقصوص", "باكدج", "باكج", "باكيج", "die cut", "diecut", " bag", "bags", " pack", "white label", "وايت ليبل", "بڕاو", "پاکێج"]],
    ["logo", ["دائري", "دايري", "مدور", "دوائر", "دائره", "شعار", "لوكو", "لوغو", "لوجو", "مربع", "مستطيل", "circle", "round", "logo", "square", "rectangle", "بازنە", "لۆگۆ", "چوارگۆشە", "لاکێشە"]],
    ["sheet", ["شيت", "sheet", "شیت"]]
  ];
  const MAT_WORDS = {
    holostar: ["هولوغرام نجوم", "هولو نجوم", "هولوغرافي نجوم", "نجوم", "نجمه", "star holo", "holo star", "stars", " star ", "ئەستێرە"],
    plain: ["عادي", "plain", "normal", "standard", "ئاسایی"],
    coated: ["كوتد", "coated", "کۆتد"], vinyl: ["فينيل", "فاينل", "vinyl", "ڤینیل"],
    clear: ["شفاف", "بوليستر", "clear", "transparent", " pet ", "polyester", "ڕوون"],
    holo: ["هولو", "هولوغرام", "قوس قزح", "holo", "rainbow", "هۆلۆ", "کەسکەسۆڵ"]
  };
  const PAPER_WORDS = { jojo: ["جوجو", "jojo", "جۆجۆ"], textured: ["مقمش", "قماش", "textured", "linen", "قوماش"], cotton: ["قطني", "قطن", "cotton", "لۆکە"], coated: ["كوتد", "coated", "کۆتد"] };
  const SHAPE_WORDS = { logo: ["قص حسب", "شكل الشعار", "شكل اللوكو", "حسب الشعار", "حسب اللوكو", "logo shape", "cut to logo", "شێوەی لۆگۆ"], rounded: ["حواف دائريه", "rounded corner sticker"], square: ["مربع", "square", "چوارگۆشە"], rect: ["مستطيل", "rectangle", "لاکێشە"], circle: ["دائري", "دايري", "مدور", "دائره", "circle", "round", "بازنە"] };

  function extract(s) {
    const e = {};
    for (const [id, words] of PRODUCT_WORDS) if (has(s, words)) { e.product = id; break; }
    for (const id in MAT_WORDS) if (has(s, MAT_WORDS[id])) { e.mat = id; break; }
    for (const id in PAPER_WORDS) if (has(s, PAPER_WORDS[id])) { e.paper = id; break; }
    for (const id in SHAPE_WORDS) if (has(s, SHAPE_WORDS[id])) { e.shape = id; break; }
    if (has(s, ["باكدج", "باكج", "باكيج", " pack", "پاکێج"])) e.pack = "raven";
    if (has(s, ["white label", "وايت ليبل", "شعار متجري", "شعار محلي", "my store logo", "لۆگۆی دوکان"])) e.pack = "white";
    const sz = s.match(/(\d+(?:\.\d+)?)\s*(سم|سنتي|سانتي|cm|centimet)/);
    if (sz) e.size = Number(sz[1]);
    let t = s.replace(/(\d+(?:\.\d+)?)\s*(سم|سنتي|سانتي|cm|centimet|ملم|mm)\S*/g, " ").replace(/\d+\s*[x×]\s*\d+/g, " ").replace(/\ba\s?4\b/g, " ");
    t = t.replace(/(\d+)\s*(الاف|الف|k\b|thousand|ههزار)/g, (_, n) => " " + Number(n) * 1000 + " ")
      .replace(/ الفين /g, " 2000 ").replace(/ (الف|thousand|ههزار) /g, " 1000 ")
      .replace(/ (ميه|ميتين|مئه|مائه|hundred|سهد) /g, m => m.includes("ميتين") ? " 200 " : " 100 ")
      .replace(/ (خمسميه|خمسمئه|پێنج سهد) /g, " 500 ");
    const nums = (t.match(/\d+/g) || []).map(Number).filter(n => n >= 1 && n <= 100000);
    if (nums.length) e.qty = Math.max(...nums);
    if (has(s, ["وجهين", "two side", "double side", "2 side", "دوو ڕوو", "دوو رو"])) e.sides = "two";
    else if (has(s, ["وجه واحد", "one side", "single side", "یەک ڕوو"])) e.sides = "one";
    if (has(s, ["زوايا مدوره", "مدوره الزوايا", "حواف دائريه", "rounded", "round corner", "گۆشەی خڕ"])) e.corners = "round";
    return e;
  }

  /* ---------- answers ---------- */
  const starters = L => A(L,
    ["شنو منتجاتكم؟", "كم سعر 100 ستيكر دائري 5 سم؟", "شكد التوصيل؟", "أي خامة تتحمل الماي؟", "شلون أرسل التصميم؟", "ثبّتلي طلب"],
    ["What products do you have?", "How much for 100 circle stickers 5 cm?", "How much is delivery?", "Which material is waterproof?", "How do I send my design?", "Place an order"],
    ["چ بەرهەمێکتان هەیە؟", "نرخی ١٠٠ ستیکەری بازنەیی ٥ سم چەندە؟", "گەیاندن چەندە؟", "کام مادە بەرگەی ئاو دەگرێت؟", "چۆن دیزاینەکەم بنێرم؟", "داواکارییەک جێگیر بکە"]);
  const link = (L, ar, en, ku, href) => ({ label: A(L, ar, en, ku), href });
  const waAct = L => ({ label: A(L, "احجي ويه فريقنا على واتساب", "Chat with our team on WhatsApp", "لە واتساپ قسە لەگەڵ تیمەکەمان بکە"), href: waLink(""), ext: true });
  const plink = (p, L) => ({ label: tr("p_" + p, L), href: `#/p/${p}` });

  const nearSize = n => { const s = sizes(); if (!s.length || n < s[0] - 0.5 || n > s[s.length - 1] + 0.5) return "custom"; return s.reduce((b, x) => Math.abs(x - n) < Math.abs(b - n) ? x : b, s[0]); };
  function cfgFor(e, forOrder) {
    const p = e.product === "sample" ? null : (e.product || (e.pack ? "diecut" : "logo")), params = {};
    if (!p) return null;
    if ((p === "logo" || p === "diecut") && e.size) params.sz = nearSize(e.size);
    if (p === "logo" && e.shape) params.shape = e.shape;
    if (p === "diecut" && e.pack) params.pack = e.pack;
    if (PRODUCTS[p].kind === "sticker" && e.mat) params.mat = e.mat;
    if (PRODUCTS[p].kind === "card") { if (e.paper || e.mat === "coated") params.mat = e.paper || "coated"; if (e.sides) params.sides = e.sides; if (e.corners) params.corners = e.corners; }
    if (forOrder && (p === "sheet" || p === "diecut")) params.src = "custom";   // ordered in chat = customer's own design
    const c = defaultCfg(p, params);
    if (PRODUCTS[p].kind === "card" && e.paper && c.mat !== e.paper) c.mat = e.paper;   // keep it: shows "quote" if not offered
    if (e.qty) c.qty = e.qty;   // keep the asked quantity even if it's not a table row (→ quote)
    return { p, c, params };
  }
  const hrefFor = (p, params) => `#/p/${p}` + (Object.keys(params).length ? "?" + new URLSearchParams(params).toString() : "");
  const uword = (p, L, c = {}) => p === "sheet" ? A(L, "شيت", "sheets", "شیت") : p === "diecut" && c.pack === "raven" ? A(L, "باكدج", "packs", "پاکێج") : A(L, "قطعة", "pcs", "دانە");

  function describeCfg(p, c, L) {
    if (p === "sample") return tr("p_sample", L);
    const mat = mname(p, c.mat, L), cm = A(L, "سم", "cm", "سم");
    const sz = c.sz === "custom" ? tr("sz_custom", L) : `${c.sz} ${cm}`;
    if (p === "logo") return A(L, `ستيكر ${tr("shape_" + c.shape, L)} ${sz} على ${mat}`, `${sz} ${tr("shape_" + c.shape, L).toLowerCase()} stickers on ${mat}`, `ستیکەری ${tr("shape_" + c.shape, L)} ${sz} لەسەر ${mat}`);
    if (p === "sheet") return A(L, `شيت A4 قص مخرّم على ${mat}`, `A4 kiss-cut sheets on ${mat}`, `شیتی A4 کیس‌کەت لەسەر ${mat}`);
    if (p === "diecut") {
      const pk = c.pack === "none" ? "" : ` — ${tr("pk_" + c.pack, L)} (${c.perPack})`;
      return A(L, `ستيكر مقطع ${sz} على ${mat}${pk}`, `${sz} die-cut stickers on ${mat}${pk}`, `ستیکەری بڕاوی ${sz} لەسەر ${mat}${pk}`);
    }
    const size = (PP(p).sizes || []).find(x => x.id === c.size), sz2 = size ? `${size.w}×${size.h} ${A(L, "ملم", "mm", "ملم")}` : tr("sz_custom", L);
    const extra = p === "loyalty" ? A(L, `، ${c.stamps} أختام`, `, ${c.stamps} stamps`, `، ${c.stamps} مۆر`) : "";
    return `${tr("p_" + p, L)} ${sz2}${sep(L)}${tr("sides_" + c.sides, L)}${sep(L)}${mat}${c.corners === "round" ? sep(L) + tr("corner_round", L) : ""}${extra}`;
  }
  const itemLine = (it, L) => it.product === "sample"
    ? `${tr("p_sample", L)} — ${money(it.price, L)}`
    : `${num(it.qty)} ${uword(it.product, L, it.cfg)} · ${describeCfg(it.product, it.cfg, L)} — ${money(it.price, L)}`;
  /* returns an item, or { quote } when that option has no price */
  function makeItem(p, c) {
    const r = priceOf(p, c, Number(c.qty));
    if (r.quote) return { quote: r, p, c: JSON.parse(JSON.stringify(c)) };
    return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), product: p, cfg: JSON.parse(JSON.stringify(c)), qty: Number(c.qty), price: r.total };
  }
  const samplePrice = () => Number(PP("sample").price) || 0;
  const sampleItem = () => samplePrice() ? { id: "s" + Date.now().toString(36), product: "sample", cfg: {}, qty: 1, price: samplePrice() } : null;
  const quoteWA = (p, c, L) => {
    const lines = [tr("q_wa_intro", "ar"), "", `*${tr("p_" + p, "ar")}*`, `• ${describeCfg(p, c, "ar")}`, `• الكمية: ${num(c.qty)} ${uword(p, "ar", c)}`];
    return { label: tr("q_btn", L), href: waLink(lines.join("\n")), ext: true };
  };
  const rowsText = (p, c, L) => qtyRows(p, c).map(q => { const r = priceOf(p, c, q); return `• ${num(q)} ${uword(p, L, c)} → ${r.quote ? tr("q_short", L) : money(r.total, L)}`; }).join("\n");
  function quoteReply(p, c, r, L, prefix = "") {
    const why = trf(r.quote, Object.assign({}, r.vars, r.quote === "q_design" ? { x: money(pol().designComplexFrom, L) } : {}), L);
    if (r.quote === "q_qty") {
      return { text: prefix + A(L, `**${num(c.qty)}** مو من كميات الجدول، فهذي تكون بعرض سعر. هاي أسعار ${describeCfg(p, c, L)}:\n`, `**${num(c.qty)}** isn't one of the table quantities, so it's quoted on request. Prices for ${describeCfg(p, c, L)}:\n`, `**${num(c.qty)}** لە ژمارەکانی خشتەکە نییە، بۆیە بە داوای نرخە. نرخەکانی ${describeCfg(p, c, L)}:\n`) + rowsText(p, c, L),
        actions: [quoteWA(p, c, L)], chips: qtyRows(p, c).slice(0, 5).map(q => `${num(q)} ${uword(p, L, c)} ${tr("p_" + p, L)}`) };
    }
    return { text: prefix + A(L, `هذا الخيار (${describeCfg(p, c, L)}) ما عنده سعر ثابت — ${why}\nدوس «${tr("q_btn", L)}» ونرسلك السعر على واتساب.`, `This option (${describeCfg(p, c, L)}) has no fixed price — ${why}\nTap "${tr("q_btn", L)}" and we'll send the price on WhatsApp.`, `ئەم هەڵبژاردنە (${describeCfg(p, c, L)}) نرخی جێگیری نییە — ${why}\n«${tr("q_btn", L)}» دابگرە و نرخەکەت لە واتساپ بۆ دەنێرین.`),
      actions: [quoteWA(p, c, L), link(L, "افتح بالصفحة", "Open on the page", "لە پەڕەکە بیکەرەوە", `#/p/${p}`)] };
  }

  function quote(e, L) {
    if (e.product === "sample") return info("sample", L);
    const q = cfgFor(e); if (!q) return info("types", L);
    ctx = Object.assign({}, e, { product: q.p });
    const { p, c, params } = q;
    if (!e.qty) c.qty = pickQty(p, c, 100);
    const r = priceOf(p, c, c.qty);
    if (r.quote) { lastQuote = null; return quoteReply(p, c, r, L); }
    const qty = c.qty, uw = uword(p, L, c), rows = qtyRows(p, c);
    lastQuote = makeItem(p, Object.assign(cfgFor(e, true).c, { qty }));
    const per = p === "sheet" ? A(L, "للشيت", "per sheet", "بۆ هەر شیتێک") : p === "diecut" && c.pack === "raven" ? A(L, "للباكدج", "per pack", "بۆ هەر پاکێجێک") : A(L, "للقطعة", "each", "بۆ هەر دانەیەک");
    let text = A(L,
      `💰 **${num(qty)} ${uw}** — ${describeCfg(p, c, L)}:\n**${money(r.total, L)}** (${money(r.unit, L)} ${per}).`,
      `💰 **${num(qty)} ${uw}** — ${describeCfg(p, c, L)}:\n**${money(r.total, L)}** (${money(r.unit, L)} ${per}).`,
      `💰 **${num(qty)} ${uw}** — ${describeCfg(p, c, L)}:\n**${money(r.total, L)}** (${money(r.unit, L)} ${per}).`);
    const big = rows[rows.length - 1];
    if (big && big > qty) { const rb = priceOf(p, c, big); if (!rb.quote) text += A(L, `\nوبـ ${num(big)} يصير السعر ${money(rb.unit, L)} ${per} — توفر ${savingPct(p, c, big)}%.`, `\nAt ${num(big)} it's ${money(rb.unit, L)} ${per} — ${savingPct(p, c, big)}% less.`, `\nبە ${num(big)} نرخ دەبێتە ${money(rb.unit, L)} ${per} — ${savingPct(p, c, big)}% کەمتر.`); }
    if (!e.qty) text += A(L, `\n(حسبتها على ${num(qty)} — الكميات المتوفرة: ${rows.map(num).join("، ")}.)`, `\n(I used ${num(qty)} — available quantities: ${rows.map(num).join(", ")}.)`, `\n(بە ${num(qty)} حیسابم کرد — ژمارە بەردەستەکان: ${rows.map(num).join("، ")}.)`);
    if (designApplies(p, c)) text += A(L, `\nإذا ملفك جاهز للطباعة ما اكو رسوم تصميم؛ التصميم البسيط +${money(pol().designSimple, L)}.`, `\nPrint-ready files have no design fee; simple design +${money(pol().designSimple, L)}.`, `\nفایلی ئامادە تێچووی دیزاینی نییە؛ دیزاینی سادە +${money(pol().designSimple, L)}.`);
    text += A(L, `\n_التوصيل ${money(pol().delivery, L)} للسلة كاملة، ومجاني من ${money(pol().freeDeliveryFrom, L)}._`, `\n_Delivery ${money(pol().delivery, L)} per cart, free from ${money(pol().freeDeliveryFrom, L)}._`, `\n_گەیاندن ${money(pol().delivery, L)} بۆ هەموو سەبەتەکە، بەخۆڕایی لە ${money(pol().freeDeliveryFrom, L)}._`);
    return { text, actions: [{ label: F(L, "order_this"), act: "order-quote" }, link(L, "افتح بالصفحة", "Open on the page", "لە پەڕەکە بیکەرەوە", hrefFor(p, params))],
      chips: A(L, [`وإذا ${num(big)}؟`, "شكد التوصيل؟", "شلون أرسل التصميم؟"], [`What about ${num(big)}?`, "How much is delivery?", "How do I send my design?"], [`ئەی ${num(big)}؟`, "گەیاندن چەندە؟", "چۆن دیزاینەکەم بنێرم؟"]) };
  }

  function info(topic, L, e = {}) {
    const libN = LIB.items.length, sheetsN = LIB.items.filter(i => i.formats.includes("sheet")).length;
    const ex = (p, preset, q) => { const c = Object.assign(defaultCfg(p), preset); const r = priceOf(p, c, q || pickQty(p, c, 100)); return r.quote ? tr("q_short", L) : money(r.total, L); };
    const P = pol(), mats = SMATS().map(m => mname("sheet", m.id, L)).join(sep(L)), papers = CMATS().map(m => mname("business", m.id, L)).join(sep(L));
    const pk = PP("diecut").pack || {};
    switch (topic) {
      case "types": return {
        text: A(L,
          `عدنا 3 منتجات أساسية:\n• **شيتات الستيكرات** — شيت A4 بقص مخرّم فيه 10–25 ستيكر، تصاميم جاهزة أو خاصة.\n• **ستيكرات اللوكو والدائرية** — دائري أو بشكل شعارك، 3–7 سم.\n• **كروت بزنس** — 4 أنواع ورق.\n\nوخدمات إضافية: **ستيكرات مقطعة وباكدجات** جاهزة للبيع، **كروت ولاء**، و**كيس العينات**.`,
          `We have 3 core products:\n• **Sticker sheets** — A4 kiss-cut sheets with 10–25 stickers, ready-made or custom.\n• **Custom logo stickers** — circle or your logo's shape, 3–7 cm.\n• **Business cards** — 4 paper types.\n\nPlus: **die-cut stickers & retail packs**, **loyalty cards** and the **sample bag**.`,
          `سێ بەرهەمی سەرەکیمان هەیە:\n• **شیتی ستیکەر** — شیتی A4 بە کیس‌کەت، ١٠–٢٥ ستیکەر، ئامادە یان تایبەت.\n• **ستیکەری لۆگۆ و بازنەیی** — بازنە یان بە شێوەی لۆگۆکەت، ٣–٧ سم.\n• **کارتی بازرگانی** — ٤ جۆر کاغەز.\n\nهەروەها: **ستیکەری بڕاو و پاکێج**، **کارتی دڵسۆزی** و **کیسەی نموونە**.`),
        actions: ["sheet", "logo", "business"].map(p => plink(p, L)),
        chips: A(L, ["كم سعر 100 ستيكر دائري؟", "شنو الباكدجات؟", "ثبّتلي طلب"], ["Price for 100 circle stickers?", "What are the packs?", "Place an order"], ["نرخی ١٠٠ ستیکەری بازنەیی؟", "پاکێج چییە؟", "داواکارییەک جێگیر بکە"]) };
      case "sheet": return {
        text: A(L, `**شيتات الستيكرات**: شيت A4 (210×297 ملم) بقص مخرّم فيه تقريباً 10–25 ستيكر. تختار من مكتبتنا (${sheetsN} شيت) وتكدر تخلط أكثر من مجموعة، أو تطلب تصميم خاص. الجملة من ${PP("sheet").wholesaleFrom} شيت.\nشيت واحد عادي = ${ex("sheet", {}, 1)}، و10 شيتات = ${ex("sheet", {}, 10)}.`,
          `**Sticker sheets**: A4 (210×297 mm) kiss-cut sheets with about 10–25 stickers. Pick from our library (${sheetsN} sheets) and mix collections, or request a custom design. Wholesale from ${PP("sheet").wholesaleFrom} sheets.\n1 standard sheet = ${ex("sheet", {}, 1)}, 10 sheets = ${ex("sheet", {}, 10)}.`,
          `**شیتی ستیکەر**: شیتی A4 (٢١٠×٢٩٧ ملم) بە کیس‌کەت، نزیکەی ١٠–٢٥ ستیکەر. لە کتێبخانەکەمان (${sheetsN} شیت) هەڵبژێرە و تێکەڵیان بکە، یان دیزاینی تایبەت داوا بکە. کۆ لە ${PP("sheet").wholesaleFrom} شیت.\nیەک شیتی ئاسایی = ${ex("sheet", {}, 1)}، ١٠ شیت = ${ex("sheet", {}, 10)}.`),
        actions: [plink("sheet", L), link(L, "شوف المكتبة", "Browse library", "کتێبخانە ببینە", "#/library")] };
      case "logo": return {
        text: A(L, `**ستيكرات اللوكو والدائرية**: دائري، أو مقصوص حسب شكل اللوكو (+15%)، بمقاسات 3–7 سم. المربع والمستطيل والحواف الدائرية والشكل المخصص بعرض سعر.\n50 ستيكر دائري 3 سم عادي = ${ex("logo", {}, 50)}، و100 = ${ex("logo", {}, 100)}. المقاسات الأكبر تنضرب بمعامل (5 سم ×1.6).`,
          `**Custom logo stickers**: circle, or cut to your logo's shape (+15%), 3–7 cm. Square, rectangle, rounded corners and custom shapes are quoted.\n50 standard 3 cm circles = ${ex("logo", {}, 50)}, 100 = ${ex("logo", {}, 100)}. Larger sizes use a multiplier (5 cm ×1.6).`,
          `**ستیکەری لۆگۆ و بازنەیی**: بازنە، یان بڕاو بە شێوەی لۆگۆ (+15%)، ٣–٧ سم. چوارگۆشە و لاکێشە و گۆشەی خڕ و شێوەی تایبەت بە داوای نرخن.\n٥٠ ستیکەری بازنەیی ٣ سم ئاسایی = ${ex("logo", {}, 50)}، ١٠٠ = ${ex("logo", {}, 100)}. قەبارەی گەورەتر بە ڕێژە لێکدەدرێت (٥ سم ×1.6).`),
        actions: [plink("logo", L)] };
      case "diecut": return {
        text: A(L, `**ستيكرات مقطعة وباكدجات**: كل ستيكر مقصوص على حدود تصميمه، 3–7 سم. الجملة من ${PP("diecut").wholesaleFrom}.\n• بدون تغليف: 10 ستيكرات 3 سم = ${ex("diecut", {}, 10)}\n• **باكدج RavenLab**: كيس شفاف + كرت مطبوع، ${pk.perPack} ستيكرات ${pk.size} سم، جاهز للبيع — باكدج واحد = ${ex("diecut", { pack: "raven" }, 1)}، و10 باكدجات = ${ex("diecut", { pack: "raven" }, 10)}\n• بشعار متجرك (White Label): بعرض سعر.`,
          `**Die-cut stickers & packs**: each sticker cut along its outline, 3–7 cm. Wholesale from ${PP("diecut").wholesaleFrom}.\n• Loose: 10 × 3 cm = ${ex("diecut", {}, 10)}\n• **RavenLab pack**: clear bag + printed card, ${pk.perPack} × ${pk.size} cm stickers, retail-ready — 1 pack = ${ex("diecut", { pack: "raven" }, 1)}, 10 packs = ${ex("diecut", { pack: "raven" }, 10)}\n• Your store's logo (White Label): quoted.`,
          `**ستیکەری بڕاو و پاکێج**: هەر ستیکەرێک بە دەوری دیزاینەکەیدا دەبڕدرێت، ٣–٧ سم. کۆ لە ${PP("diecut").wholesaleFrom}.\n• بێ پێچانەوە: ١٠ ستیکەری ٣ سم = ${ex("diecut", {}, 10)}\n• **پاکێجی RavenLab**: کیسەی ڕوون + کارتی چاپکراو، ${pk.perPack} ستیکەری ${pk.size} سم — یەک پاکێج = ${ex("diecut", { pack: "raven" }, 1)}، ١٠ پاکێج = ${ex("diecut", { pack: "raven" }, 10)}\n• بە لۆگۆی دوکانەکەت: بە داوای نرخ.`),
        actions: [plink("diecut", L), link(L, "الباكدجات", "Packs", "پاکێج", "#/p/diecut?pack=raven")] };
      case "pack": return {
        text: A(L, `**باكدج RavenLab**: ${pk.perPack} ستيكرات مقطعة ${pk.size} سم بكيس شفاف ويّا كرت تغليف مطبوع، جاهز للعرض وإعادة البيع. متوفر بالعادي والهولوغرافي:\n• عادي: باكدج = ${ex("diecut", { pack: "raven", mat: "plain" }, 1)}، 10 = ${ex("diecut", { pack: "raven", mat: "plain" }, 10)}\n• هولو: باكدج = ${ex("diecut", { pack: "raven", mat: "holo" }, 1)}، 10 = ${ex("diecut", { pack: "raven", mat: "holo" }, 10)}\nباقي الخامات أو التغليف بشعار متجرك بعرض سعر.`,
          `**RavenLab pack**: ${pk.perPack} die-cut ${pk.size} cm stickers in a clear bag with a printed header card, ready to display and resell. Available in plain and holographic:\n• Plain: 1 pack = ${ex("diecut", { pack: "raven", mat: "plain" }, 1)}, 10 = ${ex("diecut", { pack: "raven", mat: "plain" }, 10)}\n• Holo: 1 pack = ${ex("diecut", { pack: "raven", mat: "holo" }, 1)}, 10 = ${ex("diecut", { pack: "raven", mat: "holo" }, 10)}\nOther materials or packaging with your store's logo are quoted.`,
          `**پاکێجی RavenLab**: ${pk.perPack} ستیکەری بڕاوی ${pk.size} سم لە کیسەی ڕوون لەگەڵ کارتی چاپکراو، ئامادە بۆ فرۆشتن. بە ئاسایی و هۆلۆگرافی:\n• ئاسایی: پاکێج = ${ex("diecut", { pack: "raven", mat: "plain" }, 1)}، ١٠ = ${ex("diecut", { pack: "raven", mat: "plain" }, 10)}\n• هۆلۆ: پاکێج = ${ex("diecut", { pack: "raven", mat: "holo" }, 1)}، ١٠ = ${ex("diecut", { pack: "raven", mat: "holo" }, 10)}\nمادەکانی تر یان لۆگۆی دوکانەکەت بە داوای نرخن.`),
        actions: [link(L, "صمم باكدجك", "Build your pack", "پاکێجەکەت دروست بکە", "#/p/diecut?pack=raven")] };
      case "business": return {
        text: A(L, `**كروت بزنس**: مقاس 90×50 أو 85×55 ملم، ورق ${papers}، وجه أو وجهين.\n100 كرت جوجو وجه واحد = ${ex("business", { mat: "jojo" }, 100)}، ووجهين = ${ex("business", { mat: "jojo", sides: "two" }, 100)}.\nالحواف الدائرية والكميات فوق 500 بعرض سعر، والسلفنة غير مشمولة.`,
          `**Business cards**: 90×50 or 85×55 mm, on ${papers}, one or two sides.\n100 one-sided jojo cards = ${ex("business", { mat: "jojo" }, 100)}, two-sided = ${ex("business", { mat: "jojo", sides: "two" }, 100)}.\nRounded corners and quantities over 500 are quoted; lamination isn't included.`,
          `**کارتی بازرگانی**: ٩٠×٥٠ یان ٨٥×٥٥ ملم، لەسەر ${papers}، یەک یان دوو ڕوو.\n١٠٠ کارتی جۆجۆ یەک ڕوو = ${ex("business", { mat: "jojo" }, 100)}، دوو ڕوو = ${ex("business", { mat: "jojo", sides: "two" }, 100)}.\nگۆشەی خڕ و زیاتر لە ٥٠٠ بە داوای نرخن؛ لامینەیشن لەخۆ ناگرێت.`),
        actions: [plink("business", L)], chips: A(L, ["شنو أنواع الورق؟", "كروت الولاء شنو؟"], ["Which papers?", "What are loyalty cards?"], ["جۆرەکانی کاغەز؟", "کارتی دڵسۆزی چییە؟"]) };
      case "loyalty": return {
        text: A(L, `**كروت ولاء**: كرت أختام (${(PP("loyalty").stamps || []).join("/")} خانات) مع شعارك وباركود QR، 90×50 أو 85×55 ملم، على ورق مناسب للكتابة والختم (جوجو، مقمش، قطني).\n100 كرت جوجو وجهين = ${ex("loyalty", { mat: "jojo", sides: "two" }, 100)}.`,
          `**Loyalty cards**: stamp cards (${(PP("loyalty").stamps || []).join("/")} boxes) with your logo and a QR code, 90×50 or 85×55 mm, on papers that take pen and stamps (jojo, linen, cotton).\n100 two-sided jojo cards = ${ex("loyalty", { mat: "jojo", sides: "two" }, 100)}.`,
          `**کارتی دڵسۆزی**: کارتی مۆر (${(PP("loyalty").stamps || []).join("/")} خانە) لەگەڵ لۆگۆ و QR، ٩٠×٥٠ یان ٨٥×٥٥ ملم، لەسەر کاغەزی گونجاو بۆ نووسین و مۆر (جۆجۆ، قوماشی، لۆکە).\n١٠٠ کارتی جۆجۆ دوو ڕوو = ${ex("loyalty", { mat: "jojo", sides: "two" }, 100)}.`),
        actions: [plink("loyalty", L)] };
      case "sample": return {
        text: A(L, `**كيس العينات**: نفس الستيكر مطبوع على خاماتنا (${SMATS().length}) بكيس واحد، حتى تقارن اللمعة والملمس بنفسك.\n`, `**Sample bag**: the same sticker printed on our materials (${SMATS().length}) in one bag, so you can compare them yourself.\n`, `**کیسەی نموونە**: هەمان ستیکەر لەسەر مادەکانمان (${SMATS().length}) لە یەک کیسەدا.\n`)
          + (samplePrice() ? A(L, `السعر ${money(samplePrice(), L)}.`, `Price: ${money(samplePrice(), L)}.`, `نرخ: ${money(samplePrice(), L)}.`) : A(L, "سعره بعرض سعر — دوس الزر ونرسلك.", "It's quoted on request — tap the button.", "بە داوای نرخە — دوگمەکە دابگرە.")),
        actions: [samplePrice() ? link(L, "اطلب كيس العينات", "Get the sample bag", "کیسەی نموونە داوا بکە", "#/s/sample") : { label: tr("q_btn", L), href: waLink(tr("q_sample_msg", "ar")), ext: true }] };
      case "materials": return {
        text: A(L, `عدنا ${SMATS().length} خامات للستيكرات:\n`, `We have ${SMATS().length} sticker materials:\n`, `${SMATS().length} مادەمان هەیە بۆ ستیکەر:\n`) + SMATS().map(m => `• **${loc2(m.name, L)}** — ${loc2(m.desc, L)}`).join("\n"),
        actions: [link(L, "شوف صور الخامات", "See material photos", "وێنەی مادەکان ببینە", "#/s/materials")], chips: A(L, ["أي خامة تتحمل الماي؟", "شنو أرخص خامة؟"], ["Which is waterproof?", "Cheapest material?"], ["کام بەرگەی ئاو دەگرێت؟", "هەرزانترین مادە؟"]) };
      case "material": {
        const m = SMATS().find(x => x.id === e.mat); if (!m) return info("materials", L);
        return { text: `**${loc2(m.name, L)}**: ${loc2(m.desc, L)}\n` + A(L, `مثلاً 50 ستيكر مقطع 3 سم = ${ex("diecut", { mat: m.id }, 50)}، وشيت A4 = ${ex("sheet", { mat: m.id }, 1)}.`, `E.g. 50 × 3 cm die-cut = ${ex("diecut", { mat: m.id }, 50)}, one A4 sheet = ${ex("sheet", { mat: m.id }, 1)}.`, `بۆ نموونە ٥٠ ستیکەری بڕاوی ٣ سم = ${ex("diecut", { mat: m.id }, 50)}، یەک شیتی A4 = ${ex("sheet", { mat: m.id }, 1)}.`),
          actions: [link(L, "جرّبها بالمعاينة", "Try it in the preview", "لە پێشبینیندا تاقی بکەرەوە", `#/p/logo?mat=${m.id}`)] };
      }
      case "papers": return {
        text: A(L, "ورق الكروت (كلها A4 قبل القص):\n", "Card papers (all A4 before cutting):\n", "کاغەزی کارت (هەموو A4 پێش بڕین):\n") + CMATS().map(m => `• **${loc2(m.name, L)}** — ${loc2(m.desc, L)}`).join("\n"),
        actions: [plink("business", L)] };
      case "cheapest": return { text: A(L, `أوفر خامات هي **العادي** و**الكوتد** (نفس السعر) 👌 مثلاً شيت A4 = ${ex("sheet", {}, 1)}. بعدها الشفاف، ثم الهولوغرافي، ثم الهولوغرافي نجوم والفينيل.\nإحنا ما ننافس بأرخص سعر، ننافس بالجودة 💚`, `The best-value materials are **standard** and **coated** (same price) 👌 e.g. one A4 sheet = ${ex("sheet", {}, 1)}. Then transparent, holographic, then star holographic and vinyl.\nWe don't compete on the lowest price — we compete on quality 💚`, `باشترین نرخ **ئاسایی** و **کۆتد**ە (هەمان نرخ) 👌 یەک شیتی A4 = ${ex("sheet", {}, 1)}. دواتر ڕوون، هۆلۆگرافی، پاشان هۆلۆگرافی ئەستێرە و ڤینیل.\nئێمە بە کوالیتی کێبڕکێ دەکەین 💚`) };
      case "waterproof": return { text: A(L, "للماي والشمس والاستعمال اليومي (قناني، لابتوب، سيارة) أنصحك بـ **الفينيل** 💪 متين ويقاوم الماي والخدش. العادي والكوتد أنسب للتغليف والاستعمال الداخلي، والشفاف للأسطح الزجاجية والعلب.", "For water, sun and daily use (bottles, laptops, cars) go for **vinyl** 💪 — durable and water/scratch resistant. Standard and coated suit packaging and indoor use; transparent is great on glass and jars.", "بۆ ئاو و خۆر و بەکارهێنانی ڕۆژانە **ڤینیل** باشترە 💪 — بەهێزە و بەرگەی ئاو و خەت دەگرێت. ئاسایی و کۆتد بۆ پێچانەوە و ناوەوە، و ڕوون بۆ شووشە."),
        actions: [link(L, "ستيكرات فينيل", "Vinyl stickers", "ستیکەری ڤینیل", "#/p/logo?mat=vinyl")] };
      case "sizes": return { text: A(L, "المقاسات:\n• ستيكرات اللوكو والمقطعة: 3–7 سم (السعر الأساسي لـ 3 سم ×1، 4 سم ×1.25، 5 سم ×1.6، 6 سم ×2.1، 7 سم ×2.8)\n• الشيت: A4 (210×297 ملم)\n• الكروت: 90×50 أو 85×55 ملم\n• المقاس المخصص: بعرض سعر",
        "Sizes:\n• Logo and die-cut stickers: 3–7 cm (base price at 3 cm ×1, 4 cm ×1.25, 5 cm ×1.6, 6 cm ×2.1, 7 cm ×2.8)\n• Sheets: A4 (210×297 mm)\n• Cards: 90×50 or 85×55 mm\n• Custom sizes: quoted",
        "قەبارەکان:\n• ستیکەری لۆگۆ و بڕاو: ٣–٧ سم (نرخی بنەڕەت بۆ ٣ سم ×1، ٤ سم ×1.25، ٥ سم ×1.6، ٦ سم ×2.1، ٧ سم ×2.8)\n• شیت: A4 (٢١٠×٢٩٧ ملم)\n• کارت: ٩٠×٥٠ یان ٨٥×٥٥ ملم\n• قەبارەی تایبەت: بە داوای نرخ") };
      case "custom": return { text: A(L, "إي أكيد ✂️ بستيكرات اللوكو اختار «قص حسب اللوكو» (+15%) ونقص على حدود شعارك. والمقطعة كلها تنقص على شكل التصميم. الأشكال الثانية والمقاسات المخصصة بعرض سعر.", "Sure ✂️ In logo stickers choose \"cut to logo\" (+15%) and we cut along your logo. Die-cut stickers are always cut to the design. Other shapes and custom sizes are quoted.", "بەڵێ ✂️ لە ستیکەری لۆگۆ «بڕین بە شێوەی لۆگۆ» هەڵبژێرە (+15%). ستیکەری بڕاو هەمیشە بە شێوەی دیزاینەکە دەبڕدرێت. شێوە و قەبارەی تر بە داوای نرخن."),
        actions: [link(L, "قص حسب اللوكو", "Cut to logo", "بڕین بە شێوەی لۆگۆ", "#/p/logo?shape=logo")] };
      case "min": return { text: A(L, `الحد الأدنى لإجمالي الطلب **${money(P.minOrder, L)}** (تكدر تجمع أكثر من منتج). أسعار الجملة تبدأ من: ${PP("sheet").wholesaleFrom} شيت، ${PP("diecut").wholesaleFrom} ستيكر مقطع، ${PP("logo").wholesaleFrom} ستيكر لوكو. وكل ما تزيد الكمية يقل سعر القطعة — مثلاً الستيكر المقطع 3 سم يوفر ${savingPct("diecut", defaultCfg("diecut"), 1000)}% بالـ 1,000.`,
        `Minimum order total is **${money(P.minOrder, L)}** (combine products to reach it). Wholesale starts at ${PP("sheet").wholesaleFrom} sheets, ${PP("diecut").wholesaleFrom} die-cut stickers, ${PP("logo").wholesaleFrom} logo stickers. The more you order the less each piece costs — 3 cm die-cut saves ${savingPct("diecut", defaultCfg("diecut"), 1000)}% at 1,000.`,
        `کەمترین کۆی داواکاری **${money(P.minOrder, L)}**ـە. نرخی کۆ لە ${PP("sheet").wholesaleFrom} شیت، ${PP("diecut").wholesaleFrom} ستیکەری بڕاو، ${PP("logo").wholesaleFrom} ستیکەری لۆگۆ دەست پێدەکات. ستیکەری بڕاوی ٣ سم لە ١٬٠٠٠دا ${savingPct("diecut", defaultCfg("diecut"), 1000)}% پاشەکەوت دەکات.`) };
      case "design": return { text: A(L, `رسوم التصميم:\n• ملف جاهز للطباعة: **مجاناً**\n• تصميم خاص بسيط (ترتيب شعار ونص): **+${money(P.designSimple, L)}**\n• تصميم معقد: يبدأ من **${money(P.designComplexFrom, L)}** ونحدده وياك.`, `Design fees:\n• Print-ready file: **free**\n• Simple custom design (arranging a logo and text): **+${money(P.designSimple, L)}**\n• Complex design: from **${money(P.designComplexFrom, L)}**, priced with you.`, `تێچووی دیزاین:\n• فایلی ئامادە: **بەخۆڕایی**\n• دیزاینی سادە: **+${money(P.designSimple, L)}**\n• دیزاینی ئاڵۆز: لە **${money(P.designComplexFrom, L)}**.`) };
      case "file": return { text: A(L, "أفضل ملف: **PNG بخلفية شفافة بدقة 300 DPI**، أو PDF / AI. اترك 2–3 ملم فراغ حول التصميم.\nتكدر ترفعه هنا بالمحادثة 📎 أو من صفحة المنتج. الملف الجاهز للطباعة بدون رسوم تصميم ✂️", "Best file: **PNG with transparent background at 300 DPI**, or PDF / AI. Leave 2–3 mm around the design.\nUpload it right here in the chat 📎 or on the product page. Print-ready files have no design fee ✂️", "باشترین فایل: **PNG بە پشتی ڕوون و 300 DPI**، یان PDF / AI. ٢–٣ ملم بۆشایی بهێڵەوە.\nلێرە لە چاتەکەدا باری بکە 📎 یان لە پەڕەی بەرهەمەکە. فایلی ئامادە تێچووی دیزاینی نییە ✂️"),
        chips: A(L, ["ما عندي تصميم", "ثبّتلي طلب"], ["I don't have a design", "Place an order"], ["دیزاینم نییە", "داواکارییەک جێگیر بکە"]) };
      case "nodesign": return { text: A(L, `ولا يهمك 😄 تكدر تختار من مكتبتنا (${libN} تصميم) للشيتات والمقطعة. أو نصمملك: التصميم البسيط +${money(P.designSimple, L)}، والمعقد يبدأ من ${money(P.designComplexFrom, L)}.`,
        `No problem 😄 Pick from our library (${libN} designs) for sheets and die-cut stickers. Or we design it: simple +${money(P.designSimple, L)}, complex from ${money(P.designComplexFrom, L)}.`,
        `کێشە نییە 😄 لە کتێبخانەکەمان (${libN} دیزاین) هەڵبژێرە. یان دیزاینی دەکەین: سادە +${money(P.designSimple, L)}، ئاڵۆز لە ${money(P.designComplexFrom, L)}.`),
        actions: [link(L, "المكتبة", "Library", "کتێبخانە", "#/library")] };
      case "proof": return { text: A(L, "أكيد ✅ بعد الطلب نرسلك معاينة على واتساب، وما نطبع إلا بعد موافقتك.", "Yes ✅ after you order we send a proof on WhatsApp, and we only print once you approve.", "بەڵێ ✅ دوای داواکردن لە واتساپ پێشبینینت بۆ دەنێرین، و تەنها دوای ڕەزامەندیت چاپ دەکەین.") };
      case "delivery": return { text: A(L, `نوصل لكل محافظات العراق 🚚 التوصيل **${money(P.delivery, L)}** مرة وحدة للسلة كاملة، و**مجاني** للطلبات من ${money(P.freeDeliveryFrom, L)}. الحد الأدنى للطلب ${money(P.minOrder, L)}، والدفع عند الاستلام.`, `We deliver to every province in Iraq 🚚 Delivery is **${money(P.delivery, L)}**, once per cart, and **free** for orders from ${money(P.freeDeliveryFrom, L)}. Minimum order ${money(P.minOrder, L)}; cash on delivery.`, `بۆ هەموو پارێزگاکانی عێراق دەگەیەنین 🚚 گەیاندن **${money(P.delivery, L)}**، یەکجار بۆ هەموو سەبەتەکە، و **بەخۆڕایی** لە ${money(P.freeDeliveryFrom, L)}. کەمترین داواکاری ${money(P.minOrder, L)}؛ پارەدان لە کاتی وەرگرتن.`) };
      case "time": return { text: A(L, "مدة التجهيز تعتمد على الكمية والخامة، ونحددها بالضبط ويه تأكيد الطلب ⏱️ الطلبات الصغيرة عادةً أسرع.", "Production time depends on quantity and material — we confirm the exact time with your order ⏱️ Small orders are usually quicker.", "کاتی ئامادەکردن پەیوەستە بە ژمارە و مادە — لەگەڵ جێگیرکردنی داواکاری کاتی ورد دیاری دەکەین ⏱️"), actions: [waAct(L)] };
      case "payment": return { text: A(L, "الدفع **عند الاستلام** 💵 إذا تحتاج طريقة ثانية اسألنا على واتساب.", "Payment is **cash on delivery** 💵 Need another method? Ask us on WhatsApp.", "پارەدان **لە کاتی وەرگرتن**ە 💵 ڕێگایەکی ترت دەوێت؟ لە واتساپ لێمان بپرسە."), actions: [waAct(L)] };
      case "library": {
        const cats = LIB.categories.map(c => c.name[L] || c.name.en || c.id).join(sep(L));
        return { text: A(L, `مكتبتنا بيها **${libN} تصميم** بـ ${LIB.categories.length} تصنيفات: ${cats}.\nالشيتات تنطلب كشيتات A4 (وتكدر تخلط مجموعات)، والستيكرات المفردة تنطلب مقطعة أو بباكدجات.`, `Our library has **${libN} designs** in ${LIB.categories.length} categories: ${cats}.\nSheets are ordered as A4 sheets (mix collections freely); single stickers go die-cut or in packs.`, `کتێبخانەکەمان **${libN} دیزاین**ی هەیە لە ${LIB.categories.length} پۆلدا: ${cats}.\nشیتەکان وەک شیتی A4؛ ستیکەرە تاکەکان بڕاو یان لە پاکێجدا.`),
          actions: [link(L, "افتح المكتبة", "Open the library", "کتێبخانە بکەرەوە", "#/library")] };
      }
      case "contact": return { text: A(L, "تدلل 🙏 تكدر تحجي ويه فريقنا مباشرة على واتساب: +964 777 368 5433", "Of course 🙏 talk to our team directly on WhatsApp: +964 777 368 5433", "فەرموو 🙏 ڕاستەوخۆ لە واتساپ قسە لەگەڵ تیمەکەمان بکە: +964 777 368 5433"), actions: [waAct(L)] };
      case "location": return { text: A(L, "تفاصيل المكان وأوقات الدوام تاخذها مباشرة من فريقنا على واتساب.", "For our location and opening hours, message the team on WhatsApp.", "بۆ شوێن و کاتی دەوام، لە واتساپ نامە بۆ تیمەکە بنێرە."), actions: [waAct(L)] };
      case "greet": return { text: A(L, "هلا بيك 👋 آني **رافن**، مساعد RavenLab. اسألني عن الستيكرات والكروت، الأسعار، الخامات، المقاسات، التوصيل — أو أثبتلك طلبك هنا مباشرة.", "Hi 👋 I'm **Raven**, RavenLab's assistant. Ask me about stickers and cards, prices, materials, sizes, delivery — or I can confirm your order right here.", "سڵاو 👋 من **ڕەیڤن**م، یاریدەدەری RavenLab. دەربارەی ستیکەر و کارت، نرخ، مادە، قەبارە و گەیاندن بپرسە — یان لێرە داواکارییەکەت جێگیر دەکەم."), chips: starters(L) };
      case "thanks": return { text: A(L, "تدلل! 💚 إذا عندك أي سؤال ثاني آني هنا.", "Anytime! 💚 I'm here if you have another question.", "شایەنی نییە! 💚 هەر پرسیارێکی ترت هەبوو لێرەم.") };
      default: return { text: A(L, "ما فهمت عليك زين 🙏 أكدر أساعدك بالأسعار، الخامات، المقاسات، الملفات، التوصيل، وتثبيت الطلب. جرب تسألني بطريقة ثانية، أو احجي ويه فريقنا.", "Sorry, I didn't quite get that 🙏 I can help with prices, materials, sizes, files, delivery and placing orders. Try asking another way, or talk to our team.", "ببورە، باش تێنەگەیشتم 🙏 دەتوانم یارمەتیت بدەم لە نرخ، مادە، قەبارە، فایل، گەیاندن و جێگیرکردنی داواکاری. بە شێوەیەکی تر بپرسە، یان قسە لەگەڵ تیمەکەمان بکە."),
        chips: starters(L), actions: [waAct(L)] };
    }
  }
  const loc2 = (o, L) => o ? (o[L] || o.en || o.ar || "") : "";

  const PRICE_WORDS = ["سعر", "اسعار", "بكم", " كم ", " شكد ", "شكد ", "كلفه", "تكلفه", "يكلف", "price", "cost", "how much", "quote", "اذا 1000", "what about", "نرخ", "چەندە", " بە چەند", " چەند ", "ئەی "];
  const ORDER_WORDS = ["ثبتلي", "اثبت", "ثبت الطلب", "احجز", "اشتري", "اريد اطلب", "ابي اطلب", "اطلب", "طلبيه", "checkout", "place an order", "confirm my order", " buy", "i want to order", "order now", "داوا دەکەم", "داواکارییەک جێگیر", "جێگیر بکە", "دەمەوێت داوا", "بیکڕم", "دەکڕم"];
  function brain(raw, L) {
    const s = norm(raw), e0 = extract(s);
    const priceAsk = has(s, PRICE_WORDS);
    const e = (!e0.product && ctx.product && (priceAsk || e0.qty)) ? Object.assign({}, ctx, e0) : e0;
    const words = s.trim().split(" ").length;
    if (!s.trim()) return info("greet", L);
    if (words <= 4 && has(s, [" هلا", "مرحبا", "السلام", "شلونك", "شلونكم", "هاي ", " hi ", "hello", " hey", "صباح", "مساء", "good morning", "good evening", "سڵاو", "چۆنی", "بەیانی باش"])) return info("greet", L);
    if (has(s, ["شكرا", "تسلم", "مشكور", "يسلمو", "thank", "thx", "appreciate", "سوپاس", "دەستخۆش"])) return info("thanks", L);
    if (has(s, ORDER_WORDS)) {
      if (e0.product === "sample") { const si = sampleItem(); return si ? startOrder(L, { item: si }) : info("sample", L); }
      if (e0.product && e0.qty) { const q = cfgFor(e0, true), it = makeItem(q.p, q.c); return it.quote ? quoteReply(q.p, q.c, it.quote, L) : startOrder(L, { item: it }); }
      return startOrder(L);
    }
    if (has(s, ["موظف", "انسان", "بشر", "احجي ويه", "واتساب", "whatsapp", "human", "agent", "real person", "رقمكم", "رقم التلفون", "phone number", "contact", "تواصل", "واتساپ", "پەیوەندی"])) return info("contact", L);
    if (has(s, ["توصيل", "توصلون", "شحن", "محافظه", "محافظات", "بغداد", "البصره", "اربيل", "الموصل", "النجف", "كربلاء", "delivery", "deliver", "shipping", "ship ", "گەیاندن", "دەگەیەنن", "هەولێر", "سلێمانی", "دهۆک", "کەرکووک"]) && !e0.product) return info("delivery", L);
    if (has(s, ["رسوم التصميم", "سعر التصميم", "كلفه التصميم", "تصميم بسيط", "تصميم معقد", "design fee", "design cost", "تێچووی دیزاین"])) return info("design", L);
    if (e.pack === "raven" && !e0.qty && !has(s, ["سعر", " كم ", "شكد", "price", "how much", "cost", "نرخ", "چەند"])) return info("pack", L);
    if (e0.qty && e.product) return quote(e, L);
    if (priceAsk && (e.product || e.qty || e.size || e.mat || e.pack)) return quote(e, L);
    if (has(s, ["مكتبه", "جاهزه", "تصاميم جاهزه", "تصاميمكم", "library", "ready made", "premade", "ready-made", "designs do you have", "کتێبخانە", "ئامادە"])) return info("library", L);
    if (has(s, ["ما عندي تصميم", "ماعندي تصميم", "تصممون", "تصمملي", "تصميم لي", "صمم لي", "don't have a design", "dont have a design", "no design", "design it for me", "design for me", "دیزاینم نییە", "دیزاینم نیه", "بۆم دیزاین"])) return info("nodesign", L);
    if (has(s, ["ملف", "صيغه", "دقه", "dpi", " png", " pdf", " ai ", "ارسل التصميم", "ادز التصميم", "ارفع", "file", "artwork", "upload", "format", "resolution", "send my design", "send the design", "فایل", "بنێرم", "باربکەم", "بارکردن"])) return info("file", L);
    if (has(s, ["ماي", "مي ", "مايه", "يتحمل", "مطر", "شمس", "خارجي", "سياره", "قنينه", "قناني", "waterproof", "water", "outdoor", "durable", " car ", " cars", "bottle", " sun ", "ئاو", "باران", "خۆر", "ئۆتۆمبێل", "بوتڵ", "بەرگە"])) return info("waterproof", L);
    if (has(s, ["معاينه", "اشوف قبل", "بروفه", "قبل الطباعه", " proof", "preview", "approve", "see it before", "پێشبینین", "پێش چاپ"])) return info("proof", L);
    if (has(s, ["توصيل", "شحن", "delivery", "shipping", "گەیاندن"])) return info("delivery", L);
    if (has(s, ["كم يوم", "وكت", "وقت", "متى", "يخلص", "مده", "how long", "turnaround", "how many days", "when will", "ready in", "چەند ڕۆژ", "کەی ", "ماوە"])) return info("time", L);
    if (has(s, ["دفع", "ادفع", "كاش", "زين كاش", "فيزا", "ماستر", "payment", " pay", "cash", "card payment", "پارەدان", "پارە "])) return info("payment", L);
    if (has(s, ["اقل كميه", "اقل عدد", "اقل شي", "اقل طلب", "الحد الادنى", "minimum", " min ", "smallest order", "least", "کەمترین"])) return info("min", L);
    if (has(s, ["خصم", "تخفيض", "جمله", "كميه كبيره", "كميات", "discount", "bulk", "wholesale", "offer", "cheaper if", "داشکاندن"])) return info("min", L);
    if (has(s, ["ارخص", "رخيص", "اقتصادي", "cheapest", "cheap", "budget", "lowest price", "هەرزان"])) return info("cheapest", L);
    if (has(s, ["شكل خاص", "شكل مخصص", "غير دائري", "مو دائري", "custom shape", "any shape", "my own shape", "شێوەی تایبەت"])) return info("custom", L);
    if (e.mat && !e.product) return info("material", L, e);
    if (has(s, ["ورق الكروت", "ورق الكرت", "انواع الورق", "paper types", "card paper", "which paper", "papers", "جۆرەکانی کاغەز", "کاغەزی کارت"]) || (e.paper && (e.product === "business" || e.product === "loyalty"))) return info("papers", L);
    if (has(s, ["خامه", "خامات", "مواد", "نوع الورق", "material", "materials", "مادە", "مادەکان"])) return info("materials", L);
    if (has(s, ["مقاس", "مقاسات", "قياس", "حجم", "احجام", "size", "sizes", "dimension", "قەبارە"]) && !e.product) return info("sizes", L);
    if (has(s, ["وين مكانكم", "وين محلكم", "عنوان", "موقعكم", "دوام", "location", "address", "opening hours", "where are you", "شوێن", "ناونیشان"])) return info("location", L);
    if (has(s, ["فرق", "الفرق", "انواع", "شنو عدكم", "منتجات", "منتجاتكم", "شتسوون", "خدمات", "تسوون", "difference", "products", "what do you", "types", "services", "بەرهەم", "جۆرەکان", "جیاوازی"]) && !e.product) return info("types", L);
    if (priceAsk) return info("types", L);
    if (e.pack) return info("pack", L);
    if (e.product) return info(e.product, L);
    return info("fallback", L);
  }

  /* ============================================================
     ORDER CONFIRMATION FLOW
     ============================================================ */
  const FL = {
    ar: {
      order_this: "🧾 ثبّت هذا الطلب", yes_cart: "إي، ثبّت السلة", new_order: "طلب جديد", no_continue: "لا، كمّل", add_more: "أضيف منتج ثاني", later: "بعدين على واتساب",
      done_files: "خلصت، كمّل", none: "ماكو", confirm: "✅ ثبّت الطلب", edit: "✏️ تعديل", cancel: "❌ إلغاء", start_order: "ثبّتلي طلب",
      e_items: "المنتجات", e_files: "الملفات", e_name: "الاسم", e_phone: "الرقم", e_city: "المحافظة", e_address: "العنوان",
      wa_send: "أرسل الطلب على واتساب", wa_follow: "تابع طلبك على واتساب",
      cart: (n, total, list) => `عندك **${n}** منتج بالسلة (${total}):\n${list}\nنثبتهن؟`,
      product: "تمام 👌 شنو تريد تطلب؟ اختار من الأزرار، أو اكتب مثل: «500 ستيكر دائري 5 سم فينيل».",
      product_again: "ما عرفت أي منتج تقصد 🙏 اختار من الأزرار:",
      qty: (u, name) => `كم ${u} تريد من **${name}**؟ اختار من الكميات:`, qty_bad: "اكتب العدد بالأرقام، مثلاً 100 🙏",
      added: (line) => `ضفت: **${line}** ✅\nتريد تضيف منتج ثاني؟`,
      files: "هسه ارفع ملفات التصميم هنا 📎 (صور، PDF، AI) — اضغط زر المشبك أو اسحب الملفات للمحادثة.\nإذا راح تدزها بعدين على واتساب اختار «بعدين».",
      files_ok: n => `وصلتني **${n}** ${n === 1 ? "ملف" : "ملفات"} ✅ تريد تضيف بعد؟`, files_wait: "بانتظار الملفات 📎 أو اختار «بعدين».",
      name: "شنو اسمك الكريم؟", phone: "رقم موبايلك؟ (مثل 07701234567)", phone_bad: "الرقم مو مضبوط 🙏 اكتبه هيج: 07XXXXXXXXX",
      city: "بيا محافظة؟", address: "العنوان بالتفصيل (المنطقة، الشارع، أقرب نقطة دالة):", address_bad: "اكتب العنوان بتفصيل أكثر شوية 🙏",
      notes: "اكو ملاحظات على الطلب؟ إذا ماكو اختار «ماكو».",
      review: "راجع طلبك 👇", total: "الإجمالي", sub: "المجموع", deliv: "التوصيل", free: "مجاني", below_min: (m, l) => `الحد الأدنى للطلب ${m} — باقي ${l}. تريد تضيف منتج ثاني؟`, cod: "الدفع عند الاستلام", files_l: "الملفات", files_later: "راح ترسلها على واتساب", notes_l: "ملاحظات",
      edit_what: "شنو تريد تعدل؟", sending: "جاري تثبيت الطلب ورفع الملفات… ⏳",
      done_server: (id, phone) => `تم تثبيت طلبك ✅\nرقم الطلب: **${id}**\nفريقنا راح يتواصل وياك على ${phone} ويرسلك المعاينة قبل الطباعة. شكراً لثقتك 💚`,
      done_local: (id, f) => `سجلت طلبك برقم **${id}** ✅\nحتى يوصل لفريقنا، دوس الزر وارسله على واتساب${f ? "، وارفق ملفات التصميم بنفس المحادثة" : ""}.`,
      server_fail: "ما كدرت أوصل للسيرفر هسه 😕 ",
      cancelled: "لغيت الطلب. إذا تحتاج شي ثاني آني هنا 👋",
      got_files: n => `وصلني ${n === 1 ? "الملف" : n + " ملفات"} ✅ تريد نثبت طلب بيه؟`,
      too_big: n => `الملف «${n}» كبير (أكثر من 15MB) 🙏 ارسله على واتساب.`, too_many: "وصلت للحد الأعلى من الملفات بالمحادثة؛ الباقي ارسله على واتساب.",
      empty: "ما بقى منتجات بالطلب. شنو تريد تطلب؟"
    },
    en: {
      order_this: "🧾 Order this", yes_cart: "Yes, order my cart", new_order: "New order", no_continue: "No, continue", add_more: "Add another product", later: "Later on WhatsApp",
      done_files: "Done, continue", none: "None", confirm: "✅ Confirm order", edit: "✏️ Edit", cancel: "❌ Cancel", start_order: "Place an order",
      e_items: "Products", e_files: "Files", e_name: "Name", e_phone: "Phone", e_city: "Province", e_address: "Address",
      wa_send: "Send the order on WhatsApp", wa_follow: "Follow up on WhatsApp",
      cart: (n, total, list) => `You have **${n}** item(s) in your cart (${total}):\n${list}\nShall I order them?`,
      product: "Great 👌 What would you like to order? Pick a button, or type e.g. \"500 circle stickers 5 cm vinyl\".",
      product_again: "I couldn't tell which product you mean 🙏 pick one:",
      qty: (u, name) => `How many ${u} of **${name}**? Pick a quantity:`, qty_bad: "Please type the number, e.g. 100 🙏",
      added: (line) => `Added: **${line}** ✅\nAdd another product?`,
      files: "Now upload your design files here 📎 (images, PDF, AI) — tap the paperclip or drag files into the chat.\nIf you'll send them later on WhatsApp, choose \"Later\".",
      files_ok: n => `Got **${n}** file${n === 1 ? "" : "s"} ✅ Add more?`, files_wait: "Waiting for your files 📎 or choose \"Later\".",
      name: "What's your name?", phone: "Your mobile number? (e.g. 07701234567)", phone_bad: "That number doesn't look right 🙏 use this format: 07XXXXXXXXX",
      city: "Which province?", address: "Full address (area, street, nearest landmark):", address_bad: "Please add a bit more detail to the address 🙏",
      notes: "Any notes for the order? If not, choose \"None\".",
      review: "Review your order 👇", total: "Total", sub: "Subtotal", deliv: "Delivery", free: "Free", below_min: (m, l) => `The minimum order is ${m} — ${l} to go. Add another product?`, cod: "Cash on delivery", files_l: "Files", files_later: "will be sent on WhatsApp", notes_l: "Notes",
      edit_what: "What would you like to change?", sending: "Confirming your order and uploading files… ⏳",
      done_server: (id, phone) => `Your order is confirmed ✅\nOrder number: **${id}**\nOur team will contact you on ${phone} and send a proof before printing. Thank you 💚`,
      done_local: (id, f) => `Your order is saved as **${id}** ✅\nTo get it to our team, tap the button and send it on WhatsApp${f ? " — and attach your design files in the same chat" : ""}.`,
      server_fail: "I couldn't reach the server right now 😕 ",
      cancelled: "Order cancelled. I'm here if you need anything else 👋",
      got_files: n => `Got ${n === 1 ? "your file" : n + " files"} ✅ Shall we place an order with ${n === 1 ? "it" : "them"}?`,
      too_big: n => `"${n}" is too large (over 15MB) 🙏 please send it on WhatsApp.`, too_many: "That's the file limit for the chat; send the rest on WhatsApp.",
      empty: "No products left in the order. What would you like to order?"
    },
    ku: {
      order_this: "🧾 ئەمە داوا بکە", yes_cart: "بەڵێ، سەبەتەکە جێگیر بکە", new_order: "داواکاری نوێ", no_continue: "نەخێر، بەردەوام بە", add_more: "بەرهەمێکی تر زیاد بکە", later: "دواتر لە واتساپ",
      done_files: "تەواو، بەردەوام بە", none: "نییە", confirm: "✅ داواکاری جێگیر بکە", edit: "✏️ گۆڕین", cancel: "❌ هەڵوەشاندنەوە", start_order: "داواکارییەک جێگیر بکە",
      e_items: "بەرهەمەکان", e_files: "فایلەکان", e_name: "ناو", e_phone: "ژمارە", e_city: "پارێزگا", e_address: "ناونیشان",
      wa_send: "ناردنی داواکاری لە واتساپ", wa_follow: "بەدواداچوون لە واتساپ",
      cart: (n, total, list) => `**${n}** بەرهەمت لە سەبەتەدا هەیە (${total}):\n${list}\nجێگیریان بکەم؟`,
      product: "باشە 👌 چیت دەوێت داوا بکەیت؟ دوگمەیەک هەڵبژێرە، یان بنووسە وەک: «٥٠٠ ستیکەری بازنەیی ٥ سم ڤینیل».",
      product_again: "نەمزانی مەبەستت کام بەرهەمە 🙏 یەکێک هەڵبژێرە:",
      qty: (u, name) => `چەند ${u} لە **${name}** دەوێت؟ ژمارەیەک هەڵبژێرە:`, qty_bad: "تکایە ژمارەکە بنووسە، بۆ نموونە ١٠٠ 🙏",
      added: (line) => `زیادکرا: **${line}** ✅\nبەرهەمێکی تر زیاد دەکەیت؟`,
      files: "ئێستا فایلەکانی دیزاین لێرە باربکە 📎 (وێنە، PDF، AI) — دوگمەی گیرە دابگرە یان فایلەکان ڕابکێشە بۆ چاتەکە.\nئەگەر دواتر لە واتساپ دەینێریت، «دواتر» هەڵبژێرە.",
      files_ok: n => `**${n}** فایل گەیشت ✅ زیاتر زیاد دەکەیت؟`, files_wait: "چاوەڕێی فایلەکانم 📎 یان «دواتر» هەڵبژێرە.",
      name: "ناوت چییە؟", phone: "ژمارەی مۆبایلەکەت؟ (وەک 07501234567)", phone_bad: "ژمارەکە دروست نییە 🙏 بەم شێوەیە بینووسە: 07XXXXXXXXX",
      city: "کام پارێزگا؟", address: "ناونیشانی ورد (گەڕەک، شەقام، نزیکترین شوێنی دیار):", address_bad: "تکایە ناونیشانەکە کەمێک وردتر بنووسە 🙏",
      notes: "تێبینیت هەیە بۆ داواکارییەکە؟ ئەگەر نا، «نییە» هەڵبژێرە.",
      review: "داواکارییەکەت پێدا بچۆرەوە 👇", total: "کۆی گشتی", sub: "کۆی لاوەکی", deliv: "گەیاندن", free: "بەخۆڕایی", below_min: (m, l) => `کەمترین داواکاری ${m}ـە — ${l}ی ماوە. بەرهەمێکی تر زیاد دەکەیت؟`, cod: "پارەدان لە کاتی وەرگرتن", files_l: "فایلەکان", files_later: "لە واتساپ دەنێردرێن", notes_l: "تێبینی",
      edit_what: "چی دەگۆڕیت؟", sending: "داواکارییەکەت جێگیر دەکرێت و فایلەکان بار دەکرێن… ⏳",
      done_server: (id, phone) => `داواکارییەکەت جێگیر کرا ✅\nژمارەی داواکاری: **${id}**\nتیمەکەمان لەسەر ${phone} پەیوەندیت پێوە دەکات و پێش چاپ پێشبینینت بۆ دەنێرێت. سوپاس بۆ متمانەت 💚`,
      done_local: (id, f) => `داواکارییەکەت بە ژمارەی **${id}** تۆمار کرا ✅\nبۆ ئەوەی بگاتە تیمەکەمان، دوگمەکە دابگرە و لە واتساپ بینێرە${f ? "، و فایلەکانی دیزاین لە هەمان گفتوگۆدا هاوپێچ بکە" : ""}.`,
      server_fail: "ئێستا نەمتوانی بگەمە سێرڤەر 😕 ",
      cancelled: "داواکارییەکە هەڵوەشێنرایەوە. هەر شتێکی ترت پێویست بوو لێرەم 👋",
      got_files: n => `${n === 1 ? "فایلەکەت" : n + " فایل"} گەیشت ✅ داواکارییەکی پێ جێگیر بکەین؟`,
      too_big: n => `«${n}» زۆر گەورەیە (زیاتر لە 15MB) 🙏 لە واتساپ بینێرە.`, too_many: "ئەمە سنووری فایلەکانی چاتە؛ ئەوانی تر لە واتساپ بنێرە.",
      empty: "هیچ بەرهەمێک لە داواکارییەکەدا نەماوە. چیت دەوێت داوا بکەیت؟"
    }
  };
  const F = (L, k) => (FL[L] || FL.ar)[k];
  const PROVINCES = {
    ar: ["بغداد", "البصرة", "نينوى", "أربيل", "السليمانية", "دهوك", "كركوك", "النجف", "كربلاء", "بابل", "الأنبار", "ديالى", "صلاح الدين", "واسط", "ميسان", "ذي قار", "المثنى", "القادسية", "حلبجة"],
    en: ["Baghdad", "Basra", "Nineveh", "Erbil", "Sulaymaniyah", "Duhok", "Kirkuk", "Najaf", "Karbala", "Babil", "Anbar", "Diyala", "Salahaddin", "Wasit", "Maysan", "Dhi Qar", "Muthanna", "Qadisiyah", "Halabja"],
    ku: ["بەغدا", "بەسرە", "نەینەوا", "هەولێر", "سلێمانی", "دهۆک", "کەرکووک", "نەجەف", "کەربەلا", "بابل", "ئەنبار", "دیالە", "سەڵاحەدین", "واست", "مەیسان", "زیقار", "موسەننا", "قادسیە", "هەڵەبجە"]
  };
  // does the text mean FL key k (button label in any language, or common words)?
  const EXTRA = {
    yes: ["اي", "ايه", "نعم", "اوكي", "تمام", "yes", "ok", "okay", "sure", "yep", "بەڵێ", "باشە", "ئەرێ"],
    no: ["لا", "كلا", "no", "nope", "نەخێر", "نا"],
    later: ["بعدين", "بعد شوي", "واتساب", "later", "whatsapp", "دواتر", "واتساپ"],
    none: ["ماكو", "لا", "لا شي", "none", "no", "nothing", "نییە", "نیە", "هیچ"],
    cancel: ["الغاء", "الغي", "بطلت", "cancel", "stop", "هەڵوەشاندنەوە", "هەڵیوەشێنەوە", "پاشگەز"]
  };
  function is(text, key, extra) {
    const s = norm(text).trim();
    const labels = ["ar", "en", "ku"].map(l => FL[l][key]).filter(x => typeof x === "string").map(x => norm(x).trim());
    if (labels.includes(s)) return true;
    return extra ? EXTRA[extra].some(w => s === fold(w) || s.startsWith(fold(w) + " ")) : false;
  }
  function normPhone(s) {
    let d = fold(s).replace(/\D/g, "");
    if (d.startsWith("00964")) d = d.slice(5); else if (d.startsWith("964")) d = d.slice(3);
    if (d.length === 10 && d.startsWith("7")) d = "0" + d;
    return /^07\d{9}$/.test(d) ? d : null;
  }
  const productChips = L => ["sheet", "logo", "diecut", "business", "loyalty", "sample"].map(p => tr("p_" + p, L));
  const reply = (text, chips = [], actions = []) => ({ text, chips, actions });

  function startOrder(L, opts = {}) {
    O = { L, step: null, items: [], files: FILES.splice(0), fromCart: false, editing: false };
    if (opts.item) { O.items.push(opts.item); return ask("more"); }
    if (cart.length) return ask("cart");
    return ask("product");
  }
  function ask(step) {
    O.step = step;
    const L = O.L;
    switch (step) {
      case "cart": {
        const total = cartTotals(cart).sub;
        return reply(F(L, "cart")(cart.length, money(total, L), cart.map(i => "• " + itemLine(i, L)).join("\n")), [F(L, "yes_cart"), F(L, "new_order"), F(L, "cancel")]);
      }
      case "product": return reply(F(L, "product"), productChips(L));
      case "qty": { const q = cfgFor(Object.assign({}, O.pending, { qty: 0 }), true); return reply(F(L, "qty")(uword(q.p, L, q.c), tr("p_" + q.p, L)), qtyRows(q.p, q.c).map(String)); }
      case "more": return reply(F(L, "added")(itemLine(O.items[O.items.length - 1], L)), [F(L, "no_continue"), F(L, "add_more")]);
      case "files": return reply(F(L, "files"), [F(L, "later")]);
      case "name": return reply(F(L, "name"));
      case "phone": return reply(F(L, "phone"));
      case "city": return reply(F(L, "city"), PROVINCES[L].slice(0, 9));
      case "address": return reply(F(L, "address"));
      case "notes": return reply(F(L, "notes"), [F(L, "none")]);
      case "edit": return reply(F(L, "edit_what"), ["e_items", "e_files", "e_name", "e_phone", "e_city", "e_address"].map(k => F(L, k)));
      case "review": {
        const k = cartTotals(O.items);
        const f = O.files.length ? `${O.files.length} — ${O.files.map(x => x.name).slice(0, 4).join("، ")}${O.files.length > 4 ? "…" : ""}` : F(L, "files_later");
        const text = `${F(L, "review")}\n${O.items.map(i => "• " + itemLine(i, L)).join("\n")}\n${F(L, "sub")}: ${money(k.sub, L)} · ${F(L, "deliv")}: ${k.free ? F(L, "free") : money(k.delivery, L)}\n**${F(L, "total")}: ${money(k.total, L)}** (${F(L, "cod")})\n📎 ${F(L, "files_l")}: ${f}\n👤 ${O.name} · ${O.phone}\n📍 ${O.city} — ${O.address}${O.notes ? `\n📝 ${F(L, "notes_l")}: ${O.notes}` : ""}`;
        return reply(text, [F(L, "confirm"), F(L, "edit"), F(L, "cancel")]);
      }
    }
  }
  function addPending(L) {
    const q = cfgFor(O.pending, true), it = makeItem(q.p, q.c);
    if (it.quote) {   // no price for this option: offer a quote and let them pick something else
      const r = quoteReply(q.p, q.c, it.quote, L);
      if (it.quote.quote === "q_qty") { O.step = "qty"; return reply(r.text, qtyRows(q.p, q.c).map(String), r.actions); }
      O.pending = null; O.step = "product";
      return reply(r.text + "\n\n" + F(L, "product"), productChips(L), r.actions);
    }
    O.items.push(it); O.pending = null; return ask("more");
  }
  const next = step => { if (O.editing) { O.editing = false; return ask("review"); } return ask(step); };
  function afterItems() {
    if (!O.items.length) return reply(F(O.L, "empty"), productChips(O.L));
    const k = cartTotals(O.items);
    if (k.belowMin) { O.step = "more"; return reply(F(O.L, "below_min")(money(pol().minOrder, O.L), money(k.minLeft, O.L)), [F(O.L, "add_more"), F(O.L, "cancel")]); }
    if (needsFiles(O.items) && !O.files.length) return next("files");
    return next("name");
  }
  async function flow(text) {
    const L = O.L, s = norm(text);
    if (is(text, "cancel", "cancel")) { O = null; return reply(F(L, "cancelled"), starters(L)); }
    // a real question in the middle of the flow: answer it, then repeat the current step
    if (/[?؟]\s*$/.test(text) && ["name", "city", "address", "notes", "files", "review"].includes(O.step)) {
      const r = brain(text, detect(text)), p = ask(O.step);
      return reply(r.text + "\n\n" + p.text, p.chips, r.actions);
    }
    switch (O.step) {
      case "cart":
        if (is(text, "new_order", "no")) return ask("product");
        if (is(text, "yes_cart", "yes")) { O.items = cart.map(i => JSON.parse(JSON.stringify(i))); O.fromCart = true; return afterItems(); }
        return ask("cart");
      case "product": {
        const e = extract(s);
        if (!e.product) return reply(F(L, "product_again"), productChips(L));
        if (e.product === "sample") { const si = sampleItem(); if (!si) { const r = info("sample", L); return reply(r.text, productChips(L), r.actions); } O.items.push(si); return ask("more"); }
        O.pending = e;
        if (!e.qty) return ask("qty");
        return addPending(L);
      }
      case "qty": {
        const n = Number((fold(text).replace(/(\d),(\d{3})/g, "$1$2").match(/\d+/) || [])[0]);
        if (!n || n > 100000) { const p = ask("qty"); return reply(F(L, "qty_bad"), p.chips); }
        O.pending.qty = n;
        return addPending(L);
      }
      case "more":
        if (is(text, "add_more")) return ask("product");
        { const e = extract(s); if (e.product) { O.step = "product"; return flow(text); } }
        return afterItems();
      case "files":
        if (is(text, "later", "later") || is(text, "done_files", "yes") || is(text, "no_continue", "no")) return next("name");
        return reply(F(L, "files_wait"), [O.files.length ? F(L, "done_files") : F(L, "later")]);
      case "name": {
        const v = text.trim().slice(0, 60);
        if (v.length < 2) return ask("name");
        O.name = v; return next("phone");
      }
      case "phone": {
        const p = normPhone(text);
        if (!p) return reply(F(L, "phone_bad"));
        O.phone = p; return next("city");
      }
      case "city": O.city = text.trim().slice(0, 40); return next("address");
      case "address": {
        const v = text.trim().slice(0, 300);
        if (v.length < 4) return reply(F(L, "address_bad"));
        O.address = v; return next("notes");
      }
      case "notes": O.notes = is(text, "none", "none") ? "" : text.trim().slice(0, 300); return ask("review");
      case "review":
        if (is(text, "confirm", "yes")) return submit();
        if (is(text, "edit")) return ask("edit");
        return ask("review");
      case "edit": {
        O.editing = true;
        if (is(text, "e_items")) { O.items = []; O.editing = false; return ask("product"); }
        if (is(text, "e_files")) { O.files = []; return ask("files"); }
        if (is(text, "e_name")) return ask("name");
        if (is(text, "e_phone")) return ask("phone");
        if (is(text, "e_city")) return ask("city");
        if (is(text, "e_address")) return ask("address");
        O.editing = false; return ask("review");
      }
    }
    return ask(O.step);
  }

  /* ---------- sending the order ---------- */
  const inArabic = fn => { const old = lang; lang = "ar"; try { return fn(); } finally { lang = old; } };
  function orderId() {   // same format as the RavenLab invoice maker: RL-YYYYMMDD-HHMMSS
    const d = new Date(), p = n => String(n).padStart(2, "0");
    return `RL-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
  }
  function orderText(o, id, uploaded) {
    return inArabic(() => {
      const k = cartTotals(o.items);
      return [`🧾 *طلب جديد — ${id}*`, "", o.items.map((it, i) => itemText(it, o.items.length > 1 ? i : undefined)).join("\n\n"), "",
        `المجموع: ${fmt(k.sub)}`, `التوصيل: ${k.free ? "مجاني" : fmt(k.delivery)}`, `*الإجمالي: ${fmt(k.total)}* — الدفع عند الاستلام`, "",
        `👤 الاسم: ${o.name}`, `📞 الهاتف: ${o.phone}`, `📍 المحافظة: ${o.city}`, `🏠 العنوان: ${o.address}`,
        o.notes ? `📝 ملاحظات: ${o.notes}` : "",
        `📎 الملفات: ${o.files.length ? (uploaded ? `${o.files.length} (مرفوعة مع الطلب)` : `${o.files.length} — سأرفقها بهذه المحادثة`) : (needsFiles(o.items) ? "سأرسلها بهذه المحادثة" : "لا يوجد")}`
      ].filter(x => x !== "").join("\n");
    });
  }
  async function submit() {
    const o = O, L = o.L;
    let id = orderId();
    if (o.files.length) {   // name the uploaded files on every item that needs a design
      const names = o.files.map(f => f.name).join(", ");
      o.items.forEach(it => { const c = it.cfg || {}; if (it.product !== "sample" && !c.fileName && (it.product === "logo" || c.src === "custom" || PRODUCTS[it.product].kind === "card")) c.fileName = names; });
    }
    const k = cartTotals(o.items), total = k.total;
    const ep = (typeof CONFIG !== "undefined" && CONFIG.orderEndpoint) || "";
    let ok = false;
    if (ep) {
      msgs.push({ who: "bot", lang: L, text: F(L, "sending") }); drawMsgs();
      try {
        const payload = {
          id, created: new Date().toISOString(), lang: L, subtotal: k.sub, delivery: k.delivery, total,
          customer: { name: o.name, phone: o.phone, city: o.city, address: o.address, notes: o.notes || "" },
          items: inArabic(() => o.items.map(it => ({ product: it.product, title: itemName(it), details: describe(it).map(([k, v]) => `${k}: ${v}`).join(" | "), qty: it.qty, price: it.price }))),
          text: orderText(o, id, true),
          files: o.files.map(f => ({ name: f.name, type: f.type, data: f.data.split(",")[1] || "" }))
        };
        const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 120000);
        const r = await fetch(ep, { method: "POST", body: JSON.stringify(payload), signal: ac.signal });
        clearTimeout(tm);
        const j = await r.json().catch(() => ({}));
        ok = !!(r.ok && j.ok);
        if (ok && j.id && /^RL-[\w-]+$/.test(j.id)) id = j.id;   // the server may adjust the number if it was taken
      } catch { ok = false; }
    }
    const rec = { id, date: new Date().toISOString(), total, items: o.items.length, sent: ok };
    store.set("rl_orders", [rec, ...(store.get("rl_orders", []) || [])].slice(0, 20));
    if (o.fromCart) { cart = []; saveCart(); }
    O = null;
    if (ok) return reply(F(L, "done_server")(id, o.phone), [], [{ label: F(L, "wa_follow"), href: waLink(A("ar", `مرحباً، رقم طلبي ${id}`)), ext: true }]);
    return reply((ep ? F(L, "server_fail") : "") + F(L, "done_local")(id, o.files.length || needsFiles(o.items)), [], [{ label: F(L, "wa_send"), href: waLink(orderText(o, id, false)), ext: true }]);
  }

  /* ---------- files ---------- */
  const readURL = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
  function thumb(dataURL) {
    return new Promise(res => {
      const im = new Image();
      im.onload = () => { const k = 160 / Math.max(im.width, im.height), c = document.createElement("canvas"); c.width = Math.max(1, im.width * k); c.height = Math.max(1, im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL("image/jpeg", .7)); };
      im.onerror = () => res(""); im.src = dataURL;
    });
  }
  async function addFiles(list) {
    list = [...(list || [])]; if (!list.length || busy) return;
    const L = O ? O.L : siteL(), pool = O ? O.files : FILES, notes = [], got = [];
    let total = pool.reduce((s, f) => s + f.size, 0);
    for (const f of list) {
      if (pool.length + got.length >= MAX_FILES) { notes.push(F(L, "too_many")); break; }
      if (f.size > MAX_FILE || total + f.size > MAX_TOTAL) { notes.push(F(L, "too_big")(f.name)); continue; }
      try {
        const data = await readURL(f);
        const th = /^image\/(png|jpe?g|webp|gif)/.test(f.type) ? await thumb(data) : "";
        got.push({ name: f.name.slice(0, 80), type: f.type || "application/octet-stream", size: f.size, data, thumb: th });
        total += f.size;
      } catch {}
    }
    if (got.length) msgs.push({ who: "me", files: got.map(g => ({ name: g.name, thumb: g.thumb })) });
    pool.push(...got);
    let r;
    if (O) {
      if (O.step === "files") r = reply(F(L, "files_ok")(O.files.length), [F(L, "done_files")]);
      else { const p = ask(O.step); r = reply(F(L, "files_ok")(O.files.length).split("\n")[0] + "\n\n" + p.text, p.chips); }
    } else if (got.length) r = reply(F(L, "got_files")(FILES.length), [F(L, "start_order")]);
    if (notes.length) r = reply(notes.join("\n") + (r ? "\n\n" + r.text : ""), r ? r.chips : []);
    if (r) msgs.push(Object.assign({ who: "bot", lang: L }, r));
    save(); drawMsgs();
  }

  /* ---------- optional real AI ---------- */
  async function remote(L) {
    const r = await fetch(AI_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lang: L, messages: msgs.slice(-12).filter(m => m.text).map(m => ({ role: m.who === "me" ? "user" : "assistant", content: m.text })) }) });
    if (!r.ok) throw new Error(r.status);
    const j = await r.json();
    if (!j || !j.reply) throw new Error("empty");
    return { text: String(j.reply), chips: j.chips || [], actions: [] };
  }

  /* ---------- UI ---------- */
  const fmtText = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|\s)_(.+?)_(?=\s|$)/g, "$1<i>$2</i>").replace(/\n/g, "<br>");
  function bubble(m, i) {
    if (m.who === "me") {
      const files = m.files ? `<div class="ai-files">${m.files.map(f => f.thumb ? `<img src="${f.thumb}" alt="${esc(f.name)}" title="${esc(f.name)}">` : `<span class="ai-file">📄 ${esc(f.name)}</span>`).join("")}</div>` : "";
      return `<div class="ai-row me"><div class="ai-b ${m.files ? "has-files" : ""}" dir="auto">${files}${m.text ? fmtText(m.text) : ""}</div></div>`;
    }
    const last = i === msgs.length - 1;
    return `<div class="ai-row bot"><img class="ai-av" src="${IMG("raven-ai")}" alt=""><div class="ai-col">
      <div class="ai-b" dir="${m.lang === "en" ? "ltr" : "rtl"}">${fmtText(m.text)}</div>
      ${m.actions && m.actions.length ? `<div class="ai-acts">${m.actions.map(a => a.href
        ? `<a class="ai-act" href="${esc(a.href)}" ${a.ext ? 'target="_blank" rel="noopener"' : ""} data-ai-link>${esc(a.label)}</a>`
        : `<button class="ai-act" type="button" data-ai-act="${esc(a.act)}" data-label="${esc(a.label)}">${esc(a.label)}</button>`).join("")}</div>` : ""}
      ${last && m.chips && m.chips.length ? `<div class="ai-chips">${m.chips.map(c => `<button type="button" class="ai-chip" dir="auto" data-ai-q="${esc(c)}">${esc(c)}</button>`).join("")}</div>` : ""}
    </div></div>`;
  }
  function welcome() { const L = siteL(), g = info("greet", L); return { who: "bot", lang: L, text: g.text, chips: g.chips, actions: [] }; }
  function drawMsgs() {
    const box = $("#aiMsgs"); if (!box) return;
    if (!msgs.length) msgs.push(welcome());
    box.innerHTML = msgs.map(bubble).join("") + (busy ? `<div class="ai-row bot"><img class="ai-av" src="${IMG("raven-ai")}" alt=""><div class="ai-b typing"><span></span><span></span><span></span></div></div>` : "");
    box.scrollTop = box.scrollHeight;
  }
  function build() {
    if ($("#aiFab")) return;
    const fab = document.createElement("button");
    fab.id = "aiFab"; fab.className = "ai-fab"; fab.type = "button";
    fab.innerHTML = `<img src="${IMG("raven-ai")}" alt=""><span class="ai-ping"></span><span class="ai-tip" id="aiTip"></span>`;
    document.body.appendChild(fab);
    const p = document.createElement("section");
    p.id = "aiPanel"; p.className = "ai-panel"; p.setAttribute("role", "dialog"); p.setAttribute("aria-modal", "false");
    p.innerHTML = `<header class="ai-head"><img src="${IMG("raven-ai")}" alt=""><div><b id="aiTitle"></b><small id="aiStatus"></small></div>
        <button type="button" class="ai-x" id="aiReset" title=""><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg></button>
        <button type="button" class="ai-x" id="aiClose" aria-label="">×</button></header>
      <div class="ai-msgs" id="aiMsgs" aria-live="polite"></div>
      <div class="ai-drop" id="aiDrop">📎</div>
      <form class="ai-input" id="aiForm">
        <label class="ai-clip" id="aiClip" title=""><input type="file" id="aiFiles" multiple accept="image/*,.pdf,.ai,.psd,.eps,.svg"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.4 11.1-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/></svg></label>
        <textarea id="aiText" rows="1" maxlength="500"></textarea>
        <button type="submit" class="ai-send" id="aiSend" aria-label=""><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7Z"/></svg></button>
      </form>`;
    document.body.appendChild(p);
    fab.addEventListener("click", () => toggle());
    $("#aiClose").addEventListener("click", () => toggle(false));
    $("#aiReset").addEventListener("click", () => { msgs = []; O = null; FILES = []; ctx = {}; save(); drawMsgs(); });
    $("#aiForm").addEventListener("submit", e => { e.preventDefault(); send($("#aiText").value); });
    $("#aiText").addEventListener("keydown", e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send($("#aiText").value); } });
    $("#aiText").addEventListener("input", e => { e.target.style.height = "auto"; e.target.style.height = Math.min(110, e.target.scrollHeight) + "px"; });
    $("#aiFiles").addEventListener("change", e => { addFiles(e.target.files); e.target.value = ""; });
    p.addEventListener("dragover", e => { if (e.dataTransfer && [...e.dataTransfer.types].includes("Files")) { e.preventDefault(); p.classList.add("drag"); } });
    p.addEventListener("dragleave", e => { if (!p.contains(e.relatedTarget)) p.classList.remove("drag"); });
    p.addEventListener("drop", e => { e.preventDefault(); p.classList.remove("drag"); addFiles(e.dataTransfer.files); });
    p.addEventListener("click", e => {
      const q = e.target.closest("[data-ai-q]"); if (q) { send(q.dataset.aiQ); return; }
      const a = e.target.closest("[data-ai-act]");
      if (a) { runAct(a.dataset.aiAct, a.dataset.label); return; }
      if (e.target.closest("[data-ai-link]") && window.matchMedia("(max-width:560px)").matches) toggle(false);
    });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen) toggle(false); });
    if (!store.get("rl_ai_tip", false)) setTimeout(() => {
      if (isOpen) return;
      const tip = $("#aiTip"); if (!tip) return;
      tip.classList.add("show"); store.set("rl_ai_tip", true);
      setTimeout(() => tip.classList.remove("show"), 7000);
    }, 3500);
    refresh();
  }
  function toggle(force) {
    isOpen = typeof force === "boolean" ? force : !isOpen;
    $("#aiPanel").classList.toggle("open", isOpen);
    $("#aiFab").classList.toggle("on", isOpen);
    document.body.classList.toggle("ai-open", isOpen);
    const tip = $("#aiTip"); if (tip) tip.classList.remove("show");
    store.set("rl_ai_tip", true);
    if (isOpen) { drawMsgs(); setTimeout(() => { if (!window.matchMedia("(max-width:560px)").matches) $("#aiText").focus(); }, 120); }
  }
  async function respond(fn) {
    busy = true; drawMsgs(); save();
    let r;
    try { r = await fn(); } catch { r = info("fallback", siteL()); }
    busy = false;
    if (r) msgs.push(Object.assign({ who: "bot", lang: r.L || (O ? O.L : lastL) }, r));
    save(); drawMsgs();
  }
  let lastL = "ar";
  function runAct(act, label) {
    if (busy) return;
    if (act === "send-cart") { sendWhatsApp(cart); return; }
    if (act === "open-cart") { toggle(false); openCart(); return; }
    if (act === "order-quote" && lastQuote && !lastQuote.quote) {
      msgs.push({ who: "me", text: label });
      const L = lastL, item = lastQuote; lastQuote = null;
      respond(async () => { const r = startOrder(L, { item }); r.L = L; return r; });
    }
  }
  async function send(text) {
    text = String(text || "").trim();
    if (!text || busy) return;
    const L = detect(text); lastL = O ? O.L : L;
    msgs.push({ who: "me", text }); $("#aiText").value = ""; $("#aiText").style.height = "auto";
    respond(async () => {
      await new Promise(res => setTimeout(res, 380 + Math.min(700, text.length * 10)));
      if (O) { const r = await flow(text); r.L = O ? O.L : lastL; return r; }
      let r = null;
      if (AI_ENDPOINT) { try { r = await remote(L); } catch { r = null; } }
      if (!r) r = brain(text, L);
      r.L = O ? O.L : L;
      return r;
    });
  }
  function startFromCart() {
    if (!isOpen) toggle(true);
    const L = siteL(); lastL = L;
    msgs.push({ who: "me", text: F(L, "start_order") });
    respond(async () => { const r = startOrder(L); r.L = L; return r; });
  }
  function refresh() {
    if (!$("#aiFab")) return;
    $("#aiFab").setAttribute("aria-label", t("ai_open")); $("#aiFab").title = t("ai_open");
    $("#aiTip").textContent = t("ai_hint");
    $("#aiTitle").textContent = t("ai_title"); $("#aiStatus").textContent = t("ai_status");
    $("#aiText").placeholder = t("ai_ph"); $("#aiSend").setAttribute("aria-label", t("ai_send"));
    $("#aiClose").setAttribute("aria-label", t("ai_close")); $("#aiReset").title = t("ai_reset");
    $("#aiClip").title = t("ai_attach");
    if (msgs.length === 1 && msgs[0].who === "bot") { msgs = []; if (isOpen) drawMsgs(); }
  }
  return { build, refresh, toggle, brain, startFromCart, _state: () => O };
})();
Assistant.build();
