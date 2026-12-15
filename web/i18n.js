// Page text in Arabic, French and English, the saved language choice, and the
// station messages rebuilt from the engine's result fields. The engine keeps its
// English reasons so it still matches the Python code word for word.

export const LANGS = ['ar', 'fr', 'en'];
const KEY = 'rfid-lang';

export const T = {
  ar: {
    pageTitle: 'فحص زوج الحذاء · محاكي محطة التغليف RFID',
    badge: 'محاكي',
    title: 'فحص زوج الحذاء',
    intro: 'كل فردة حذاء تحمل وسم RFID يحدد الموديل والمقاس الأوروبي والقدم. هذه الصفحة تحاكي محطة التغليف وجرد الرف، لترى كيف تعمل الفحوص دون جهاز قارئ. لا يخرج أي شيء من متصفحك.',
    stHead: '١. محطة التغليف',
    stHelp: (ms) => `تمرّ العلبة فقط إذا قُرئت فردة يسرى وفردة يمنى من نفس الموديل والمقاس خلال ${ms} ميلي ثانية.`,
    tryCase: 'جرّب حالة',
    presets: { good: 'زوج سليم', size: 'مقاس خاطئ', model: 'موديل خاطئ', one: 'فردة واحدة', slow: 'بطيء جدًا' },
    leftShoe: 'الفردة اليسرى', rightShoe: 'الفردة اليمنى',
    sku: 'الموديل (SKU)', size: 'المقاس الأوروبي',
    timing: 'التوقيت', gap: 'قراءة اليمنى بعد (ميلي ثانية)', sound: 'شغّل الصفارة',
    scan: 'افحص العلبة',
    tagHead: '٢. مختبر الوسوم',
    tagHelp: 'تصميم الوسم الخاص بالمشروع بطول 96 بت، مستوحى من GS1 SGTIN-96 لكنه ليس ترميز GS1 معتمدًا: ترويسة، وبصمة للموديل، والمقاس الأوروبي، والقدم، ورقم تسلسلي من 48 بت.',
    foot: 'القدم', left: 'يسرى', right: 'يمنى', serial: 'الرقم التسلسلي',
    makeTag: 'أنشئ وسمًا', readTag: 'اقرأ وسمًا', read: 'اقرأ', hexHint: '24 حرفًا ست عشريًا',
    decoded: (d) => `المقاس ${d.size_eu} · ${d.side === 'L' ? 'يسرى' : 'يمنى'} · الرقم ${d.serial}. الموديل محفوظ كبصمة فقط، لذلك لا يمكن قراءته من الوسم.`,
    shHead: '٣. جرد الرف',
    shHelp: 'الصق فردة واحدة في كل سطر بالشكل: الموقع، الموديل، المقاس، القدم (L أو R). ستحصل على الأزواج القابلة للبيع والفردات المنفردة لكل موقع وموديل ومقاس.',
    count: 'احسب', sample: 'جرّب مثالًا', csv: 'نزّل CSV',
    cols: ['الموقع', 'الموديل', 'المقاس', 'يسرى', 'يمنى', 'أزواج', 'منفردة'],
    summary: (n, p, o) => `عدد الفردات: ${n}. أزواج قابلة للبيع: ${p}، وفردات منفردة بلا شريك: ${o}.`,
    single: (n, side) => `${n} ${side === 'L' ? 'يسرى' : 'يمنى'}`,
    lineErr: (line, msg) => `السطر ${line}: ${msg}`,
    footer: 'جزء من مشروع rfid-shoe-pair-tracker. هذا محاكي فقط: لا يشغّل أي جهاز قارئ ولا يرسل شيئًا إلى نظام المستودع. ربط WMS الموقّع يحتاج إلى خادم وليس في هذه الصفحة.',
    headline: { MATCH_GREEN: 'سليم · أغلق العلبة', MISMATCH_RED: 'توقّف · الزوج غير متطابق', INCOMPLETE_YELLOW: 'امسح الفردة الثانية' },
    why: {
      none: 'لم يُقرأ أي وسم على منصة التغليف.',
      slow: (w, d) => `القراءتان تجاوزتا نافذة ${w} ميلي ثانية (${d} ميلي ثانية).`,
      feet: (l, r) => `عدد الفردات غير صحيح: ${l} يسرى، ${r} يمنى.`,
      sku: (a, b) => `الموديل غير متطابق: اليسرى ${a} واليمنى ${b}.`,
      size: (a, b) => `المقاس غير متطابق: اليسرى ${a} واليمنى ${b}.`,
      ok: (sku, size) => `زوج كامل: ${sku} مقاس ${size} (يسرى + يمنى).`,
    },
    errors: {
      side: 'يجب أن تكون القدم L (يسرى) أو R (يمنى).',
      size: 'يجب أن يكون المقاس الأوروبي بين 15 و55.',
      serial: 'يجب ألا يكون الرقم التسلسلي سالبًا.',
      epc: 'يجب أن يتكون الوسم من 24 حرفًا ست عشريًا.',
      missing: 'الموقع أو الموديل ناقص.',
    },
    readLine: (side, sku, size, ms) => `${side === 'L' ? 'يسرى' : 'يمنى'} · ${sku} مقاس ${size} · +${ms} ميلي ثانية · `,
  },
  fr: {
    pageTitle: 'Contrôle des paires · Simulateur de poste d’emballage RFID',
    badge: 'Simulateur',
    title: 'Contrôle des paires de chaussures',
    intro: 'Chaque chaussure porte une étiquette RFID qui indique son modèle, sa pointure européenne et son pied. Cette page simule le poste d’emballage et l’inventaire du rayon, pour voir le comportement des contrôles sans lecteur. Rien ne quitte votre navigateur.',
    stHead: '1. Poste d’emballage',
    stHelp: (ms) => `Une boîte passe seulement si une chaussure gauche et une droite du même modèle et de la même pointure sont lues en moins de ${ms} ms.`,
    tryCase: 'Essayer un cas',
    presets: { good: 'Bonne paire', size: 'Mauvaise pointure', model: 'Mauvais modèle', one: 'Une seule chaussure', slow: 'Trop lent' },
    leftShoe: 'Chaussure gauche', rightShoe: 'Chaussure droite',
    sku: 'Modèle (SKU)', size: 'Pointure EU',
    timing: 'Délai', gap: 'Lecture droite après (ms)', sound: 'Jouer le buzzer',
    scan: 'Scanner la boîte',
    tagHead: '2. Atelier d’étiquettes',
    tagHelp: 'Le format d’étiquette 96 bits du projet, inspiré de GS1 SGTIN-96 mais pas un codage GS1 certifié : en-tête, empreinte du modèle, pointure EU, pied et numéro de série de 48 bits.',
    foot: 'Pied', left: 'Gauche', right: 'Droite', serial: 'Numéro de série',
    makeTag: 'Créer l’étiquette', readTag: 'Lire une étiquette', read: 'Lire', hexHint: '24 caractères hexadécimaux',
    decoded: (d) => `Pointure ${d.size_eu} · ${d.side === 'L' ? 'gauche' : 'droite'} · série ${d.serial}. Le modèle n’est stocké que sous forme d’empreinte, il ne peut donc pas être relu depuis l’étiquette.`,
    shHead: '3. Inventaire du rayon',
    shHelp: 'Collez une chaussure par ligne au format : emplacement, modèle, pointure, pied (L ou R). Vous obtenez les paires vendables et les chaussures seules pour chaque emplacement, modèle et pointure.',
    count: 'Compter', sample: 'Essayer un exemple', csv: 'Télécharger le CSV',
    cols: ['Emplacement', 'Modèle', 'EU', 'Gauche', 'Droite', 'Paires', 'Seules'],
    summary: (n, p, o) => `${n} chaussures comptées : ${p} paires vendables et ${o} chaussures seules sans partenaire.`,
    single: (n, side) => `${n} ${side === 'L' ? 'gauche' : 'droite'}`,
    lineErr: (line, msg) => `Ligne ${line} : ${msg}`,
    footer: 'Fait partie de rfid-shoe-pair-tracker. Simulateur uniquement : il ne pilote aucun lecteur et n’envoie rien à un système d’entrepôt. Le webhook WMS signé a besoin d’un serveur et n’est pas sur cette page.',
    headline: { MATCH_GREEN: 'OK · FERMER LE CARTON', MISMATCH_RED: 'STOP · PAIRE NON CONFORME', INCOMPLETE_YELLOW: 'SCANNEZ LA 2e CHAUSSURE' },
    why: {
      none: 'Aucune étiquette RFID détectée sur le poste.',
      slow: (w, d) => `Les deux lectures ont dépassé la fenêtre de ${w} ms (${d} ms).`,
      feet: (l, r) => `Nombre de pieds incorrect : ${l} gauche, ${r} droite.`,
      sku: (a, b) => `Modèles différents : gauche ${a}, droite ${b}.`,
      size: (a, b) => `Pointures différentes : gauche EU ${a}, droite EU ${b}.`,
      ok: (sku, size) => `Paire complète vérifiée : ${sku} EU ${size} (G + D).`,
    },
    errors: {
      side: 'Le pied doit être L (gauche) ou R (droite).',
      size: 'La pointure EU doit être comprise entre 15 et 55.',
      serial: 'Le numéro de série ne peut pas être négatif.',
      epc: 'L’étiquette doit compter 24 caractères hexadécimaux.',
      missing: 'Emplacement ou modèle manquant.',
    },
    readLine: (side, sku, size, ms) => `${side === 'L' ? 'Gauche' : 'Droite'} · ${sku} EU ${size} · +${ms} ms · `,
  },
  en: {
    pageTitle: 'Shoe Pair Check · RFID packing-station simulator',
    badge: 'Simulator',
    title: 'Shoe Pair Check',
    intro: 'Each shoe carries an RFID tag that says its model, EU size and foot. This page simulates the packing station and the shelf count, so you can see how the checks behave without a reader. Nothing leaves your browser.',
    stHead: '1. Packing station',
    stHelp: (ms) => `A box passes only if one left and one right shoe of the same model and size are read within ${ms} ms.`,
    tryCase: 'Try a case',
    presets: { good: 'Good pair', size: 'Wrong size', model: 'Wrong model', one: 'One shoe', slow: 'Too slow' },
    leftShoe: 'Left shoe', rightShoe: 'Right shoe',
    sku: 'Model (SKU)', size: 'EU size',
    timing: 'Timing', gap: 'Right read after (ms)', sound: 'Play the buzzer',
    scan: 'Scan box',
    tagHead: '2. Tag lab',
    tagHelp: 'The project’s own 96-bit tag layout, modelled on GS1 SGTIN-96 but not a certified GS1 encoding: header, a hash of the model, EU size, foot and a 48-bit serial.',
    foot: 'Foot', left: 'Left', right: 'Right', serial: 'Serial',
    makeTag: 'Make tag', readTag: 'Read a tag', read: 'Read', hexHint: '24 hex characters',
    decoded: (d) => `EU ${d.size_eu} · ${d.side === 'L' ? 'Left' : 'Right'} · serial ${d.serial}. The SKU is stored only as a hash, so it can’t be read back from the tag.`,
    shHead: '3. Shelf count',
    shHelp: 'Paste one shoe per line as: location, model, size, foot (L or R). You get sellable pairs and single shoes for each location, model and size.',
    count: 'Count', sample: 'Try a sample', csv: 'Download CSV',
    cols: ['Location', 'Model', 'EU', 'Left', 'Right', 'Pairs', 'Single'],
    summary: (n, p, o) => `${n} shoes counted: ${p} sellable pairs and ${o} single shoes without a partner.`,
    single: (n, side) => `${n} ${side === 'L' ? 'left' : 'right'}`,
    lineErr: (line, msg) => `Line ${line}: ${msg}`,
    footer: 'Part of rfid-shoe-pair-tracker. A simulator only: it drives no reader hardware and sends nothing to a warehouse system. The signed WMS webhook needs a server and is not on this page.',
    headline: { MATCH_GREEN: 'PASS — SEAL CARTON', MISMATCH_RED: 'HALT — PAIR MISMATCH', INCOMPLETE_YELLOW: 'SCAN SECOND SHOE' },
    why: {
      none: 'No RFID tags detected on packing pad.',
      slow: (w, d) => `Dual reads exceeded ${w}ms correlation window (${d}ms).`,
      feet: (l, r) => `Invalid foot count detected: ${l} Left, ${r} Right.`,
      sku: (a, b) => `SKU mismatch: Left=${a} vs Right=${b}.`,
      size: (a, b) => `Size mismatch: Left EU ${a} vs Right EU ${b}.`,
      ok: (sku, size) => `Verified complete pair: ${sku} EU ${size} (L+R).`,
    },
    errors: {
      side: "Shoe side must be 'L' or 'R'.",
      size: 'EU shoe size must be between 15 and 55.',
      serial: 'Serial number must be non-negative.',
      epc: 'EPC-96 hex string must be 24 characters.',
      missing: 'Missing location or SKU.',
    },
    readLine: (side, sku, size, ms) => `${side === 'L' ? 'Left' : 'Right'} · ${sku} EU ${size} · +${ms} ms · `,
  },
};

// ?lang= wins, then the saved choice, then the browser language, then English.
export function initialLang(search = '', storage = null, navLang = '') {
  const q = new URLSearchParams(search).get('lang');
  if (LANGS.includes(q)) return q;
  try {
    const saved = storage?.getItem(KEY);
    if (LANGS.includes(saved)) return saved;
  } catch { /* storage blocked */ }
  const nav = String(navLang).slice(0, 2).toLowerCase();
  return LANGS.includes(nav) ? nav : 'en';
}

export function saveLang(storage, lang) {
  try { storage?.setItem(KEY, lang); } catch { /* storage blocked */ }
}

// Rebuilds the engine's reason in the page language from the reads and the result,
// following the same order of checks as verifyBoxReads.
export function explain(r, events, windowMs, t) {
  const w = t.why;
  if (!events.length) return w.none;
  const first = Math.min(...events.map((e) => e.timestamp_ms));
  if (events.some((e) => e.timestamp_ms - first > windowMs)) return w.slow(windowMs, r.window_delta_ms);
  const l = events.filter((e) => e.side === 'L').length;
  const rr = events.filter((e) => e.side === 'R').length;
  if (l !== 1 || rr !== 1) return w.feet(l, rr);
  const { left_tag: a, right_tag: b } = r;
  if (a.sku !== b.sku) return w.sku(a.sku, b.sku);
  if (a.size_eu !== b.size_eu) return w.size(a.size_eu, b.size_eu);
  return w.ok(a.sku, a.size_eu);
}

const ERROR_KEYS = [
  ['side', /side must be/i],
  ['size', /size must be between/i],
  ['serial', /serial number must be/i],
  ['epc', /EPC-96 hex string/i],
  ['missing', /missing location or sku/i],
];

// Engine errors arrive in English; show the known ones in the page language.
export function errorText(message, t) {
  const hit = ERROR_KEYS.find(([, re]) => re.test(message));
  return hit ? t.errors[hit[0]] : message;
}
