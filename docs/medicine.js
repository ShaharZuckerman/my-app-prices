// Made from the app's src/utils/medicine.ts (my-app repository): change it there, then copy it here.
/**
 * Whether a product is a medicine or something like it (a supplement, a pregnancy test, a
 * bandage for a wound …), by its name on a receipt: private, so it's never saved with a
 * purchase (see withoutMedicine). In doubt at a pharmacy, it is one: better to leave out a
 * cream than to keep a medicine. The control website has the same lists (docs/medicine.js
 * in my-app-prices): change both.
 */

// The start of a Hebrew word (also after ו, ה, ל, ב, מ, ש, כ).
const Start = '(?<![א-ת])[והלבמשכ]?';
const words = (...list          ) => new RegExp(`${Start}(?:${list.join('|')})`, 'i');

/** What it is, or how it's taken. */
const Kinds = words(
  'תרופ(?!ה מנטה)', 'מרשם', 'טבל(?![א-ת])', 'קפס(?![א-ת])', 'רוקח', 'טבליות', 'טבליה', 'טבלית', 'כמוסות', 'כמוסה', 'כמוס(?![א-ת])', 'קפליות', 'קפליה', 'קפלי(?![א-ת])',
  'כדורים נגד', 'לכסניות', 'נרות פי', 'פתילות', 'זריק', 'מזרק(?!ת)', 'אינסולין', 'משאף', 'אינהל', 'תרסיס לאף',
  'ספריי לאף', 'תרסיס אף', 'טיפות א[פו]', 'טיפות עי', 'טיפות לאף', 'טיפות לעי', 'לגרון', 'כאבי גרון', 'מי ים ל', 'טיפות אוזני', 'טיפות לאוזני', 'שיעול', 'צינון', 'שפעת', 'הצטננות',
  'משכך', 'כאבי', 'כאב ', 'להורדת חום', 'מד ?חום(?! ל(?:אמבט|חדר|בשר|מקרר|תנור))', 'מד ?לחץ', 'לחץ דם', '(?<!מ)סוכרת', 'גלוקומ', 'גלוקוז', 'אלרגי', 'אנטיביוטי', 'אנטיהיסט',
  'סטרואיד', 'הידרוקורטיזון', 'טחורים', 'עצירות', 'שלשול', 'משלשל', 'נוגדי? (?:חומצ|כאב|אלר|דלק|קרי)', 'צרבת', 'בחילה', 'פטרייה בציפור', 'פטריות בציפור', 'נגד פטרי',
  'פטרת', 'יבלות', 'הרפס', 'כינים', 'אקזמה', 'פסוריאזיס', 'סבוריאה', 'דלקת', 'כוויות', 'צלקות', 'פצע(?!ונ)', 'עקיצות', 'חבישה', 'תחבושת אלס', 'תחבושות אלס', 'אגד מד', 'פלסטר',
  'בדיקת הר', 'בדיקות הר', 'בדיקת ביוץ', 'בדיקת קורונה', 'ערכת בדיקה', 'אנטיגן', 'גלולות', 'קונדומ', 'וגינל', 'נרתיק(?:י|ית)(?![א-ת])', 'גיל המעבר', 'זקפה',
  'ויטמינ?ים', 'מולטי ?ויטמין', 'תוסף', 'תוספי', 'פרוביוטי', 'אומגה 3', 'אומגה-3', 'מלטונין', 'חומצה פולית', 'ברזל עדין', 'מגנזיום', 'אבץ', 'סידן', 'הומאופת',
  'ספיגה למבוגר', 'סופגים למבוגר', 'סדיניות', 'בריחת שתן', 'דליפת שתן', 'חיתולי מבוגר', 'מוצרי ספיגה', 'ניקוטין', 'גמילה מעישון', 'עדשות מגע',
);

/** Medicines by their names: these are, wherever they were sorted. */
const Medicines = words(
  'אקמול', 'אקמולי', 'דקסמול', 'אופטלגין', 'נורופן', 'אדויל', 'איבופ', 'פרצטמול', 'רוקסמול', 'רוקסט', 'אספירין', 'קרטיה', 'מיקרופירין', 'וולטרן', 'ולטרן', 'דיקלו', 'נקסין', 'נרוקסין', 'ארקוקסיה',
  'לוריד', 'לורסטין', 'טלפסט', 'זירטק', 'אריוס', 'צטריזין', 'אוטריבין', 'נזוניקס', 'פליקסונז', 'סטרימר', 'סינופרט', 'סינופד', 'אף-?פרין',
  'סטרפסילס', 'טנטום', 'קלגרון', 'מוקוליט', 'מוקוסולבן', 'סולבקס', 'פרוספן', 'גרינטוס', 'תירוקסין', 'אלטרוקסין',
  'גסטרו(?!נו)', 'גביסקון', 'מאלוקס', 'טאמס', 'רני(?![א-ת])', 'אומפרד', 'לוסק', 'נקסיום', 'קונטרולוק', 'פפטו', 'אימודיום', 'סטופית', 'נורמלקס', 'פגלקס', 'לקסעדין', 'לקסיקל', 'אוולאק', 'קלביטן', 'בונג\'?ס?טה', 'ביוגאיה',
  'פניסטיל', 'פנסטיל', 'בפנטן', 'בפנתן', 'סולקוסריל', 'פולידין', 'פוסידין', 'בקטרובן', 'דרמקומבין', 'קנסטן', 'קנסטין', 'אגיסטן', 'לאמיסיל', 'למיסיל', 'דקטרין', 'זובירקס', 'אציקלו', 'פרוקטו', 'הידרוקורט', 'קורטיזון', 'אלוקום',
  'פוסטינור', 'נורלבו', 'דורקס', 'קלירבלו', 'קליר ?בלו', 'פרסטטסט', 'ויאגרה', 'סיאליס', 'רוגיין', 'מינוקסי', 'ניקורט', 'ניקוטינל', 'אולטרה ?סול', 'אקו ?צ\'?ק', 'פריסטייל ליברה', 'היפקס', 'אמוקסי', 'אוגמנטין', 'קלונקס', 'ואבן', 'ציפרלקס', 'ריטלין', 'קונצרטה', 'סולפד',
);

/** Supplements and the like by their makers. */
const Makers = words(
  'טנא(?![א-ת])', 'דפנד', 'דיפנד', 'נייט ?ליידי',
  'סולגר', 'סולגאר', 'סופהרב', 'סופרהרב', 'אלטמן', 'נוטריקר', 'צנטרום', 'פמארל', 'רסקיו', 'הדס(?![א-ת])', 'ברא צמחים', 'טינק(?![א-ת])', 'סמבוכל', 'סקויה', 'פיברומאג', 'ספרוקס', 'אקוסאפ', 'סנסיטבע', 'קטגורי 5',
);

const Latin =
  /\b\d+ ?(?:caps?|tabs?|tbl)\b|\b(?:calcium|lipo|acamol|paracetamol|panadol|tylenol|advil|nurofen|ibuprofen|aspirin|optalgin|dexamol|voltaren|zyrtec|telfast|loratadin|otrivin|strepsils|gaviscon|omepr\w*|imodium|canesten|bepanthen|fenistil|medicin\w*|pills?|tablets?|capsules?|caplets?|antibiotic\w*|insulin|inhaler|vitamins?|multivitamin|supplements?|probiotic\w*|melatonin|magnesium|omega ?-?3|condoms?|durex|pregnancy|viagra|nicorette|solgar|altman|supherb|prescription|cough|laxative|antacid|band-?aids?|medicament\w*|medicin[ae]s?|m[ée]dicaments?|pastillas|comprim[ée]s?|comprimidos)/i;
const OtherLetters = /лекарств|таблетк|витамин|دواء|أدوية|فيتامين/i;

// An amount only medicines and supplements have (500 מ"ג, 1000 יחב"ל).
const Dose = /\d\s?(?:מ["״']{1,2}ג|מג(?![א-ת])|mg\b|מק["״']?ג|mcg|יחב["״]?ל|iu\b)/i;

// The same words for other things: a dishwasher's tablets, coffee capsules, a cream with a
// vitamin in it, mineral water.
const NotMedicine =
  /מדיח|כביס|פיניש|פיירי|קפה|נספרסו|אספרסו|דולצ|קפסולות (?:לוואצה|עלית|ג'?קובס|סטארבקס)|lavazza|nespresso|כלור|אסלה|בריכה|אבנית|מים מינרל|מייפל|דבק|משחת נעל|קלינקס|טישו|ממחטות|מסטיק|סוכרי(?:ות|ה) |חטיף|יוגורט|(?<![א-ת])תה |חלב |משקה|מיץ|דגני|קורנפלקס|גבינ|אבקת כביסה|לניקוי|סיר /i;
const Cosmetic =
  /שמפו|מרכך|לשיער|שיניי?ם|קולגייט|סנסודיין|אורל.?בי|פרודונטקס|סרום|סרם|פנים|עיניים קרם|קרם עיניים|קרם יד|קרם גוף|קרם לחות|לחות|טונר|מסכת|רחצה|דאודור|אודם|לק |מסקרה|איפור|בושם|גילוח|שפתיים|סבון|קצף|תחליב|עור|קרליין|גרניה|ניוואה|נטרוגינה|שטיפת פה|מגבוני|דאו|סטיק|ספריי גוף|בודי|אמבט|לוריאל|פיקסי/i;
// What a cream or a shampoo may have in it, or help with, and still be one.
const OnlyInside = /ויטמין|vitamins?|אבץ|מגנזיום|סידן|נוגד|פצע|צלקות|אלרגי|סילבר|לחות/i;

// At a pharmacy these are always medicines or supplements (elsewhere, often food).
const AtPharmacy = words('סירופ', 'ברזל(?! גיהוץ)', 'סמבוק', 'תמצית', 'דובונים', 'גאמיס', 'יומי(?![א-ת])', 'משחה', 'טיפות', 'תחבושת(?! [ען])', 'גזה', 'יוד(?![א-ת])', 'אלכוהול 70', 'לייף N');

/** A pharmacy (its receipts are mostly toiletries, and medicines under any name). */
const Pharmacy = /(?:סופר|גוד|ניו|super|good|new)[- ]?(?:פארם|pharm)|בית.?מרקחת|pharmacy|(?:^|[^א-ת])(?:כללית|מכבי|מאוחדת|לאומית)(?![א-ת])|^be(?![a-z])|שופרסל be(?![a-z])/i;

/** The tabs a medicine may be sorted in (in the others, "ביצים אומגה 3" and such are food). */
const Tabs = new Set(['Personal Care', 'Baby', 'Other']);

/** Of what a receipt says was bought: what may be saved, and what the medicines cost together. */
export function withoutMedicine                                                                      (
  items     ,
  store         ,
) {
  const saved = items.filter((item) => !isMedicine(item.name, store, item.category));
  const left = items.filter((item) => !saved.includes(item));
  const cost = Math.round(left.reduce((sum, item) => sum + (item.price ?? 0), 0) * 100) / 100;
  return { saved, count: left.length, cost };
}

export function isMedicine(name        , store         , category         )          {
  const text = name.replace(/\s+/g, ' ');
  const cosmetic = Cosmetic.test(text);
  if (NotMedicine.test(text)) return false;
  if (Medicines.test(text) && !cosmetic) return true;
  const pharmacy = !!store && Pharmacy.test(store);
  if (category && !Tabs.has(category) && !pharmacy) return false;
  if (cosmetic) return Kinds.test(text.replace(new RegExp(OnlyInside, 'gi'), ' '));
  return (
    [Dose, Makers, Kinds, Latin, OtherLetters, /ויטמין/].some((each) => each.test(text)) ||
    // At a pharmacy: also the words that mean food elsewhere, and what isn't recognized at all.
    (pharmacy && (AtPharmacy.test(text) || category === 'Other'))
  );
}
