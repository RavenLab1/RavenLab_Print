/* RavenLab Print — admin panel (#/admin)
   • Passcode gate (SHA-256 hash in data/config.json, default 12345789).
   • Changes are kept as a DRAFT in this browser (IndexedDB) until you press "Publish".
   • Publish writes images + data/library.json to your GitHub repo through the GitHub API,
     using a fine-grained token that only you have. GitHub Pages then updates the live site.
   The passcode only hides the panel; the GitHub token is what actually protects the site. */
const Admin = (() => {
  const S = {
    ar: {
      title: "لوحة الإدارة", enter: "أدخل رمز الدخول", login: "دخول", wrong: "الرمز غير صحيح", locked: "محاولات كثيرة — انتظر {s} ثانية",
      stickers: "ستيكر", cats: "تصنيف", unpublished: "تغييرات غير منشورة", allpub: "كل شي منشور", publish: "نشر على الموقع", discard: "تجاهل التغييرات", discard2: "متأكد؟ اضغط مرة ثانية", logout: "خروج",
      t_items: "الستيكرات", t_add: "إضافة ستيكرات", t_cats: "التصنيفات", t_settings: "الإعدادات",
      search: "بحث بالاسم…", all: "كل التصنيفات", name: "الاسم", cat: "التصنيف", formats: "يُباع كـ", sheet: "شيت", diecut: "مقطع بكيس", del: "حذف", del2: "تأكيد الحذف", more: "عرض المزيد", none: "ماكو ستيكرات هنا.",
      add_h: "ارفع ستيكرات جديدة", add_p: "تقدر تختار أكثر من صورة مرة وحدة. كل صورة تصير ستيكر باسم الملف، وتقدر تعدل الاسم بعدين.",
      drop: "اسحب الصور هنا أو اضغط للاختيار", drop_s: "PNG بخلفية شفافة للستيكرات المقطعة · JPG/PNG للشيتات",
      add_cat: "التصنيف", add_fmt: "يُباع كـ", processing: "جاري تجهيز الصور… {n}/{t}", added: "تمت إضافة {n} ستيكر للمسودة. اضغط «نشر على الموقع» حتى تظهر للزبائن.",
      need_fmt: "اختر نوع واحد على الأقل (شيت أو مقطع).", need_cat: "أضف تصنيف أولاً من تبويب التصنيفات.",
      cat_h: "التصنيفات", cat_new: "تصنيف جديد", ar: "عربي", en: "English", ku: "کوردی", add: "إضافة", count: "العدد", cat_del_block: "لا يمكن حذف تصنيف فيه ستيكرات",
      gh_h: "الربط مع GitHub (للنشر)", gh_p: "النشر يرفع الصور وملف المكتبة لمستودع موقعك على GitHub مباشرة. التوكن يُحفظ على هذا الجهاز فقط.",
      owner: "اسم الحساب (owner)", repo: "اسم المستودع (repo)", branch: "الفرع (branch)", token: "التوكن (Fine-grained token)", save: "حفظ", test: "اختبار الاتصال",
      gh_steps: "طريقة إنشاء التوكن: GitHub ← Settings ← Developer settings ← Personal access tokens ← Fine-grained tokens ← Generate new token. اختر مستودع الموقع فقط (Only select repositories)، ومن Repository permissions خلي Contents = Read and write. انسخ التوكن والصقه هنا.",
      gh_ok: "الاتصال ناجح ✓ عندك صلاحية الكتابة على {r}", gh_noperm: "متصل لكن ما عندك صلاحية كتابة. تأكد من Contents = Read and write.", gh_fail: "فشل الاتصال: {e}", gh_saved: "تم الحفظ.",
      gh_missing: "اربط GitHub أولاً من تبويب الإعدادات حتى تقدر تنشر.",
      pub_run: "جاري النشر… {n}/{t}", pub_ok: "تم النشر ✓ — GitHub Pages يحتاج دقيقة أو دقيقتين حتى يتحدث الموقع.", pub_fail: "توقف النشر: {e}. المسودة محفوظة، تقدر تحاول مرة ثانية.",
      pub_blocked: "النشر غير متاح من صفحة المعاينة هذه. افتح الإدارة من موقعك على GitHub Pages.",
      pass_h: "تغيير رمز الدخول", pass_new: "الرمز الجديد", pass_rep: "أعد كتابة الرمز", pass_save: "تغيير الرمز", pass_short: "الرمز لازم يكون 6 خانات أو أكثر.", pass_mismatch: "الرمزين غير متطابقين.", pass_ok: "تم تغيير الرمز. ينطبق على الموقع بعد النشر.",
      ord_h: "استلام الطلبات (Google Apps Script)", ord_p: "الطلبات اللي يثبتها رافن تنرسل لهذا الرابط مع ملفات التصميم: تنحفظ بجدول Google Sheets، والملفات بمجلد Google Drive، ويوصلك إيميل بكل طلب. طريقة التجهيز بملف apps-script/Code.gs و README.", ord_url: "رابط Web app", ord_save: "حفظ الرابط", ord_test: "اختبار", ord_ok: "الرابط يشتغل ✓", ord_bad: "الرابط ما رد بشكل صحيح: {e}", ord_saved: "تم حفظ الرابط. ينطبق على الموقع بعد النشر.", ord_invalid: "الرابط لازم يبدأ بـ https://script.google.com/",
      backup_h: "نسخة احتياطية", backup: "تنزيل library.json", note_sec: "ملاحظة: رمز الدخول يخفي اللوحة فقط. الحماية الحقيقية هي توكن GitHub — بدونه ما أحد يقدر يغير الموقع.",
      discarded: "تم تجاهل التغييرات.",
      t_prices: "الأسعار", pr_intro: "كل الأسعار بالدينار العراقي. الخانة الفارغة = «اطلب عرض سعر» (ما ينحسب لها سعر بالموقع). التغييرات تنحفظ كمسودة وتظهر للزبائن بعد «نشر على الموقع».",
      pr_policy: "سياسة البيع", minOrder: "الحد الأدنى للطلب", delivery: "سعر التوصيل (مرة وحدة للسلة)", freeDeliveryFrom: "توصيل مجاني من", designSimple: "تصميم خاص بسيط", designComplexFrom: "تصميم معقد يبدأ من", roundTo: "التقريب لفوق لأقرب", samplePrice: "سعر كيس العينات (فارغ = عرض سعر)",
      pr_paper: "مقاس الورق", paperName: "الاسم", paperW: "العرض (ملم)", paperH: "الارتفاع (ملم)",
      pr_rules: "المقاسات والمعاملات", sizeMult: "معامل مقاس الستيكر (سم ← ×)", size_cm: "سم", add_size: "+ مقاس", shapes: "معامل أشكال ستيكر اللوكو (فارغ = عرض سعر)",
      sh_circle: "دائري", sh_square: "مربع", sh_rect: "مستطيل", sh_rounded: "حواف دائرية", sh_logo: "قص حسب اللوكو", sh_custom: "شكل مخصص",
      roundCorners: "معامل الحواف الدائرية للكروت (فارغ = عرض سعر)", biz_rc: "كروت بزنس", loy_rc: "كروت ولاء", wholesale: "الجملة تبدأ من", ws_sheet: "شيتات", ws_diecut: "مقطع", ws_logo: "لوكو", ws_business: "كروت",
      perSheet: "عدد الستيكرات بالشيت (نص)", perPack: "ستيكرات بالباكدج", packSize: "مقاس ستيكر الباكدج (سم)", stamps: "خانات كرت الولاء (افصلها بفاصلة)",
      cardSizes: "مقاسات الكروت (ملم)", add_cardsize: "+ مقاس كرت", w: "عرض", h: "ارتفاع",
      pr_smats: "خامات الستيكرات", pr_cmats: "خامات الكروت", m_id: "الرمز", m_name: "الاسم", m_desc: "الوصف", m_img: "الصورة", gsm: "الغرام", add_mat: "+ خامة جديدة", mat_new: "خامة جديدة",
      pr_tables: "جداول الأسعار", qty: "الكمية", add_col: "+ كمية", tb_sheet: "شيتات الستيكرات (السعر الكلي)", tb_diecut: "ستيكرات مقطعة — مقاس 3 سم (السعر الكلي)", tb_pack: "باكدجات RavenLab (عدد الباكدجات)", tb_logo: "ستيكرات اللوكو الدائرية — 3 سم (السعر الكلي)",
      tb_b1: "كروت بزنس — وجه واحد", tb_b2: "كروت بزنس — وجهين", tb_l1: "كروت ولاء — وجه واحد", tb_l2: "كروت ولاء — وجهين",
      pr_saved: "انحفظ بالمسودة.", pr_bad: "رقم غير صحيح.", backup_p: "تنزيل pricing.json"
    },
    en: {
      title: "Admin panel", enter: "Enter the passcode", login: "Log in", wrong: "Wrong passcode", locked: "Too many attempts — wait {s}s",
      stickers: "stickers", cats: "categories", unpublished: "Unpublished changes", allpub: "Everything is published", publish: "Publish to site", discard: "Discard changes", discard2: "Sure? Click again", logout: "Log out",
      t_items: "Stickers", t_add: "Add stickers", t_cats: "Categories", t_settings: "Settings",
      search: "Search by name…", all: "All categories", name: "Name", cat: "Category", formats: "Sold as", sheet: "Sheet", diecut: "Die-cut in bag", del: "Delete", del2: "Confirm delete", more: "Show more", none: "No stickers here.",
      add_h: "Upload new stickers", add_p: "You can select many images at once. Each image becomes a sticker named after its file; you can rename it later.",
      drop: "Drop images here or click to choose", drop_s: "Transparent PNG for die-cut stickers · JPG/PNG for sheets",
      add_cat: "Category", add_fmt: "Sold as", processing: "Preparing images… {n}/{t}", added: "{n} stickers added to the draft. Press “Publish to site” to make them live.",
      need_fmt: "Choose at least one type (sheet or die-cut).", need_cat: "Add a category first in the Categories tab.",
      cat_h: "Categories", cat_new: "New category", ar: "Arabic", en: "English", ku: "Kurdish", add: "Add", count: "Count", cat_del_block: "Can't delete a category that has stickers",
      gh_h: "GitHub connection (for publishing)", gh_p: "Publishing uploads the images and the library file straight to your site's GitHub repository. The token is stored on this device only.",
      owner: "Account (owner)", repo: "Repository (repo)", branch: "Branch", token: "Fine-grained token", save: "Save", test: "Test connection",
      gh_steps: "Create the token: GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token. Choose only your site repository, and under Repository permissions set Contents = Read and write. Paste the token here.",
      gh_ok: "Connected ✓ you can write to {r}", gh_noperm: "Connected, but without write access. Set Contents = Read and write.", gh_fail: "Connection failed: {e}", gh_saved: "Saved.",
      gh_missing: "Connect GitHub in Settings first so you can publish.",
      pub_run: "Publishing… {n}/{t}", pub_ok: "Published ✓ — GitHub Pages needs a minute or two to update the site.", pub_fail: "Publishing stopped: {e}. Your draft is kept; you can try again.",
      pub_blocked: "Publishing isn't available from this preview page. Open the admin on your GitHub Pages site.",
      pass_h: "Change passcode", pass_new: "New passcode", pass_rep: "Repeat passcode", pass_save: "Change passcode", pass_short: "Use 6 or more characters.", pass_mismatch: "The two passcodes don't match.", pass_ok: "Passcode changed. It applies to the site after publishing.",
      ord_h: "Receiving orders (Google Apps Script)", ord_p: "Orders confirmed by Raven are sent to this URL with the design files: saved in a Google Sheet, files in a Google Drive folder, and you get an email for each order. Setup is in apps-script/Code.gs and the README.", ord_url: "Web app URL", ord_save: "Save URL", ord_test: "Test", ord_ok: "The URL works ✓", ord_bad: "The URL didn't respond correctly: {e}", ord_saved: "URL saved. It applies to the site after publishing.", ord_invalid: "The URL must start with https://script.google.com/",
      backup_h: "Backup", backup: "Download library.json", note_sec: "Note: the passcode only hides the panel. The real protection is the GitHub token — without it nobody can change the site.",
      discarded: "Changes discarded.",
      t_prices: "Prices", pr_intro: "All prices are in Iraqi dinars. An empty cell = \"Request a quote\" (no price is shown on the site). Changes are kept in the draft and go live after \"Publish to site\".",
      pr_policy: "Sales policy", minOrder: "Minimum order", delivery: "Delivery (once per cart)", freeDeliveryFrom: "Free delivery from", designSimple: "Simple custom design", designComplexFrom: "Complex design from", roundTo: "Round up to the nearest", samplePrice: "Sample bag price (empty = quote)",
      pr_paper: "Paper size", paperName: "Name", paperW: "Width (mm)", paperH: "Height (mm)",
      pr_rules: "Sizes and multipliers", sizeMult: "Sticker size multiplier (cm → ×)", size_cm: "cm", add_size: "+ size", shapes: "Logo sticker shape multipliers (empty = quote)",
      sh_circle: "Circle", sh_square: "Square", sh_rect: "Rectangle", sh_rounded: "Rounded corners", sh_logo: "Cut to logo", sh_custom: "Custom shape",
      roundCorners: "Rounded card corners multiplier (empty = quote)", biz_rc: "Business cards", loy_rc: "Loyalty cards", wholesale: "Wholesale starts at", ws_sheet: "Sheets", ws_diecut: "Die-cut", ws_logo: "Logo", ws_business: "Cards",
      perSheet: "Stickers per sheet (text)", perPack: "Stickers per pack", packSize: "Pack sticker size (cm)", stamps: "Loyalty stamp options (comma-separated)",
      cardSizes: "Card sizes (mm)", add_cardsize: "+ card size", w: "Width", h: "Height",
      pr_smats: "Sticker materials", pr_cmats: "Card materials", m_id: "ID", m_name: "Name", m_desc: "Description", m_img: "Image", gsm: "gsm", add_mat: "+ New material", mat_new: "New material",
      pr_tables: "Price tables", qty: "Qty", add_col: "+ qty", tb_sheet: "Sticker sheets (total price)", tb_diecut: "Die-cut stickers — 3 cm (total price)", tb_pack: "RavenLab packs (number of packs)", tb_logo: "Logo circle stickers — 3 cm (total price)",
      tb_b1: "Business cards — one side", tb_b2: "Business cards — two sides", tb_l1: "Loyalty cards — one side", tb_l2: "Loyalty cards — two sides",
      pr_saved: "Saved to draft.", pr_bad: "Invalid number.", backup_p: "Download pricing.json"
    }
  };
  const a = (k, vars) => { let s = (S[lang] || S.ar)[k] ?? S.ar[k] ?? k; if (vars) for (const v in vars) s = s.replace(`{${v}}`, vars[v]); return s; };

  let tab = "items", flt = { cat: "all", q: "", limit: 60 }, busy = false, msg = null, armed = null;
  let addCat = null, addFmt = ["diecut"], fails = 0, lockUntil = 0;
  const gh = () => Object.assign({ owner: "", repo: "", branch: "main", token: "" }, store.get("rl_gh", {}));
  const authed = () => { try { return sessionStorage.getItem("rl_admin") === CONFIG.adminHash; } catch { return false; } };

  /* ---------- hashing (works without a secure context too) ---------- */
  function sha256js(str) {
    const s = unescape(encodeURIComponent(str)), K = [], H = [];
    let p = 2, c = 0;
    const isP = n => { for (let f = 2; f * f <= n; f++) if (n % f === 0) return false; return true; };
    const frac = x => ((x - Math.floor(x)) * 4294967296) | 0;
    while (c < 64) { if (isP(p)) { if (c < 8) H[c] = frac(Math.pow(p, 1 / 2)); K[c] = frac(Math.pow(p, 1 / 3)); c++; } p++; }
    const words = [], bl = s.length * 8;
    for (let i = 0; i < s.length; i++) words[i >> 2] |= s.charCodeAt(i) << ((3 - i) % 4) * 8;
    words[bl >> 5] |= 0x80 << (24 - bl % 32);
    words[((bl + 64 >> 9) << 4) + 15] = bl;
    const r = (v, n) => (v >>> n) | (v << (32 - n));
    for (let j = 0; j < words.length; j += 16) {
      const w = words.slice(j, j + 16), h = H.slice(0);
      for (let i = 0; i < 64; i++) {
        if (i >= 16) { const w15 = w[i - 15], w2 = w[i - 2]; w[i] = (w[i - 16] + (r(w15, 7) ^ r(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (r(w2, 17) ^ r(w2, 19) ^ (w2 >>> 10))) | 0; }
        const [A, B, C, D, E, F, G, Hh] = h;
        const t1 = Hh + (r(E, 6) ^ r(E, 11) ^ r(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + (w[i] | 0);
        const t2 = (r(A, 2) ^ r(A, 13) ^ r(A, 22)) + ((A & B) ^ (A & C) ^ (B & C));
        h.unshift((t1 + t2) | 0); h[4] = (h[4] + t1) | 0; h.pop();
      }
      for (let i = 0; i < 8; i++) H[i] = (H[i] + h[i]) | 0;
    }
    return H.map(x => (x >>> 0).toString(16).padStart(8, "0")).join("");
  }
  async function sha256(str) {
    try { if (crypto && crypto.subtle) { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); } } catch {}
    return sha256js(str);
  }

  /* ---------- draft ---------- */
  function ensureDraft() {
    if (!DRAFT) DRAFT = { pending: {}, deleted: [], config: null };
    if (!DRAFT.library) DRAFT.library = JSON.parse(JSON.stringify(LIB));
    LIB = DRAFT.library; DRAFT.pending = DRAFT.pending || {}; DRAFT.deleted = DRAFT.deleted || [];
    return DRAFT;
  }
  function ensurePricing() { ensureDraft(); if (!DRAFT.pricing) DRAFT.pricing = JSON.parse(JSON.stringify(PRICES)); PRICES = DRAFT.pricing; return PRICES; }
  async function saveDraft() { DRAFT.library.updated = new Date().toISOString().slice(0, 10); await IDB.set("draft", DRAFT); }
  const slug = s => String(s).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 40) || "sticker";
  const rid = () => Math.random().toString(36).slice(2, 6);

  /* ---------- images ---------- */
  function loadImg(file) {
    return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { res(im); URL.revokeObjectURL(u); }; im.onerror = () => rej(new Error(file.name)); im.src = u; });
  }
  async function toWeb(file, max) {
    const im = await loadImg(file);
    const k = Math.min(1, max / Math.max(im.naturalWidth, im.naturalHeight));
    const w = Math.max(1, Math.round(im.naturalWidth * k)), h = Math.max(1, Math.round(im.naturalHeight * k));
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    cv.getContext("2d").drawImage(im, 0, 0, w, h);
    let data = cv.toDataURL("image/webp", 0.86), ext = "webp";
    if (!data.startsWith("data:image/webp")) { data = cv.toDataURL("image/png"); ext = "png"; }
    return { data, w, h, ext };
  }

  /* ---------- GitHub ---------- */
  function b64(str) {
    const bytes = new TextEncoder().encode(str); let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  const enc = p => p.split("/").map(encodeURIComponent).join("/");
  async function api(method, path, body) {
    const g = gh();
    const url = `https://api.github.com/repos/${encodeURIComponent(g.owner)}/${encodeURIComponent(g.repo)}${path}`;
    const r = await fetch(url, { method, headers: { Authorization: `Bearer ${g.token}`, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }, body: body ? JSON.stringify(body) : undefined });
    return r;
  }
  async function sha(path) {
    const r = await api("GET", `/contents/${enc(path)}?ref=${encodeURIComponent(gh().branch)}`);
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`${r.status} ${path}`);
    return (await r.json()).sha;
  }
  async function put(path, content64, message) {
    const s = await sha(path);
    const r = await api("PUT", `/contents/${enc(path)}`, Object.assign({ message, content: content64, branch: gh().branch }, s ? { sha: s } : {}));
    if (!r.ok) { let m = r.status; try { m += " " + (await r.json()).message; } catch {} throw new Error(`${m} (${path})`); }
  }
  async function remove(path) {
    const s = await sha(path); if (!s) return;
    await api("DELETE", `/contents/${enc(path)}`, { message: `Remove ${path}`, sha: s, branch: gh().branch });
  }
  async function publish() {
    if (!DRAFT || busy) return;
    const g = gh();
    if (!g.owner || !g.repo || !g.token) { tab = "settings"; msg = { k: "err", t: a("gh_missing") }; return draw(); }
    busy = true;
    const paths = Object.keys(DRAFT.pending), dels = DRAFT.deleted.slice();
    const total = paths.length + dels.length + 1 + (DRAFT.config ? 1 : 0) + (DRAFT.pricing ? 2 : 0);
    let n = 0;
    const tick = () => { msg = { k: "info", t: a("pub_run", { n, t: total }) }; drawTop(); };
    try {
      tick();
      for (const p of paths) { await put(p, DRAFT.pending[p].split(",")[1], `Add sticker image ${p.split("/").pop()}`); n++; tick(); }
      for (const p of dels) { try { await remove(p); } catch {} n++; tick(); }
      if (DRAFT.config) { await put("data/config.json", b64(JSON.stringify(DRAFT.config, null, 1)), "Update admin passcode"); n++; tick(); }
      if (DRAFT.pricing) {
        const pj = JSON.stringify(DRAFT.pricing, null, 1);
        await put("data/pricing.json", b64(pj), "Update prices"); n++; tick();
        await put("data/pricing-fallback.js", b64("/* fallback copy of data/pricing.json (used if the fetch fails, e.g. opened from disk) */\nwindow.FALLBACK_PRICES = " + JSON.stringify(DRAFT.pricing) + ";\n"), "Update prices (fallback)"); n++; tick();
      }
      await put("data/library.json", b64(JSON.stringify(DRAFT.library, null, 1)), `Update sticker library (${DRAFT.library.items.length} items)`); n++;
      const lib = DRAFT.library;
      await IDB.del("draft"); DRAFT = null; LIB = lib;
      msg = { k: "ok", t: a("pub_ok") };
    } catch (e) {
      const blocked = /Failed to fetch|NetworkError|Load failed/i.test(String(e.message || e));
      msg = { k: "err", t: blocked ? a("pub_blocked") : a("pub_fail", { e: e.message || e }) };
    }
    busy = false; draw();
  }

  /* ---------- views ---------- */
  function loginView() {
    return `<section class="admin-login"><form class="al-card" id="adLogin" autocomplete="off">
      <span class="brand-mark">R</span><h1>${a("title")}</h1><p>${a("enter")}</p>
      <input id="adCode" type="password" inputmode="numeric" autocomplete="current-password" aria-label="${a("enter")}">
      <button class="btn primary wide" type="submit">${a("login")}</button>
      <p class="al-err" id="adErr"></p>
    </form></section>`;
  }
  function topHTML() {
    return `<div class="ad-top">
      <div><h1>${a("title")}</h1><p class="muted">${num(LIB.items.length)} ${a("stickers")} · ${LIB.categories.length} ${a("cats")}</p></div>
      <div class="ad-pub">
        ${DRAFT ? `<span class="pill warn">● ${a("unpublished")}</span>` : `<span class="pill ok">✓ ${a("allpub")}</span>`}
        <button class="btn lime sm" type="button" data-ad="publish" ${!DRAFT || busy ? "disabled" : ""}>${a("publish")}</button>
        ${DRAFT ? `<button class="btn ghost sm" type="button" data-ad="discard">${armed === "discard" ? a("discard2") : a("discard")}</button>` : ""}
        <button class="btn ghost sm" type="button" data-ad="logout">${a("logout")}</button>
      </div>
    </div>
    ${msg ? `<div class="ad-msg ${msg.k}">${esc(msg.t)}</div>` : ""}`;
  }
  const catOpts = sel => LIB.categories.map(c => `<option value="${esc(c.id)}" ${c.id === sel ? "selected" : ""}>${esc(catName(c.id))}</option>`).join("");
  function itemsTab() {
    const q = flt.q.trim().toLowerCase();
    const list = LIB.items.filter(i => (flt.cat === "all" || i.cat === flt.cat) && (!q || i.name.toLowerCase().includes(q)));
    return `<div class="ad-tools">
        <input id="adSearch" type="search" placeholder="${a("search")}" value="${esc(flt.q)}">
        <select id="adCat"><option value="all">${a("all")}</option>${catOpts(flt.cat)}</select>
      </div>
      ${list.length ? `<div class="ad-grid">${list.slice(0, flt.limit).map(i => `
        <div class="ad-item" data-id="${esc(i.id)}">
          <div class="ad-img ${i.formats.includes("sheet") ? "sheet" : ""}"><img src="${src(i.img)}" alt="" loading="lazy">${DRAFT && DRAFT.pending[i.img] ? `<span class="new">NEW</span>` : ""}</div>
          <label class="f"><span>${a("name")}</span><input data-f="name" value="${esc(i.name)}" maxlength="60"></label>
          <label class="f"><span>${a("cat")}</span><select data-f="cat">${catOpts(i.cat)}</select></label>
          <div class="f"><span>${a("formats")}</span>
            <label class="ck"><input type="checkbox" data-f="fmt" value="sheet" ${i.formats.includes("sheet") ? "checked" : ""}> ${a("sheet")}</label>
            <label class="ck"><input type="checkbox" data-f="fmt" value="diecut" ${i.formats.includes("diecut") ? "checked" : ""}> ${a("diecut")}</label>
          </div>
          <button class="ad-del ${armed === i.id ? "armed" : ""}" type="button" data-ad="del" data-id="${esc(i.id)}">${armed === i.id ? a("del2") : a("del")}</button>
        </div>`).join("")}</div>
        ${list.length > flt.limit ? `<div class="more"><button class="btn ghost" type="button" data-ad="more">${a("more")} (${list.length - flt.limit})</button></div>` : ""}`
      : `<p class="empty">${a("none")}</p>`}`;
  }
  function addTab() {
    if (!addCat || !LIB.categories.some(c => c.id === addCat)) addCat = LIB.categories[0] ? LIB.categories[0].id : null;
    return `<div class="ad-card">
      <h2>${a("add_h")}</h2><p class="muted">${a("add_p")}</p>
      <div class="ad-row">
        <label class="f"><span>${a("add_cat")}</span><select id="addCat">${catOpts(addCat)}</select></label>
        <div class="f"><span>${a("add_fmt")}</span>
          <label class="ck"><input type="checkbox" class="addFmt" value="sheet" ${addFmt.includes("sheet") ? "checked" : ""}> ${a("sheet")}</label>
          <label class="ck"><input type="checkbox" class="addFmt" value="diecut" ${addFmt.includes("diecut") ? "checked" : ""}> ${a("diecut")}</label>
        </div>
      </div>
      <label class="ad-drop" id="adDrop">
        <input type="file" id="adFiles" accept="image/png,image/jpeg,image/webp" multiple>
        <span class="icon">↑</span><b>${a("drop")}</b><small>${a("drop_s")}</small>
      </label>
    </div>`;
  }
  function catsTab() {
    const cnt = id => LIB.items.filter(i => i.cat === id).length;
    return `<div class="ad-card">
      <h2>${a("cat_h")}</h2>
      <div class="ad-cats">
        ${LIB.categories.map(c => `<div class="ad-cat" data-cat="${esc(c.id)}">
          <input data-cf="ar" value="${esc(c.name.ar || "")}" aria-label="${a("ar")}" dir="rtl">
          <input data-cf="en" value="${esc(c.name.en || "")}" aria-label="${a("en")}" dir="ltr">
          <input data-cf="ku" value="${esc(c.name.ku || "")}" aria-label="${a("ku")}" dir="rtl">
          <span class="cnt">${cnt(c.id)}</span>
          <button class="ad-del ${armed === "cat:" + c.id ? "armed" : ""}" type="button" data-ad="cat-del" data-id="${esc(c.id)}" ${cnt(c.id) ? `disabled title="${a("cat_del_block")}"` : ""}>${armed === "cat:" + c.id ? a("del2") : a("del")}</button>
        </div>`).join("")}
      </div>
      <h3>${a("cat_new")}</h3>
      <form class="ad-cat new" id="adNewCat">
        <input name="ar" placeholder="${a("ar")}" dir="rtl" required>
        <input name="en" placeholder="${a("en")}" dir="ltr">
        <input name="ku" placeholder="${a("ku")}" dir="rtl">
        <button class="btn primary sm" type="submit">${a("add")}</button>
      </form>
    </div>`;
  }
  function settingsTab() {
    const g = gh();
    return `<div class="ad-card">
      <h2>${a("gh_h")}</h2><p class="muted">${a("gh_p")}</p>
      <form id="adGh" class="ad-form" autocomplete="off">
        <label class="f"><span>${a("owner")}</span><input name="owner" value="${esc(g.owner)}" dir="ltr" placeholder="your-github-name"></label>
        <label class="f"><span>${a("repo")}</span><input name="repo" value="${esc(g.repo)}" dir="ltr" placeholder="RavenLab_Print"></label>
        <label class="f"><span>${a("branch")}</span><input name="branch" value="${esc(g.branch)}" dir="ltr"></label>
        <label class="f"><span>${a("token")}</span><input name="token" type="password" value="${esc(g.token)}" dir="ltr" placeholder="github_pat_…"></label>
        <div class="ad-btns"><button class="btn primary sm" type="submit">${a("save")}</button><button class="btn ghost sm" type="button" data-ad="test">${a("test")}</button></div>
      </form>
      <p class="ad-steps">${a("gh_steps")}</p>
    </div>
    <div class="ad-card">
      <h2>${a("pass_h")}</h2>
      <form id="adPass" class="ad-form" autocomplete="off">
        <label class="f"><span>${a("pass_new")}</span><input name="p1" type="password" inputmode="numeric" autocomplete="new-password"></label>
        <label class="f"><span>${a("pass_rep")}</span><input name="p2" type="password" inputmode="numeric" autocomplete="new-password"></label>
        <div class="ad-btns"><button class="btn primary sm" type="submit">${a("pass_save")}</button></div>
      </form>
      <p class="muted small">${a("note_sec")}</p>
    </div>
    <div class="ad-card">
      <h2>${a("ord_h")}</h2><p class="muted">${a("ord_p")}</p>
      <form id="adOrd" class="ad-form" autocomplete="off">
        <label class="f" style="grid-column:1/-1"><span>${a("ord_url")}</span><input name="url" value="${esc(CONFIG.orderEndpoint || "")}" dir="ltr" placeholder="https://script.google.com/macros/s/…/exec"></label>
        <div class="ad-btns"><button class="btn primary sm" type="submit">${a("ord_save")}</button><button class="btn ghost sm" type="button" data-ad="ord-test">${a("ord_test")}</button></div>
      </form>
    </div>
    <div class="ad-card">
      <h2>${a("backup_h")}</h2>
      <button class="btn ghost sm" type="button" data-ad="backup">${a("backup")}</button>
    </div>`;
  }
  /* ---------- prices ---------- */
  const PR = () => (DRAFT && DRAFT.pricing) || PRICES;
  const getP = (o, path) => path.split(".").reduce((x, k) => x == null ? x : x[k], o);
  function setP(o, path, v) { const ks = path.split("."); let x = o; for (let i = 0; i < ks.length - 1; i++) { if (x[ks[i]] == null) x[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; x = x[ks[i]]; } x[ks[ks.length - 1]] = v; }
  const numIn = v => { v = String(v).replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[,\s]/g, ""); if (v === "") return null; const n = Number(v); return isFinite(n) && n >= 0 ? n : undefined; };
  const pv = v => v === null || v === undefined ? "" : v;
  const fld = (label, path, opts = {}) => `<label class="f"><span>${label}</span><input data-pp="${path}" value="${esc(pv(getP(PR(), path)))}" ${opts.text ? "" : 'inputmode="decimal"'} ${opts.req ? 'data-req="1"' : ""} ${opts.text ? 'data-text="1"' : ""} dir="ltr" placeholder="${opts.ph || "—"}"></label>`;
  const TABLES = [["products.sheet.table", "tb_sheet", "s"], ["products.diecut.table", "tb_diecut", "s"], ["products.diecut.pack.table", "tb_pack", "s"], ["products.logo.table", "tb_logo", "s"],
    ["products.business.one", "tb_b1", "c"], ["products.business.two", "tb_b2", "c"], ["products.loyalty.one", "tb_l1", "c"], ["products.loyalty.two", "tb_l2", "c"]];
  const allTables = () => TABLES.map(([p, , k]) => [getP(PR(), p), k]).filter(x => x[0]);
  const matImg = m => /\.\w+$/.test(m.img || "") ? src(m.img) : IMG(m.img || (m.gsm ? "paper-coated" : "mat-plain"));
  function tableHTML(path, titleK, kind) {
    const P = PR(), tb = getP(P, path) || { qty: [], prices: {} }, mats = kind === "s" ? P.stickerMaterials : P.cardMaterials;
    return `<div class="ad-tblwrap"><h3>${a(titleK)}</h3><div class="ad-tscroll"><table class="ad-tbl">
      <thead><tr><th>${a("qty")}</th>${tb.qty.map((q, i) => `<th><input data-pp="${path}.qty.${i}" data-req="1" value="${q}" inputmode="numeric" dir="ltr"><button type="button" class="x" data-ad="pr-colrm" data-path="${path}" data-i="${i}" title="${a("del")}">×</button></th>`).join("")}
      <th><button type="button" class="btn ghost sm" data-ad="pr-coladd" data-path="${path}">${a("add_col")}</button></th></tr></thead>
      <tbody>${mats.map(m => `<tr><th>${esc(m.name[lang] || m.name.ar || m.id)}</th>${tb.qty.map((q, i) => { const v = ((tb.prices || {})[m.id] || [])[i]; return `<td><input data-pp="${path}.prices.${m.id}.${i}" value="${pv(v)}" placeholder="—" inputmode="numeric" dir="ltr"></td>`; }).join("")}<td></td></tr>`).join("")}</tbody>
    </table></div></div>`;
  }
  function matsHTML(list) {
    const P = PR(), card = list === "cardMaterials";
    return `<div class="ad-mats">${P[list].map((m, i) => `<div class="ad-mat">
        <label class="ad-matimg" title="${a("m_img")}"><img src="${matImg(m)}" alt=""><input type="file" accept="image/*" data-matimg="${list}.${i}"></label>
        <div class="ad-matf">
          <div class="ad-row3"><span class="mid" dir="ltr">${esc(m.id)}</span>${card ? fld(a("gsm"), `${list}.${i}.gsm`) : ""}</div>
          <div class="ad-row3">${["ar", "en", "ku"].map(l => `<input data-pp="${list}.${i}.name.${l}" data-text="1" value="${esc(m.name[l] || "")}" placeholder="${a("m_name")} · ${a(l)}" dir="${l === "en" ? "ltr" : "rtl"}">`).join("")}</div>
          <div class="ad-row3">${["ar", "en", "ku"].map(l => `<input data-pp="${list}.${i}.desc.${l}" data-text="1" value="${esc((m.desc || {})[l] || "")}" placeholder="${a("m_desc")} · ${a(l)}" dir="${l === "en" ? "ltr" : "rtl"}">`).join("")}</div>
        </div>
        <button class="ad-del ${armed === "mat:" + list + i ? "armed" : ""}" type="button" data-ad="pr-matrm" data-list="${list}" data-i="${i}">${armed === "mat:" + list + i ? a("del2") : a("del")}</button>
      </div>`).join("")}</div>
      <button class="btn ghost sm" type="button" data-ad="pr-matadd" data-list="${list}">${a("add_mat")}</button>`;
  }
  function pricesTab() {
    const P = PR(), sm = P.sizeMult || {};
    return `<p class="muted ad-intro">${a("pr_intro")}</p>
    <div class="ad-card"><h2>${a("pr_policy")}</h2><div class="ad-form">
      ${["minOrder", "delivery", "freeDeliveryFrom", "designSimple", "designComplexFrom"].map(k => fld(a(k), "policy." + k, { req: 1 })).join("")}
      ${fld(a("roundTo"), "roundTo", { req: 1 })}${fld(a("samplePrice"), "products.sample.price")}
    </div>
    <h3>${a("pr_paper")}</h3><div class="ad-form">${fld(a("paperName"), "paper.name", { text: 1 })}${fld(a("paperW"), "paper.w", { req: 1 })}${fld(a("paperH"), "paper.h", { req: 1 })}</div></div>
    <div class="ad-card"><h2>${a("pr_rules")}</h2>
      <h3>${a("sizeMult")}</h3>
      <div class="ad-chips">${Object.keys(sm).sort((x, y) => x - y).map(k => `<div class="ad-kv"><input data-sm="${k}" value="${k}" inputmode="decimal" dir="ltr"><span>${a("size_cm")} ×</span><input data-pp="sizeMult.${k}" value="${pv(sm[k])}" inputmode="decimal" dir="ltr" placeholder="—"><button type="button" class="x" data-ad="pr-sizerm" data-k="${k}">×</button></div>`).join("")}
        <button type="button" class="btn ghost sm" data-ad="pr-sizeadd">${a("add_size")}</button></div>
      <h3>${a("shapes")}</h3>
      <div class="ad-form">${["circle", "logo", "square", "rect", "rounded", "custom"].map(k => fld(a("sh_" + k), "products.logo.shapes." + k)).join("")}</div>
      <h3>${a("roundCorners")}</h3>
      <div class="ad-form">${fld(a("biz_rc"), "products.business.roundCorners")}${fld(a("loy_rc"), "products.loyalty.roundCorners")}</div>
      <h3>${a("wholesale")}</h3>
      <div class="ad-form">${["sheet", "diecut", "logo", "business"].map(k => fld(a("ws_" + k), `products.${k}.wholesaleFrom`, { req: 1 })).join("")}</div>
      <div class="ad-form">${fld(a("perSheet"), "products.sheet.stickersPerSheet", { text: 1 })}${fld(a("perPack"), "products.diecut.pack.perPack", { req: 1 })}${fld(a("packSize"), "products.diecut.pack.size", { req: 1 })}
        <label class="f"><span>${a("stamps")}</span><input data-stamps="1" value="${esc((getP(P, "products.loyalty.stamps") || []).join(", "))}" dir="ltr"></label></div>
      <h3>${a("cardSizes")}</h3>
      <div class="ad-chips">${(P.products.business.sizes || []).map((z, i) => `<div class="ad-kv"><span>${a("w")}</span><input data-cs="${i}" data-wh="w" value="${z.w}" inputmode="numeric" dir="ltr"><span>× ${a("h")}</span><input data-cs="${i}" data-wh="h" value="${z.h}" inputmode="numeric" dir="ltr"><button type="button" class="x" data-ad="pr-csrm" data-i="${i}">×</button></div>`).join("")}
        <button type="button" class="btn ghost sm" data-ad="pr-csadd">${a("add_cardsize")}</button></div>
    </div>
    <div class="ad-card"><h2>${a("pr_smats")}</h2>${matsHTML("stickerMaterials")}</div>
    <div class="ad-card"><h2>${a("pr_cmats")}</h2>${matsHTML("cardMaterials")}</div>
    <div class="ad-card"><h2>${a("pr_tables")}</h2>${TABLES.map(([p, k, kind]) => tableHTML(p, k, kind)).join("")}</div>
    <div class="ad-card"><button class="btn ghost sm" type="button" data-ad="backup-p">${a("backup_p")}</button></div>`;
  }
  function sortTable(tb) {
    const idx = tb.qty.map((q, i) => i).sort((x, y) => tb.qty[x] - tb.qty[y]);
    tb.qty = idx.map(i => tb.qty[i]);
    for (const m in tb.prices) { const arr = tb.prices[m] || []; tb.prices[m] = idx.map(i => arr[i] ?? null); }
  }
  async function prSaved(redraw) { await saveDraft(); msg = { k: "ok", t: a("pr_saved") }; if (redraw) { const y = window.scrollY; drawBody(); window.scrollTo(0, y); } drawTop(); }
  function body() { return tab === "add" ? addTab() : tab === "cats" ? catsTab() : tab === "settings" ? settingsTab() : tab === "prices" ? pricesTab() : itemsTab(); }
  function draw() {
    const app = $("#app"); if (!app || !document.body.classList.contains("is-admin")) return;
    if (!authed()) { app.innerHTML = loginView(); setTimeout(() => { const i = $("#adCode"); if (i) i.focus(); }, 30); return; }
    app.innerHTML = `<section class="admin"><div class="shell">
      <div id="adTop">${topHTML()}</div>
      <div class="ad-tabs">${["items", "add", "cats", "prices", "settings"].map(x => `<button type="button" class="${tab === x ? "on" : ""}" data-ad="tab" data-v="${x}">${a("t_" + x)}</button>`).join("")}</div>
      <div id="adBody">${body()}</div>
    </div></section>`;
  }
  function drawTop() { const el = $("#adTop"); if (el) el.innerHTML = topHTML(); else draw(); }
  function drawBody() { const el = $("#adBody"); if (el) el.innerHTML = body(); }

  /* ---------- actions ---------- */
  async function addFiles(files) {
    files = [...files].filter(f => /^image\//.test(f.type));
    if (!files.length) return;
    if (!addFmt.length) { msg = { k: "err", t: a("need_fmt") }; return drawTop(); }
    if (!addCat) { msg = { k: "err", t: a("need_cat") }; return drawTop(); }
    ensureDraft();
    const max = addFmt.includes("sheet") && !addFmt.includes("diecut") ? 1400 : 700;
    let n = 0;
    for (const f of files) {
      msg = { k: "info", t: a("processing", { n: n + 1, t: files.length }) }; drawTop();
      try {
        const im = await toWeb(f, max);
        const name = f.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 60) || "Sticker";
        let id = `${slug(name)}-${rid()}`;
        while (libItem(id)) id = `${slug(name)}-${rid()}`;
        const path = `assets/library/${id}.${im.ext}`;
        DRAFT.pending[path] = im.data;
        DRAFT.library.items.unshift({ id, name, cat: addCat, formats: addFmt.slice(), img: path, w: im.w, h: im.h, added: new Date().toISOString().slice(0, 10) });
        n++;
      } catch {}
    }
    await saveDraft();
    msg = { k: "ok", t: a("added", { n }) };
    tab = "items"; flt = { cat: "all", q: "", limit: 60 }; draw();
  }
  async function updateItem(id, f, val, el) {
    ensureDraft();
    const it = DRAFT.library.items.find(i => i.id === id); if (!it) return;
    if (f === "name") it.name = String(val).trim().slice(0, 60) || it.name;
    else if (f === "cat") it.cat = val;
    else if (f === "fmt") {
      const set = new Set(it.formats); el.checked ? set.add(val) : set.delete(val);
      if (!set.size) { el.checked = true; return; }   // keep at least one
      it.formats = ["sheet", "diecut"].filter(x => set.has(x));
    }
    await saveDraft(); drawTop();
  }
  async function deleteItem(id) {
    ensureDraft();
    const i = DRAFT.library.items.findIndex(x => x.id === id); if (i < 0) return;
    const it = DRAFT.library.items[i];
    DRAFT.library.items.splice(i, 1);
    if (DRAFT.pending[it.img]) delete DRAFT.pending[it.img];
    else if (/^assets\/(library|fly)\//.test(it.img) && !DRAFT.library.items.some(x => x.img === it.img)) DRAFT.deleted.push(it.img);
    await saveDraft(); armed = null; draw();
  }

  document.addEventListener("click", async e => {
    if (!document.body.classList.contains("is-admin")) return;
    const b = e.target.closest("[data-ad]"); if (!b || !e.target.closest("#app")) return;
    const k = b.dataset.ad;
    if (k !== "del" && k !== "cat-del" && k !== "discard" && k !== "pr-matrm") armed = null;
    if (k === "tab") { tab = b.dataset.v; msg = null; draw(); }
    else if (k === "publish") publish();
    else if (k === "discard") {
      if (armed !== "discard") { armed = "discard"; return drawTop(); }
      armed = null; await IDB.del("draft"); DRAFT = null;
      try { const r = await fetch("data/library.json", { cache: "no-cache" }); if (r.ok) LIB = await r.json(); } catch {}
      if (!LIB.items.length && window.FALLBACK_LIB) LIB = window.FALLBACK_LIB;
      PRICES = JSON.parse(JSON.stringify(window.FALLBACK_PRICES || PRICES));
      try { const r = await fetch("data/pricing.json", { cache: "no-cache" }); if (r.ok) { const j = await r.json(); if (j && j.products) PRICES = j; } } catch {}
      msg = { k: "ok", t: a("discarded") }; draw();
    }
    else if (k === "logout") { try { sessionStorage.removeItem("rl_admin"); } catch {} location.hash = "#/"; }
    else if (k === "more") { flt.limit += 60; drawBody(); }
    else if (k === "del") { const id = b.dataset.id; if (armed !== id) { armed = id; return drawBody(); } deleteItem(id); }
    else if (k === "cat-del") {
      const id = b.dataset.id, key = "cat:" + id;
      if (armed !== key) { armed = key; return drawBody(); }
      ensureDraft(); DRAFT.library.categories = DRAFT.library.categories.filter(c => c.id !== id); armed = null; await saveDraft(); draw();
    }
    else if (k === "test") {
      msg = { k: "info", t: "…" }; drawTop();
      try {
        const r = await api("GET", "");
        if (!r.ok) throw new Error(r.status + " " + ((await r.json().catch(() => ({}))).message || ""));
        const j = await r.json();
        const g = gh(); if (!g.branch && j.default_branch) store.set("rl_gh", Object.assign(g, { branch: j.default_branch }));
        msg = j.permissions && j.permissions.push ? { k: "ok", t: a("gh_ok", { r: j.full_name }) } : { k: "err", t: a("gh_noperm") };
      } catch (er) {
        const blocked = /Failed to fetch|NetworkError|Load failed/i.test(String(er.message || er));
        msg = { k: "err", t: blocked ? a("pub_blocked") : a("gh_fail", { e: er.message || er }) };
      }
      drawTop();
    }
    else if (k === "ord-test") {
      const url = ($("#adOrd input[name=url]") || {}).value || CONFIG.orderEndpoint;
      msg = { k: "info", t: "…" }; drawTop();
      try { const r = await fetch(url); const j = await r.json(); msg = j && j.ok ? { k: "ok", t: a("ord_ok") } : { k: "err", t: a("ord_bad", { e: r.status }) }; }
      catch (er) { const blocked = /Failed to fetch|NetworkError|Load failed/i.test(String(er.message || er)); msg = { k: "err", t: blocked ? a("pub_blocked") : a("ord_bad", { e: er.message || er }) }; }
      drawTop();
    }
    else if (k.startsWith("pr-")) {
      const P = ensurePricing();
      if (k === "pr-coladd") { const tb = getP(P, b.dataset.path); const last = tb.qty[tb.qty.length - 1] || 0; tb.qty.push(last ? last * 2 : 1); for (const m in tb.prices) { while (tb.prices[m].length < tb.qty.length - 1) tb.prices[m].push(null); tb.prices[m].push(null); } }
      else if (k === "pr-colrm") { const tb = getP(P, b.dataset.path), i = Number(b.dataset.i); tb.qty.splice(i, 1); for (const m in tb.prices) (tb.prices[m] || []).splice(i, 1); }
      else if (k === "pr-sizeadd") { const ks = Object.keys(P.sizeMult).map(Number); const n = ks.length ? Math.max(...ks) + 1 : 3; P.sizeMult[n] = null; }
      else if (k === "pr-sizerm") delete P.sizeMult[b.dataset.k];
      else if (k === "pr-csadd") { P.products.business.sizes.push({ id: "90x55", w: 90, h: 55 }); P.products.loyalty.sizes = JSON.parse(JSON.stringify(P.products.business.sizes)); }
      else if (k === "pr-csrm") { if (P.products.business.sizes.length > 1) { P.products.business.sizes.splice(Number(b.dataset.i), 1); P.products.loyalty.sizes = JSON.parse(JSON.stringify(P.products.business.sizes)); } }
      else if (k === "pr-matadd") {
        const list = b.dataset.list; let id = "mat-" + rid();
        while (P[list].some(m => m.id === id)) id = "mat-" + rid();
        P[list].push(Object.assign({ id, img: "", name: { ar: a("mat_new"), en: "New material", ku: a("mat_new") }, desc: { ar: "", en: "", ku: "" } }, list === "cardMaterials" ? { gsm: 300 } : {}));
      }
      else if (k === "pr-matrm") {
        const list = b.dataset.list, i = Number(b.dataset.i), key = "mat:" + list + i;
        if (armed !== key) { armed = key; return drawBody(); }
        armed = null; const m = P[list][i]; P[list].splice(i, 1);
        allTables().forEach(([tb]) => { if (tb.prices) delete tb.prices[m.id]; });
      }
      return prSaved(true);
    }
    else if (k === "backup-p") {
      const blob = new Blob([JSON.stringify(PR(), null, 1)], { type: "application/json" });
      const u = URL.createObjectURL(blob), l = document.createElement("a");
      l.href = u; l.download = "pricing.json"; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
    }
    else if (k === "backup") {
      const blob = new Blob([JSON.stringify(LIB, null, 1)], { type: "application/json" });
      const u = URL.createObjectURL(blob), l = document.createElement("a");
      l.href = u; l.download = "library.json"; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000);
    }
  });
  document.addEventListener("change", e => {
    if (!document.body.classList.contains("is-admin") || !e.target.closest("#app")) return;
    const el = e.target;
    if (el.id === "adFiles") { addFiles(el.files); el.value = ""; return; }
    if (el.dataset.pp) {
      const P = ensurePricing(), path = el.dataset.pp;
      if (el.dataset.text) { setP(P, path, el.value.trim()); return prSaved(false); }
      const v = numIn(el.value);
      if (v === undefined || (v === null && el.dataset.req)) { msg = { k: "err", t: a("pr_bad") }; el.value = pv(getP(P, path)); return drawTop(); }
      const pm = path.match(/^(.*)\.prices\.([^.]+)\.(\d+)$/);
      if (pm) { const tb = getP(P, pm[1]); if (!Array.isArray(tb.prices[pm[2]])) tb.prices[pm[2]] = []; while (tb.prices[pm[2]].length < tb.qty.length) tb.prices[pm[2]].push(null); }
      setP(P, path, v);
      const qm = path.match(/^(.*)\.qty\.\d+$/);
      if (qm) { sortTable(getP(P, qm[1])); return prSaved(true); }
      return prSaved(false);
    }
    if (el.dataset.sm) {
      const P = ensurePricing(), old = el.dataset.sm, n = numIn(el.value);
      if (!n) { el.value = old; return; }
      const val = P.sizeMult[old]; delete P.sizeMult[old]; P.sizeMult[String(n)] = val;
      const sorted = {}; Object.keys(P.sizeMult).sort((x, y) => x - y).forEach(k2 => sorted[k2] = P.sizeMult[k2]); P.sizeMult = sorted;
      return prSaved(true);
    }
    if (el.dataset.stamps) {
      const P = ensurePricing(), list = el.value.split(/[,،\s]+/).map(numIn).filter(n => n && n > 0 && n <= 30);
      if (!list.length) { el.value = P.products.loyalty.stamps.join(", "); return; }
      P.products.loyalty.stamps = [...new Set(list)].sort((x, y) => x - y); return prSaved(true);
    }
    if (el.dataset.cs !== undefined) {
      const P = ensurePricing(), z = P.products.business.sizes[Number(el.dataset.cs)], n = numIn(el.value);
      if (!z || !n) return;
      z[el.dataset.wh] = n; z.id = `${z.w}x${z.h}`; P.products.loyalty.sizes = JSON.parse(JSON.stringify(P.products.business.sizes));
      return prSaved(true);
    }
    if (el.dataset.matimg) {
      const f = el.files && el.files[0]; if (!f) return;
      const P = ensurePricing(), [list, i] = el.dataset.matimg.split("."), m = P[list][Number(i)];
      toWeb(f, 700).then(async im => {
        const path = `assets/materials/${m.id}-${rid()}.${im.ext}`;
        if (m.img && DRAFT.pending[m.img]) delete DRAFT.pending[m.img];
        DRAFT.pending[path] = im.data; m.img = path; await prSaved(true);
      }).catch(() => {});
      return;
    }
    if (el.id === "adCat") { flt.cat = el.value; flt.limit = 60; drawBody(); return; }
    if (el.id === "addCat") { addCat = el.value; return; }
    if (el.classList.contains("addFmt")) { addFmt = [...document.querySelectorAll(".addFmt:checked")].map(x => x.value); return; }
    const card = el.closest(".ad-item");
    if (card && el.dataset.f) { updateItem(card.dataset.id, el.dataset.f, el.dataset.f === "fmt" ? el.value : el.value, el); return; }
    const cat = el.closest(".ad-cat[data-cat]");
    if (cat && el.dataset.cf) {
      ensureDraft();
      const c = DRAFT.library.categories.find(x => x.id === cat.dataset.cat);
      if (c) { c.name[el.dataset.cf] = el.value.trim(); saveDraft().then(drawTop); }
    }
  });
  document.addEventListener("input", e => {
    if (!document.body.classList.contains("is-admin")) return;
    if (e.target.id === "adSearch") {
      flt.q = e.target.value; flt.limit = 60;
      const pos = e.target.selectionStart; drawBody();
      const i = $("#adSearch"); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch {} }
    }
  });
  document.addEventListener("submit", async e => {
    if (!document.body.classList.contains("is-admin")) return;
    const f = e.target; e.preventDefault();
    if (f.id === "adLogin") {
      const err = $("#adErr");
      if (Date.now() < lockUntil) { err.textContent = a("locked", { s: Math.ceil((lockUntil - Date.now()) / 1000) }); return; }
      const h = await sha256($("#adCode").value.trim());
      if (h === CONFIG.adminHash) { try { sessionStorage.setItem("rl_admin", h); } catch {} fails = 0; draw(); }
      else { fails++; if (fails >= 5) { lockUntil = Date.now() + 30000; fails = 0; } err.textContent = a("wrong"); $("#adCode").select(); }
    }
    else if (f.id === "adGh") {
      const d = Object.fromEntries(new FormData(f));
      store.set("rl_gh", { owner: d.owner.trim(), repo: d.repo.trim(), branch: d.branch.trim() || "main", token: d.token.trim() });
      msg = { k: "ok", t: a("gh_saved") }; drawTop();
    }
    else if (f.id === "adPass") {
      const d = Object.fromEntries(new FormData(f));
      if (String(d.p1).length < 6) { msg = { k: "err", t: a("pass_short") }; return drawTop(); }
      if (d.p1 !== d.p2) { msg = { k: "err", t: a("pass_mismatch") }; return drawTop(); }
      const h = await sha256(String(d.p1));
      ensureDraft(); CONFIG.adminHash = h; DRAFT.config = { adminHash: h, orderEndpoint: CONFIG.orderEndpoint || "" };
      try { sessionStorage.setItem("rl_admin", h); } catch {}
      await saveDraft(); f.reset(); msg = { k: "ok", t: a("pass_ok") }; drawTop();
    }
    else if (f.id === "adOrd") {
      const url = String(new FormData(f).get("url") || "").trim();
      if (url && !/^https:\/\/script\.google(usercontent)?\.com\//.test(url)) { msg = { k: "err", t: a("ord_invalid") }; return drawTop(); }
      ensureDraft(); CONFIG.orderEndpoint = url; DRAFT.config = { adminHash: CONFIG.adminHash, orderEndpoint: url };
      await saveDraft(); msg = { k: "ok", t: a("ord_saved") }; drawTop();
    }
    else if (f.id === "adNewCat") {
      const d = Object.fromEntries(new FormData(f));
      if (!String(d.ar).trim()) return;
      ensureDraft();
      let id = slug(d.en || "") || "cat";
      if (id === "sticker") id = "cat";
      while (DRAFT.library.categories.some(c => c.id === id)) id = `${id}-${rid()}`;
      DRAFT.library.categories.push({ id, name: { ar: d.ar.trim(), en: (d.en || d.ar).trim(), ku: (d.ku || d.ar).trim() } });
      await saveDraft(); draw();
    }
  });
  // drag & drop onto the upload box
  document.addEventListener("dragover", e => { const d = e.target.closest && e.target.closest("#adDrop"); if (d) { e.preventDefault(); d.classList.add("over"); } });
  document.addEventListener("dragleave", e => { const d = e.target.closest && e.target.closest("#adDrop"); if (d) d.classList.remove("over"); });
  document.addEventListener("drop", e => { const d = e.target.closest && e.target.closest("#adDrop"); if (d) { e.preventDefault(); d.classList.remove("over"); addFiles(e.dataTransfer.files); } });

  return { render: () => { msg = msg && msg.k === "info" ? null : msg; draw(); } };
})();
