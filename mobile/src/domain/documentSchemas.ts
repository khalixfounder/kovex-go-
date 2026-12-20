// What each document holds, in the formats used in Uzbekistan and on
// international routes. Fields are checked as the user types; the photos are
// kept as the copy to show a shipper or an inspector.

export type Lang = 'uz' | 'ru' | 'en';
export type Text3 = Record<Lang, string>;
const T = (uz: string, ru: string, en: string): Text3 => ({ uz, ru, en });

export type FieldKind = 'text' | 'date' | 'chips';

export type DocField = {
  key: string;
  label: Text3;
  kind: FieldKind;
  placeholder?: string;
  /** Upper-case and strip what the format never contains. */
  normalize?: (value: string) => string;
  /** Returns true when the value fits the format. */
  valid?: (value: string) => boolean;
  hint?: Text3;
  required?: boolean;
  keyboard?: 'default' | 'number-pad';
  options?: string[];
  /** Shown on the document card in the list. */
  summary?: boolean;
};

const upper = (v: string) => v.toUpperCase().replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trimStart();
const digits = (v: string) => v.replace(/\D/g, '');
const compact = (v: string) => v.replace(/\s/g, '');

/** Passport / ID card / driving licence: two Latin letters and seven digits, e.g. AA 1234567. */
const series2x7 = (v: string) => /^[A-Z]{2}\d{7}$/.test(compact(v));
/** Uzbek registration plate: 01 A 123 BC (person) or 01 123 ABC (company); trailers 01 1234 AB. */
export const validPlate = (v: string) => {
  const p = compact(v);
  return /^\d{2}[A-Z]\d{3}[A-Z]{2}$/.test(p) || /^\d{2}\d{3}[A-Z]{3}$/.test(p) || /^\d{2}\d{4}[A-Z]{2}$/.test(p);
};
export const formatPlate = (v: string) => {
  const p = compact(upper(v));
  let m = p.match(/^(\d{2})([A-Z])(\d{3})([A-Z]{2})$/);
  if (m) return `${m[1]} ${m[2]} ${m[3]} ${m[4]}`;
  m = p.match(/^(\d{2})(\d{3})([A-Z]{3})$/);
  if (m) return `${m[1]} ${m[2]} ${m[3]}`;
  m = p.match(/^(\d{2})(\d{4})([A-Z]{2})$/);
  if (m) return `${m[1]} ${m[2]} ${m[3]}`;
  return upper(v);
};
/** VIN: 17 characters, never I, O or Q. */
const validVin = (v: string) => /^[A-HJ-NPR-Z0-9]{17}$/.test(compact(v));
const validYear = (v: string) => /^\d{4}$/.test(v) && Number(v) >= 1960 && Number(v) <= new Date().getFullYear() + 1;
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(`${v}T00:00:00`).getTime());

const seriesField = (label: Text3, placeholder = 'AA 1234567'): DocField => ({
  key: 'series', label, kind: 'text', placeholder, normalize: upper, valid: series2x7, required: true, summary: true,
  hint: T('2 ta lotin harfi va 7 ta raqam', '2 латинские буквы и 7 цифр', '2 Latin letters and 7 digits'),
});
const expiryField = (required = true): DocField => ({ key: 'expiresOn', label: T('Amal qilish muddati', 'Действует до', 'Valid until'), kind: 'date', required, summary: true });
const issuedField: DocField = { key: 'issuedOn', label: T('Berilgan sana', 'Дата выдачи', 'Date of issue'), kind: 'date' };
const plateField = (label: Text3): DocField => ({
  key: 'plate', label, kind: 'text', placeholder: '01 A 123 BC', normalize: formatPlate, valid: validPlate, required: true, summary: true,
  hint: T('Masalan: 01 A 123 BC yoki 01 123 ABC', 'Например: 01 A 123 BC или 01 123 ABC', 'e.g. 01 A 123 BC or 01 123 ABC'),
});
const techPassportFields = (plateLabel: Text3): DocField[] => [
  {
    key: 'series', label: T('Texpasport seriyasi va raqami', 'Серия и номер техпаспорта', 'Registration certificate no.'), kind: 'text',
    placeholder: 'AAF 1234567', normalize: upper, required: true,
    valid: (v) => /^[A-Z]{2,3}\d{6,7}$/.test(compact(v)),
    hint: T('Seriya (2–3 harf) va raqam', 'Серия (2–3 буквы) и номер', 'Series (2–3 letters) and number'),
  },
  plateField(plateLabel),
  { key: 'make', label: T('Marka va model', 'Марка и модель', 'Make and model'), kind: 'text', placeholder: 'MAN TGX 18.440', summary: true },
  { key: 'year', label: T('Ishlab chiqarilgan yili', 'Год выпуска', 'Year'), kind: 'text', placeholder: '2019', normalize: digits, valid: validYear, keyboard: 'number-pad' },
  { key: 'vin', label: T('VIN (kuzov raqami)', 'VIN', 'VIN'), kind: 'text', placeholder: 'WMA06XZZ9KM000000', normalize: (v) => compact(upper(v)), valid: validVin, hint: T('17 ta belgi', '17 символов', '17 characters') },
];

export type DocumentKind = {
  type: string;
  icon: string;
  title: Text3;
  group: 'person' | 'vehicle' | 'cargo' | 'company';
  fields: DocField[];
};

const passport: DocumentKind = {
  type: 'passport', icon: 'card-account-details-outline', group: 'person',
  title: T('Pasport / ID karta', 'Паспорт / ID-карта', 'Passport / ID card'),
  fields: [
    seriesField(T('Seriya va raqam', 'Серия и номер', 'Series and number')),
    { key: 'pinfl', label: T('JShShIR', 'ПИНФЛ', 'PINFL'), kind: 'text', placeholder: '14 ta raqam', normalize: digits, valid: (v) => /^\d{14}$/.test(v), required: true, keyboard: 'number-pad', hint: T('Shaxsiy identifikatsiya raqami, 14 ta raqam', 'Персональный номер, 14 цифр', 'Personal ID number, 14 digits') },
    { key: 'birthDate', label: T('Tug‘ilgan sana', 'Дата рождения', 'Date of birth'), kind: 'date', required: true },
    expiryField(),
  ],
};
const insurance: DocumentKind = {
  type: 'insurance', icon: 'shield-car', group: 'vehicle',
  title: T('OSAGO sug‘urta polisi', 'Полис ОСАГО', 'Motor insurance (OSAGO)'),
  fields: [
    { key: 'series', label: T('Polis seriyasi va raqami', 'Серия и номер полиса', 'Policy no.'), kind: 'text', placeholder: 'EAAA 1234567', normalize: upper, valid: (v) => /^[A-Z]{2,4}\d{6,8}$/.test(compact(v)), required: true, summary: true },
    { key: 'insurer', label: T('Sug‘urta kompaniyasi', 'Страховая компания', 'Insurer'), kind: 'text', required: true },
    { key: 'plate', label: T('Davlat raqami', 'Госномер', 'Plate'), kind: 'text', placeholder: '01 A 123 BC', normalize: formatPlate, valid: validPlate, required: true },
    expiryField(),
  ],
};
const greenCard: DocumentKind = {
  type: 'green-card', icon: 'card-bulleted-outline', group: 'vehicle',
  title: T('Green Card (xalqaro sug‘urta)', 'Зелёная карта', 'Green Card'),
  fields: [
    { key: 'series', label: T('Karta raqami', 'Номер карты', 'Card no.'), kind: 'text', normalize: upper, required: true, summary: true },
    { key: 'countries', label: T('Amal qiladigan davlatlar', 'Страны действия', 'Countries'), kind: 'chips', options: ['KZ', 'RU', 'KG', 'TJ', 'TM', 'TR', 'BY', 'EU'] },
    expiryField(),
  ],
};
const companyCert: DocumentKind = {
  type: 'company', icon: 'domain', group: 'company',
  title: T('Davlat ro‘yxatidan o‘tganlik guvohnomasi', 'Свидетельство о госрегистрации', 'Company registration'),
  fields: [
    { key: 'name', label: T('Korxona nomi', 'Название организации', 'Company name'), kind: 'text', required: true, summary: true },
    { key: 'series', label: T('Guvohnoma raqami', 'Номер свидетельства', 'Certificate no.'), kind: 'text', normalize: upper, required: true },
    issuedField,
  ],
};
const tinCert: DocumentKind = {
  type: 'tin', icon: 'file-certificate-outline', group: 'company',
  title: T('STIR (INN)', 'ИНН', 'Tax ID (TIN)'),
  fields: [
    { key: 'series', label: T('STIR', 'ИНН', 'TIN'), kind: 'text', placeholder: '9 ta raqam', normalize: digits, valid: (v) => /^\d{9}$/.test(v), required: true, keyboard: 'number-pad', summary: true, hint: T('O‘zbekistonda STIR 9 ta raqamdan iborat', 'ИНН в Узбекистане — 9 цифр', 'An Uzbek TIN has 9 digits') },
  ],
};
const licenceDoc = (title: Text3): DocumentKind => ({
  type: 'license', icon: 'license', group: 'company', title,
  fields: [
    { key: 'series', label: T('Litsenziya raqami', 'Номер лицензии', 'Licence no.'), kind: 'text', normalize: upper, required: true, summary: true },
    issuedField,
    expiryField(false),
  ],
});
const contract: DocumentKind = {
  type: 'contract', icon: 'file-sign', group: 'company', title: T('Shartnoma namunasi', 'Образец договора', 'Contract template'),
  fields: [{ key: 'series', label: T('Shartnoma raqami', 'Номер договора', 'Contract no.'), kind: 'text', summary: true }],
};

export const documentKinds: Record<'driver' | 'shipper' | 'carrier' | 'forwarder', DocumentKind[]> = {
  driver: [
    passport,
    {
      type: 'license', icon: 'card-account-details-star-outline', group: 'person',
      title: T('Haydovchilik guvohnomasi', 'Водительское удостоверение', 'Driving licence'),
      fields: [
        seriesField(T('Seriya va raqam', 'Серия и номер', 'Series and number'), 'AF 1234567'),
        { key: 'categories', label: T('Toifalar', 'Категории', 'Categories'), kind: 'chips', options: ['B', 'BE', 'C', 'C1', 'CE', 'D', 'DE'], required: true, summary: true },
        issuedField,
        expiryField(),
      ],
    },
    {
      type: 'intl-license', icon: 'earth', group: 'person',
      title: T('Xalqaro haydovchilik guvohnomasi', 'Международное водительское удостоверение', 'International driving permit'),
      fields: [
        { key: 'series', label: T('Raqami', 'Номер', 'Number'), kind: 'text', normalize: upper, required: true, summary: true },
        expiryField(),
      ],
    },
    {
      type: 'medical', icon: 'medical-bag', group: 'person',
      title: T('Tibbiy ma’lumotnoma (083)', 'Медицинская справка (083)', 'Medical certificate'),
      fields: [{ key: 'series', label: T('Ma’lumotnoma raqami', 'Номер справки', 'Certificate no.'), kind: 'text', normalize: upper, summary: true }, expiryField()],
    },
    { type: 'vehicle', icon: 'truck-outline', group: 'vehicle', title: T('Tyagach texpasporti', 'Техпаспорт тягача', 'Truck registration'), fields: techPassportFields(T('Davlat raqami', 'Госномер', 'Registration plate')) },
    { type: 'trailer', icon: 'truck-trailer', group: 'vehicle', title: T('Tirkama texpasporti', 'Техпаспорт прицепа', 'Trailer registration'), fields: techPassportFields(T('Tirkama raqami', 'Номер прицепа', 'Trailer plate')) },
    insurance,
    greenCard,
    {
      type: 'adr', icon: 'alert-octagon-outline', group: 'cargo',
      title: T('ADR guvohnomasi (xavfli yuk)', 'Свидетельство ДОПОГ (ADR)', 'ADR certificate'),
      fields: [
        { key: 'series', label: T('Guvohnoma raqami', 'Номер свидетельства', 'Certificate no.'), kind: 'text', normalize: upper, required: true, summary: true },
        { key: 'classes', label: T('Sinflar', 'Классы', 'Classes'), kind: 'chips', options: ['1', '2', '3', '4', '5', '6', '7', '8', '9'] },
        expiryField(),
      ],
    },
    {
      type: 'tir', icon: 'book-open-variant', group: 'cargo',
      title: T('TIR karneti / ruxsatnoma', 'Книжка МДП (TIR) / допуск', 'TIR carnet / approval'),
      fields: [{ key: 'series', label: T('Raqami', 'Номер', 'Number'), kind: 'text', normalize: upper, summary: true }, expiryField(false)],
    },
  ],
  shipper: [passport, companyCert, tinCert, contract],
  carrier: [companyCert, tinCert, licenceDoc(T('Xalqaro tashish litsenziyasi', 'Лицензия на международные перевозки', 'International transport licence')), insurance, contract],
  forwarder: [companyCert, tinCert, licenceDoc(T('Ekspeditorlik litsenziyasi', 'Лицензия экспедитора', 'Forwarding licence')), contract],
};

export const groupTitles: Record<DocumentKind['group'], Text3> = {
  person: T('Shaxsiy hujjatlar', 'Личные документы', 'Personal'),
  vehicle: T('Transport va sug‘urta', 'Транспорт и страховка', 'Vehicle and insurance'),
  cargo: T('Yuk va xalqaro yo‘l', 'Груз и международные рейсы', 'Cargo and international'),
  company: T('Kompaniya', 'Компания', 'Company'),
};

/** Field errors for the values entered so far: key → message kind. */
export function fieldErrors(kind: DocumentKind, values: Record<string, string>) {
  const errors: Record<string, 'required' | 'format'> = {};
  for (const field of kind.fields) {
    const value = (values[field.key] ?? '').trim();
    if (!value) { if (field.required) errors[field.key] = 'required'; continue; }
    if (field.kind === 'date' && !isDate(value)) errors[field.key] = 'format';
    else if (field.valid && !field.valid(value)) errors[field.key] = 'format';
  }
  return errors;
}

/** One line for the list: the main number and, if any, the expiry. */
export function summaryLine(kind: DocumentKind, values: Record<string, string>) {
  return kind.fields
    .filter((f) => f.summary && f.kind !== 'date' && values[f.key])
    .map((f) => values[f.key])
    .join(' · ');
}
