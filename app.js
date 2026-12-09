/* RavenLab Print — storefront
   Static site (GitHub Pages). Hash routes:
   #/                 home
   #/s/<section>      home, scrolled to a section
   #/p/<product>?...  product configurator (stickers | business | loyalty)
   #/library?cat=...  sticker library
*/
const WHATSAPP = "9647773685433";
const IMG = n => `assets/${n}.webp`;

/* ============================================================
   PRICING — edit these to change every price on the site (IQD)
   ============================================================ */
const PRICING = {
  stickerBase: 350,        // price of ONE 5×5 cm plain sticker at 50 pcs
  cardBase: 450,           // price of ONE standard card (one side) at 50 pcs
  tierCurve: 0.33,         // bigger = steeper discount for large quantities
  formatMult: { sheet: 0.9, diecut: 1, pack: 1.12 },
  bagExtra: { 5: 60, 10: 40, 20: 25 },   // added per sticker for packing in bags
  designService: 15000,    // flat fee when RavenLab designs the card
  samplePack: 5000,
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
const FORMATS = [
  { id: "sheet",  img: "random-stickers", bg: "bg-lime" },
  { id: "diecut", img: "stickers-ipad-desk", bg: "bg-lav" },
  { id: "pack",   img: "pouch", bg: "bg-peach" }
];
const CIRCLE_SIZES = [3, 4, 5, 6, 7];
const LIBRARY = [
  { id: "vibes",    sheet: "sheet-vibes",    stk: ["vibes-02", "vibes-04", "vibes-12", "vibes-09", "vibes-16", "vibes-20"] },
  { id: "pop",      sheet: "sheet-pop",      stk: ["pop-02", "pop-01", "pop-07", "pop-11", "pop-06", "pop-12"] },
  { id: "gym",      sheet: "sheet-gym",      stk: ["gym-04", "gym-03", "gym-11", "gym-13", "gym-09", "gym-04"] },
  { id: "coder",    sheet: "sheet-coder",    stk: ["coder-03", "coder-01", "coder-09", "coder-11", "coder-03", "coder-01"] },
  { id: "office",   sheet: "sheet-office",   stk: ["office-12", "office-07", "office-10", "office-03", "office-05", "office-12"] },
  { id: "medical",  sheet: "sheet-medical",  stk: ["medical-08", "medical-04", "medical-07", "medical-11", "medical-08", "medical-04"] },
  { id: "graffiti", sheet: "sheet-graffiti", stk: ["graffiti-06", "graffiti-09", "graffiti-08", "graffiti-11", "graffiti-06", "graffiti-09"] }
];
const FLY = ["pop-01","vibes-02","coder-03","pop-02","vibes-04","office-12","pop-04","gym-04","vibes-12","pop-11","medical-08","pop-06","coder-09","vibes-16","pop-12","office-07","pop-13","vibes-09","graffiti-06","pop-09","vibes-20","coder-11"];
const FLYIMG = n => `assets/fly/${n}.webp`;
const CARD_SIZES = [
  { id: "std", w: 9, h: 5, f: 1 },
  { id: "eu", w: 8.5, h: 5.5, f: 1 },
  { id: "sq", w: 6.5, h: 6.5, f: 0.95 }
];
const PRODUCTS = {
  stickers: { kind: "sticker", gallery: ["stickers-ipad-desk", "custom-diecut", "round-sizes", "random-stickers", "pouch", "circular-stickers", "coffee-stickers-gray-laptop", "cutter"] },
  business: { kind: "card", gallery: ["pose-hand-fan", "biz-front-back", "biz-rounded", "biz-hand", "pose-rounded-stack", "pose-wood-stone", "pose-floating-duo"] },
  loyalty:  { kind: "card", loyalty: true, gallery: ["loyalty-stamped", "loyalty-counter2", "pose-loyalty-counter", "pose-loyalty-wood", "pose-loyalty-cork"] }
};

/* ============================================================
   TRANSLATIONS
   ============================================================ */
const T = {
ar: {
  announce: "توصيل لكل محافظات العراق · معاينة مجانية قبل الطباعة",
  nav_stickers: "ستيكرات", nav_business: "كروت بزنس", nav_loyalty: "كروت ولاء", nav_library: "المكتبة", nav_materials: "الخامات", nav_faq: "الأسئلة", nav_home: "الرئيسية",
  menu_products: "المنتجات", menu_more: "المزيد", menu_lang: "اللغة",
  hero_title: "اصنع ستيكراتك<br><em>بأي شكل</em> وأي حجم",
  hero_sub: "شيتات، مقصصة أو بكيس — من مكتبتنا الضخمة أو بتصميمك الخاص. 8 خامات طباعة وباقات من 50 إلى 10,000 قطعة.",
  hero_cta: "ابدأ التصميم", hero_cta2: "تصفح المكتبة",
  hero_b1: "معاينة قبل الطباعة", hero_b2: "خط قص مجاني", hero_b3: "توصيل لكل العراق",
  hero_tag: "من <b>50</b> إلى <b>10,000</b> قطعة",
  f_sheet: "ستيكرات شيت", f_sheet_d: "عدة ستيكرات على ورقة واحدة",
  f_diecut: "ستيكرات مقصصة", f_diecut_d: "كل ستيكر مقصوص على حدود تصميمه",
  f_pack: "ستيكرات بكيس", f_pack_d: "مجموعات مغلفة جاهزة للبيع والهدايا",
  f_circle: "ستيكرات دائرية", f_circle_d: "قياسات من 3 إلى 7 سم",
  p_stickers: "ستيكرات مخصصة", p_stickers_d: "اختر طريقة التسليم والشكل والمقاس والخامة — والباقي علينا.",
  p_business: "كروت بزنس", p_business_d: "انطباع أول لا يُنسى، على 4 أنواع ورق فاخر.",
  p_loyalty: "كروت ولاء", p_loyalty_d: "رجّع زبائنك مرة ثانية بكرت أختام باسم مشروعك.",
  p_library: "مكتبة الستيكرات", p_library_d: "تصاميم جاهزة لكل الأذواق",
  p_custom: "تصميم مخصص", p_custom_d: "ارفع ملفك ونطبعه لك",
  all_title: "كل المنتجات", all_sub: "اختر المنتج وابدأ التخصيص خلال ثوانٍ.", from: "يبدأ من",
  promo_mat_t: "اعثر على خامتك", promo_mat_d: "8 خامات للستيكرات، من الورق العادي الاقتصادي إلى الهولوغرام والمضيء.", promo_mat_cta: "قارن الخامات",
  promo_lib_t: "ستيكرات لكل مناسبة", promo_lib_d: "لابتوب، قهوة، مكتب، ستريت… تصفح مكتبتنا واطلب مباشرة.", promo_lib_cta: "تصفح المكتبة",
  mat_eyebrow: "خامات الستيكرات", mat_title: "خامة لكل فكرة", mat_sub: "كل خامة لها لمسة وإحساس مختلف. الورق اللاصق العادي هو الأرخص والخيار الافتراضي.",
  m_plain: "ورق لاصق عادي", m_plain_d: "الخيار الاقتصادي، مثالي للكميات الكبيرة والتغليف.",
  m_glossy: "لاصق كلوسي لماع", m_glossy_d: "ألوان مشبعة ولمعة واضحة تجذب العين.",
  m_coated: "ورق كوتد", m_coated_d: "سطح ناعم وطباعة دقيقة بمظهر ساتان.",
  m_vinyl: "فينيل لاصق", m_vinyl_d: "متين ومقاوم للماء والخدش، للاستخدام اليومي.",
  m_pet: "ورق PET", m_pet_d: "بلاستيك قوي بلمسة فضية، يتحمل الحرارة والرطوبة.",
  m_clear: "شفاف لاصق", m_clear_d: "خلفية شفافة يظهر السطح من خلف التصميم.",
  m_holo: "هولوغرام", m_holo_d: "انعكاسات قوس قزح تتغير مع زاوية النظر.",
  m_glow: "مضيء في الظلام", m_glow_d: "يشحن بالضوء ويتوهج بالظلام.",
  b_cheapest: "الأرخص", b_popular: "الأكثر طلباً", b_durable: "متين", b_special: "مميز", b_premium: "فاخر",
  choose_eyebrow: "مكتبة أو تصميم خاص", choose_title: "عندك تصميم؟ أو تحب تختار من عندنا؟",
  lib_t: "من مكتبتنا الضخمة", lib_d: "اختر مجموعة جاهزة من تصاميمنا ونطبعها بالخامة والكمية اللي تريدها.",
  custom_t: "تصميمك الخاص", custom_d: "ارفع شعارك أو رسمتك ونجهز خط القص ونرسل لك معاينة قبل الطباعة.",
  upload_demo: "اسحب ملفك هنا", upload_demo_s: "PNG · JPG · PDF · AI · PSD",
  cat_all: "الكل", cat_vibes: "فايبز", cat_pop: "ستريت بوب", cat_graffiti: "جرافيتي", cat_gym: "جيم", cat_coder: "مبرمجين", cat_office: "مكتب", cat_medical: "طبي وأشعة",
  space_hint: "حرّك الماوس أو اسحب الستيكرات", theme_dark: "الوضع الليلي", theme_light: "الوضع النهاري", workshop_t: "نطبع ونقص بورشتنا", workshop_d: "ماكينات طباعة وقص كونتور دقيقة — كل ستيكر يُقص على حدود تصميمه بالضبط.", lib_count: "ستيكر بالمجموعة",
  cards_eyebrow: "كروت بزنس وولاء", cards_title: "كروت تعكس هوية مشروعك", cards_sub: "4 أنواع ورق، وجه أو وجهين، زوايا حادة أو مدورة.",
  cm_textured: "ورق مقمش", cm_textured_d: "ملمس قماشي فاخر",
  cm_glossy: "ورق كلوسي", cm_glossy_d: "لمعة وألوان زاهية",
  cm_cotton: "ورق قطني", cm_cotton_d: "سميك وناعم بإحساس فخم",
  cm_coated: "ورق كوتد", cm_coated_d: "عملي واقتصادي",
  qty_title: "كلما زادت الكمية، قلّ السعر", qty_sub: "باقات من 50 إلى 10,000 قطعة — وفّر لحد 80٪ على سعر القطعة.",
  per_unit: "للقطعة", save: "وفّر",
  sample_eyebrow: "جرّب قبل ما تطلب", sample_t: "باكيت العينات", sample_d: "عينة من كل خامة من خامات الستيكرات الثمانية مع عينات ورق الكروت، حتى تلمس الفرق بنفسك.", sample_cta: "أضف للسلة", sample_name: "باكيت العينات",
  uses_title: "لكل الاستخدامات",
  use_biz_t: "للمشاريع", use_biz_d: "ستيكرات تغليف، لوكو على المنتجات، كروت بزنس وولاء — هوية متكاملة.",
  use_events_t: "للمناسبات", use_events_d: "أعراس، تخرج، مواليد وفعاليات بتصاميم خاصة.",
  use_creators_t: "للمبدعين", use_creators_d: "حوّل رسوماتك لمنتج وبيعها كشيتات أو بكياس.",
  how_title: "كيف تطلب؟",
  step1: "اختر المنتج", step1_d: "ستيكر، كرت بزنس أو كرت ولاء.",
  step2: "خصّص", step2_d: "الشكل، المقاس، الخامة والكمية.",
  step3: "التصميم", step3_d: "ارفع ملفك أو اختر من المكتبة — ونرسل معاينة.",
  step4: "نطبع ونوصّل", step4_d: "نجهز طلبك ونوصله لباب بيتك.",
  faq_title: "الأسئلة الشائعة", faq_sub: "ما لقيت جوابك؟ راسلنا على واتساب.", faq_help_t: "تحتاج مساعدة؟", faq_help_d: "فريقنا يساعدك تختار الخامة والمقاس المناسب.", faq_help_cta: "راسلنا على واتساب",
  faq1_q: "شنو الفرق بين الشيت والمقصص والبكيس؟", faq1_a: "الشيت: عدة ستيكرات على ورقة واحدة سهلة القشط. المقصص: كل ستيكر مقصوص لوحده على شكل التصميم. البكيس: مجموعة ستيكرات مغلفة بكيس جاهز للبيع أو الهدايا.",
  faq2_q: "شنو أرخص خامة؟", faq2_a: "الورق اللاصق العادي هو الأرخص والخيار الافتراضي، وبعده الكوتد والكلوسي.",
  faq3_q: "هل أقدر أطلب شكل غير دائري؟", faq3_a: "نعم، اختر «شكل مخصص» واكتب العرض والارتفاع، ونقص الستيكر على حدود تصميمك.",
  faq4_q: "هل أشوف التصميم قبل الطباعة؟", faq4_a: "نعم، نرسل لك معاينة على واتساب ولا نبدأ الطباعة إلا بعد موافقتك.",
  faq5_q: "شنو أقل كمية؟", faq5_a: "50 قطعة، والباقات توصل لـ 10,000 قطعة مع خصم أكبر كلما زادت الكمية.",
  faq6_q: "هل الأسعار نهائية؟", faq6_a: "الأسعار تقديرية وتُثبّت بعد مراجعة الملف والمواصفات.",
  footer_about: "طباعة ستيكرات وكروت بزنس وكروت ولاء داخل العراق.", footer_products: "المنتجات", footer_help: "المساعدة", footer_pay: "الدفع والتوصيل", footer_rights: "جميع الحقوق محفوظة", pay_cod: "الدفع عند الاستلام", pay_iraq: "توصيل لكل العراق",
  // configurator
  st_format: "طريقة التسليم", st_design: "التصميم", st_shape: "الشكل", st_size: "المقاس", st_material: "الخامة", st_qty: "الكمية", st_bag: "عدد الستيكرات بكل كيس", st_sides: "الطباعة", st_corners: "الزوايا", st_stamps: "عدد الأختام", st_cardsize: "مقاس الكرت",
  src_library: "من المكتبة", src_library_s: "تصاميم جاهزة", src_custom: "تصميمي الخاص", src_custom_s: "ارفع ملفك",
  upload: "ارفع ملف التصميم", upload_hint: "PNG, JPG, PDF, AI — نرسل لك معاينة قبل الطباعة", upload_has: "تم اختيار الملف · اضغط للتغيير",
  notes: "ملاحظات (اختياري)", notes_ph: "مثلاً: أريد إطار أبيض حول التصميم…",
  shape_circle: "دائري", shape_circle_s: "3 – 7 سم", shape_custom: "شكل مخصص", shape_custom_s: "على حدود التصميم",
  width: "العرض (سم)", height: "الارتفاع (سم)", cm: "سم",
  sides_one: "وجه واحد", sides_two: "وجهين", corner_square: "حادة", corner_round: "مدورة",
  cs_std: "قياسي", cs_eu: "أوروبي", cs_sq: "مربع",
  design_mine: "عندي تصميم", design_mine_s: "أرفعه الآن أو أرسله لاحقاً", design_service: "صمّموا لي", design_service_s: "+15,000 د.ع",
  qty_custom: "كمية مخصصة", apply: "تطبيق", pcs: "قطعة", stickers_per_bag: "ستيكر",
  total: "الإجمالي", unit: "سعر القطعة", add_cart: "أضف للسلة", order_wa: "اطلب عبر واتساب",
  price_note: "السعر تقديري ويُثبّت بعد مراجعة التصميم.",
  preview: "معاينة مباشرة", preview_hint: "معاينة تقريبية",
  trust1: "خط قص مجاني", trust2: "معاينة قبل الطباعة", trust3: "فحص الملف مجاناً",
  // cart
  cart_title: "سلة الطلب", cart_empty: "السلة فارغة حالياً.", cart_total: "الإجمالي التقديري", cart_send: "إرسال الطلب عبر واتساب", cart_shop: "تسوّق الآن",
  added: "تمت الإضافة للسلة ✓",
  l_format: "التسليم", l_design: "التصميم", l_shape: "الشكل", l_size: "المقاس", l_material: "الخامة", l_qty: "الكمية", l_file: "الملف", l_notes: "ملاحظات", l_bag: "بكل كيس", l_sides: "الطباعة", l_corners: "الزوايا", l_stamps: "الأختام", l_unit: "سعر القطعة", l_total: "الإجمالي",
  file_later: "سأرسل الملف على واتساب",
  wa_intro: "مرحباً RavenLab 👋 أريد تثبيت هذا الطلب:", wa_file_note: "📎 سأرسل ملفات التصميم في هذه المحادثة.",
  lib_page_t: "مكتبة الستيكرات", lib_page_d: "اختر مجموعة جاهزة، حدد الخامة والكمية، ونطبعها لك. وإذا عندك تصميمك الخاص، ارفعه مباشرة.", order_set: "اطلب هذه المجموعة", lib_custom_cta: "عندي تصميم خاص",
  currency: "د.ع"
},
en: {
  announce: "Delivery to every Iraqi province · Free proof before printing",
  nav_stickers: "Stickers", nav_business: "Business Cards", nav_loyalty: "Loyalty Cards", nav_library: "Library", nav_materials: "Materials", nav_faq: "FAQ", nav_home: "Home",
  menu_products: "Products", menu_more: "More", menu_lang: "Language",
  hero_title: "Make custom stickers<br><em>any shape</em>, any size",
  hero_sub: "Sheets, die-cut or bagged packs — from our huge library or your own design. 8 print materials and packages from 50 to 10,000 pieces.",
  hero_cta: "Start designing", hero_cta2: "Browse the library",
  hero_b1: "Proof before printing", hero_b2: "Free cutline", hero_b3: "Delivery across Iraq",
  hero_tag: "From <b>50</b> to <b>10,000</b> pcs",
  f_sheet: "Sticker Sheets", f_sheet_d: "Many stickers on one sheet",
  f_diecut: "Die-cut Stickers", f_diecut_d: "Each sticker cut to its shape",
  f_pack: "Sticker Packs", f_pack_d: "Bagged sets ready to sell or gift",
  f_circle: "Circle Stickers", f_circle_d: "Sizes from 3 to 7 cm",
  p_stickers: "Custom Stickers", p_stickers_d: "Pick the format, shape, size and material — we handle the rest.",
  p_business: "Business Cards", p_business_d: "A first impression that lasts, on 4 premium papers.",
  p_loyalty: "Loyalty Cards", p_loyalty_d: "Bring customers back with a stamp card in your brand.",
  p_library: "Sticker Library", p_library_d: "Ready-made designs for every taste",
  p_custom: "Custom Design", p_custom_d: "Upload your file, we print it",
  all_title: "All products", all_sub: "Pick a product and start customizing in seconds.", from: "From",
  promo_mat_t: "Find your material", promo_mat_d: "8 sticker materials, from budget plain paper to holographic and glow-in-the-dark.", promo_mat_cta: "Compare materials",
  promo_lib_t: "Stickers for every occasion", promo_lib_d: "Laptops, coffee, office, street… browse our library and order straight away.", promo_lib_cta: "Browse the library",
  mat_eyebrow: "Sticker materials", mat_title: "A material for every idea", mat_sub: "Each material has its own look and feel. Plain sticker paper is the cheapest and the default.",
  m_plain: "Plain sticker paper", m_plain_d: "The budget option, ideal for large runs and packaging.",
  m_glossy: "Glossy sticker", m_glossy_d: "Saturated colours with an eye-catching shine.",
  m_coated: "Coated paper", m_coated_d: "Smooth surface, crisp print, satin look.",
  m_vinyl: "Vinyl", m_vinyl_d: "Durable, water- and scratch-resistant for everyday use.",
  m_pet: "PET", m_pet_d: "Tough film with a silver touch; handles heat and humidity.",
  m_clear: "Clear", m_clear_d: "Transparent backing lets the surface show through.",
  m_holo: "Holographic", m_holo_d: "Rainbow reflections that shift with the angle.",
  m_glow: "Glow in the dark", m_glow_d: "Charges in light and glows in the dark.",
  b_cheapest: "Cheapest", b_popular: "Most popular", b_durable: "Durable", b_special: "Special", b_premium: "Premium",
  choose_eyebrow: "Library or custom", choose_title: "Got a design? Or pick one of ours?",
  lib_t: "From our huge library", lib_d: "Pick a ready-made collection and we print it in the material and quantity you want.",
  custom_t: "Your own design", custom_d: "Upload your logo or artwork; we prepare the cutline and send a proof before printing.",
  upload_demo: "Drop your file here", upload_demo_s: "PNG · JPG · PDF · AI · PSD",
  cat_all: "All", cat_vibes: "Vibes", cat_pop: "Street pop", cat_graffiti: "Graffiti", cat_gym: "Gym", cat_coder: "Coders", cat_office: "Office", cat_medical: "Medical & X-ray",
  space_hint: "Move your mouse or drag the stickers", theme_dark: "Dark mode", theme_light: "Light mode", workshop_t: "Printed & cut in our workshop", workshop_d: "Precise print and contour-cut machines — every sticker is cut exactly to its design.", lib_count: "stickers in set",
  cards_eyebrow: "Business & loyalty", cards_title: "Cards that carry your brand", cards_sub: "4 paper types, one or two sides, square or rounded corners.",
  cm_textured: "Linen textured", cm_textured_d: "Premium fabric-like feel",
  cm_glossy: "Glossy", cm_glossy_d: "Shine and vivid colour",
  cm_cotton: "Cotton", cm_cotton_d: "Thick, soft and luxurious",
  cm_coated: "Coated", cm_coated_d: "Practical and economical",
  qty_title: "Order more, pay less", qty_sub: "Packages from 50 to 10,000 pieces — save up to 80% per piece.",
  per_unit: "each", save: "Save",
  sample_eyebrow: "Try before you buy", sample_t: "Sample Pack", sample_d: "One of each of our 8 sticker materials plus card paper samples, so you can feel the difference yourself.", sample_cta: "Add to cart", sample_name: "Sample Pack",
  uses_title: "Made for every use",
  use_biz_t: "For businesses", use_biz_d: "Packaging stickers, product logos, business and loyalty cards — a complete identity.",
  use_events_t: "For events", use_events_d: "Weddings, graduations, newborns and events with custom designs.",
  use_creators_t: "For creators", use_creators_d: "Turn your art into products and sell it as sheets or packs.",
  how_title: "How to order",
  step1: "Choose a product", step1_d: "Sticker, business card or loyalty card.",
  step2: "Customize", step2_d: "Shape, size, material and quantity.",
  step3: "Artwork", step3_d: "Upload a file or pick from the library — we send a proof.",
  step4: "We print & deliver", step4_d: "Your order is produced and delivered to your door.",
  faq_title: "FAQ", faq_sub: "Can't find your answer? Message us on WhatsApp.", faq_help_t: "Need help?", faq_help_d: "We'll help you choose the right material and size.", faq_help_cta: "Message us on WhatsApp",
  faq1_q: "What's the difference between sheets, die-cut and packs?", faq1_a: "Sheets: several stickers on one easy-peel sheet. Die-cut: each sticker cut individually to its shape. Packs: a set of stickers in a bag, ready to sell or gift.",
  faq2_q: "Which material is cheapest?", faq2_a: "Plain sticker paper is the cheapest and the default, followed by coated and glossy.",
  faq3_q: "Can I order a non-circular shape?", faq3_a: "Yes. Choose “Custom shape”, enter width and height, and we cut along your design.",
  faq4_q: "Will I see a proof before printing?", faq4_a: "Yes. We send a proof on WhatsApp and only print after you approve it.",
  faq5_q: "What's the minimum quantity?", faq5_a: "50 pieces. Packages go up to 10,000 pieces, with bigger discounts as you go up.",
  faq6_q: "Are prices final?", faq6_a: "Prices are estimates and are confirmed after we review your file and specs.",
  footer_about: "Stickers, business cards and loyalty cards printed in Iraq.", footer_products: "Products", footer_help: "Help", footer_pay: "Payment & delivery", footer_rights: "All rights reserved", pay_cod: "Cash on delivery", pay_iraq: "Delivery across Iraq",
  st_format: "Format", st_design: "Design", st_shape: "Shape", st_size: "Size", st_material: "Material", st_qty: "Quantity", st_bag: "Stickers per bag", st_sides: "Printing", st_corners: "Corners", st_stamps: "Number of stamps", st_cardsize: "Card size",
  src_library: "From library", src_library_s: "Ready-made designs", src_custom: "My own design", src_custom_s: "Upload your file",
  upload: "Upload your artwork", upload_hint: "PNG, JPG, PDF, AI — we send a proof before printing", upload_has: "File selected · click to change",
  notes: "Notes (optional)", notes_ph: "e.g. add a white border around the design…",
  shape_circle: "Circle", shape_circle_s: "3 – 7 cm", shape_custom: "Custom shape", shape_custom_s: "Cut to your design",
  width: "Width (cm)", height: "Height (cm)", cm: "cm",
  sides_one: "One side", sides_two: "Two sides", corner_square: "Square", corner_round: "Rounded",
  cs_std: "Standard", cs_eu: "European", cs_sq: "Square",
  design_mine: "I have a design", design_mine_s: "Upload now or send later", design_service: "Design it for me", design_service_s: "+15,000 IQD",
  qty_custom: "Custom quantity", apply: "Apply", pcs: "pcs", stickers_per_bag: "stickers",
  total: "Total", unit: "Price per piece", add_cart: "Add to cart", order_wa: "Order on WhatsApp",
  price_note: "Price is an estimate, confirmed after artwork review.",
  preview: "Live preview", preview_hint: "Approximate preview",
  trust1: "Free cutline", trust2: "Proof before print", trust3: "Free file check",
  cart_title: "Your cart", cart_empty: "Your cart is empty.", cart_total: "Estimated total", cart_send: "Send order on WhatsApp", cart_shop: "Start shopping",
  added: "Added to cart ✓",
  l_format: "Format", l_design: "Design", l_shape: "Shape", l_size: "Size", l_material: "Material", l_qty: "Quantity", l_file: "File", l_notes: "Notes", l_bag: "Per bag", l_sides: "Printing", l_corners: "Corners", l_stamps: "Stamps", l_unit: "Per piece", l_total: "Total",
  file_later: "I'll send the file on WhatsApp",
  wa_intro: "Hello RavenLab 👋 I'd like to place this order:", wa_file_note: "📎 I'll send the design files in this chat.",
  lib_page_t: "Sticker Library", lib_page_d: "Pick a ready-made collection, choose material and quantity, and we print it. Got your own design? Upload it directly.", order_set: "Order this set", lib_custom_cta: "I have my own design",
  currency: "IQD"
},
ku: {
  announce: "گەیاندن بۆ هەموو پارێزگاکانی عێراق · پێشبینینی بەخۆڕایی پێش چاپ",
  nav_stickers: "ستیکەر", nav_business: "کارتی بازرگانی", nav_loyalty: "کارتی دڵسۆزی", nav_library: "کتێبخانە", nav_materials: "مادەکان", nav_faq: "پرسیارەکان", nav_home: "سەرەکی",
  menu_products: "بەرهەمەکان", menu_more: "زیاتر", menu_lang: "زمان",
  hero_title: "ستیکەری خۆت دروست بکە<br><em>بە هەر شێوەیەک</em> و هەر قەبارەیەک",
  hero_sub: "شیت، بڕاو یان لە کیسە — لە کتێبخانە گەورەکەمان یان بە دیزاینی خۆت. ٨ مادەی چاپ و پاکێج لە ٥٠ تا ١٠٬٠٠٠ دانە.",
  hero_cta: "دەست بە دیزاین بکە", hero_cta2: "کتێبخانە ببینە",
  hero_b1: "پێشبینین پێش چاپ", hero_b2: "هێڵی بڕینی بەخۆڕایی", hero_b3: "گەیاندن بۆ هەموو عێراق",
  hero_tag: "لە <b>50</b> تا <b>10,000</b> دانە",
  f_sheet: "ستیکەری شیت", f_sheet_d: "چەند ستیکەرێک لەسەر یەک پەڕە",
  f_diecut: "ستیکەری بڕاو", f_diecut_d: "هەر ستیکەرێک بە شێوەی خۆی بڕاوە",
  f_pack: "ستیکەری کیسە", f_pack_d: "کۆمەڵەی پێچراو ئامادە بۆ فرۆشتن و دیاری",
  f_circle: "ستیکەری بازنەیی", f_circle_d: "قەبارە لە ٣ تا ٧ سم",
  p_stickers: "ستیکەری تایبەت", p_stickers_d: "شێواز، شێوە، قەبارە و مادە هەڵبژێرە — ئەوی تر لەسەر ئێمە.",
  p_business: "کارتی بازرگانی", p_business_d: "یەکەم کاریگەرییەک کە لەبیر ناچێت، لەسەر ٤ جۆر کاغەزی نایاب.",
  p_loyalty: "کارتی دڵسۆزی", p_loyalty_d: "کڕیارەکانت بگەڕێنەوە بە کارتی مۆر بە ناوی پڕۆژەکەت.",
  p_library: "کتێبخانەی ستیکەر", p_library_d: "دیزاینی ئامادە بۆ هەموو چێژێک",
  p_custom: "دیزاینی تایبەت", p_custom_d: "فایلەکەت باربکە، ئێمە چاپی دەکەین",
  all_title: "هەموو بەرهەمەکان", all_sub: "بەرهەمێک هەڵبژێرە و لە چەند چرکەیەکدا تایبەتی بکە.", from: "لە",
  promo_mat_t: "مادەی خۆت بدۆزەرەوە", promo_mat_d: "٨ مادەی ستیکەر، لە کاغەزی ئاسایی هەرزانەوە تا هۆلۆگرام و درەوشاوە.", promo_mat_cta: "مادەکان بەراورد بکە",
  promo_lib_t: "ستیکەر بۆ هەموو بۆنەیەک", promo_lib_d: "لاپتۆپ، قاوە، ئۆفیس، شەقام… کتێبخانەکەمان ببینە و ڕاستەوخۆ داوا بکە.", promo_lib_cta: "کتێبخانە ببینە",
  mat_eyebrow: "مادەکانی ستیکەر", mat_title: "مادەیەک بۆ هەر بیرۆکەیەک", mat_sub: "هەر مادەیەک هەست و شێوەی جیاوازی هەیە. کاغەزی لکێنەری ئاسایی هەرزانترینە و هەڵبژاردنی بنەڕەتییە.",
  m_plain: "کاغەزی لکێنەری ئاسایی", m_plain_d: "هەڵبژاردنی ئابووری، گونجاو بۆ ژمارەی زۆر و پێچانەوە.",
  m_glossy: "لکێنەری گلۆسی درەوشاوە", m_glossy_d: "ڕەنگی تێر و درەوشانەوەی سەرنجڕاکێش.",
  m_coated: "کاغەزی کۆتد", m_coated_d: "ڕووی نەرم و چاپی ورد بە شێوەی ساتان.",
  m_vinyl: "ڤینیل", m_vinyl_d: "بەهێز و بەرگەگری ئاو و خەت، بۆ بەکارهێنانی ڕۆژانە.",
  m_pet: "PET", m_pet_d: "پلاستیکی بەهێز بە هەستی زیوی، بەرگەی گەرما و شێ دەگرێت.",
  m_clear: "ڕوون (شەفاف)", m_clear_d: "پشتی ڕوون، ڕووەکە لە پشت دیزاینەکەوە دەردەکەوێت.",
  m_holo: "هۆلۆگرام", m_holo_d: "ڕەنگی کەسکەسۆڵ کە بە گۆشەی سەیرکردن دەگۆڕێت.",
  m_glow: "درەوشاوە لە تاریکی", m_glow_d: "بە ڕووناکی پڕ دەبێتەوە و لە تاریکیدا دەدرەوشێتەوە.",
  b_cheapest: "هەرزانترین", b_popular: "زۆرترین داواکراو", b_durable: "بەهێز", b_special: "تایبەت", b_premium: "نایاب",
  choose_eyebrow: "کتێبخانە یان تایبەت", choose_title: "دیزاینت هەیە؟ یان لە هی ئێمە هەڵدەبژێریت؟",
  lib_t: "لە کتێبخانە گەورەکەمان", lib_d: "کۆمەڵەیەکی ئامادە هەڵبژێرە و بە مادە و ژمارەی دڵخوازی خۆت چاپی دەکەین.",
  custom_t: "دیزاینی خۆت", custom_d: "لۆگۆ یان وێنەکەت باربکە؛ هێڵی بڕین ئامادە دەکەین و پێش چاپ پێشبینینت بۆ دەنێرین.",
  upload_demo: "فایلەکەت لێرە دابنێ", upload_demo_s: "PNG · JPG · PDF · AI · PSD",
  cat_all: "هەمووی", cat_vibes: "ڤایبز", cat_pop: "ستریت پۆپ", cat_graffiti: "گرافیتی", cat_gym: "جیم", cat_coder: "پرۆگرامساز", cat_office: "ئۆفیس", cat_medical: "پزیشکی و تیشک",
  space_hint: "ماوسەکە بجوڵێنە یان ستیکەرەکان ڕابکێشە", theme_dark: "دۆخی شەو", theme_light: "دۆخی ڕۆژ", workshop_t: "لە کارگەکەماندا چاپ و دەبڕین", workshop_d: "ئامێری چاپ و بڕینی کۆنتۆری ورد — هەر ستیکەرێک ڕێک بە دەوری دیزاینەکەیدا دەبڕدرێت.", lib_count: "ستیکەر لە کۆمەڵەکەدا",
  cards_eyebrow: "کارتی بازرگانی و دڵسۆزی", cards_title: "کارت کە ناسنامەی پڕۆژەکەت پیشان دەدات", cards_sub: "٤ جۆر کاغەز، یەک یان دوو ڕوو، گۆشەی تیژ یان خڕ.",
  cm_textured: "کاغەزی قوماشی", cm_textured_d: "هەستی قوماشی نایاب",
  cm_glossy: "کاغەزی گلۆسی", cm_glossy_d: "درەوشانەوە و ڕەنگی گەش",
  cm_coated: "کاغەزی کۆتد", cm_coated_d: "بەکەڵک و ئابووری",
  cm_cotton: "کاغەزی لۆکە", cm_cotton_d: "ئەستوور و نەرم بە هەستی شاهانە",
  qty_title: "ژمارە زیاتر، نرخ کەمتر", qty_sub: "پاکێج لە ٥٠ تا ١٠٬٠٠٠ دانە — تا ٨٠٪ لە نرخی دانە پاشەکەوت بکە.",
  per_unit: "بۆ دانە", save: "پاشەکەوت",
  sample_eyebrow: "پێش داواکردن تاقی بکەرەوە", sample_t: "پاکێتی نموونە", sample_d: "نموونەیەک لە هەر یەکێک لە ٨ مادەی ستیکەر لەگەڵ نموونەی کاغەزی کارت، بۆ ئەوەی جیاوازییەکە خۆت هەست پێ بکەیت.", sample_cta: "زیادکردن بۆ سەبەتە", sample_name: "پاکێتی نموونە",
  uses_title: "بۆ هەموو بەکارهێنانێک",
  use_biz_t: "بۆ پڕۆژەکان", use_biz_d: "ستیکەری پێچانەوە، لۆگۆ لەسەر بەرهەم، کارتی بازرگانی و دڵسۆزی — ناسنامەیەکی تەواو.",
  use_events_t: "بۆ بۆنەکان", use_events_d: "ئاهەنگی هاوسەرگیری، دەرچوون، لەدایکبوون و چالاکی بە دیزاینی تایبەت.",
  use_creators_t: "بۆ داهێنەران", use_creators_d: "وێنەکانت بکە بە بەرهەم و وەک شیت یان کیسە بیفرۆشە.",
  how_title: "چۆن داوا بکەیت؟",
  step1: "بەرهەم هەڵبژێرە", step1_d: "ستیکەر، کارتی بازرگانی یان کارتی دڵسۆزی.",
  step2: "تایبەتی بکە", step2_d: "شێوە، قەبارە، مادە و ژمارە.",
  step3: "دیزاین", step3_d: "فایل باربکە یان لە کتێبخانە هەڵبژێرە — پێشبینین دەنێرین.",
  step4: "چاپ و گەیاندن", step4_d: "داواکارییەکەت ئامادە دەکەین و دەیگەیەنینە بەردەرگاکەت.",
  faq_title: "پرسیارە باوەکان", faq_sub: "وەڵامەکەت نەدۆزییەوە؟ لە واتساپ نامەمان بۆ بنێرە.", faq_help_t: "یارمەتیت پێویستە؟", faq_help_d: "یارمەتیت دەدەین مادە و قەبارەی گونجاو هەڵبژێریت.", faq_help_cta: "لە واتساپ نامە بنێرە",
  faq1_q: "جیاوازی نێوان شیت، بڕاو و کیسە چییە؟", faq1_a: "شیت: چەند ستیکەرێک لەسەر یەک پەڕەی ئاسان بۆ لێکردنەوە. بڕاو: هەر ستیکەرێک بە جیا بە شێوەی خۆی بڕاوە. کیسە: کۆمەڵە ستیکەرێک لە کیسەیەکدا، ئامادە بۆ فرۆشتن یان دیاری.",
  faq2_q: "هەرزانترین مادە کامەیە؟", faq2_a: "کاغەزی لکێنەری ئاسایی هەرزانترینە و بنەڕەتییە، دواتر کۆتد و گلۆسی.",
  faq3_q: "دەتوانم شێوەیەکی نابازنەیی داوا بکەم؟", faq3_a: "بەڵێ، «شێوەی تایبەت» هەڵبژێرە، پانی و بەرزی بنووسە، ئێمە بە دەوری دیزاینەکەتدا دەیبڕین.",
  faq4_q: "پێش چاپ دیزاینەکە دەبینم؟", faq4_a: "بەڵێ، لە واتساپ پێشبینینت بۆ دەنێرین و تەنها دوای ڕەزامەندیت چاپ دەکەین.",
  faq5_q: "کەمترین ژمارە چەندە؟", faq5_a: "٥٠ دانە، و پاکێجەکان تا ١٠٬٠٠٠ دانە دەگەن، هەرچی زیاتر داشکاندن زیاتر.",
  faq6_q: "نرخەکان کۆتایین؟", faq6_a: "نرخەکان خەمڵاندنن و دوای پشکنینی فایل و وردەکارییەکان جێگیر دەکرێن.",
  footer_about: "چاپی ستیکەر، کارتی بازرگانی و کارتی دڵسۆزی لە عێراق.", footer_products: "بەرهەمەکان", footer_help: "یارمەتی", footer_pay: "پارەدان و گەیاندن", footer_rights: "هەموو مافەکان پارێزراون", pay_cod: "پارەدان لە کاتی وەرگرتن", pay_iraq: "گەیاندن بۆ هەموو عێراق",
  st_format: "شێوازی گەیاندن", st_design: "دیزاین", st_shape: "شێوە", st_size: "قەبارە", st_material: "مادە", st_qty: "ژمارە", st_bag: "ژمارەی ستیکەر لە هەر کیسەیەک", st_sides: "چاپ", st_corners: "گۆشەکان", st_stamps: "ژمارەی مۆرەکان", st_cardsize: "قەبارەی کارت",
  src_library: "لە کتێبخانە", src_library_s: "دیزاینی ئامادە", src_custom: "دیزاینی خۆم", src_custom_s: "فایلەکەت باربکە",
  upload: "فایلی دیزاین باربکە", upload_hint: "PNG, JPG, PDF, AI — پێش چاپ پێشبینینت بۆ دەنێرین", upload_has: "فایل هەڵبژێردرا · بۆ گۆڕین کلیک بکە",
  notes: "تێبینی (ئارەزوومەندانە)", notes_ph: "بۆ نموونە: چوارچێوەیەکی سپی بە دەوری دیزاینەکە…",
  shape_circle: "بازنەیی", shape_circle_s: "٣ – ٧ سم", shape_custom: "شێوەی تایبەت", shape_custom_s: "بە دەوری دیزاینەکەت",
  width: "پانی (سم)", height: "بەرزی (سم)", cm: "سم",
  sides_one: "یەک ڕوو", sides_two: "دوو ڕوو", corner_square: "تیژ", corner_round: "خڕ",
  cs_std: "ستاندارد", cs_eu: "ئەورووپی", cs_sq: "چوارگۆشە",
  design_mine: "دیزاینم هەیە", design_mine_s: "ئێستا باری دەکەم یان دواتر دەینێرم", design_service: "بۆم دیزاین بکەن", design_service_s: "+15,000 د.ع",
  qty_custom: "ژمارەی تایبەت", apply: "جێبەجێکردن", pcs: "دانە", stickers_per_bag: "ستیکەر",
  total: "کۆی گشتی", unit: "نرخی دانە", add_cart: "زیادکردن بۆ سەبەتە", order_wa: "داواکردن لە واتساپ",
  price_note: "نرخەکە خەمڵاندنە و دوای پشکنینی دیزاین جێگیر دەکرێت.",
  preview: "پێشبینینی ڕاستەوخۆ", preview_hint: "پێشبینینی نزیکەیی",
  trust1: "هێڵی بڕینی بەخۆڕایی", trust2: "پێشبینین پێش چاپ", trust3: "پشکنینی فایل بەخۆڕایی",
  cart_title: "سەبەتەی داواکاری", cart_empty: "سەبەتەکەت بەتاڵە.", cart_total: "کۆی خەمڵێنراو", cart_send: "ناردنی داواکاری لە واتساپ", cart_shop: "دەست بە کڕین بکە",
  added: "زیادکرا بۆ سەبەتە ✓",
  l_format: "شێواز", l_design: "دیزاین", l_shape: "شێوە", l_size: "قەبارە", l_material: "مادە", l_qty: "ژمارە", l_file: "فایل", l_notes: "تێبینی", l_bag: "لە هەر کیسەیەک", l_sides: "چاپ", l_corners: "گۆشەکان", l_stamps: "مۆرەکان", l_unit: "نرخی دانە", l_total: "کۆی گشتی",
  file_later: "فایلەکە لە واتساپ دەنێرم",
  wa_intro: "سڵاو RavenLab 👋 دەمەوێت ئەم داواکارییە جێگیر بکەم:", wa_file_note: "📎 فایلەکانی دیزاین لەم گفتوگۆیەدا دەنێرم.",
  lib_page_t: "کتێبخانەی ستیکەر", lib_page_d: "کۆمەڵەیەکی ئامادە هەڵبژێرە، مادە و ژمارە دیاری بکە و ئێمە چاپی دەکەین. دیزاینی خۆت هەیە؟ ڕاستەوخۆ باری بکە.", order_set: "ئەم کۆمەڵەیە داوا بکە", lib_custom_cta: "دیزاینی تایبەتم هەیە",
  currency: "د.ع"
}
};

/* ============================================================
   STATE + HELPERS
   ============================================================ */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
let lang = store.get("rl_lang", "ar");
if (!T[lang]) lang = "ar";
let cart = store.get("rl_cart", []);
if (!Array.isArray(cart)) cart = [];
let cfg = null;          // current product configuration
let cfgProduct = null;   // current product id
let galleryIdx = 0;      // 0 = live preview

const $ = s => document.querySelector(s);
const t = k => (T[lang] && T[lang][k] !== undefined) ? T[lang][k] : (T.en[k] !== undefined ? T.en[k] : k);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = n => `${Math.round(Number(n) || 0).toLocaleString("en-US")} ${t("currency")}`;
const num = n => Number(n).toLocaleString("en-US");
const arrow = `<span class="arrow">→</span>`;
const waLink = text => `https://wa.me/${WHATSAPP}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

/* ---------- Pricing ---------- */
function stickerArea(c) { return c.shape === "circle" ? c.d * c.d : Math.max(1, c.w) * Math.max(1, c.h); }
function unitPrice(product, c, q) {
  const tier = Math.pow(q / 50, -PRICING.tierCurve);
  if (PRODUCTS[product].kind === "sticker") {
    const mat = STICKER_MATERIALS.find(m => m.id === c.mat) || STICKER_MATERIALS[0];
    const sizeF = Math.pow(stickerArea(c) / 25, 0.55);
    let u = PRICING.stickerBase * sizeF * mat.mult * PRICING.formatMult[c.format] * tier;
    if (c.format === "pack") u += (PRICING.bagExtra[c.bag] || 0) * tier;
    return u;
  }
  const mat = CARD_MATERIALS.find(m => m.id === c.mat) || CARD_MATERIALS[0];
  const size = CARD_SIZES.find(s => s.id === c.size) || CARD_SIZES[0];
  let u = PRICING.cardBase * mat.mult * size.f * tier;
  if (c.sides === "two") u *= 1.25;
  if (c.corners === "round") u *= 1.08;
  return u;
}
function totalPrice(product, c, q) {
  let total = unitPrice(product, c, q) * q;
  if (PRODUCTS[product].kind === "card" && c.design === "service") total += PRICING.designService;
  return Math.max(PRICING.roundTo, Math.round(total / PRICING.roundTo) * PRICING.roundTo);
}
function savingPct(product, c, q) {
  const s = 1 - unitPrice(product, c, q) / unitPrice(product, c, 50);
  return Math.round(s * 100);
}
function fromPrice(product, preset = {}) {
  const c = Object.assign(defaultCfg(product), preset);
  return fmt(totalPrice(product, c, 50));
}

/* ---------- Config defaults ---------- */
function defaultCfg(product, params = {}) {
  if (PRODUCTS[product].kind === "sticker") {
    return {
      format: ["sheet", "diecut", "pack"].includes(params.format) ? params.format : "diecut",
      src: params.src === "library" || params.cat ? "library" : "custom",
      cat: LIBRARY.some(l => l.id === params.cat) ? params.cat : "vibes",
      shape: params.shape === "custom" ? "custom" : "circle",
      d: 5, w: 5, h: 5,
      mat: "plain", bag: 10, qty: 100,
      fileName: "", fileData: "", notes: ""
    };
  }
  return {
    size: "std", sides: "two", mat: "textured", corners: "square",
    design: "mine", stamps: 10, qty: 100,
    fileName: "", fileData: "", notes: ""
  };
}

/* ============================================================
   SHARED UI PIECES
   ============================================================ */
function renderMega() {
  const items = [
    ...FORMATS.map(f => ({ href: `#/p/stickers?format=${f.id}`, img: f.img, n: `f_${f.id}`, d: `f_${f.id}_d` })),
    { href: "#/p/stickers?shape=circle", img: "round-sizes", n: "f_circle", d: "f_circle_d" },
    { href: "#/library", img: "sheet-vibes", n: "p_library", d: "p_library_d" },
    { href: "#/p/stickers?src=custom&shape=custom", img: "custom-diecut", n: "p_custom", d: "p_custom_d" }
  ];
  $("#megaMenu").innerHTML = items.map(i => `
    <a class="mega-item" href="${i.href}"><img src="${IMG(i.img)}" alt="" loading="lazy"><span><b>${t(i.n)}</b><small>${t(i.d)}</small></span></a>`).join("");

  $("#mobileMenuBody").innerHTML = `
    <div class="mm-label">${t("nav_stickers")}</div>
    ${items.map(i => `<a href="${i.href}">${t(i.n)}</a>`).join("")}
    <div class="mm-label">${t("menu_more")}</div>
    <a href="#/p/business">${t("nav_business")}</a>
    <a href="#/p/loyalty">${t("nav_loyalty")}</a>
    <a href="#/s/materials">${t("nav_materials")}</a>
    <a href="#/s/faq">${t("nav_faq")}</a>
    <div class="mm-label">${t("menu_lang")}</div>
    <div class="lang-switch">
      <button class="lang-btn ${lang === "ar" ? "active" : ""}" data-lang="ar" type="button">عربي</button>
      <button class="lang-btn ${lang === "en" ? "active" : ""}" data-lang="en" type="button">EN</button>
      <button class="lang-btn ${lang === "ku" ? "active" : ""}" data-lang="ku" type="button">کوردی</button>
    </div>`;
}

/* ============================================================
   HOME
   ============================================================ */
function viewHome() {
  const tiles = [
    ...FORMATS.map(f => ({ href: `#/p/stickers?format=${f.id}`, img: f.img, bg: f.bg, n: `f_${f.id}`, d: `f_${f.id}_d` })),
    { href: "#/p/stickers?shape=circle", img: "round-sizes", bg: "bg-sky", n: "f_circle", d: "f_circle_d" }
  ];
  const rail = [
    { href: "#/p/stickers?format=sheet", img: "random-stickers", n: "f_sheet", d: "f_sheet_d", p: fromPrice("stickers", { format: "sheet" }) },
    { href: "#/p/stickers?format=diecut", img: "stickers-ipad-desk", n: "f_diecut", d: "f_diecut_d", p: fromPrice("stickers") },
    { href: "#/p/stickers?format=pack", img: "pouch", n: "f_pack", d: "f_pack_d", p: fromPrice("stickers", { format: "pack" }) },
    { href: "#/p/stickers?shape=circle", img: "round-sizes", n: "f_circle", d: "f_circle_d", p: fromPrice("stickers", { d: 3 }) },
    { href: "#/p/business", img: "pose-hand-fan", n: "p_business", d: "p_business_d", p: fromPrice("business") },
    { href: "#/p/loyalty", img: "loyalty-stamped", n: "p_loyalty", d: "p_loyalty_d", p: fromPrice("loyalty") },
    { href: "#/library", img: "sheet-pop", n: "p_library", d: "p_library_d" },
    { href: "#/p/stickers?shape=custom", img: "custom-diecut", n: "p_custom", d: "p_custom_d" }
  ];
  const c0 = defaultCfg("stickers");
  const bars = QTYS.map((q, i) => {
    const u = unitPrice("stickers", c0, q);
    const h = 30 + (u / unitPrice("stickers", c0, 50)) * 110;
    const s = savingPct("stickers", c0, q);
    return `<div class="qbar"><span class="save">${s > 0 ? `-${s}%` : ""}</span><div class="bar" style="height:${h}px;opacity:${0.55 + i * 0.045}"></div><b>${num(q)}</b><small>${fmt(u)}</small></div>`;
  }).join("");

  return `
  <section class="space" id="space">
    <canvas id="spaceCanvas" aria-hidden="true"></canvas>
    <div class="space-content">
      <h1>${t("hero_title")}</h1>
      <p class="hero-sub">${t("hero_sub")}</p>
      <div class="hero-actions">
        <a class="btn lime" href="#/p/stickers">${t("hero_cta")} ${arrow}</a>
        <a class="btn glass" href="#/library">${t("hero_cta2")}</a>
      </div>
      <div class="hero-badges"><span>${t("hero_b1")}</span><span>${t("hero_b2")}</span><span>${t("hero_b3")}</span></div>
    </div>
    <div class="space-hint"><span class="hand">👆</span>${t("space_hint")}</div>
  </section>
  <section class="formats">
    <div class="shell">
      <div class="format-tiles">
        ${tiles.map(x => `
          <a class="tile ${x.bg}" href="${x.href}">
            <span class="go">${arrow}</span>
            <h3>${t(x.n)}</h3><p>${t(x.d)}</p>
            <div class="tile-img"><img src="${IMG(x.img)}" alt="${esc(t(x.n))}" loading="lazy"></div>
          </a>`).join("")}
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="shell">
      <div class="sec-head"><div><h2>${t("all_title")}</h2><p>${t("all_sub")}</p></div></div>
      <div class="rail">
        ${rail.map(x => `
          <a class="p-card" href="${x.href}">
            <div class="img"><img src="${IMG(x.img)}" alt="${esc(t(x.n))}" loading="lazy"></div>
            <div class="body"><h3>${t(x.n)}</h3><p>${t(x.d)}</p>${x.p ? `<div class="from">${t("from")} <b>${x.p}</b></div>` : `<span class="link-arrow">${t("hero_cta2")}</span>`}</div>
          </a>`).join("")}
      </div>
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

  <section class="section" id="materials">
    <div class="shell">
      <div class="sec-head"><div><span class="eyebrow">${t("mat_eyebrow")}</span><h2>${t("mat_title")}</h2><p>${t("mat_sub")}</p></div>
        <a class="btn primary sm" href="#/p/stickers">${t("hero_cta")} ${arrow}</a></div>
      <div class="mat-grid">
        ${STICKER_MATERIALS.map(m => `
          <a class="mat-card" href="#/p/stickers?mat=${m.id}">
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
          <div class="mini-grid">${LIBRARY.slice(0, 6).map(l => `<a href="#/p/stickers?cat=${l.id}" title="${esc(t("cat_" + l.id))}"><img src="${IMG(l.sheet)}" alt="${esc(t("cat_" + l.id))}" loading="lazy"></a>`).join("")}</div>
        </div>
        <div class="choice dark">
          <h3>${t("custom_t")}</h3><p>${t("custom_d")}</p>
          <div><a class="btn lime sm" href="#/p/stickers?src=custom">${t("upload")} ${arrow}</a></div>
          <a class="upload-demo" href="#/p/stickers?src=custom"><span class="icon">↑</span><b>${t("upload_demo")}</b><small>${t("upload_demo_s")}</small></a>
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
    <div class="shell">
      <div class="qty-band">
        <h2>${t("qty_title")}</h2><p>${t("qty_sub")}</p>
        <div class="qty-steps">${bars}</div>
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="shell sample">
      <div class="img"><img src="${IMG("sample-envelope")}" alt="" loading="lazy"></div>
      <div class="txt">
        <span class="eyebrow">${t("sample_eyebrow")}</span>
        <h2>${t("sample_t")}</h2>
        <p>${t("sample_d")}</p>
        <div class="price">${fmt(PRICING.samplePack)}</div>
        <button class="btn primary" data-act="add-sample" type="button">${t("sample_cta")}</button>
      </div>
    </div>
  </section>

  <section class="section tight">
    <div class="shell">
      <div class="sec-head"><div><h2>${t("uses_title")}</h2></div></div>
      <div class="uses">
        <a class="use" href="#/p/stickers?format=diecut"><img src="${IMG("pose-loyalty-counter")}" alt="" loading="lazy"><div class="b"><h3>${t("use_biz_t")}</h3><p>${t("use_biz_d")}</p></div></a>
        <a class="use" href="#/p/stickers?shape=circle"><img src="${IMG("round-sizes")}" alt="" loading="lazy"><div class="b"><h3>${t("use_events_t")}</h3><p>${t("use_events_d")}</p></div></a>
        <a class="use" href="#/p/stickers?format=sheet"><img src="${IMG("pouch")}" alt="" loading="lazy"><div class="b"><h3>${t("use_creators_t")}</h3><p>${t("use_creators_d")}</p></div></a>
      </div>
    </div>
  </section>

  <section class="section" id="how">
    <div class="shell">
      <div class="sec-head"><div><h2>${t("how_title")}</h2></div></div>
      <div class="steps">
        ${[1, 2, 3, 4].map(i => `<div class="step"><div class="n">0${i}</div><h3>${t("step" + i)}</h3><p>${t("step" + i + "_d")}</p></div>`).join("")}
      </div>
      <div class="workshop"><img src="${IMG("cutter")}" alt="" loading="lazy"><div class="txt"><h3>${t("workshop_t")}</h3><p>${t("workshop_d")}</p></div></div>
    </div>
  </section>

  <section class="section" id="faq">
    <div class="shell faq-wrap">
      <div>
        <h2 style="font-size:clamp(1.9rem,4vw,3.1rem);font-weight:900">${t("faq_title")}</h2>
        <p class="muted">${t("faq_sub")}</p>
        <div class="help-card"><h3>${t("faq_help_t")}</h3><p>${t("faq_help_d")}</p><a class="btn wa sm" href="${waLink("")}" target="_blank" rel="noopener">${t("faq_help_cta")}</a></div>
      </div>
      <div class="faq">
        ${[1, 2, 3, 4, 5, 6].map(i => `<details ${i === 1 ? "open" : ""}><summary>${t("faq" + i + "_q")}</summary><p>${t("faq" + i + "_a")}</p></details>`).join("")}
      </div>
    </div>
  </section>`;
}

/* ============================================================
   LIBRARY
   ============================================================ */
function viewLibrary(params) {
  const cat = LIBRARY.some(l => l.id === params.cat) ? params.cat : "all";
  const list = cat === "all" ? LIBRARY : LIBRARY.filter(l => l.id === cat);
  return `
  <section class="pp">
    <div class="shell">
      <div class="crumbs"><a href="#/">${t("nav_home")}</a><span class="sep">/</span><a href="#/p/stickers">${t("nav_stickers")}</a><span class="sep">/</span><span>${t("nav_library")}</span></div>
      <div class="lib-hero">
        <div><h1>${t("lib_page_t")}</h1><p>${t("lib_page_d")}</p></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:flex-end">
          <a class="btn lime" href="#/p/stickers?src=custom">${t("lib_custom_cta")} ${arrow}</a>
        </div>
      </div>
      <div class="chips">
        ${["all", ...LIBRARY.map(l => l.id)].map(id => `<a class="chip-btn ${cat === id ? "active" : ""}" href="#/library${id === "all" ? "" : "?cat=" + id}">${t("cat_" + id)}</a>`).join("")}
      </div>
      <div class="lib-grid">
        ${list.map(l => `
          <div class="lib-item">
            <a class="img" href="#/p/stickers?cat=${l.id}"><img src="${IMG(l.sheet)}" alt="${esc(t("cat_" + l.id))}" loading="lazy"></a>
            <div class="b"><div><h3>${t("cat_" + l.id)}</h3><small>${new Set(l.stk).size}+ · ${t("from")} ${fromPrice("stickers")}</small></div>
              <a class="btn primary sm" href="#/p/stickers?cat=${l.id}">${t("order_set")}</a></div>
          </div>`).join("")}
      </div>
    </div>
  </section>`;
}

/* ============================================================
   PRODUCT CONFIGURATOR
   ============================================================ */
function libStk(c, i = 0) {
  const l = LIBRARY.find(x => x.id === c.cat) || LIBRARY[0];
  return FLYIMG(l.stk[i % l.stk.length]);
}
function stickerEl(c, px, i = 0) {
  let w = px, h = px;
  if (c.src === "library" && c.shape === "custom") {
    const src = libStk(c, i);
    return `<div class="dcut m-${c.mat}-s" style="width:${px}px;height:${px}px"><img src="${src}" alt=""><div class="fx" style="-webkit-mask-image:url('${src}');mask-image:url('${src}')"></div></div>`;
  }
  if (c.shape === "custom") {
    const r = Math.max(0.2, Math.min(5, c.w / c.h));
    if (r >= 1) h = px / r; else w = px * r;
  }
  let face;
  if (c.src === "library") face = `<div class="face lib" style="background-image:url('${libStk(c, i)}')"></div>`;
  else if (c.fileData) face = `<div class="face" style="background-image:url('${c.fileData}')"></div>`;
  else face = `<div class="face ph" style="font-size:${px / 3.2}px">R</div>`;
  return `<div class="stk ${c.shape === "circle" ? "circle" : "rect"} m-${c.mat}-s" style="width:${w}px;height:${h}px">${face}<div class="fx"></div></div>`;
}
function previewStage(product, c) {
  const dark = c.mat === "glow";
  if (PRODUCTS[product].kind === "card") {
    const size = CARD_SIZES.find(s => s.id === c.size);
    const W = 320, H = W * size.h / size.w;
    const art = c.fileData;
    const loyal = PRODUCTS[product].loyalty;
    const card = cls => {
      const front = cls === "front";
      let body;
      if (art && front) body = `<div class="art" style="background-image:url('${art}')"></div>`;
      else if (front && loyal) body = `<div class="brandph"><b>LOYALTY</b><small>Your Brand</small></div><div class="stamps" style="grid-template-columns:repeat(${Math.ceil(c.stamps / 2)},1fr)">${"<span></span>".repeat(c.stamps)}</div>`;
      else body = `<div class="brandph"><b>Your Brand</b><small>RavenLab Print</small></div>`;
      return `<div class="biz ${cls} ${c.corners === "round" ? "round" : ""} c-${c.mat}" style="width:${W}px;height:${H}px">${body}</div>`;
    };
    return `<div class="stage"><div class="stage-in" style="position:relative">${c.sides === "two" ? card("back") : ""}${card("front")}</div>
      <span class="stage-hint">${t("preview_hint")}</span><span class="stage-label">${size.w} × ${size.h} cm</span></div>`;
  }
  const dim = c.shape === "circle" ? `Ø ${c.d} cm` : `${c.w} × ${c.h} cm`;
  let inner;
  if (c.format === "sheet") {
    const px = 70 + (c.shape === "circle" ? c.d : Math.max(c.w, c.h)) * 4;
    inner = `<div class="sheet" style="grid-template-columns:repeat(3,${px}px)">${Array.from({ length: 6 }, (_, i) => stickerEl(c, px, i)).join("")}</div>`;
  } else if (c.format === "pack") {
    inner = `<div class="bag"><div class="stack">${stickerEl(c, 150, 2)}${stickerEl(c, 150, 1)}${stickerEl(c, 150, 0)}</div><div class="shine"></div><span class="count">× ${c.bag}</span></div>`;
  } else {
    const cm = c.shape === "circle" ? c.d : Math.max(c.w, c.h);
    inner = stickerEl(c, Math.min(330, 110 + cm * 30));
  }
  return `<div class="stage ${dark ? "dark" : ""}"><div class="stage-in">${inner}</div><span class="stage-hint">${t("preview_hint")}</span><span class="stage-label">${dim}</span></div>`;
}

function optBlock(n, titleKey, value, body) {
  return `<div class="opt-block"><div class="opt-title"><span class="num">${n}</span>${t(titleKey)}<span class="val">${esc(value || "")}</span></div>${body}</div>`;
}
function qtyTable(product, c) {
  const rows = QTYS.map(q => {
    const s = savingPct(product, c, q);
    return `<button class="qrow ${Number(c.qty) === q ? "active" : ""}" type="button" data-set="qty" data-val="${q}">
      <span class="radio"></span>
      <span><b>${num(q)}</b> ${t("pcs")} <span class="unit">· ${fmt(unitPrice(product, c, q))} ${t("per_unit")}</span></span>
      <span class="sv">${s > 0 ? `${t("save")} ${s}%` : ""}</span>
      <span class="tot">${fmt(totalPrice(product, c, q))}</span>
    </button>`;
  }).join("");
  const custom = !QTYS.includes(Number(c.qty));
  return `<div class="qty-table">${rows}</div>
    <div class="custom-q"><input id="customQty" type="number" min="10" max="100000" inputmode="numeric" placeholder="${t("qty_custom")}" value="${custom ? c.qty : ""}">
    <button class="btn ${custom ? "lime" : "ghost"} sm" type="button" data-act="custom-qty">${t("apply")}</button></div>`;
}
function uploadBox(c) {
  return `<label class="upl ${c.fileName ? "has" : ""}">
      <span class="icon">${c.fileName ? "✓" : "↑"}</span>
      <span><b>${c.fileName ? esc(c.fileName) : t("upload")}</b><small>${c.fileName ? t("upload_has") : t("upload_hint")}</small></span>
      <input type="file" id="fileInput" accept="image/*,.pdf,.ai,.psd,.eps,.svg">
    </label>
    <div class="field" style="margin-top:10px"><label for="notesInput">${t("notes")}</label><textarea id="notesInput" rows="2" placeholder="${t("notes_ph")}">${esc(c.notes)}</textarea></div>`;
}

function stickerConfigurator(c) {
  let n = 0;
  const mat = STICKER_MATERIALS.find(m => m.id === c.mat);
  const sizeVal = c.shape === "circle" ? `Ø ${c.d} ${t("cm")}` : `${c.w} × ${c.h} ${t("cm")}`;
  let html = "";
  html += optBlock(++n, "st_format", t("f_" + c.format), `<div class="opts c3">${FORMATS.map(f => `
    <button class="opt ${c.format === f.id ? "active" : ""}" type="button" data-set="format" data-val="${f.id}">
      <span class="ico"><img src="${IMG(f.img)}" alt=""></span>${t("f_" + f.id)}<small>${t("f_" + f.id + "_d")}</small></button>`).join("")}</div>`);

  if (c.format === "pack") {
    html += optBlock(++n, "st_bag", `${c.bag} ${t("stickers_per_bag")}`, `<div class="opts c3">${[5, 10, 20].map(b => `
      <button class="opt ${c.bag === b ? "active" : ""}" type="button" data-set="bag" data-val="${b}"><b style="font-size:1.3rem">${b}</b><small>${t("stickers_per_bag")}</small></button>`).join("")}</div>`);
  }

  html += optBlock(++n, "st_design", c.src === "library" ? t("cat_" + c.cat) : (c.fileName || ""), `
    <div class="opts c2">
      <button class="opt row ${c.src === "library" ? "active" : ""}" type="button" data-set="src" data-val="library"><span style="font-size:1.4rem">📚</span><span class="t">${t("src_library")}<small>${t("src_library_s")}</small></span></button>
      <button class="opt row ${c.src === "custom" ? "active" : ""}" type="button" data-set="src" data-val="custom"><span style="font-size:1.4rem">🎨</span><span class="t">${t("src_custom")}<small>${t("src_custom_s")}</small></span></button>
    </div>
    <div style="margin-top:12px">${c.src === "library"
      ? `<div class="lib-pick">${LIBRARY.map(l => `<button class="opt ${c.cat === l.id ? "active" : ""}" type="button" data-set="cat" data-val="${l.id}"><span class="ico lib"><img src="${FLYIMG(l.stk[0])}" alt=""></span>${t("cat_" + l.id)}</button>`).join("")}</div>
         <div class="field" style="margin-top:10px"><label for="notesInput">${t("notes")}</label><textarea id="notesInput" rows="2" placeholder="${t("notes_ph")}">${esc(c.notes)}</textarea></div>`
      : uploadBox(c)}</div>`);

  html += optBlock(++n, "st_shape", t("shape_" + c.shape), `<div class="opts c2">
      <button class="opt ${c.shape === "circle" ? "active" : ""}" type="button" data-set="shape" data-val="circle"><span class="shape-ico c"></span>${t("shape_circle")}<small>${t("shape_circle_s")}</small></button>
      <button class="opt ${c.shape === "custom" ? "active" : ""}" type="button" data-set="shape" data-val="custom"><span class="shape-ico s"></span>${t("shape_custom")}<small>${t("shape_custom_s")}</small></button>
    </div>`);

  html += optBlock(++n, "st_size", sizeVal, c.shape === "circle"
    ? `<div class="opts c5">${CIRCLE_SIZES.map(d => `
        <button class="opt ${c.d === d ? "active" : ""}" type="button" data-set="d" data-val="${d}">
          <span class="size-c"><span class="dot" style="width:${12 + d * 5}px;height:${12 + d * 5}px"></span></span>${d} ${t("cm")}</button>`).join("")}</div>`
    : `<div class="dims">
        <div class="field"><label for="wInput">${t("width")}</label><input id="wInput" type="number" min="1" max="30" step="0.5" value="${c.w}"></div>
        <span class="x">×</span>
        <div class="field"><label for="hInput">${t("height")}</label><input id="hInput" type="number" min="1" max="30" step="0.5" value="${c.h}"></div>
      </div>`);

  html += optBlock(++n, "st_material", t("m_" + mat.id), `<div class="opts c4">${STICKER_MATERIALS.map(m => `
      <button class="opt ${c.mat === m.id ? "active" : ""}" type="button" data-set="mat" data-val="${m.id}">
        ${m.badge ? `<span class="badge tagb ${m.badge === "b_special" ? "dark" : ""}">${t(m.badge)}</span>` : ""}
        <span class="ico"><img src="${IMG("mat-" + m.id)}" alt=""></span>${t("m_" + m.id)}</button>`).join("")}</div>
      <p class="muted" style="font-size:.8rem;margin:10px 2px 0">${t("m_" + mat.id + "_d")}</p>`);

  html += optBlock(++n, "st_qty", `${num(c.qty)} ${t("pcs")}`, qtyTable("stickers", c));
  return html;
}

function cardConfigurator(product, c) {
  let n = 0;
  const size = CARD_SIZES.find(s => s.id === c.size);
  let html = "";
  html += optBlock(++n, "st_cardsize", `${size.w} × ${size.h} ${t("cm")}`, `<div class="opts c3">${CARD_SIZES.map(s => `
      <button class="opt ${c.size === s.id ? "active" : ""}" type="button" data-set="size" data-val="${s.id}">
        <span style="display:block;width:${s.w * 7}px;height:${s.h * 7}px;border:3px solid var(--ink);border-radius:4px;margin:6px auto"></span>${t("cs_" + s.id)}<small>${s.w} × ${s.h} ${t("cm")}</small></button>`).join("")}</div>`);

  html += optBlock(++n, "st_material", t("cm_" + c.mat), `<div class="opts c2">${CARD_MATERIALS.map(m => `
      <button class="opt row ${c.mat === m.id ? "active" : ""}" type="button" data-set="mat" data-val="${m.id}">
        ${m.badge ? `<span class="badge tagb">${t(m.badge)}</span>` : ""}
        <img src="${IMG("paper-" + m.id)}" alt="" style="width:58px;height:58px;border-radius:12px;flex:none;object-fit:cover">
        <span class="t">${t("cm_" + m.id)}<small>${t("cm_" + m.id + "_d")}</small></span></button>`).join("")}</div>`);

  html += optBlock(++n, "st_sides", t("sides_" + c.sides), `<div class="opts c2">
      <button class="opt ${c.sides === "one" ? "active" : ""}" type="button" data-set="sides" data-val="one">▭<span>${t("sides_one")}</span></button>
      <button class="opt ${c.sides === "two" ? "active" : ""}" type="button" data-set="sides" data-val="two">▭▭<span>${t("sides_two")}</span></button></div>`);

  html += optBlock(++n, "st_corners", t("corner_" + c.corners), `<div class="opts c2">
      <button class="opt ${c.corners === "square" ? "active" : ""}" type="button" data-set="corners" data-val="square"><span class="corner-ico"></span>${t("corner_square")}</button>
      <button class="opt ${c.corners === "round" ? "active" : ""}" type="button" data-set="corners" data-val="round"><span class="corner-ico r"></span>${t("corner_round")}</button></div>`);

  if (PRODUCTS[product].loyalty) {
    html += optBlock(++n, "st_stamps", String(c.stamps), `<div class="opts c3">${[6, 8, 10].map(s => `
      <button class="opt ${c.stamps === s ? "active" : ""}" type="button" data-set="stamps" data-val="${s}"><b style="font-size:1.3rem">${s}</b></button>`).join("")}</div>`);
  }

  html += optBlock(++n, "st_design", c.design === "service" ? t("design_service") : (c.fileName || t("design_mine")), `<div class="opts c2">
      <button class="opt row ${c.design === "mine" ? "active" : ""}" type="button" data-set="design" data-val="mine"><span style="font-size:1.4rem">🎨</span><span class="t">${t("design_mine")}<small>${t("design_mine_s")}</small></span></button>
      <button class="opt row ${c.design === "service" ? "active" : ""}" type="button" data-set="design" data-val="service"><span style="font-size:1.4rem">✏️</span><span class="t">${t("design_service")}<small>${t("design_service_s")}</small></span></button>
    </div><div style="margin-top:12px">${uploadBox(c)}</div>`);

  html += optBlock(++n, "st_qty", `${num(c.qty)} ${t("pcs")}`, qtyTable(product, c));
  return html;
}

function viewProduct(id) {
  const p = PRODUCTS[id];
  const c = cfg;
  const title = id === "stickers" ? t("p_stickers") : t("p_" + id);
  const lead = id === "stickers" ? t("p_stickers_d") : t("p_" + id + "_d");
  const tot = totalPrice(id, c, c.qty);
  const per = unitPrice(id, c, c.qty);
  const thumbs = p.gallery;
  const summary = `<div class="summary">
            <div class="sum-top">
              <div><small>${t("total")} · ${num(c.qty)} ${t("pcs")}</small><div class="big">${fmt(tot)}</div></div>
              <div class="per"><small>${t("unit")}</small>${fmt(per)}</div>
            </div>
            <div class="sum-btns">
              <button class="btn lime" type="button" data-act="add-cart">${t("add_cart")}</button>
              <button class="btn wa" type="button" data-act="order-now">${t("order_wa")}</button>
            </div>
            <div class="sum-note">${t("price_note")}</div>
          </div>`;
  const main = galleryIdx === 0 ? previewStage(id, c) : `<img src="${IMG(thumbs[galleryIdx - 1])}" alt="${esc(title)}">`;
  return `
  <section class="pp">
    <div class="shell">
      <div class="crumbs"><a href="#/">${t("nav_home")}</a><span class="sep">/</span>${id === "stickers" ? `<span>${t("nav_stickers")}</span>` : `<span>${title}</span>`}</div>
      <div class="pp-grid">
        <div class="gallery">
          <div class="g-main" id="gMain">${main}</div>
          <div class="g-thumbs">
            <button class="g-thumb pv ${galleryIdx === 0 ? "active" : ""}" type="button" data-act="gal" data-val="0">${t("preview")}</button>
            ${thumbs.map((im, i) => `<button class="g-thumb ${galleryIdx === i + 1 ? "active" : ""}" type="button" data-act="gal" data-val="${i + 1}"><img src="${IMG(im)}" alt=""></button>`).join("")}
          </div>
          <div class="sum-desk">${summary}</div>
        </div>
        <div class="cfg">
          <h1>${title}</h1>
          <p class="lead">${lead}</p>
          <div class="rating-free"><span class="badge soft">${t("hero_b1")}</span><span class="badge soft">${t("hero_b3")}</span><span class="badge soft">50 – 10,000 ${t("pcs")}</span></div>
          <div id="cfgBody">${p.kind === "sticker" ? stickerConfigurator(c) : cardConfigurator(id, c)}</div>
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
  if (item.product === "sample") return rows;
  if (PRODUCTS[item.product].kind === "sticker") {
    rows.push([t("l_format"), t("f_" + c.format)]);
    if (c.format === "pack") rows.push([t("l_bag"), `${c.bag} ${t("stickers_per_bag")}`]);
    rows.push([t("l_design"), c.src === "library" ? `${t("src_library")}: ${t("cat_" + c.cat)}` : t("src_custom")]);
    rows.push([t("l_shape"), t("shape_" + c.shape)]);
    rows.push([t("l_size"), c.shape === "circle" ? `${c.d} ${t("cm")}` : `${c.w} × ${c.h} ${t("cm")}`]);
    rows.push([t("l_material"), t("m_" + c.mat)]);
  } else {
    const s = CARD_SIZES.find(x => x.id === c.size);
    rows.push([t("l_size"), `${s.w} × ${s.h} ${t("cm")}`]);
    rows.push([t("l_material"), t("cm_" + c.mat)]);
    rows.push([t("l_sides"), t("sides_" + c.sides)]);
    rows.push([t("l_corners"), t("corner_" + c.corners)]);
    if (PRODUCTS[item.product].loyalty) rows.push([t("l_stamps"), String(c.stamps)]);
    rows.push([t("l_design"), c.design === "service" ? t("design_service") : t("design_mine")]);
  }
  if (c.src !== "library" && (PRODUCTS[item.product].kind === "card" ? c.design === "mine" : true)) {
    rows.push([t("l_file"), c.fileName || t("file_later")]);
  }
  if (c.notes) rows.push([t("l_notes"), c.notes]);
  return rows;
}
function itemName(item) {
  if (item.product === "sample") return t("sample_name");
  if (item.product === "stickers") return item.cfg.shape === "circle" ? t("f_circle") : t("f_" + item.cfg.format);
  return t("p_" + item.product);
}
function itemImg(item) {
  if (item.product === "sample") return IMG("sample-envelope");
  if (item.product === "stickers") return IMG((FORMATS.find(f => f.id === item.cfg.format) || FORMATS[0]).img);
  return IMG(PRODUCTS[item.product].gallery[0]);
}
function itemText(item, i) {
  const lines = [`${i !== undefined ? `${i + 1}) ` : ""}*${itemName(item)}*`];
  describe(item).forEach(([k, v]) => lines.push(`• ${k}: ${v}`));
  lines.push(`• ${t("l_qty")}: ${num(item.qty)} ${t("pcs")}`);
  if (item.product !== "sample") lines.push(`• ${t("l_unit")}: ${fmt(item.price / item.qty)}`);
  lines.push(`• ${t("l_total")}: ${fmt(item.price)}`);
  return lines.join("\n");
}
function needsFiles(items) {
  return items.some(it => it.product !== "sample" && it.cfg.src !== "library" && !(PRODUCTS[it.product].kind === "card" && it.cfg.design === "service"));
}
function snapshot() {
  const copy = Object.assign({}, cfg);
  delete copy.fileData;  // don't store image data
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    product: cfgProduct, cfg: copy, qty: Number(cfg.qty),
    price: totalPrice(cfgProduct, cfg, Number(cfg.qty))
  };
}
function saveCart() { store.set("rl_cart", cart); renderCart(); }
function renderCart() {
  $("#cartCount").textContent = cart.length;
  const box = $("#cartItems");
  if (!cart.length) {
    box.innerHTML = `<div class="cart-empty"><div class="big">🛒</div><p>${t("cart_empty")}</p><a class="btn primary sm" href="#/p/stickers" data-act="close-cart">${t("cart_shop")}</a></div>`;
  } else {
    box.innerHTML = cart.map(it => `
      <div class="c-item">
        <img src="${itemImg(it)}" alt="">
        <div><h4>${esc(itemName(it))}</h4>
          <p>${describe(it).map(([k, v]) => `${esc(k)}: ${esc(v)}`).join(" · ")}</p>
          <p>${num(it.qty)} ${t("pcs")}</p>
          <div class="pr">${fmt(it.price)}</div></div>
        <button class="rm" type="button" data-act="rm" data-val="${it.id}" aria-label="Remove">×</button>
      </div>`).join("");
  }
  $("#cartTotal").textContent = fmt(cart.reduce((s, i) => s + Number(i.price || 0), 0));
  $("#sendCart").disabled = !cart.length;
  $("#sendCart").style.opacity = cart.length ? 1 : .5;
}
function openCart() { $("#cartDrawer").classList.add("open"); $("#backdrop").classList.add("open"); $("#cartDrawer").setAttribute("aria-hidden", "false"); }
function closeCart() { $("#cartDrawer").classList.remove("open"); $("#mobileMenu").classList.remove("open"); $("#backdrop").classList.remove("open"); $("#cartDrawer").setAttribute("aria-hidden", "true"); }
function openMenu() { $("#mobileMenu").classList.add("open"); $("#backdrop").classList.add("open"); }
function toast(msg) {
  const el = $("#toast"); el.textContent = msg; el.classList.add("show");
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove("show"), 2200);
}
function sendWhatsApp(items) {
  if (!items.length) return;
  const total = items.reduce((s, i) => s + i.price, 0);
  const parts = [t("wa_intro"), "", items.map((it, i) => itemText(it, items.length > 1 ? i : undefined)).join("\n\n")];
  if (items.length > 1) parts.push("", `*${t("cart_total")}: ${fmt(total)}*`);
  if (needsFiles(items)) parts.push("", t("wa_file_note"));
  parts.push("", `_${t("price_note")}_`);
  window.open(waLink(parts.join("\n")), "_blank", "noopener");
}

/* ============================================================
   SPACE HERO — realistic starfield + stickers floating like in water
   ============================================================ */
const Space = (() => {
  let cv, ctx, sec, W = 0, H = 0, DPR = 1, raf = 0, last = 0, T = 0, bg, ro, io, visible = true, small = false;
  let stars = [], stickers = [], ripples = [], sprites = [], meteor = null;
  const M = 60; // parallax margin
  const ptr = { x: -9999, y: -9999, vx: 0, vy: 0, lx: 0, ly: 0, inside: false, drag: null, ox: 0, oy: 0, lastRip: { x: 0, y: 0 } };
  const par = { x: 0, y: 0 };
  const cache = {};
  const reduce = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 1.15;

  function starRGB() {
    const r = Math.random();
    if (r < .13) return "165,190,255";
    if (r < .58) return "236,241,255";
    if (r < .82) return "255,244,226";
    if (r < .95) return "255,214,168";
    return "255,178,138";
  }
  function band() {
    const BW = W + M * 2, BH = H + M * 2;
    const ax = -BW * .1, ay = BH * .98, bx = BW * 1.1, by = BH * .02;
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    return { BW, BH, ax, ay, dx, dy, nx: -dy / len, ny: dx / len };
  }
  function buildBg() {
    const b = band();
    bg = document.createElement("canvas");
    bg.width = Math.round(b.BW * DPR); bg.height = Math.round(b.BH * DPR);
    const g = bg.getContext("2d"); g.scale(DPR, DPR);
    const sky = g.createLinearGradient(0, 0, b.BW, b.BH);
    sky.addColorStop(0, "#020309"); sky.addColorStop(.55, "#060b19"); sky.addColorStop(1, "#02030a");
    g.fillStyle = sky; g.fillRect(0, 0, b.BW, b.BH);
    const sc = Math.max(.5, Math.min(1.4, b.BW / 1400));
    g.globalCompositeOperation = "lighter";
    // Milky Way glow
    for (let i = 0; i < 320; i++) {
      const u = Math.random(), off = gauss() * b.BH * .11;
      const x = b.ax + b.dx * u + b.nx * off, y = b.ay + b.dy * u + b.ny * off;
      const r = rnd(40, 170) * sc, core = Math.exp(-(off * off) / (2 * Math.pow(b.BH * .06, 2)));
      const col = Math.random() < .55 ? "255,226,192" : "150,172,255";
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${col},${.018 + core * .05})`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    // nebulae (brand lime kept subtle)
    [[.15, .28, "105,58,170", .17], [.85, .72, "38,118,170", .13], [.62, .16, "174,211,73", .06], [.32, .86, "196,66,120", .08]].forEach(([fx, fy, c, a]) => {
      const x = b.BW * fx, y = b.BH * fy, r = Math.max(b.BW, b.BH) * rnd(.24, .38);
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(.45, `rgba(${c},${a * .35})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, b.BW, b.BH);
    });
    // dark dust lanes
    g.globalCompositeOperation = "source-over";
    for (let i = 0; i < 90; i++) {
      const u = Math.random(), off = gauss() * b.BH * .035;
      const x = b.ax + b.dx * u + b.nx * off, y = b.ay + b.dy * u + b.ny * off, r = rnd(18, 80) * sc;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, "rgba(2,3,9,.42)"); gr.addColorStop(1, "rgba(2,3,9,0)");
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    // faint star field, denser along the band
    g.globalCompositeOperation = "lighter";
    const N = Math.round(b.BW * b.BH / 300);
    for (let i = 0; i < N; i++) {
      let x, y;
      if (Math.random() < .5) { const u = Math.random(), off = gauss() * b.BH * .1; x = b.ax + b.dx * u + b.nx * off; y = b.ay + b.dy * u + b.ny * off; }
      else { x = Math.random() * b.BW; y = Math.random() * b.BH; }
      const k = Math.pow(Math.random(), 3.4);
      g.fillStyle = `rgba(${starRGB()},${.22 + k * .78})`;
      g.beginPath(); g.arc(x, y, .3 + k * 1.05, 0, 7); g.fill();
    }
  }
  function sprite(rgb) {
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${rgb},1)`); gr.addColorStop(.1, `rgba(${rgb},.95)`); gr.addColorStop(.3, `rgba(${rgb},.2)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  }
  function buildStars() {
    sprites = ["165,190,255", "238,243,255", "255,238,214", "255,208,160"].map(sprite);
    const n = Math.round(W * H / 8500) + 40;
    stars = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H, s: rnd(4, 10) * (Math.random() < .07 ? 2.1 : 1),
      sp: Math.floor(Math.random() * 4), ph: Math.random() * 7, f: rnd(.5, 2.4), spike: Math.random() < .05, z: rnd(.35, 1)
    }));
  }
  function img(src) { if (!cache[src]) { const i = new Image(); i.decoding = "async"; i.src = src; cache[src] = i; } return cache[src]; }
  function spawn() {
    // start outside the headline island
    for (let k = 0; k < 30; k++) {
      const x = rnd(.04, .96) * W, y = rnd(.06, .94) * H;
      const rx = small ? W * .5 : Math.min(W * .34, 520), ry = small ? H * .26 : H * .3;
      if (Math.hypot((x - W / 2) / rx, (y - H * .5) / ry) > 1.05) return { x, y };
    }
    return { x: rnd(.04, .96) * W, y: rnd(.06, .2) * H };
  }
  function buildStickers() {
    const count = small ? 10 : Math.min(FLY.length, Math.max(12, Math.round(W / 70)));
    const base = small ? 70 : Math.max(86, Math.min(132, W / 12));
    stickers = FLY.slice(0, count).map(n => ({
      img: img(FLYIMG(n)), ...spawn(),
      vx: rnd(-.3, .3), vy: rnd(-.25, .25), r: rnd(-.45, .45), vr: rnd(-.002, .002),
      size: base * rnd(.75, 1.25), ph: Math.random() * 7, wob: 0, tilt: 0
    }));
  }
  function resize() {
    const r = sec.getBoundingClientRect();
    const nw = Math.max(320, r.width), nh = Math.max(320, r.height);
    if (Math.abs(nw - W) < 2 && Math.abs(nh - H) < 2 && bg) return;
    const sx = W ? nw / W : 1, sy = H ? nh / H : 1;
    W = nw; H = nh; small = W < 700;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    buildBg(); buildStars();
    if (!stickers.length) buildStickers(); else stickers.forEach(s => { s.x *= sx; s.y *= sy; });
    if (reduce()) draw();
  }
  const ripple = (x, y, amp) => { ripples.push({ x, y, r: 0, amp, life: 1 }); if (ripples.length > 16) ripples.shift(); };
  function hit(x, y) {
    for (let i = stickers.length - 1; i >= 0; i--) { const s = stickers[i]; if (Math.hypot(x - s.x, y - s.y) < s.size * .48) return s; }
    return null;
  }
  const loc = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

  function onMove(e) {
    const [x, y] = loc(e);
    if (ptr.inside) { ptr.vx = ptr.vx * .6 + (x - ptr.x) * .4; ptr.vy = ptr.vy * .6 + (y - ptr.y) * .4; }
    ptr.x = x; ptr.y = y; ptr.inside = true;
    if (ptr.drag) {
      const s = ptr.drag; s.x = x - ptr.ox; s.y = y - ptr.oy; s.vx = ptr.vx; s.vy = ptr.vy;
    } else if (e.pointerType === "mouse") sec.style.cursor = hit(x, y) ? "grab" : "";
    const sp = Math.hypot(ptr.vx, ptr.vy);
    if (Math.hypot(x - ptr.lastRip.x, y - ptr.lastRip.y) > 70 && sp > 2) {
      ripple(x, y, Math.min(1, sp / 22) * .55); ptr.lastRip = { x, y };
    }
  }
  function onDown(e) {
    const [x, y] = loc(e); ptr.x = x; ptr.y = y; ptr.inside = true; ptr.vx = ptr.vy = 0;
    const s = hit(x, y);
    if (s) {
      ptr.drag = s; ptr.ox = x - s.x; ptr.oy = y - s.y;
      stickers.splice(stickers.indexOf(s), 1); stickers.push(s); // bring to front
      sec.style.cursor = "grabbing";
      try { sec.setPointerCapture(e.pointerId); } catch {}
    }
    ripple(x, y, s ? .7 : 1.25);
  }
  function onUp(e) {
    if (ptr.drag) { ptr.drag.vr += ptr.vx * .002; ripple(ptr.drag.x, ptr.drag.y, .6); }
    ptr.drag = null; sec.style.cursor = "";
    try { sec.releasePointerCapture(e.pointerId); } catch {}
  }
  function onLeave() { if (!ptr.drag) { ptr.inside = false; ptr.x = ptr.y = -9999; } }

  function step(dt) {
    T += dt / 60;
    const R = small ? 120 : 180;
    for (const s of stickers) {
      if (s !== ptr.drag) {
        // slow current in the "water"
        s.vx += Math.sin(s.y * .004 + T * .35 + s.ph) * .0045 * dt;
        s.vy += Math.cos(s.x * .004 + T * .28 + s.ph) * .0045 * dt;
        // stirring by the pointer
        if (ptr.inside) {
          const dx = s.x - ptr.x, dy = s.y - ptr.y, d = Math.hypot(dx, dy) || 1;
          if (d < R) {
            const f = 1 - d / R;
            s.vx += (ptr.vx * .05 * f * f + dx / d * .22 * f) * dt;
            s.vy += (ptr.vy * .05 * f * f + dy / d * .22 * f) * dt;
            s.vr += (ptr.vx * dy - ptr.vy * dx) / (R * R) * .018 * f;
          }
        }
        // keep the headline readable: a soft "island" in the middle pushes stickers aside
        if (s !== ptr.drag) {
          const cx = W / 2, cy = H * .5, rx = small ? W * .5 : Math.min(W * .34, 520), ry = small ? H * .26 : H * .3;
          const ex = (s.x - cx) / rx, ey = (s.y - cy) / ry, e = Math.hypot(ex, ey);
          if (e < 1) { const f = (1 - e) * .16 * dt, n = e || .001; s.vx += ex / n * f; s.vy += ey / n * f * (rx / ry); }
        }
        // ripple fronts push like waves
        for (const rp of ripples) {
          const dx = s.x - rp.x, dy = s.y - rp.y, d = Math.hypot(dx, dy) || 1, bnd = Math.abs(d - rp.r);
          if (bnd < 42) { const k = (1 - bnd / 42) * rp.amp * rp.life * .32 * dt; s.vx += dx / d * k; s.vy += dy / d * k; s.wob = Math.min(1.5, s.wob + k * .5); }
        }
        const drag = Math.pow(.984, dt);
        s.vx *= drag; s.vy *= drag; s.vr *= Math.pow(.97, dt);
        const sp = Math.hypot(s.vx, s.vy); if (sp > 14) { s.vx *= 14 / sp; s.vy *= 14 / sp; }
        s.x += s.vx * dt; s.y += s.vy * dt; s.r += s.vr * dt;
        const m = s.size * .38;
        if (s.x < m) { s.x = m; s.vx = Math.abs(s.vx) * .6; } else if (s.x > W - m) { s.x = W - m; s.vx = -Math.abs(s.vx) * .6; }
        if (s.y < m) { s.y = m; s.vy = Math.abs(s.vy) * .6; } else if (s.y > H - m) { s.y = H - m; s.vy = -Math.abs(s.vy) * .6; }
      }
      s.wob *= Math.pow(.95, dt);
      s.tilt += (Math.max(-1, Math.min(1, s.vx * .06)) - s.tilt) * .08 * dt;
    }
    // soft collisions — stickers bump like floating objects
    for (let i = 0; i < stickers.length; i++) for (let j = i + 1; j < stickers.length; j++) {
      const a = stickers[i], b = stickers[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, min = (a.size + b.size) * .4;
      if (d < min) {
        const p = (min - d) / min * .5, nx = dx / d, ny = dy / d;
        if (a !== ptr.drag) { a.vx -= nx * p; a.vy -= ny * p; }
        if (b !== ptr.drag) { b.vx += nx * p; b.vy += ny * p; }
      }
    }
    for (const rp of ripples) { rp.r += 4.4 * dt; rp.life -= .011 * dt; }
    ripples = ripples.filter(r => r.life > 0);
    ptr.vx *= .9; ptr.vy *= .9;
    // occasional meteor
    if (!meteor && Math.random() < .0025 * dt) meteor = { x: rnd(.2, 1) * W, y: rnd(0, .4) * H, vx: -rnd(9, 14), vy: rnd(3, 6), life: 1 };
    if (meteor) { meteor.x += meteor.vx * dt; meteor.y += meteor.vy * dt; meteor.life -= .02 * dt; if (meteor.life <= 0) meteor = null; }
  }
  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const tx = ptr.inside ? ptr.x / W - .5 : 0, ty = ptr.inside ? ptr.y / H - .5 : 0;
    par.x += (tx - par.x) * .04; par.y += (ty - par.y) * .04;
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    ctx.drawImage(bg, -M - par.x * 30, -M - par.y * 30, W + M * 2, H + M * 2);
    // twinkling stars, bent by passing ripples like light through water
    ctx.globalCompositeOperation = "lighter";
    for (const st of stars) {
      let x = st.x - par.x * 55 * st.z, y = st.y - par.y * 55 * st.z;
      for (const rp of ripples) {
        const dx = x - rp.x, dy = y - rp.y, d = Math.hypot(dx, dy) || 1, bnd = d - rp.r;
        if (Math.abs(bnd) < 34) { const k = Math.sin(bnd / 34 * Math.PI) * rp.amp * rp.life * 7; x += dx / d * k; y += dy / d * k; }
      }
      const a = .5 + .5 * Math.sin(T * st.f * 2 + st.ph), sz = st.s * (.75 + .25 * a);
      ctx.globalAlpha = .35 + a * .65;
      ctx.drawImage(sprites[st.sp], x - sz / 2, y - sz / 2, sz, sz);
      if (st.spike) {
        ctx.globalAlpha = .25 + a * .35; ctx.fillStyle = "#e6eeff";
        const L = sz * 1.9; ctx.fillRect(x - L, y - .4, L * 2, .8); ctx.fillRect(x - .4, y - L, .8, L * 2);
      }
    }
    // ripple rings
    for (const rp of ripples) {
      const a = Math.min(1, rp.amp) * rp.life;
      ctx.globalAlpha = 1; ctx.lineWidth = 1.4;
      ctx.strokeStyle = `rgba(190,224,255,${.22 * a})`; ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, 7); ctx.stroke();
      ctx.strokeStyle = `rgba(174,211,73,${.14 * a})`; ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r * .78, 0, 7); ctx.stroke();
      ctx.strokeStyle = `rgba(190,224,255,${.08 * a})`; ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r * .58, 0, 7); ctx.stroke();
    }
    if (meteor) {
      const g = ctx.createLinearGradient(meteor.x, meteor.y, meteor.x - meteor.vx * 9, meteor.y - meteor.vy * 9);
      g.addColorStop(0, `rgba(255,255,255,${meteor.life})`); g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.globalAlpha = 1; ctx.strokeStyle = g; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(meteor.x, meteor.y); ctx.lineTo(meteor.x - meteor.vx * 9, meteor.y - meteor.vy * 9); ctx.stroke();
    }
    // stickers
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
    for (const s of stickers) {
      const im = s.img; if (!im.complete || !im.naturalWidth) continue;
      const bob = Math.sin(T * 1.1 + s.ph) * 5, held = s === ptr.drag;
      const k = s.size / Math.max(im.naturalWidth, im.naturalHeight) * (held ? 1.08 : 1);
      const w = im.naturalWidth * k, h = im.naturalHeight * k;
      ctx.save();
      ctx.translate(s.x - par.x * 10, s.y + bob - par.y * 10);
      ctx.rotate(s.r + Math.sin(T * .8 + s.ph) * .06 + s.wob * Math.sin(T * 9 + s.ph) * .07);
      ctx.scale(1 - Math.abs(s.tilt) * .16, 1 + s.wob * .04);
      if (!small) { ctx.shadowColor = held ? "rgba(174,211,73,.45)" : "rgba(0,0,0,.6)"; ctx.shadowBlur = held ? 34 : 20; ctx.shadowOffsetY = held ? 16 : 10; }
      ctx.drawImage(im, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!visible || document.hidden) { last = now; return; }
    const dt = Math.min(3, (now - (last || now)) / 16.667 || 1); last = now;
    step(dt); draw();
  }
  function start() {
    stop();
    sec = document.getElementById("space"); cv = document.getElementById("spaceCanvas");
    if (!sec || !cv) return;
    ctx = cv.getContext("2d"); W = H = 0; bg = null; stickers = []; ripples = []; T = 0;
    resize();
    sec.addEventListener("pointermove", onMove);
    sec.addEventListener("pointerdown", onDown);
    sec.addEventListener("pointerup", onUp);
    sec.addEventListener("pointercancel", onUp);
    sec.addEventListener("pointerleave", onLeave);
    ro = new ResizeObserver(() => resize()); ro.observe(sec);
    io = new IntersectionObserver(es => { visible = es[0].isIntersecting; }); io.observe(sec);
    if (reduce()) {
      // still image; wait for sticker images, then draw once
      Promise.all(stickers.map(s => s.img.decode ? s.img.decode().catch(() => {}) : null)).then(draw);
      draw();
    } else { last = 0; raf = requestAnimationFrame(loop); }
  }
  function stop() {
    cancelAnimationFrame(raf); raf = 0;
    if (ro) ro.disconnect(); if (io) io.disconnect(); ro = io = null;
    ptr.drag = null; ptr.inside = false;
  }
  return { start, stop };
})();

/* ---------- Theme (light / dark) ---------- */
let theme = store.get("rl_theme", null);
function isDark() { return theme ? theme === "dark" : !!(window.matchMedia && matchMedia("(prefers-color-scheme: dark)").matches); }
function applyTheme() {
  const dark = isDark();
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const b = document.getElementById("themeBtn");
  if (b) { const l = t(dark ? "theme_light" : "theme_dark"); b.setAttribute("aria-label", l); b.title = l; b.classList.toggle("is-dark", dark); }
}

/* ============================================================
   ROUTER + RENDER
   ============================================================ */
function parseHash() {
  const raw = (location.hash || "#/").slice(1);
  const [path, qs] = raw.split("?");
  const params = Object.fromEntries(new URLSearchParams(qs || ""));
  return { path: path || "/", params };
}
let lastPath = null;
function render(scrollTop = true) {
  const { path, params } = parseHash();
  const app = $("#app");
  document.body.classList.remove("has-bar");
  Space.stop();
  if (path.startsWith("/p/")) {
    const id = path.slice(3);
    if (!PRODUCTS[id]) { location.hash = "#/"; return; }
    if (cfgProduct !== id || scrollTop) {
      cfgProduct = id;
      cfg = defaultCfg(id, params);
      if (params.mat && STICKER_MATERIALS.some(m => m.id === params.mat)) cfg.mat = params.mat;
      galleryIdx = 0;
    }
    app.innerHTML = viewProduct(id);
    document.body.classList.add("has-bar");
    document.title = `${id === "stickers" ? t("p_stickers") : t("p_" + id)} — RavenLab Print`;
  } else if (path.startsWith("/library")) {
    cfgProduct = null;
    app.innerHTML = viewLibrary(params);
    document.title = `${t("lib_page_t")} — RavenLab Print`;
  } else {
    cfgProduct = null;
    app.innerHTML = viewHome();
    document.title = "RavenLab Print";
    Space.start();
    const sec = path.startsWith("/s/") ? path.slice(3) : null;
    if (sec && scrollTop) {
      requestAnimationFrame(() => { const el = document.getElementById(sec); if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); });
      lastPath = path; return;
    }
  }
  if (scrollTop) window.scrollTo(0, 0);
  lastPath = path;
}
/* re-render only the product view, keeping scroll position */
function refreshProduct() {
  const y = window.scrollY;
  $("#app").innerHTML = viewProduct(cfgProduct);
  window.scrollTo(0, y);
}

function applyStatic() {
  document.documentElement.lang = lang === "ku" ? "ckb" : lang;
  document.documentElement.dir = lang === "en" ? "ltr" : "rtl";
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll(".lang-btn").forEach(b => b.classList.toggle("active", b.dataset.lang === lang));
  renderMega();
  renderCart();
  applyTheme();
}
function setLang(l) {
  lang = T[l] ? l : "ar";
  store.set("rl_lang", lang);
  applyStatic();
  if (cfgProduct) refreshProduct(); else render(false);
}

/* ============================================================
   EVENTS
   ============================================================ */
document.addEventListener("click", e => {
  const langBtn = e.target.closest(".lang-btn");
  if (langBtn) { setLang(langBtn.dataset.lang); return; }

  const set = e.target.closest("[data-set]");
  if (set && cfg) {
    const k = set.dataset.set; let v = set.dataset.val;
    if (["d", "bag", "qty", "stamps"].includes(k)) v = Number(v);
    cfg[k] = v;
    if (k === "src" && v === "library") galleryIdx = 0;
    if (k !== "qty") galleryIdx = 0;
    refreshProduct();
    return;
  }
  const act = e.target.closest("[data-act]");
  if (!act) {
    if (e.target.closest("#mobileMenu a")) closeCart();
    return;
  }
  const a = act.dataset.act;
  if (a === "gal") { galleryIdx = Number(act.dataset.val); $("#gMain").innerHTML = galleryIdx === 0 ? previewStage(cfgProduct, cfg) : `<img src="${IMG(PRODUCTS[cfgProduct].gallery[galleryIdx - 1])}" alt="">`; document.querySelectorAll(".g-thumb").forEach((b, i) => b.classList.toggle("active", i === galleryIdx)); }
  else if (a === "custom-qty") {
    const q = Math.round(Number($("#customQty").value));
    if (q >= 10) { cfg.qty = Math.min(100000, q); refreshProduct(); }
  }
  else if (a === "add-cart") { cart.push(snapshot()); saveCart(); toast(t("added")); openCart(); }
  else if (a === "order-now") { sendWhatsApp([snapshot()]); }
  else if (a === "add-sample") {
    cart.push({ id: "s" + Date.now().toString(36), product: "sample", cfg: {}, qty: 1, price: PRICING.samplePack });
    saveCart(); toast(t("added")); openCart();
  }
  else if (a === "rm") { cart = cart.filter(i => i.id !== act.dataset.val); saveCart(); }
  else if (a === "close-cart" || a === "close-menu") closeCart();
});

document.addEventListener("change", e => {
  if (!cfg) return;
  if (e.target.id === "wInput" || e.target.id === "hInput") {
    const v = Math.min(30, Math.max(1, Number(e.target.value) || 5));
    cfg[e.target.id === "wInput" ? "w" : "h"] = v;
    galleryIdx = 0; refreshProduct();
  } else if (e.target.id === "notesInput") {
    cfg.notes = e.target.value.slice(0, 300);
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
  if (e.key === "Enter" && e.target.id === "customQty") { e.preventDefault(); act_customQty(); }
});
function act_customQty() { const b = document.querySelector('[data-act="custom-qty"]'); if (b) b.click(); }

$("#cartBtn").addEventListener("click", openCart);
$("#themeBtn").addEventListener("click", () => { theme = isDark() ? "light" : "dark"; store.set("rl_theme", theme); applyTheme(); });
if (window.matchMedia) matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => { if (!theme) applyTheme(); });
$("#backdrop").addEventListener("click", closeCart);
$("#burgerBtn").addEventListener("click", openMenu);
$("#sendCart").addEventListener("click", () => sendWhatsApp(cart));
$("#footerWa").href = waLink("");
$("#year").textContent = new Date().getFullYear();
window.addEventListener("hashchange", () => { closeCart(); render(true); });

applyStatic();
render(true);
