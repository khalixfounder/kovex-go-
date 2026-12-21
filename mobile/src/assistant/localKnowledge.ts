// Offline answers for the KoveX assistant. They are used when the AI service
// is not reachable, so the chat always replies with something useful.
// Prices and distances here are rough estimates, and every answer says so.

import type { Language } from '../shared/core';
import { baseLanguage } from '../i18n/languages';

export type AssistantLanguage = Language;

export type AssistantRole = 'driver' | 'shipper' | 'carrier' | 'forwarder';
type Lang = 'uz' | 'ru' | 'en';

export type LocalAnswer = { text: string; escalate?: boolean; suggestions?: string[] };

// Offline answers are written in Uzbek, Russian and English; other readers get them through the translator.
const pick = (language: AssistantLanguage): Lang => {
  const base = baseLanguage(language);
  return base === 'ru' || base === 'tj' ? 'ru' : base === 'en' ? 'en' : 'uz';
};

type City = { names: string[]; label: Record<Lang, string>; lat: number; lon: number };

const cities: City[] = [
  { names: ['toshkent', 'tashkent', 'ташкент', 'тошкент'], label: { uz: 'Toshkent', ru: 'Ташкент', en: 'Tashkent' }, lat: 41.311, lon: 69.28 },
  { names: ['samarqand', 'samarkand', 'самарканд', 'самарқанд'], label: { uz: 'Samarqand', ru: 'Самарканд', en: 'Samarkand' }, lat: 39.654, lon: 66.96 },
  { names: ['buxoro', 'bukhara', 'бухара', 'бухоро'], label: { uz: 'Buxoro', ru: 'Бухара', en: 'Bukhara' }, lat: 39.768, lon: 64.455 },
  { names: ['farg‘ona', "farg'ona", 'fargona', 'fergana', 'фергана', 'фарғона'], label: { uz: 'Farg‘ona', ru: 'Фергана', en: 'Fergana' }, lat: 40.386, lon: 71.786 },
  { names: ['andijon', 'andijan', 'андижан', 'андижон'], label: { uz: 'Andijon', ru: 'Андижан', en: 'Andijan' }, lat: 40.783, lon: 72.35 },
  { names: ['namangan', 'наманган'], label: { uz: 'Namangan', ru: 'Наманган', en: 'Namangan' }, lat: 40.998, lon: 71.672 },
  { names: ['nukus', 'нукус'], label: { uz: 'Nukus', ru: 'Нукус', en: 'Nukus' }, lat: 42.46, lon: 59.61 },
  { names: ['termiz', 'termez', 'термез', 'термиз'], label: { uz: 'Termiz', ru: 'Термез', en: 'Termez' }, lat: 37.224, lon: 67.278 },
  { names: ['qarshi', 'karshi', 'карши', 'қарши'], label: { uz: 'Qarshi', ru: 'Карши', en: 'Karshi' }, lat: 38.86, lon: 65.79 },
  { names: ['xiva', 'urganch', 'urgench', 'ургенч'], label: { uz: 'Urganch', ru: 'Ургенч', en: 'Urgench' }, lat: 41.55, lon: 60.63 },
  { names: ['almati', 'almaty', 'olmaota', 'алматы', 'алмата'], label: { uz: 'Almati', ru: 'Алматы', en: 'Almaty' }, lat: 43.239, lon: 76.89 },
  { names: ['ostona', 'astana', 'астана'], label: { uz: 'Ostona', ru: 'Астана', en: 'Astana' }, lat: 51.169, lon: 71.449 },
  { names: ['shimkent', 'chimkent', 'shymkent', 'шымкент', 'чимкент'], label: { uz: 'Chimkent', ru: 'Шымкент', en: 'Shymkent' }, lat: 42.317, lon: 69.59 },
  { names: ['bishkek', 'бишкек'], label: { uz: 'Bishkek', ru: 'Бишкек', en: 'Bishkek' }, lat: 42.875, lon: 74.57 },
  { names: ['o‘sh', "o'sh", 'osh ', 'ош '], label: { uz: 'O‘sh', ru: 'Ош', en: 'Osh' }, lat: 40.513, lon: 72.816 },
  { names: ['dushanbe', 'душанбе'], label: { uz: 'Dushanbe', ru: 'Душанбе', en: 'Dushanbe' }, lat: 38.56, lon: 68.787 },
  { names: ['xo‘jand', "xo'jand", 'khujand', 'худжанд'], label: { uz: 'Xo‘jand', ru: 'Худжанд', en: 'Khujand' }, lat: 40.283, lon: 69.62 },
  { names: ['ashxobod', 'ashgabat', 'ашхабад'], label: { uz: 'Ashxobod', ru: 'Ашхабад', en: 'Ashgabat' }, lat: 37.96, lon: 58.33 },
  { names: ['moskva', 'moscow', 'москва', 'москв'], label: { uz: 'Moskva', ru: 'Москва', en: 'Moscow' }, lat: 55.756, lon: 37.617 },
  { names: ['sankt-peterburg', 'peterburg', 'petersburg', 'петербург'], label: { uz: 'Sankt-Peterburg', ru: 'Санкт-Петербург', en: 'St Petersburg' }, lat: 59.939, lon: 30.316 },
  { names: ['yekaterinburg', 'ekaterinburg', 'екатеринбург'], label: { uz: 'Yekaterinburg', ru: 'Екатеринбург', en: 'Yekaterinburg' }, lat: 56.838, lon: 60.6 },
  { names: ['novosibirsk', 'новосибирск'], label: { uz: 'Novosibirsk', ru: 'Новосибирск', en: 'Novosibirsk' }, lat: 55.03, lon: 82.92 },
  { names: ['istanbul', 'istanbul', 'стамбул'], label: { uz: 'Istanbul', ru: 'Стамбул', en: 'Istanbul' }, lat: 41.008, lon: 28.978 },
  { names: ['urumchi', 'urumqi', 'урумчи'], label: { uz: 'Urumchi', ru: 'Урумчи', en: 'Urumqi' }, lat: 43.825, lon: 87.617 },
  { names: ['minsk', 'минск'], label: { uz: 'Minsk', ru: 'Минск', en: 'Minsk' }, lat: 53.9, lon: 27.567 },
];

function findCities(text: string) {
  const padded = ` ${text} `;
  return cities
    .map((city) => ({ city, index: Math.min(...city.names.map((name) => { const i = padded.indexOf(name); return i < 0 ? Infinity : i; })) }))
    .filter((item) => Number.isFinite(item.index))
    .sort((a, b) => a.index - b.index)
    .map((item) => item.city);
}

function roadKm(a: City, b: City) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  const straight = 2 * 6371 * Math.asin(Math.sqrt(h));
  return Math.round(straight * 1.25); // roads are ~25% longer than a straight line
}

function readTonnes(text: string) {
  const match = text.match(/(\d+(?:[.,]\d+)?)\s*(?:t\b|tn|tonna|тонн|т\b|ton)/);
  return match ? Number(match[1].replace(',', '.')) : undefined;
}

const fmt = (value: number) => Math.round(value).toLocaleString('ru-RU').replace(/ /g, ' ');

function estimate(text: string, lang: Lang): LocalAnswer | null {
  const found = findCities(text);
  if (found.length < 2) return null;
  const [from, to] = found;
  const km = roadKm(from, to);
  const days = Math.max(1, Math.ceil(km / 600));
  const tonnes = readTonnes(text);
  const partial = tonnes !== undefined && tonnes < 20;
  const rate = km > 1500 ? [0.95, 1.3] : km > 500 ? [1.1, 1.5] : [1.3, 1.9]; // USD per km for a full 20 t tent
  const share = partial ? Math.max(0.25, tonnes / 20) * 1.15 : 1; // partial loads cost a little more per tonne
  const low = Math.round((km * rate[0] * share) / 10) * 10;
  const high = Math.round((km * rate[1] * share) / 10) * 10;
  const route = `${from.label[lang]} → ${to.label[lang]}`;
  if (lang === 'ru') return {
    text: `${route}: примерно ${fmt(km)} км по дороге, ${days} дн. в пути.\nОриентировочная ставка ${partial ? `за ${tonnes} т (частичная загрузка)` : 'за полную фуру 20 т (тент)'}: $${fmt(low)} – $${fmt(high)}.\n\nЭто оценка, а не цена платформы: точную цену дают перевозчики в своих предложениях. Разместите груз, и предложения придут в «Запросы и предложения».`,
    suggestions: ['Как разместить груз?', 'Какие документы нужны?'],
  };
  if (lang === 'en') return {
    text: `${route}: about ${fmt(km)} km by road, ${days} day(s) on the way.\nIndicative rate ${partial ? `for ${tonnes} t (part load)` : 'for a full 20 t tent truck'}: $${fmt(low)} – $${fmt(high)}.\n\nThis is an estimate, not a platform price: carriers set the real price in their offers. Post the load and offers arrive under "Requests and offers".`,
    suggestions: ['How do I post a load?', 'Which documents do I need?'],
  };
  return {
    text: `${route}: yo‘l bo‘yicha taxminan ${fmt(km)} km, yo‘lda ${days} kun.\nTaxminiy narx ${partial ? `${tonnes} t uchun (qisman yuk)` : 'to‘liq 20 t tent fura uchun'}: $${fmt(low)} – $${fmt(high)}.\n\nBu taxmin, platforma narxi emas: aniq narxni tashuvchilar o‘z takliflarida beradi. Yukni joylang, takliflar «So‘rovlar va takliflar» bo‘limiga keladi.`,
    suggestions: ['Yuk qanday joylanadi?', 'Qanday hujjatlar kerak?'],
  };
}

type Intent = { keys: string[]; answer: Record<Lang, string>; suggestions?: Record<Lang, string[]>; escalate?: boolean };

const intents: Intent[] = [
  {
    keys: ['operator', 'odam bilan', 'jonli', 'оператор', 'человек', 'поддержк', 'support', 'human', 'qo‘ng‘iroq', 'звонок'],
    escalate: true,
    answer: {
      uz: 'Albatta, sizni operator bilan bog‘layman. Quyidagi tugma orqali qo‘ng‘iroq qiling.',
      ru: 'Конечно, соединю вас с оператором. Позвоните по кнопке ниже.',
      en: 'Sure, I will connect you to an operator. Use the button below to call.',
    },
  },
  {
    keys: ['qisman', 'qismini', 'yarim', 'ltl', 'sborn', 'сборн', 'частич', 'догруз', 'part load', 'partial', 'qolgan yuk', 'остаток'],
    answer: {
      uz: 'Qisman yuk (LTL): yuk egasi umumiy og‘irlikni ko‘rsatadi, har bir haydovchi o‘ziga sig‘adigan qismini (tonnada) bron qiladi. Ilova qolgan tonnani avtomatik hisoblaydi: masalan, 18 t dan 6 t olinsa, e’londa «12 t qoldi» chiqadi va boshqa haydovchilar qolganini olishi mumkin. Hamma qism olinganda e’lon yopiladi.',
      ru: 'Частичная загрузка (LTL): грузовладелец указывает общий вес, каждый водитель бронирует ту часть (в тоннах), которая помещается. Приложение само считает остаток: например, из 18 т забрали 6 т — в объявлении будет «осталось 12 т», и другие водители могут забрать остаток. Когда весь вес разобран, объявление закрывается.',
      en: 'Part loads (LTL): the shipper sets the total weight and each driver books the share (in tonnes) that fits. The app works out what is left: if 6 t of 18 t is taken, the listing shows "12 t left" and other drivers can take the rest. The listing closes when everything is taken.',
    },
  },
  {
    keys: ['narx', 'qancha', 'tarif', 'hisobla', 'стоимост', 'цена', 'сколько', 'тариф', 'price', 'cost', 'how much', 'rate'],
    answer: {
      uz: 'Narxni hisoblash uchun ikki shaharni yozing, masalan: «Toshkent Almati 18 t». Men masofa, yo‘l vaqti va taxminiy narxni chiqaraman. Aniq narxni tashuvchilar taklifda beradi.',
      ru: 'Чтобы оценить стоимость, напишите два города, например: «Ташкент Алматы 18 т». Я посчитаю расстояние, время в пути и ориентировочную цену. Точную цену дают перевозчики в предложениях.',
      en: 'To estimate a price, type two cities, for example "Tashkent Almaty 18 t". I will work out the distance, travel time and an indicative price. Carriers set the exact price in their offers.',
    },
    suggestions: { uz: ['Toshkent Almati 18 t', 'Samarqand Moskva 20 t'], ru: ['Ташкент Алматы 18 т', 'Самарканд Москва 20 т'], en: ['Tashkent Almaty 18 t', 'Samarkand Moscow 20 t'] },
  },
  {
    keys: ['joyla', 'e’lon', "e'lon", 'elon', 'yangi yuk', 'yuk ber', 'размест', 'объявлен', 'новый груз', 'post a load', 'post load', 'create load'],
    answer: {
      uz: 'Yuk joylash 4 qadam:\n1) «Yangi yuk» → qayerdan va qayerga (manzil qidiruvi, xarita yoki joriy joylashuv), yuklash sanasi.\n2) Yuk turi, og‘irligi, hajmi, qadoq, ADR.\n3) Kuzov turi (tent, refrijerator…), FTL yoki qisman yuk, mashinalar soni.\n4) Narx yoki «Narx kelishiladi», to‘lov usuli.\nE’lon chiqqach, takliflar «So‘rovlar va takliflar»da ko‘rinadi.',
      ru: 'Размещение груза — 4 шага:\n1) «Новый груз» → откуда и куда (поиск адреса, карта или текущее местоположение), дата загрузки.\n2) Тип груза, вес, объём, упаковка, ADR.\n3) Тип кузова (тент, рефрижератор…), FTL или частичная загрузка, количество машин.\n4) Цена или «Договорная», способ оплаты.\nПредложения появятся в «Запросы и предложения».',
      en: 'Posting a load takes 4 steps:\n1) "New load" → from and to (address search, map, or current location), pickup date.\n2) Cargo type, weight, volume, packaging, ADR.\n3) Body type (tent, reefer…), FTL or part load, number of trucks.\n4) Price or "Negotiable", payment method.\nOffers then appear under "Requests and offers".',
    },
  },
  {
    keys: ['yuk top', 'yuk qidir', 'yuk ol', 'bron', 'reys', 'найти груз', 'поиск груз', 'бронь', 'рейс', 'find load', 'book', 'booking'],
    answer: {
      uz: 'Haydovchi uchun: «Yuklar» bo‘limida ro‘yxat yoki xarita ko‘rinishida yuklarni qidiring. Yukni ochib «Bron so‘rash» yoki o‘z narxingizni taklif qiling. Qisman yuk bo‘lsa, nechta tonna olishingizni kiriting. Yuk egasi qabul qilsa, reys «Reyslar»da paydo bo‘ladi.',
      ru: 'Для водителя: в разделе «Грузы» ищите списком или на карте. Откройте груз и нажмите «Забронировать» или предложите свою цену. Для частичной загрузки укажите, сколько тонн берёте. Когда грузовладелец примет, рейс появится в «Рейсах».',
      en: 'For drivers: browse loads under "Loads" as a list or on the map. Open a load and tap "Request booking" or offer your own price. For part loads, enter how many tonnes you take. Once the shipper accepts, the trip shows up under "Trips".',
    },
  },
  {
    keys: ['hujjat', 'cmr', 'tir', 'invoys', 'invoice', 'e-pod', 'epod', 'документ', 'накладн', 'document', 'paperwork'],
    answer: {
      uz: 'Xalqaro avtoyuk uchun odatda kerak: CMR yuk xati, invoys va upakovka varaqasi, TIR karneti (TIR yo‘nalishlarida), sertifikatlar (fitosanitariya, veterinariya, muvofiqlik – yuk turiga qarab), ADR guvohnomasi (xavfli yuk). Yetkazilgach, e-POD (elektron topshirish dalolatnomasi) rasm va imzo bilan yuklanadi. Aniq ro‘yxat yo‘nalish va yukka bog‘liq – shubhali holatda brokerdan so‘rang.',
      ru: 'Для международной автоперевозки обычно нужны: CMR, инвойс и упаковочный лист, книжка МДП/TIR (на маршрутах TIR), сертификаты (фитосанитарный, ветеринарный, соответствия — по типу груза), свидетельство ADR (опасный груз). После доставки загружается e-POD с фото и подписью. Точный список зависит от маршрута и груза — уточните у брокера.',
      en: 'International road freight usually needs: a CMR note, invoice and packing list, a TIR carnet (on TIR routes), certificates (phytosanitary, veterinary, conformity, depending on cargo), and an ADR certificate for dangerous goods. After delivery an e-POD with photo and signature is uploaded. The exact list depends on route and cargo, so check with a broker when unsure.',
    },
  },
  {
    keys: ['bojxona', 'tamojnya', 'таможн', 'customs', 'chegara', 'граница', 'border'],
    answer: {
      uz: 'Bojxona: yukni jo‘natishdan oldin deklaratsiya va hujjatlar (CMR, invoys, sertifikatlar) tayyor bo‘lishi kerak. Chegarada kutish vaqti yo‘nalishga qarab bir necha soatdan bir necha kungacha. Boj to‘lovlari va kodlar (TN VED) bo‘yicha aniq javobni bojxona brokeri beradi – kerak bo‘lsa operatorga ulayman.',
      ru: 'Таможня: до отправки должны быть готовы декларация и документы (CMR, инвойс, сертификаты). Ожидание на границе — от нескольких часов до нескольких дней в зависимости от направления. Точный ответ по пошлинам и кодам ТН ВЭД даёт таможенный брокер — могу соединить с оператором.',
      en: 'Customs: the declaration and documents (CMR, invoice, certificates) must be ready before dispatch. Border waits range from hours to days depending on the crossing. A customs broker gives exact answers on duties and HS codes; I can connect you to an operator.',
    },
  },
  {
    keys: ['adr', 'xavfli', 'опасн', 'dangerous', 'hazard'],
    answer: {
      uz: 'Xavfli yuk (ADR): e’londa «Xavfli yuk» belgisini yoqing va ADR sinfini (1–9) kiriting. Haydovchida ADR guvohnomasi, mashinada ogohlantiruvchi belgilar va o‘t o‘chirgich bo‘lishi shart.',
      ru: 'Опасный груз (ADR): включите «Опасный груз» в объявлении и укажите класс ADR (1–9). У водителя должно быть свидетельство ADR, на машине — знаки и огнетушитель.',
      en: 'Dangerous goods (ADR): switch on "Dangerous cargo" in the listing and enter the ADR class (1–9). The driver needs an ADR certificate, and the truck needs placards and an extinguisher.',
    },
  },
  {
    keys: ['to‘lov', "to'lov", 'tolov', 'eskrou', 'escrow', 'pul', 'naqd', 'оплат', 'платеж', 'деньг', 'эскроу', 'payment', 'pay', 'cash'],
    answer: {
      uz: 'To‘lov usullari: eskrou (pul platformada saqlanadi va yetkazilgach o‘tkaziladi), bank o‘tkazmasi yoki naqd. Loyiha hujjatiga ko‘ra eskrou yetkazishdan keyin 24 soatlik tasdiqlash oynasidan so‘ng to‘lanadi, nizo bo‘lsa to‘lov ko‘rib chiqilguncha muzlatiladi, naqd to‘lov bir reysga 2 000 $ gacha cheklanadi. Diqqat: bu ilova hozircha demo, haqiqiy pul o‘tkazmalari ulanmagan.',
      ru: 'Способы оплаты: эскроу (деньги хранятся на платформе и переводятся после доставки), банковский перевод или наличные. По проектной документации эскроу выплачивается после 24-часового окна подтверждения, при споре выплата замораживается до проверки, наличные ограничены 2 000 $ за рейс. Внимание: приложение пока демо, реальные платежи не подключены.',
      en: 'Payment methods: escrow (money is held by the platform and released after delivery), bank transfer, or cash. The product spec describes a 24-hour confirmation window before escrow payout, freezing payment during disputes, and a USD 2,000 cash limit per trip. Note: this app is a demo for now and real payments are not connected.',
    },
  },
  {
    keys: ['qayerda', 'kuzat', 'gps', 'tracking', 'track', 'где груз', 'отслеж', 'трек', 'where is'],
    answer: {
      uz: 'Kuzatuv: reys qabul qilingach, yuk egasi xaritada marshrut va holatni ko‘radi. Jonli GPS kuzatuv uchun server ulanishi kerak – hozircha ilova demo rejimda, shuning uchun aniq joylashuvni haydovchidan so‘rang.',
      ru: 'Отслеживание: после принятия рейса грузовладелец видит маршрут и статус на карте. Для живого GPS нужно подключение к серверу — сейчас приложение в демо-режиме, точное местоположение уточните у водителя.',
      en: 'Tracking: once a trip is accepted the shipper sees the route and status on the map. Live GPS needs a server connection; the app is in demo mode, so ask the driver for the exact location.',
    },
  },
  {
    keys: ['tekshiruv', 'tasdiq', 'verifik', 'верифик', 'проверк', 'verification', 'verify'],
    answer: {
      uz: 'Profil tekshiruvi: profilda ism, telefon, kompaniya (STIR) va hujjatlarni to‘ldiring. Tekshiruv tugagach barcha imkoniyatlar ochiladi. Hozircha bu jarayon demo – hujjatlarni operator tasdiqlaydi.',
      ru: 'Проверка профиля: заполните имя, телефон, компанию (ИНН) и документы. После проверки откроются все функции. Сейчас процесс демонстрационный — документы подтверждает оператор.',
      en: 'Profile verification: fill in your name, phone, company (TIN) and documents. All features open once it is approved. For now the process is a demo and an operator approves documents.',
    },
  },
  {
    keys: ['kuzov', 'tent', 'refrij', 'fura', 'mashina tur', 'кузов', 'рефриж', 'фура', 'тент', 'truck type', 'reefer', 'trailer'],
    answer: {
      uz: 'Kuzov turlari: tent (umumiy yuk, 82–92 m³, 20–22 t), refrijerator (harorat nazorati, meva-sabzavot, dori), izoterm, bortli platforma (qurilish mollari), konteyner tashuvchi, samosval, sisterna (suyuqlik), avtovoz. Yuk turiga mos kuzovni e’londa tanlang.',
      ru: 'Типы кузова: тент (общий груз, 82–92 м³, 20–22 т), рефрижератор (температурный режим: овощи, фрукты, лекарства), изотерм, бортовая платформа (стройматериалы), контейнеровоз, самосвал, цистерна (жидкости), автовоз.',
      en: 'Body types: tent (general cargo, 82–92 m³, 20–22 t), reefer (temperature control: produce, pharma), isotherm, flatbed (building materials), container carrier, dump truck, tanker (liquids), car carrier.',
    },
  },
  {
    keys: ['rahmat', 'raxmat', 'спасибо', 'thanks', 'thank you'],
    answer: { uz: 'Arzimaydi! Yana savol bo‘lsa yozing.', ru: 'Пожалуйста! Пишите, если будут вопросы.', en: 'You are welcome! Ask any time.' },
  },
  {
    keys: ['salom', 'assalom', 'привет', 'здравств', 'hello', 'hi ', 'hey'],
    answer: {
      uz: 'Assalomu alaykum! Men KoveX yordamchisiman. Yuk joylash, narxni hisoblash, hujjatlar, bojxona yoki to‘lov haqida so‘rang.',
      ru: 'Здравствуйте! Я помощник KoveX. Спросите о размещении груза, расчёте цены, документах, таможне или оплате.',
      en: 'Hello! I am the KoveX assistant. Ask about posting loads, price estimates, documents, customs, or payments.',
    },
  },
];

// Role-specific answers are checked before the shared ones, so for example
// "documents" means a driver's papers for a driver and company papers for a carrier.
const roleIntents: Record<AssistantRole, Intent[]> = {
  driver: [
    {
      keys: ['hujjat', 'документ', 'document', 'paperwork'],
      answer: {
        uz: 'Haydovchi yonida bo‘lishi kerak: pasport, haydovchilik guvohnomasi (C/CE), xalqaro haydovchilik guvohnomasi, avtomobil va tirkama texpasporti, sug‘urta (OSAGO, xorijda Green Card), ADR guvohnomasi (xavfli yukda), CMR yuk xati, TIR karneti (TIR yo‘nalishida). Hammasini rasmga olib Profil → Hujjatlarim bo‘limida saqlang: muddati tugashi oldidan ilova ogohlantiradi.',
        ru: 'У водителя должны быть: паспорт, водительское удостоверение (C/CE), международное удостоверение, техпаспорта тягача и прицепа, страховка (ОСАГО, за рубежом Green Card), свидетельство ADR (для опасных грузов), CMR, книжка МДП/TIR (на маршрутах TIR). Сфотографируйте всё и сохраните в Профиль → Мои документы — приложение предупредит об окончании срока.',
        en: 'A driver should carry: passport, driving licence (C/CE), international driving permit, truck and trailer registration, insurance (MTPL, Green Card abroad), ADR certificate (dangerous goods), CMR note, and a TIR carnet on TIR routes. Photograph them all and keep them under Profile → My documents; the app warns before they expire.',
      },
    },
    {
      keys: ['dam olish', 'uxla', 'taxograf', 'rul vaqti', 'отдых', 'тахограф', 'режим труда', 'rest', 'tachograph', 'driving time'],
      answer: {
        uz: 'Xalqaro reyslarda (AETR qoidasi) umumiy tartib: kuniga ko‘pi bilan 9 soat rulda (haftasiga 2 marta 10 soatgacha), har 4,5 soatdan keyin 45 daqiqa tanaffus, kunlik dam olish kamida 11 soat. Taxograf yozuvlarini saqlang — chegarada tekshiriladi. Aniq talablar mamlakatga qarab farq qilishi mumkin.',
        ru: 'В международных рейсах (правила ЕСТР/AETR) общий порядок: не более 9 часов за рулём в сутки (до 10 часов дважды в неделю), перерыв 45 минут после 4,5 часа, ежедневный отдых не менее 11 часов. Сохраняйте записи тахографа — их проверяют на границе. Требования могут отличаться по странам.',
        en: 'On international trips (AETR rules) the usual limits are: at most 9 hours of driving a day (10 hours twice a week), a 45-minute break after 4.5 hours, and at least 11 hours of daily rest. Keep tachograph records; they are checked at borders. Exact rules can differ by country.',
      },
    },
    {
      keys: ['xarajat', 'yoqilg', 'solyarka', 'расход', 'топлив', 'солярк', 'expense', 'fuel'],
      answer: {
        uz: 'Bosh sahifadagi «Safar xarajatlari» bo‘limida har bir reys uchun yoqilg‘i, yo‘l to‘lovi, bojxona, ovqat va boshqa sarflarni valyutasi bilan yozib boring. Ilova jami xarajatni va reys narxidan qolgan foydani hisoblaydi.',
        ru: 'В разделе «Расходы в рейсе» на главной записывайте по каждому рейсу топливо, дорожные сборы, таможню, питание и прочее в нужной валюте. Приложение посчитает общие расходы и остаток от стоимости рейса.',
        en: 'Use "Trip expenses" on the home screen to log fuel, tolls, customs, food and other costs per trip in any currency. The app totals them and shows what is left of the trip price.',
      },
    },
  ],
  shipper: [
    {
      keys: ['hujjat', 'документ', 'document', 'paperwork'],
      answer: {
        uz: 'Yuk egasi tayyorlaydi: invoys (hisob-faktura), upakovka varaqasi, eksport/import shartnomasi, yuk sertifikatlari (fitosanitariya, veterinariya, muvofiqlik), bojxona deklaratsiyasi va CMR ma’lumotlari. Namunalarni Profil → Hujjatlarim bo‘limida saqlab qo‘ying.',
        ru: 'Грузовладелец готовит: инвойс, упаковочный лист, внешнеторговый контракт, сертификаты на груз (фитосанитарный, ветеринарный, соответствия), таможенную декларацию и данные для CMR. Храните образцы в Профиль → Мои документы.',
        en: 'The shipper prepares: commercial invoice, packing list, sales contract, cargo certificates (phytosanitary, veterinary, conformity), the customs declaration and CMR details. Keep templates under Profile → My documents.',
      },
    },
    {
      keys: ['tashuvchini', 'tashuvchi tanla', 'haydovchini tanla', 'kimni tanla', 'выбрать перевоз', 'выбрать водител', 'choose carrier', 'choose a carrier', 'pick a carrier'],
      answer: {
        uz: 'Yukingizga bron so‘rovlari va narx takliflari «So‘rovlar va takliflar»ga keladi. Har birida haydovchi, narx va olmoqchi bo‘lgan tonnasi ko‘rinadi. Qisman yukda bir nechta haydovchini qabul qilishingiz mumkin — ilova qolgan tonnani hisoblaydi va sig‘maydigan so‘rovni qabul qildirmaydi. Profili to‘liq va hujjatlari yuklangan tashuvchilarni tanlang.',
        ru: 'Запросы на бронь и ценовые предложения приходят в «Запросы и предложения»: видно водителя, цену и сколько тонн он берёт. При частичной загрузке можно принять нескольких — приложение считает остаток и не даст принять то, что не помещается. Выбирайте перевозчиков с заполненным профилем и документами.',
        en: 'Booking requests and price offers arrive under "Requests and offers", each showing the driver, price and tonnes. For part loads you can accept several; the app tracks what is left and blocks anything that no longer fits. Prefer carriers with complete profiles and uploaded documents.',
      },
    },
    {
      keys: ['sug‘urta', "sug'urta", 'sugurta', 'страхов', 'insurance', 'insure'],
      answer: {
        uz: 'Yukni sug‘urtalash tavsiya etiladi: CMR bo‘yicha tashuvchining javobgarligi har kg uchun 8,33 SDR bilan cheklangan, qimmat yukda bu zararni qoplamaydi. Yuk qiymatiga sug‘urta (cargo insurance) sug‘urta kompaniyasidan alohida rasmiylashtiriladi.',
        ru: 'Груз лучше страховать: по CMR ответственность перевозчика ограничена 8,33 SDR за кг, для дорогого груза этого мало. Страховку груза на его стоимость оформляют отдельно в страховой компании.',
        en: 'Insuring the cargo is recommended: under CMR the carrier’s liability is capped at 8.33 SDR per kg, which does not cover valuable goods. Cargo insurance for the full value is bought separately from an insurer.',
      },
    },
  ],
  carrier: [
    {
      keys: ['hujjat', 'документ', 'document', 'paperwork'],
      answer: {
        uz: 'Tashuvchi kompaniya uchun: ro‘yxatdan o‘tish guvohnomasi, STIR, tashish litsenziyasi, xalqaro ruxsatnomalar, har bir mashina va tirkama texpasporti, sug‘urta, haydovchilar guvohnomalari va ADR. Profil → Hujjatlarim bo‘limida saqlang — muddati tugayotganlari ogohlantiriladi.',
        ru: 'Для перевозчика: свидетельство о регистрации, ИНН, лицензия на перевозки, международные разрешения, техпаспорта тягачей и прицепов, страховки, удостоверения и ADR водителей. Храните в Профиль → Мои документы — истекающие будут подсвечены.',
        en: 'For a carrier: company registration, tax ID, transport licence, international permits, registration of every truck and trailer, insurance, and drivers’ licences and ADR. Keep them under Profile → My documents; expiring ones are flagged.',
      },
    },
    {
      keys: ['haydovchi qo‘sh', "haydovchi qo'sh", 'haydovchilar', 'park', 'автопарк', 'добавить водител', 'водител', 'fleet', 'add driver', 'drivers'],
      answer: {
        uz: '«Haydovchilar» bo‘limida haydovchi qo‘shing: ism, telefon, mashina rusumi, davlat raqami, yuk ko‘tarish quvvati va kuzov turi. Shu ro‘yxatdan yuklarga mos mashinani tanlaysiz.',
        ru: 'В разделе «Водители» добавьте водителя: имя, телефон, марку машины, госномер, грузоподъёмность и тип кузова. Из этого списка подбирайте машину под груз.',
        en: 'Add drivers under "Drivers": name, phone, truck make, plate number, payload and body type. Use that list to match a truck to each load.',
      },
    },
    {
      keys: ['litsenziya', 'ruxsatnoma', 'лиценз', 'разрешени', 'licence', 'license', 'permit'],
      answer: {
        uz: 'Xalqaro tashish uchun odatda kerak: transport faoliyati litsenziyasi, xalqaro yuk tashish ruxsatnomalari (davlatlararo kvotalar asosida), TIR uchun IRU/milliy assotsiatsiya ruxsati, ADR uchun mashina sertifikati. Aniq ro‘yxat mamlakat va yo‘nalishga bog‘liq — milliy transport assotsiatsiyasidan tasdiqlang.',
        ru: 'Для международных перевозок обычно нужны: лицензия на транспортную деятельность, разрешения на международные перевозки (по межгосударственным квотам), допуск к TIR через национальную ассоциацию, ADR-свидетельство на машину. Точный список зависит от страны и маршрута — уточните в национальной ассоциации перевозчиков.',
        en: 'International haulage usually needs: a transport operator licence, international road permits (bilateral quotas), TIR approval via the national association, and an ADR vehicle certificate. The exact list depends on country and route; confirm with the national carriers’ association.',
      },
    },
  ],
  forwarder: [
    {
      keys: ['ro‘yxat', "ro'yxat", 'shortlist', 'saralan', 'список', 'отобран', 'watchlist', 'broker list'],
      answer: {
        uz: '«Yuklarni moslash» bo‘limida mos yuklarni «Broker ro‘yxatiga qo‘shish» tugmasi bilan saralang. Bosh sahifada ro‘yxatdagi yuklar soni ko‘rinadi. Mijozga yuborish va chat uchun server ulanishi kerak — hozircha ro‘yxat shu qurilmada.',
        ru: 'В разделе «Подбор грузов» отбирайте подходящие грузы кнопкой «Добавить в список брокера». На главной видно, сколько грузов в списке. Отправка клиенту и чат появятся после подключения сервера — пока список хранится на устройстве.',
        en: 'In "Match loads", shortlist suitable loads with "Add to broker list"; the home screen shows the count. Sending to clients and chat arrive once the server is connected; for now the list lives on this device.',
      },
    },
    {
      keys: ['marja', 'foyda', 'komissiya', 'маржа', 'комисси', 'прибыл', 'margin', 'commission'],
      answer: {
        uz: 'Marja = mijoz narxi − tashuvchi narxi − sizning xarajatlaringiz (aloqa, bank, sug‘urta, kechikish riski). Narxni belgilashda yo‘nalish masofasini (chatda «Toshkent Almati 18 t» deb yozing), bo‘sh qaytish ehtimolini va to‘lov muddatini hisobga oling. Aniq foiz bozor va mijozga bog‘liq.',
        ru: 'Маржа = ставка клиента − ставка перевозчика − ваши расходы (связь, банк, страховка, риск задержки). Учитывайте расстояние (напишите в чат «Ташкент Алматы 18 т»), вероятность порожнего обратного рейса и срок оплаты. Конкретный процент зависит от рынка и клиента.',
        en: 'Margin = client rate − carrier rate − your costs (communication, bank, insurance, delay risk). Factor in distance (type "Tashkent Almaty 18 t" here), the chance of an empty return and payment terms. The right percentage depends on the market and client.',
      },
    },
    {
      keys: ['javobgar', 'ответствен', 'liability', 'responsib'],
      answer: {
        uz: 'Ekspeditor mijoz bilan ekspeditorlik shartnomasi bo‘yicha javob beradi; tashuvchining yuk uchun javobgarligi CMR bo‘yicha har kg uchun 8,33 SDR bilan cheklangan. Shartnomada kim tashuvchi (contracting carrier) ekanini, muddatlar va jarimalarni aniq yozing. Huquqiy savollarni yuristga tasdiqlating.',
        ru: 'Экспедитор отвечает перед клиентом по договору экспедирования; ответственность перевозчика за груз по CMR ограничена 8,33 SDR за кг. В договоре чётко укажите, кто является перевозчиком, сроки и штрафы. Юридические вопросы согласуйте с юристом.',
        en: 'A forwarder answers to the client under the forwarding agreement; the carrier’s liability for cargo under CMR is capped at 8.33 SDR per kg. State clearly in the contract who the contracting carrier is, plus deadlines and penalties. Have a lawyer confirm legal points.',
      },
    },
  ],
};

const quick: Record<AssistantRole, Record<Lang, string[]>> = {
  driver: {
    uz: ['Toshkent Almati 18 t', 'Qisman yuk', 'Haydovchiga qanday hujjatlar kerak?', 'Dam olish qoidalari', 'Safar xarajatlari', 'Operator'],
    ru: ['Ташкент Алматы 18 т', 'Частичная загрузка', 'Какие документы нужны водителю?', 'Режим отдыха', 'Расходы в рейсе', 'Оператор'],
    en: ['Tashkent Almaty 18 t', 'Part loads', 'Which documents does a driver need?', 'Rest rules', 'Trip expenses', 'Operator'],
  },
  shipper: {
    uz: ['Yuk qanday joylanadi?', 'Toshkent Moskva 20 t', 'Tashuvchini qanday tanlayman?', 'Qanday hujjatlar kerak?', 'Yukni sug‘urtalash', 'Operator'],
    ru: ['Как разместить груз?', 'Ташкент Москва 20 т', 'Как выбрать перевозчика?', 'Какие документы нужны?', 'Страхование груза', 'Оператор'],
    en: ['How do I post a load?', 'Tashkent Moscow 20 t', 'How do I choose a carrier?', 'Which documents do I need?', 'Cargo insurance', 'Operator'],
  },
  carrier: {
    uz: ['Haydovchi qo‘shish', 'Qanday litsenziya kerak?', 'Kompaniya hujjatlari', 'Qisman yuklarni birlashtirish', 'To‘lov qanday ishlaydi?', 'Operator'],
    ru: ['Добавить водителя', 'Какая лицензия нужна?', 'Документы компании', 'Частичная загрузка', 'Как работает оплата?', 'Оператор'],
    en: ['Add a driver', 'Which licence do I need?', 'Company documents', 'Part loads', 'How does payment work?', 'Operator'],
  },
  forwarder: {
    uz: ['Broker ro‘yxati', 'Marja qanday hisoblanadi?', 'Ekspeditor javobgarligi', 'Qisman yuklarni birlashtirish', 'Toshkent Almati 18 t', 'Operator'],
    ru: ['Список брокера', 'Как считать маржу?', 'Ответственность экспедитора', 'Частичная загрузка', 'Ташкент Алматы 18 т', 'Оператор'],
    en: ['Broker list', 'How do I work out margin?', 'Forwarder liability', 'Part loads', 'Tashkent Almaty 18 t', 'Operator'],
  },
};

export function quickQuestions(language: AssistantLanguage, role: AssistantRole = 'shipper'): string[] {
  return quick[role][pick(language)];
}

export function localAnswer(message: string, language: AssistantLanguage, role: AssistantRole = 'shipper'): LocalAnswer {
  const lang = pick(language);
  const text = ` ${message.toLocaleLowerCase()} `;
  const priced = estimate(text, lang);
  if (priced) return priced;
  for (const intent of [...roleIntents[role], ...intents]) {
    if (intent.keys.some((key) => text.includes(key))) {
      return { text: intent.answer[lang], escalate: intent.escalate, suggestions: intent.suggestions?.[lang] };
    }
  }
  const fallback: Record<Lang, string> = {
    uz: 'Bu savolga aniq javob bera olmadim. Quyidagi mavzulardan birini tanlang yoki operator bilan bog‘laning.',
    ru: 'Не смог точно ответить на этот вопрос. Выберите тему ниже или свяжитесь с оператором.',
    en: 'I could not answer that precisely. Pick a topic below or contact an operator.',
  };
  return { text: fallback[lang], escalate: true, suggestions: quickQuestions(language, role).slice(0, 4) };
}
