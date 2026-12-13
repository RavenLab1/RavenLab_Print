/* RavenLab Print — "Raven" assistant (crow button → side chat)
   • Answers questions about stickers, cards, prices, materials, sizes, files, delivery and ordering.
   • Replies in Iraqi Arabic, English or Kurdish (Sorani), matching each message.
   • Confirms orders step by step: products → design files → name → phone → province → address → review.
   • Customers can upload images / PDF / AI files in the chat (📎 or drag & drop).
   • Confirmed orders are sent to CONFIG.orderEndpoint (Google Apps Script — see apps-script/Code.gs),
     which saves them to a Google Sheet + Drive folder and emails you. Without it (or if it fails)
     the order still gets a number and the customer sends it on WhatsApp with one tap.
   • Prices come from PRICING / unitPrice() in app.js, so they always match the site.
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

  /* ---------- understanding ---------- */
  const PRODUCT_WORDS = [
    ["sample", ["عينه", "عينات", "سامبل", "sample", "نموونە"]],
    ["loyalty", ["ولاء", "اختام", " ختم", "loyalty", "stamp", "دڵسۆزی", "مۆر"]],
    ["business", ["بزنس", "business", "كارت", " كرت", "كروت", "بطاقه", "بطاقات", "visit card", " card", "بازرگانی"]],
    ["diecut", ["كيس", "اكياس", "مقطع", "مقصوص", "die cut", "diecut", " bag", "bags", " pack", "بڕاو"]],
    ["logo", ["دائري", "دايري", "مدور", "دوائر", "دائره", "شعار", "لوكو", "لوغو", "لوجو", "circle", "round", "logo", "بازنە", "لۆگۆ"]],
    ["sheet", ["شيت", "sheet", "شیت"]]
  ];
  const MAT_WORDS = {
    glow: ["مضيء", " مضي", "يضوي", "يضيء", "فسفوري", "glow", "تاریکی"],
    plain: ["عادي", "plain", "normal", "standard paper", "ئاسایی"], glossy: ["كلوسي", "لماع", "لامع", "glossy", "gloss", "shiny", "گلۆسی"],
    coated: ["كوتد", "coated", "کۆتد"], vinyl: ["فينيل", "فاينل", "vinyl", "ڤینیل"], pet: [" pet "], clear: ["شفاف", "clear", "transparent", "ڕوون"],
    holo: ["هولو", "قوس قزح", "holo", "rainbow", "هۆلۆ", "کەسکەسۆڵ"]
  };
  const PAPER_WORDS = { textured: ["مقمش", "قماش", "textured", "linen", "قوماش"], cotton: ["قطني", "قطن", "cotton", "لۆکە"], glossy: ["كلوسي", "لماع", "glossy", "گلۆسی"], coated: ["كوتد", "coated", "کۆتد"] };

  function extract(s) {
    const e = {};
    for (const [id, words] of PRODUCT_WORDS) if (has(s, words)) { e.product = id; break; }
    for (const id in MAT_WORDS) if (has(s, MAT_WORDS[id])) { e.mat = id; break; }
    for (const id in PAPER_WORDS) if (has(s, PAPER_WORDS[id])) { e.paper = id; break; }
    const sz = s.match(/(\d+(?:\.\d+)?)\s*(سم|سنتي|سانتي|cm|centimet)/);
    if (sz) e.size = Number(sz[1]);
    const a = s.match(/\ba\s?([456])\b/);
    if (a) e.sheet = "a" + a[1];
    let t = s.replace(/(\d+(?:\.\d+)?)\s*(سم|سنتي|سانتي|cm|centimet)\S*/g, " ").replace(/\ba\s?[456]\b/g, " ");
    t = t.replace(/(\d+)\s*(الاف|الف|k\b|thousand|ههزار)/g, (_, n) => " " + Number(n) * 1000 + " ")
      .replace(/ الفين /g, " 2000 ").replace(/ (الف|thousand|ههزار) /g, " 1000 ")
      .replace(/ (ميه|ميتين|مئه|مائه|hundred|سهد) /g, m => m.includes("ميتين") ? " 200 " : " 100 ")
      .replace(/ (خمسميه|خمسمئه|پێنج سهد) /g, " 500 ");
    const nums = (t.match(/\d+/g) || []).map(Number).filter(n => n >= 10 && n <= 100000);
    if (nums.length) e.qty = Math.max(...nums);
    if (has(s, ["وجهين", "two side", "double side", "2 side", "دوو ڕوو"])) e.sides = "two";
    else if (has(s, ["وجه واحد", "one side", "single side", "یەک ڕوو"])) e.sides = "one";
    if (has(s, ["زوايا مدوره", "مدوره الزوايا", "rounded", "round corner", "گۆشەی خڕ"])) e.corners = "round";
    return e;
  }

  /* ---------- answers ---------- */
  const starters = L => A(L,
    ["شنو منتجاتكم؟", "كم سعر 100 ستيكر دائري 5 سم؟", "شنو أرخص خامة؟", "أي خامة تتحمل الماي؟", "شلون أرسل التصميم؟", "ثبّتلي طلب"],
    ["What products do you have?", "How much for 100 circle stickers 5 cm?", "Cheapest material?", "Which material is waterproof?", "How do I send my design?", "Place an order"],
    ["چ بەرهەمێکتان هەیە؟", "نرخی ١٠٠ ستیکەری بازنەیی ٥ سم چەندە؟", "هەرزانترین مادە کامەیە؟", "کام مادە بەرگەی ئاو دەگرێت؟", "چۆن دیزاینەکەم بنێرم؟", "داواکارییەک جێگیر بکە"]);
  const link = (L, ar, en, ku, href) => ({ label: A(L, ar, en, ku), href });
  const waAct = L => ({ label: A(L, "احجي ويه فريقنا على واتساب", "Chat with our team on WhatsApp", "لە واتساپ قسە لەگەڵ تیمەکەمان بکە"), href: waLink(""), ext: true });
  const plink = (p, L) => ({ label: tr("p_" + p, L), href: `#/p/${p}` });

  function cfgFor(e, forOrder) {
    const p = e.product === "sample" ? null : (e.product || "logo"), params = {};
    if (!p) return null;
    if (e.qty) params.qty = e.qty;
    if (p === "logo" && e.size) params.d = Math.min(7, Math.max(3, Math.round(e.size)));
    if (p === "diecut" && e.size) params.ssize = DIECUT_SIZES.reduce((b, x) => Math.abs(x - e.size) < Math.abs(b - e.size) ? x : b, 5);
    if (p === "sheet" && e.sheet) params.sheet = e.sheet;
    if (PRODUCTS[p].kind === "sticker" && e.mat) params.mat = e.mat;
    if (PRODUCTS[p].kind === "card") { if (e.paper) params.mat = e.paper; if (e.sides) params.sides = e.sides; if (e.corners) params.corners = e.corners; }
    if (forOrder && (p === "sheet" || p === "diecut")) params.src = "custom";   // ordered in chat = customer's own design
    return { p, c: defaultCfg(p, params), params };
  }
  const hrefFor = (p, params) => `#/p/${p}` + (Object.keys(params).length ? "?" + new URLSearchParams(params).toString() : "");
  const unitWord = (p, L) => p === "sheet" ? A(L, "شيت", "sheets", "شیت") : A(L, "قطعة", "pcs", "دانە");

  function describeCfg(p, c, L) {
    if (p === "sample") return tr("p_sample", L);
    const mat = PRODUCTS[p].kind === "card" ? tr("cm_" + c.mat, L) : tr("m_" + c.mat, L);
    if (p === "logo") return A(L, `ستيكر ${c.shape === "circle" ? "دائري" : "بشكل مخصص"} ${c.shape === "circle" ? c.d : c.w + "×" + c.h} سم على ${mat}`, `${c.shape === "circle" ? c.d + " cm circle" : c.w + "×" + c.h + " cm custom-shape"} stickers on ${mat}`, `ستیکەری ${c.shape === "circle" ? "بازنەیی " + c.d : "شێوەی تایبەت " + c.w + "×" + c.h} سم لەسەر ${mat}`);
    if (p === "sheet") return A(L, `شيت ${tr("ss_" + c.sheet, L)} على ${mat}`, `${tr("ss_" + c.sheet, L)} sheets on ${mat}`, `شیتی ${tr("ss_" + c.sheet, L)} لەسەر ${mat}`);
    if (p === "diecut") return A(L, `ستيكر مقطع ${c.ssize} سم على ${mat}، ${c.bag} بكل كيس`, `${c.ssize} cm die-cut stickers on ${mat}, ${c.bag} per bag`, `ستیکەری بڕاوی ${c.ssize} سم لەسەر ${mat}، ${c.bag} لە هەر کیسەیەک`);
    const size = CARD_SIZES.find(x => x.id === c.size);
    return A(L, `${tr("p_" + p, L)} ${size.w}×${size.h} سم، ${tr("sides_" + c.sides, L)}، ${mat}`, `${tr("p_" + p, L)} ${size.w}×${size.h} cm, ${tr("sides_" + c.sides, L).toLowerCase()}, ${mat} paper`, `${tr("p_" + p, L)} ${size.w}×${size.h} سم، ${tr("sides_" + c.sides, L)}، ${mat}`);
  }
  const itemLine = (it, L) => it.product === "sample"
    ? `${tr("p_sample", L)} — ${money(it.price, L)}`
    : `${num(it.qty)} ${unitWord(it.product, L)} · ${describeCfg(it.product, it.cfg, L)} — ${money(it.price, L)}`;
  const makeItem = (p, c) => ({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), product: p, cfg: JSON.parse(JSON.stringify(c)), qty: Number(c.qty), price: totalPrice(p, c, Number(c.qty)) });
  const sampleItem = () => ({ id: "s" + Date.now().toString(36), product: "sample", cfg: { design: "ours" }, qty: 1, price: PRICING.samplePack });

  function quote(e, L) {
    if (e.product === "sample") return info("sample", L);
    const q = cfgFor(e); if (!q) return info("types", L);
    ctx = Object.assign({}, e, { product: q.p });
    const { p, c, params } = q, qty = c.qty, uw = unitWord(p, L);
    const tot = totalPrice(p, c, qty), per = unitPrice(p, c, qty);
    lastQuote = makeItem(p, cfgFor(e, true).c);
    let text = A(L,
      `💰 **${num(qty)} ${uw}** — ${describeCfg(p, c, L)}:\n**${money(tot, L)}** (تقريباً ${money(per, L)} للقطعة).`,
      `💰 **${num(qty)} ${uw}** — ${describeCfg(p, c, L)}:\n**${money(tot, L)}** (about ${money(per, L)} each).`,
      `💰 **${num(qty)} ${uw}** — ${describeCfg(p, c, L)}:\n**${money(tot, L)}** (نزیکەی ${money(per, L)} بۆ هەر دانەیەک).`);
    if (qty < 1000) text += A(L, `\nولو تاخذ 1,000 يصير سعر القطعة ${money(unitPrice(p, c, 1000), L)} — توفر ${savingPct(p, c, 1000)}%.`,
      `\nAt 1,000 the price drops to ${money(unitPrice(p, c, 1000), L)} each — ${savingPct(p, c, 1000)}% less.`,
      `\nئەگەر ١٬٠٠٠ بێت نرخی دانە دەبێتە ${money(unitPrice(p, c, 1000), L)} — ${savingPct(p, c, 1000)}% کەمتر.`);
    if (!e.qty) text += A(L, "\n(حسبتها على 100 — كلي العدد اللي تريده وأحسبلك.)", "\n(I used 100 — tell me your quantity and I'll recalculate.)", "\n(بە ١٠٠ حیسابم کرد — ژمارەکەت پێم بڵێ و دووبارە حیسابی دەکەمەوە.)");
    text += A(L, "\n_السعر تقديري ويتثبت بعد ما نشوف التصميم._", "\n_Estimate — confirmed after we check your artwork._", "\n_خەمڵاندنە — دوای پشکنینی دیزاینەکەت جێگیر دەکرێت._");
    return { text, actions: [{ label: F(L, "order_this"), act: "order-quote" }, link(L, "افتح بالصفحة", "Open on the page", "لە پەڕەکە بیکەرەوە", hrefFor(p, params))],
      chips: A(L, ["وإذا 1000؟", "شنو أرخص خامة؟", "شلون أرسل التصميم؟"], ["What about 1000?", "Cheapest material?", "How do I send my design?"], ["ئەی ١٠٠٠؟", "هەرزانترین مادە؟", "چۆن دیزاینەکەم بنێرم؟"]) };
  }

  function info(topic, L, e = {}) {
    const libN = LIB.items.length, sheetsN = LIB.items.filter(i => i.formats.includes("sheet")).length;
    const ex = (p, preset) => money(totalPrice(p, Object.assign(defaultCfg(p), preset), 100), L);
    const s1 = savingPct("logo", defaultCfg("logo"), 1000), s2 = savingPct("logo", defaultCfg("logo"), 10000);
    switch (topic) {
      case "types": return {
        text: A(L,
          `عدنا 3 منتجات أساسية:\n• **ستيكرات شيت** — عدة تصاميم على ورقة وحدة (A6 / A5 / A4).\n• **ستيكرات دائرية شيت** — شعارك بدوائر 3–7 سم أو بشكل الشعار، مقصوصة على شيت.\n• **كروت بزنس** — 4 أنواع ورق فاخر.\n\nوخدمات إضافية: **ستيكرات مقطعة بكيس**، **كروت ولاء**، و**كيس العينات**.`,
          `We have 3 core products:\n• **Sticker sheets** — many designs on one sheet (A6 / A5 / A4).\n• **Circle sticker sheets** — your logo as 3–7 cm circles or its own shape, cut on a sheet.\n• **Business cards** — 4 premium papers.\n\nPlus: **die-cut stickers in bags**, **loyalty cards** and the **sample bag**.`,
          `سێ بەرهەمی سەرەکیمان هەیە:\n• **ستیکەری شیت** — چەند دیزاینێک لەسەر یەک پەڕە (A6 / A5 / A4).\n• **شیتی ستیکەری بازنەیی** — لۆگۆکەت بە بازنەی ٣–٧ سم یان بە شێوەی لۆگۆ، بڕاو لەسەر شیت.\n• **کارتی بازرگانی** — ٤ جۆر کاغەزی نایاب.\n\nهەروەها: **ستیکەری بڕاو لە کیسەدا**، **کارتی دڵسۆزی** و **کیسەی نموونە**.`),
        actions: ["sheet", "logo", "business"].map(p => plink(p, L)),
        chips: A(L, ["كم سعر 100 ستيكر دائري؟", "شنو الستيكرات بكيس؟", "ثبّتلي طلب"], ["Price for 100 circle stickers?", "What are bagged stickers?", "Place an order"], ["نرخی ١٠٠ ستیکەری بازنەیی؟", "ستیکەری کیسە چییە؟", "داواکارییەک جێگیر بکە"]) };
      case "sheet": return {
        text: A(L, `**ستيكرات شيت**: عدة ستيكرات على ورقة وحدة سهلة القشط. تختار شيت جاهز من مكتبتنا (عدنا ${sheetsN} شيت) أو ترفع تصميمك.\nالمقاسات: A6 (10×15)، A5 (15×21)، A4 (21×30 سم).\nمثلاً 100 شيت A5 ورق عادي = ${ex("sheet", {})}.`,
          `**Sticker sheets**: many easy-peel stickers on one sheet. Pick one of our ${sheetsN} ready-made sheets or upload your design.\nSizes: A6 (10×15), A5 (15×21), A4 (21×30 cm).\nE.g. 100 A5 sheets on plain paper = ${ex("sheet", {})}.`,
          `**ستیکەری شیت**: چەند ستیکەرێک لەسەر یەک پەڕە کە بە ئاسانی لێدەکرێنەوە. یەکێک لە ${sheetsN} شیتە ئامادەکەمان هەڵبژێرە یان دیزاینەکەت باربکە.\nقەبارەکان: A6 (١٠×١٥)، A5 (١٥×٢١)، A4 (٢١×٣٠ سم).\nبۆ نموونە ١٠٠ شیتی A5 کاغەزی ئاسایی = ${ex("sheet", {})}.`),
        actions: [plink("sheet", L), link(L, "شوف المكتبة", "Browse library", "کتێبخانە ببینە", "#/library")] };
      case "logo": return {
        text: A(L, `**ستيكرات دائرية شيت**: شعارك أو تصميمك بدوائر من 3 لـ 7 سم، أو «شكل مخصص» مقصوص على حدود الشعار — كلها على شيت حتى يسهل قشطها.\nمثلاً 100 ستيكر 5 سم ورق عادي = ${ex("logo", {})}.`,
          `**Circle sticker sheets**: your logo or design as 3–7 cm circles, or a "custom shape" cut along the logo — all on a sheet so they peel easily.\nE.g. 100 × 5 cm on plain paper = ${ex("logo", {})}.`,
          `**شیتی ستیکەری بازنەیی**: لۆگۆ یان دیزاینەکەت بە بازنەی ٣ تا ٧ سم، یان «شێوەی تایبەت» بە دەوری لۆگۆکەدا بڕاو — هەمووی لەسەر شیت.\nبۆ نموونە ١٠٠ ستیکەری ٥ سم کاغەزی ئاسایی = ${ex("logo", {})}.`),
        actions: [plink("logo", L)] };
      case "diecut": return {
        text: A(L, `**ستيكرات مقطعة بكيس**: كل ستيكر مقصوص على شكله ومتغلف بكيس شفاف (5 أو 10 أو 20 بالكيس). تكدر تخلط تصاميم من المكتبة أو ترفع تصميمك.\nوتختار **شعار أعلى الكيس**: شعارنا مجاناً، شعارك (+150 د.ع للكيس)، أو بدون شعار.\nمثلاً 100 ستيكر 5 سم = ${ex("diecut", {})}.`,
          `**Die-cut stickers in bags**: each sticker cut to shape and packed in a clear bag (5, 10 or 20 per bag). Mix library designs or upload yours.\nChoose the **bag header logo**: ours for free, yours (+150 IQD per bag), or none.\nE.g. 100 × 5 cm = ${ex("diecut", {})}.`,
          `**ستیکەری بڕاو لە کیسەدا**: هەر ستیکەرێک بە شێوەی خۆی دەبڕدرێت و لە کیسەی ڕووندا دادەنرێت (٥ یان ١٠ یان ٢٠ لە هەر کیسەیەک). دیزاینی کتێبخانە تێکەڵ بکە یان هی خۆت باربکە.\n**لۆگۆی سەری کیسە** هەڵبژێرە: هی ئێمە بەخۆڕایی، هی خۆت (+١٥٠ د.ع بۆ هەر کیسەیەک)، یان بێ لۆگۆ.\nبۆ نموونە ١٠٠ ستیکەری ٥ سم = ${ex("diecut", {})}.`),
        actions: [plink("diecut", L)] };
      case "business": return {
        text: A(L, `**كروت بزنس**: 3 مقاسات (9×5، 8.5×5.5، مربع 6.5)، 4 أنواع ورق (مقمش، كلوسي، قطني، كوتد)، وجه أو وجهين، زوايا حادة أو مدورة.\n100 كرت قياسي وجهين ورق مقمش = ${ex("business", {})}.\nما عندك تصميم؟ نصمملك الكرت بـ 15,000 د.ع.`,
          `**Business cards**: 3 sizes (9×5, 8.5×5.5, 6.5 square), 4 papers (linen, glossy, cotton, coated), one or two sides, square or rounded corners.\n100 standard two-sided linen cards = ${ex("business", {})}.\nNo design? We design it for 15,000 IQD.`,
          `**کارتی بازرگانی**: ٣ قەبارە (٩×٥، ٨.٥×٥.٥، چوارگۆشەی ٦.٥)، ٤ جۆر کاغەز (قوماشی، گلۆسی، لۆکە، کۆتد)، یەک یان دوو ڕوو، گۆشەی تیژ یان خڕ.\n١٠٠ کارتی ستاندارد دوو ڕوو قوماشی = ${ex("business", {})}.\nدیزاینت نییە؟ بە ١٥٬٠٠٠ د.ع بۆت دیزاین دەکەین.`),
        actions: [plink("business", L)], chips: A(L, ["شنو أنواع الورق؟", "كروت الولاء شنو؟"], ["Which papers?", "What are loyalty cards?"], ["جۆرەکانی کاغەز؟", "کارتی دڵسۆزی چییە؟"]) };
      case "loyalty": return {
        text: A(L, `**كروت ولاء**: كرت أختام باسم محلك (6 أو 8 أو 10 أختام)، كل ما يكمل الزبون الأختام ياخذ مكافأة ويرجعلك. نفس ورق ومقاسات كروت البزنس.\n100 كرت = ${ex("loyalty", {})}.`,
          `**Loyalty cards**: a stamp card with your shop's name (6, 8 or 10 stamps) — customers come back to fill it and get a reward. Same papers and sizes as business cards.\n100 cards = ${ex("loyalty", {})}.`,
          `**کارتی دڵسۆزی**: کارتی مۆر بە ناوی دوکانەکەت (٦ یان ٨ یان ١٠ مۆر) — کڕیار دەگەڕێتەوە بۆ پڕکردنەوەی و خەڵات وەردەگرێت. هەمان کاغەز و قەبارەی کارتی بازرگانی.\n١٠٠ کارت = ${ex("loyalty", {})}.`),
        actions: [plink("loyalty", L)] };
      case "sample": return {
        text: A(L, `**كيس العينات**: نفس الستيكر مطبوع على خاماتنا الثمانية بكيس واحد، حتى تقارن اللمعة والملمس بنفسك.\nبتصميمنا ${money(PRICING.samplePack, L)}، أو بتصميمك +${money(PRICING.sampleCustom, L)}.`,
          `**Sample bag**: the same sticker printed on all eight materials in one bag, so you can compare them yourself.\nOur design ${money(PRICING.samplePack, L)}, or your design +${money(PRICING.sampleCustom, L)}.`,
          `**کیسەی نموونە**: هەمان ستیکەر لەسەر هەر هەشت مادەکەمان لە یەک کیسەدا، بۆ ئەوەی خۆت بەراوردیان بکەیت.\nبە دیزاینی ئێمە ${money(PRICING.samplePack, L)}، یان بە دیزاینی خۆت +${money(PRICING.sampleCustom, L)}.`),
        actions: [link(L, "اطلب كيس العينات", "Get the sample bag", "کیسەی نموونە داوا بکە", "#/s/sample")] };
      case "materials": return {
        text: A(L, "عدنا 8 خامات للستيكرات:\n", "We have 8 sticker materials:\n", "٨ مادەمان هەیە بۆ ستیکەر:\n") + STICKER_MATERIALS.map(m => `• **${tr("m_" + m.id, L)}** — ${tr("m_" + m.id + "_d", L)}${m.mult > 1 ? ` (+${Math.round((m.mult - 1) * 100)}%)` : A(L, " (الأرخص)", " (cheapest)", " (هەرزانترین)")}`).join("\n"),
        actions: [link(L, "شوف صور الخامات", "See material photos", "وێنەی مادەکان ببینە", "#/s/materials")], chips: A(L, ["أي خامة تتحمل الماي؟", "كيس العينات شنو؟"], ["Which is waterproof?", "What's the sample bag?"], ["کام بەرگەی ئاو دەگرێت؟", "کیسەی نموونە چییە؟"]) };
      case "material": {
        const m = STICKER_MATERIALS.find(x => x.id === e.mat), x = Math.round((m.mult - 1) * 100);
        return { text: `**${tr("m_" + m.id, L)}**: ${tr("m_" + m.id + "_d", L)} ` + (m.mult > 1 ? A(L, `سعرها أعلى من العادي بحوالي ${x}%.`, `It costs about ${x}% more than plain.`, `نزیکەی ${x}% گرانترە لە ئاسایی.`) : A(L, "وهي أرخص خامة عدنا.", "It's our cheapest material.", "هەرزانترین مادەمانە.")),
          actions: [link(L, "جرّبها بالمعاينة", "Try it in the preview", "لە پێشبینیندا تاقی بکەرەوە", `#/p/logo?mat=${m.id}`)] };
      }
      case "papers": return {
        text: A(L, "ورق الكروت عدنا 4 أنواع:\n", "Card papers — 4 types:\n", "کاغەزی کارت — ٤ جۆر:\n") + CARD_MATERIALS.map(m => `• **${tr("cm_" + m.id, L)}** — ${tr("cm_" + m.id + "_d", L)}`).join("\n"),
        actions: [plink("business", L)] };
      case "cheapest": return { text: A(L, "أرخص خامة هي **الورق اللاصق العادي** وهو الاختيار الافتراضي 👌 بعده الكوتد (+12%) والكلوسي (+20%).", "The cheapest is **plain sticker paper** (the default) 👌 then coated (+12%) and glossy (+20%).", "هەرزانترین مادە **کاغەزی لکێنەری ئاسایی**یە کە بنەڕەتییە 👌 دواتر کۆتد (+12%) و گلۆسی (+20%).") };
      case "waterproof": return { text: A(L, "للماي والشمس والاستعمال اليومي (قناني، لابتوب، سيارة) أنصحك بـ **الفينيل** أو **PET** 💪 متينة وتقاوم الماي والخدش. الورق العادي والكوتد أنسب للتغليف والاستعمال الداخلي.", "For water, sun and daily use (bottles, laptops, cars) go for **vinyl** or **PET** 💪 — durable and water/scratch resistant. Plain and coated paper suit packaging and indoor use.", "بۆ ئاو و خۆر و بەکارهێنانی ڕۆژانە (بوتڵ، لاپتۆپ، ئۆتۆمبێل) **ڤینیل** یان **PET** باشترە 💪 — بەهێزن و بەرگەی ئاو و خەت دەگرن. کاغەزی ئاسایی و کۆتد بۆ پێچانەوە و ناوەوە گونجاوترن."),
        actions: [link(L, "ستيكرات فينيل", "Vinyl stickers", "ستیکەری ڤینیل", "#/p/logo?mat=vinyl")] };
      case "sizes": return { text: A(L, "المقاسات:\n• الدائري: 3–7 سم\n• الشكل المخصص: لحد 30 سم\n• المقطع بكيس: 4–10 سم (أطول ضلع)\n• الشيت: A6 / A5 / A4\n• الكروت: 9×5، 8.5×5.5، مربع 6.5×6.5 سم",
        "Sizes:\n• Circles: 3–7 cm\n• Custom shape: up to 30 cm\n• Die-cut in bags: 4–10 cm (longest side)\n• Sheets: A6 / A5 / A4\n• Cards: 9×5, 8.5×5.5, square 6.5×6.5 cm",
        "قەبارەکان:\n• بازنە: ٣–٧ سم\n• شێوەی تایبەت: تا ٣٠ سم\n• بڕاو لە کیسەدا: ٤–١٠ سم (درێژترین لا)\n• شیت: A6 / A5 / A4\n• کارت: ٩×٥، ٨.٥×٥.٥، چوارگۆشەی ٦.٥×٦.٥ سم") };
      case "custom": return { text: A(L, "إي أكيد ✂️ بالستيكرات الدائرية شيت اختار «شكل مخصص» واكتب العرض والارتفاع، ونقص على حدود شعارك. والمقطع بكيس كله ينقص على شكل التصميم.", "Sure ✂️ In circle sticker sheets choose \"custom shape\" and enter width and height — we cut along your logo. Die-cut stickers are always cut to the design's shape.", "بەڵێ ✂️ لە شیتی ستیکەری بازنەیی «شێوەی تایبەت» هەڵبژێرە و پانی و بەرزی بنووسە — بە دەوری لۆگۆکەتدا دەیبڕین. ستیکەری بڕاو هەمیشە بە شێوەی دیزاینەکە دەبڕدرێت."),
        actions: [link(L, "شكل مخصص", "Custom shape", "شێوەی تایبەت", "#/p/logo?shape=custom")] };
      case "min": return { text: A(L, `أقل كمية **50**، وتوصل لـ **10,000**. وكل ما تزيد الكمية يقل سعر القطعة: بـ 1,000 توفر تقريباً ${s1}%، وبـ 10,000 حوالي ${s2}%.`,
        `Minimum is **50**, up to **10,000**. The more you order the cheaper each piece: about ${s1}% less at 1,000 and ${s2}% at 10,000.`,
        `کەمترین ژمارە **٥٠**یە، تا **١٠٬٠٠٠**. هەرچی زیاتر، نرخی دانە کەمتر: نزیکەی ${s1}% کەمتر لە ١٬٠٠٠ و ${s2}% لە ١٠٬٠٠٠.`) };
      case "file": return { text: A(L, "أفضل ملف: **PNG بخلفية شفافة بدقة 300 DPI**، أو PDF / AI. اترك 2–3 ملم فراغ حول التصميم.\nتكدر ترفعه هنا بالمحادثة 📎 أو من صفحة المنتج، ونرسم خط القص مجاناً ✂️", "Best file: **PNG with transparent background at 300 DPI**, or PDF / AI. Leave 2–3 mm around the design.\nUpload it right here in the chat 📎 or on the product page — we draw the cutline for free ✂️", "باشترین فایل: **PNG بە پشتی ڕوون و 300 DPI**، یان PDF / AI. ٢–٣ ملم بۆشایی لە دەوری دیزاین بهێڵەوە.\nلێرە لە چاتەکەدا باری بکە 📎 یان لە پەڕەی بەرهەمەکە — هێڵی بڕین بە خۆڕایی دەکێشین ✂️"),
        chips: A(L, ["ما عندي تصميم", "ثبّتلي طلب"], ["I don't have a design", "Place an order"], ["دیزاینم نییە", "داواکارییەک جێگیر بکە"]) };
      case "nodesign": return { text: A(L, `ولا يهمك 😄 تكدر تختار من مكتبتنا (${libN} تصميم) للشيت والمقطع بكيس. وللكروت نصمملك الكرت بـ 15,000 د.ع. للستيكرات الدائرية نحتاج شعارك بس، حتى لو صورة واضحة.`,
        `No problem 😄 Pick from our library (${libN} designs) for sheets and bagged stickers. For cards we can design it for 15,000 IQD. For circle stickers we just need your logo — even a clear photo works.`,
        `کێشە نییە 😄 لە کتێبخانەکەمان (${libN} دیزاین) هەڵبژێرە بۆ شیت و کیسە. بۆ کارت بە ١٥٬٠٠٠ د.ع دیزاینی دەکەین. بۆ ستیکەری بازنەیی تەنها لۆگۆکەتمان پێویستە — وێنەیەکی ڕوونیش بەسە.`),
        actions: [link(L, "المكتبة", "Library", "کتێبخانە", "#/library")] };
      case "proof": return { text: A(L, "أكيد ✅ بعد الطلب نرسلك معاينة على واتساب، وما نطبع إلا بعد موافقتك.", "Yes ✅ after you order we send a proof on WhatsApp, and we only print once you approve.", "بەڵێ ✅ دوای داواکردن لە واتساپ پێشبینینت بۆ دەنێرین، و تەنها دوای ڕەزامەندیت چاپ دەکەین.") };
      case "delivery": return { text: A(L, "نوصل لكل محافظات العراق 🚚 والدفع عند الاستلام. كلفة ومدة التوصيل نأكدها وياك على واتساب حسب محافظتك وحجم الطلب.", "We deliver to every province in Iraq 🚚 with cash on delivery. Delivery cost and time are confirmed with you on WhatsApp based on your city and order size.", "بۆ هەموو پارێزگاکانی عێراق دەگەیەنین 🚚 و پارەدان لە کاتی وەرگرتنە. تێچوو و کاتی گەیاندن لە واتساپ لەگەڵت جێگیر دەکەین بەپێی شارەکەت و قەبارەی داواکاری."), actions: [waAct(L)] };
      case "time": return { text: A(L, "مدة التجهيز تعتمد على الكمية والخامة، ونحددها بالضبط ويه تأكيد الطلب ⏱️ الطلبات الصغيرة عادةً أسرع.", "Production time depends on quantity and material — we confirm the exact time with your order ⏱️ Small orders are usually quicker.", "کاتی ئامادەکردن پەیوەستە بە ژمارە و مادە — لەگەڵ جێگیرکردنی داواکاری کاتی ورد دیاری دەکەین ⏱️ داواکاری بچووک زۆربەی کات خێراترە."), actions: [waAct(L)] };
      case "payment": return { text: A(L, "الدفع **عند الاستلام** 💵 إذا تحتاج طريقة ثانية اسألنا على واتساب.", "Payment is **cash on delivery** 💵 Need another method? Ask us on WhatsApp.", "پارەدان **لە کاتی وەرگرتن**ە 💵 ڕێگایەکی ترت دەوێت؟ لە واتساپ لێمان بپرسە."), actions: [waAct(L)] };
      case "library": {
        const cats = LIB.categories.map(c => c.name[L] || c.name.en || c.id).join(L === "en" ? ", " : "، ");
        return { text: A(L, `مكتبتنا بيها **${libN} تصميم** بـ ${LIB.categories.length} تصنيفات: ${cats}.\nالشيتات تنطلب كشيت، والستيكرات المفردة تنطلب مقطعة بكيس وتكدر تخلطها.`, `Our library has **${libN} designs** in ${LIB.categories.length} categories: ${cats}.\nSheets are ordered as sheets; single stickers go die-cut in bags and you can mix them.`, `کتێبخانەکەمان **${libN} دیزاین**ی هەیە لە ${LIB.categories.length} پۆلدا: ${cats}.\nشیتەکان وەک شیت داوا دەکرێن؛ ستیکەرە تاکەکان بڕاو لە کیسەدا و دەتوانیت تێکەڵیان بکەیت.`),
          actions: [link(L, "افتح المكتبة", "Open the library", "کتێبخانە بکەرەوە", "#/library")] };
      }
      case "header": return { text: tr("h_header", L), actions: [plink("diecut", L)] };
      case "contact": return { text: A(L, "تدلل 🙏 تكدر تحجي ويه فريقنا مباشرة على واتساب: +964 777 368 5433", "Of course 🙏 talk to our team directly on WhatsApp: +964 777 368 5433", "فەرموو 🙏 ڕاستەوخۆ لە واتساپ قسە لەگەڵ تیمەکەمان بکە: +964 777 368 5433"), actions: [waAct(L)] };
      case "location": return { text: A(L, "تفاصيل المكان وأوقات الدوام تاخذها مباشرة من فريقنا على واتساب.", "For our location and opening hours, message the team on WhatsApp.", "بۆ شوێن و کاتی دەوام، لە واتساپ نامە بۆ تیمەکە بنێرە."), actions: [waAct(L)] };
      case "greet": return { text: A(L, "هلا بيك 👋 آني **رافن**، مساعد RavenLab. اسألني عن الستيكرات والكروت، الأسعار، الخامات، المقاسات — أو أثبتلك طلبك هنا مباشرة.", "Hi 👋 I'm **Raven**, RavenLab's assistant. Ask me about stickers and cards, prices, materials, sizes — or I can confirm your order right here.", "سڵاو 👋 من **ڕەیڤن**م، یاریدەدەری RavenLab. دەربارەی ستیکەر و کارت، نرخ، مادە و قەبارە بپرسە — یان لێرە داواکارییەکەت جێگیر دەکەم."), chips: starters(L) };
      case "thanks": return { text: A(L, "تدلل! 💚 إذا عندك أي سؤال ثاني آني هنا.", "Anytime! 💚 I'm here if you have another question.", "شایەنی نییە! 💚 هەر پرسیارێکی ترت هەبوو لێرەم.") };
      default: return { text: A(L, "ما فهمت عليك زين 🙏 أكدر أساعدك بالأسعار، الخامات، المقاسات، الملفات، التوصيل، وتثبيت الطلب. جرب تسألني بطريقة ثانية، أو احجي ويه فريقنا.", "Sorry, I didn't quite get that 🙏 I can help with prices, materials, sizes, files, delivery and placing orders. Try asking another way, or talk to our team.", "ببورە، باش تێنەگەیشتم 🙏 دەتوانم یارمەتیت بدەم لە نرخ، مادە، قەبارە، فایل، گەیاندن و جێگیرکردنی داواکاری. بە شێوەیەکی تر بپرسە، یان قسە لەگەڵ تیمەکەمان بکە."),
        chips: starters(L), actions: [waAct(L)] };
    }
  }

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
      if (e0.product === "sample") return startOrder(L, { item: sampleItem() });
      if (e0.product && e0.qty) { const q = cfgFor(e0, true); return startOrder(L, { item: makeItem(q.p, q.c) }); }
      return startOrder(L);
    }
    if (has(s, ["موظف", "انسان", "بشر", "احجي ويه", "واتساب", "whatsapp", "human", "agent", "real person", "رقمكم", "رقم التلفون", "phone number", "contact", "تواصل", "واتساپ", "پەیوەندی"])) return info("contact", L);
    if (has(s, ["راس الكيس", "شعار الكيس", "هيدر", "header", "bag logo", "logo on the bag", "سەری کیسە", "لۆگۆی کیسە"])) return info("header", L);
    if (e0.qty && e.product) return quote(e, L);
    if (priceAsk && (e.product || e.qty || e.size || e.mat)) return quote(e, L);
    if (has(s, ["مكتبه", "جاهزه", "تصاميم جاهزه", "تصاميمكم", "library", "ready made", "premade", "ready-made", "designs do you have", "کتێبخانە", "ئامادە"])) return info("library", L);
    if (has(s, ["ما عندي تصميم", "ماعندي تصميم", "تصممون", "تصمملي", "تصميم لي", "صمم لي", "don't have a design", "dont have a design", "no design", "design it for me", "design for me", "دیزاینم نییە", "دیزاینم نیه", "بۆم دیزاین"])) return info("nodesign", L);
    if (has(s, ["ملف", "صيغه", "دقه", "dpi", " png", " pdf", " ai ", "ارسل التصميم", "ادز التصميم", "ارفع", "file", "artwork", "upload", "format", "resolution", "send my design", "send the design", "فایل", "بنێرم", "باربکەم", "بارکردن"])) return info("file", L);
    if (has(s, ["ماي", "مي ", "مايه", "يتحمل", "مطر", "شمس", "خارجي", "سياره", "قنينه", "قناني", "waterproof", "water", "outdoor", "durable", " car ", " cars", "bottle", " sun ", "ئاو", "باران", "خۆر", "ئۆتۆمبێل", "بوتڵ", "بەرگە"])) return info("waterproof", L);
    if (has(s, ["معاينه", "اشوف قبل", "بروفه", "قبل الطباعه", " proof", "preview", "approve", "see it before", "پێشبینین", "پێش چاپ"])) return info("proof", L);
    if (has(s, ["توصيل", "توصلون", "شحن", "محافظه", "محافظات", "بغداد", "البصره", "اربيل", "الموصل", "النجف", "كربلاء", "delivery", "deliver", "shipping", "ship ", "گەیاندن", "دەگەیەنن", "هەولێر", "سلێمانی", "دهۆک", "کەرکووک"])) return info("delivery", L);
    if (has(s, ["كم يوم", "وكت", "وقت", "متى", "يخلص", "مده", "how long", "turnaround", "how many days", "when will", "ready in", "چەند ڕۆژ", "کەی ", "ماوە"])) return info("time", L);
    if (has(s, ["دفع", "ادفع", "كاش", "زين كاش", "فيزا", "ماستر", "payment", " pay", "cash", "card payment", "پارەدان", "پارە "])) return info("payment", L);
    if (has(s, ["اقل كميه", "اقل عدد", "اقل شي", "اقل طلب", "minimum", " min ", "smallest order", "least", "کەمترین"])) return info("min", L);
    if (has(s, ["خصم", "تخفيض", "عرض", "جمله", "كميه كبيره", "كميات", "discount", "bulk", "wholesale", "offer", "cheaper if", "داشکاندن"])) return info("min", L);
    if (has(s, ["ارخص", "رخيص", "اقتصادي", "cheapest", "cheap", "budget", "lowest price", "هەرزان"])) return info("cheapest", L);
    if (has(s, ["شكل خاص", "شكل مخصص", "غير دائري", "مو دائري", "custom shape", "any shape", "my own shape", "شێوەی تایبەت"])) return info("custom", L);
    if (e.mat && !e.product) return info("material", L, e);
    if (has(s, ["ورق الكروت", "ورق الكرت", "انواع الورق", "paper types", "card paper", "which paper", "جۆرەکانی کاغەز", "کاغەزی کارت"]) || (e.paper && (e.product === "business" || e.product === "loyalty"))) return info("papers", L);
    if (has(s, ["خامه", "خامات", "مواد", "نوع الورق", "material", "materials", "مادە", "مادەکان"])) return info("materials", L);
    if (has(s, ["مقاس", "مقاسات", "قياس", "حجم", "احجام", "size", "sizes", "dimension", "قەبارە"]) && !e.product) return info("sizes", L);
    if (has(s, ["وين مكانكم", "وين محلكم", "عنوان", "موقعكم", "دوام", "location", "address", "opening hours", "where are you", "شوێن", "ناونیشان"])) return info("location", L);
    if (has(s, ["فرق", "الفرق", "انواع", "شنو عدكم", "منتجات", "منتجاتكم", "شتسوون", "خدمات", "تسوون", "difference", "products", "what do you", "types", "services", "بەرهەم", "جۆرەکان", "جیاوازی"]) && !e.product) return info("types", L);
    if (priceAsk) return info("types", L);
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
      qty: (u, name) => `كم ${u} تريد من **${name}**؟ (أقل شي 50)`, qty_bad: "اكتب العدد بالأرقام، مثلاً 100 🙏",
      added: (line) => `ضفت: **${line}** ✅\nتريد تضيف منتج ثاني؟`,
      files: "هسه ارفع ملفات التصميم هنا 📎 (صور، PDF، AI) — اضغط زر المشبك أو اسحب الملفات للمحادثة.\nإذا راح تدزها بعدين على واتساب اختار «بعدين».",
      files_ok: n => `وصلتني **${n}** ${n === 1 ? "ملف" : "ملفات"} ✅ تريد تضيف بعد؟`, files_wait: "بانتظار الملفات 📎 أو اختار «بعدين».",
      name: "شنو اسمك الكريم؟", phone: "رقم موبايلك؟ (مثل 07701234567)", phone_bad: "الرقم مو مضبوط 🙏 اكتبه هيج: 07XXXXXXXXX",
      city: "بيا محافظة؟", address: "العنوان بالتفصيل (المنطقة، الشارع، أقرب نقطة دالة):", address_bad: "اكتب العنوان بتفصيل أكثر شوية 🙏",
      notes: "اكو ملاحظات على الطلب؟ إذا ماكو اختار «ماكو».",
      review: "راجع طلبك 👇", total: "المجموع", cod: "الدفع عند الاستلام", files_l: "الملفات", files_later: "راح ترسلها على واتساب", notes_l: "ملاحظات",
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
      qty: (u, name) => `How many ${u} of **${name}**? (minimum 50)`, qty_bad: "Please type the number, e.g. 100 🙏",
      added: (line) => `Added: **${line}** ✅\nAdd another product?`,
      files: "Now upload your design files here 📎 (images, PDF, AI) — tap the paperclip or drag files into the chat.\nIf you'll send them later on WhatsApp, choose \"Later\".",
      files_ok: n => `Got **${n}** file${n === 1 ? "" : "s"} ✅ Add more?`, files_wait: "Waiting for your files 📎 or choose \"Later\".",
      name: "What's your name?", phone: "Your mobile number? (e.g. 07701234567)", phone_bad: "That number doesn't look right 🙏 use this format: 07XXXXXXXXX",
      city: "Which province?", address: "Full address (area, street, nearest landmark):", address_bad: "Please add a bit more detail to the address 🙏",
      notes: "Any notes for the order? If not, choose \"None\".",
      review: "Review your order 👇", total: "Total", cod: "Cash on delivery", files_l: "Files", files_later: "will be sent on WhatsApp", notes_l: "Notes",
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
      qty: (u, name) => `چەند ${u} لە **${name}** دەوێت؟ (کەمترین ٥٠)`, qty_bad: "تکایە ژمارەکە بنووسە، بۆ نموونە ١٠٠ 🙏",
      added: (line) => `زیادکرا: **${line}** ✅\nبەرهەمێکی تر زیاد دەکەیت؟`,
      files: "ئێستا فایلەکانی دیزاین لێرە باربکە 📎 (وێنە، PDF، AI) — دوگمەی گیرە دابگرە یان فایلەکان ڕابکێشە بۆ چاتەکە.\nئەگەر دواتر لە واتساپ دەینێریت، «دواتر» هەڵبژێرە.",
      files_ok: n => `**${n}** فایل گەیشت ✅ زیاتر زیاد دەکەیت؟`, files_wait: "چاوەڕێی فایلەکانم 📎 یان «دواتر» هەڵبژێرە.",
      name: "ناوت چییە؟", phone: "ژمارەی مۆبایلەکەت؟ (وەک 07501234567)", phone_bad: "ژمارەکە دروست نییە 🙏 بەم شێوەیە بینووسە: 07XXXXXXXXX",
      city: "کام پارێزگا؟", address: "ناونیشانی ورد (گەڕەک، شەقام، نزیکترین شوێنی دیار):", address_bad: "تکایە ناونیشانەکە کەمێک وردتر بنووسە 🙏",
      notes: "تێبینیت هەیە بۆ داواکارییەکە؟ ئەگەر نا، «نییە» هەڵبژێرە.",
      review: "داواکارییەکەت پێدا بچۆرەوە 👇", total: "کۆی گشتی", cod: "پارەدان لە کاتی وەرگرتن", files_l: "فایلەکان", files_later: "لە واتساپ دەنێردرێن", notes_l: "تێبینی",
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
        const total = cart.reduce((s, i) => s + Number(i.price || 0), 0);
        return reply(F(L, "cart")(cart.length, money(total, L), cart.map(i => "• " + itemLine(i, L)).join("\n")), [F(L, "yes_cart"), F(L, "new_order"), F(L, "cancel")]);
      }
      case "product": return reply(F(L, "product"), productChips(L));
      case "qty": return reply(F(L, "qty")(unitWord(O.pending.product, L), tr("p_" + O.pending.product, L)), ["50", "100", "500", "1000"]);
      case "more": return reply(F(L, "added")(itemLine(O.items[O.items.length - 1], L)), [F(L, "no_continue"), F(L, "add_more")]);
      case "files": return reply(F(L, "files"), [F(L, "later")]);
      case "name": return reply(F(L, "name"));
      case "phone": return reply(F(L, "phone"));
      case "city": return reply(F(L, "city"), PROVINCES[L].slice(0, 9));
      case "address": return reply(F(L, "address"));
      case "notes": return reply(F(L, "notes"), [F(L, "none")]);
      case "edit": return reply(F(L, "edit_what"), ["e_items", "e_files", "e_name", "e_phone", "e_city", "e_address"].map(k => F(L, k)));
      case "review": {
        const total = O.items.reduce((s, i) => s + i.price, 0);
        const f = O.files.length ? `${O.files.length} — ${O.files.map(x => x.name).slice(0, 4).join("، ")}${O.files.length > 4 ? "…" : ""}` : F(L, "files_later");
        const text = `${F(L, "review")}\n${O.items.map(i => "• " + itemLine(i, L)).join("\n")}\n**${F(L, "total")}: ${money(total, L)}** (${F(L, "cod")})\n📎 ${F(L, "files_l")}: ${f}\n👤 ${O.name} · ${O.phone}\n📍 ${O.city} — ${O.address}${O.notes ? `\n📝 ${F(L, "notes_l")}: ${O.notes}` : ""}`;
        return reply(text, [F(L, "confirm"), F(L, "edit"), F(L, "cancel")]);
      }
    }
  }
  const next = step => { if (O.editing) { O.editing = false; return ask("review"); } return ask(step); };
  function afterItems() {
    if (!O.items.length) return reply(F(O.L, "empty"), productChips(O.L));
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
        if (e.product === "sample") { O.items.push(sampleItem()); return ask("more"); }
        O.pending = e;
        if (!e.qty) return ask("qty");
        const q = cfgFor(e, true); O.items.push(makeItem(q.p, q.c)); return ask("more");
      }
      case "qty": {
        const n = Number((fold(text).match(/\d+/) || [])[0]);
        if (!n || n < 10 || n > 100000) return reply(F(L, "qty_bad"), ["50", "100", "500", "1000"]);
        O.pending.qty = Math.max(50, n);
        const q = cfgFor(O.pending, true); O.items.push(makeItem(q.p, q.c)); O.pending = null; return ask("more");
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
      const total = o.items.reduce((s, i) => s + i.price, 0);
      return [`🧾 *طلب جديد — ${id}*`, "", o.items.map((it, i) => itemText(it, o.items.length > 1 ? i : undefined)).join("\n\n"), "",
        `*المجموع: ${fmt(total)}* — الدفع عند الاستلام`, "",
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
      o.items.forEach(it => { const c = it.cfg || {}; if (it.product !== "sample" && !c.fileName && (it.product === "logo" || c.src === "custom" || c.design === "mine")) c.fileName = names; });
    }
    const total = o.items.reduce((s, i) => s + i.price, 0);
    const ep = (typeof CONFIG !== "undefined" && CONFIG.orderEndpoint) || "";
    let ok = false;
    if (ep) {
      msgs.push({ who: "bot", lang: L, text: F(L, "sending") }); drawMsgs();
      try {
        const payload = {
          id, created: new Date().toISOString(), lang: L, total,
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
    if (act === "order-quote" && lastQuote) {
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
