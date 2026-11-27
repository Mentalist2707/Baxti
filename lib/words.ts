/** Rus tili so'z banki: oson -> qiyin. Har daraja 10 ta so'z. */
export const BANK: [string, string][][] = [
  // 1 — eng kerakli kundalik so'zlar
  [["привет", "salom"], ["спасибо", "rahmat"], ["да", "ha"], ["нет", "yoʻq"], ["пожалуйста", "iltimos / marhamat"], ["хорошо", "yaxshi"], ["вода", "suv"], ["хлеб", "non"], ["дом", "uy"], ["сколько?", "qancha?"]],
  // 2 — odamlar va kun
  [["мама", "ona"], ["папа", "ota"], ["друг", "doʻst"], ["работа", "ish"], ["деньги", "pul"], ["время", "vaqt"], ["сегодня", "bugun"], ["завтра", "ertaga"], ["вчера", "kecha"], ["я хочу", "men xohlayman"]],
  // 3 — savollar va muloqot
  [["где?", "qayerda?"], ["когда?", "qachon?"], ["почему?", "nega?"], ["что?", "nima?"], ["кто?", "kim?"], ["сейчас", "hozir"], ["потом", "keyin"], ["можно", "mumkin"], ["я понимаю", "tushunaman"], ["я не понимаю", "tushunmayman"]],
  // 4 — shahar va yo'l
  [["улица", "koʻcha"], ["магазин", "doʻkon"], ["больница", "kasalxona"], ["врач", "shifokor"], ["аптека", "dorixona"], ["остановка", "bekat"], ["направо", "oʻngga"], ["налево", "chapga"], ["прямо", "toʻgʻriga"], ["далеко", "uzoq"]],
  // 5 — fe'llar
  [["идти", "bormoq (piyoda)"], ["ехать", "bormoq (transportda)"], ["есть", "yemoq"], ["пить", "ichmoq"], ["спать", "uxlamoq"], ["говорить", "gapirmoq"], ["знать", "bilmoq"], ["купить", "sotib olmoq"], ["помогать", "yordam bermoq"], ["ждать", "kutmoq"]],
  // 6 — sifatlar
  [["большой", "katta"], ["маленький", "kichik"], ["новый", "yangi"], ["старый", "eski / qari"], ["дорогой", "qimmat"], ["дешёвый", "arzon"], ["быстро", "tez"], ["медленно", "sekin"], ["тепло", "issiq (havo)"], ["холодно", "sovuq"]],
  // 7 — tibbiyot
  [["болит", "ogʻriyapti"], ["голова", "bosh"], ["горло", "tomoq"], ["ухо", "quloq"], ["нос", "burun"], ["температура", "harorat"], ["лекарство", "dori"], ["анализ", "tahlil"], ["жалоба", "shikoyat"], ["выздоравливайте", "tuzalib keting"]],
  // 8 — iboralar
  [["как дела?", "ishlar qalay?"], ["всё нормально", "hammasi joyida"], ["извините", "kechirasiz"], ["ничего страшного", "hechqisi yoʻq"], ["подождите, пожалуйста", "iltimos, kuting"], ["повторите, пожалуйста", "iltimos, qaytaring"], ["говорите медленнее", "sekinroq gapiring"], ["сколько стоит?", "necha pul turadi?"], ["я опаздываю", "kechikyapman"], ["до свидания", "xayr"]],
];

/** Leitner qutilari: to'g'ri javobdan keyin necha kundan so'ng takrorlanadi */
export const INTERVAL = [0, 1, 2, 4, 7, 14, 30];
export const LEARNED_BOX = 3;
