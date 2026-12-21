// Freight words a general translator gets wrong ("Tent" → "палатка").
// Each match becomes a sentinel that protect() keeps, then the target-language term.

export const GLOSSARY = {
  Tent: { uz: 'Tent', ru: 'Тент', kk: 'Тент', ky: 'Тент', tg: 'Тент', en: 'Tilt', tr: 'Tenteli', az: 'Tentli', tk: 'Tent' },
  Furgon: { uz: 'Furgon', ru: 'Фургон', kk: 'Фургон', ky: 'Фургон', tg: 'Фургон', en: 'Box van', tr: 'Kapalı kasa', az: 'Furqon', tk: 'Furgon' },
  Refrijerator: { uz: 'Refrijerator', ru: 'Рефрижератор', kk: 'Рефрижератор', ky: 'Рефрижератор', tg: 'Рефрижератор', en: 'Reefer', tr: 'Frigorifik', az: 'Refrijerator', tk: 'Refrižerator' },
  'Ochiq platforma': { uz: 'Ochiq platforma', ru: 'Открытая платформа', kk: 'Ашық платформа', ky: 'Ачык платформа', tg: 'Платформаи кушода', en: 'Flatbed', tr: 'Açık kasa', az: 'Açıq platforma', tk: 'Açyk platforma' },
  Bort: { uz: 'Bort', ru: 'Бортовой', kk: 'Бортты', ky: 'Борттуу', tg: 'Бортдор', en: 'Dropside', tr: 'Kapaklı kasa', az: 'Bortlu', tk: 'Bortly' },
  Bron: { uz: 'Bron', ru: 'Бронь', kk: 'Бронь', ky: 'Бронь', tg: 'Брон', en: 'Booking', tr: 'Rezervasyon', az: 'Bron', tk: 'Bron' },
  'Bron qilish': { uz: 'Bron qilish', ru: 'Забронировать', kk: 'Брондау', ky: 'Брондоо', tg: 'Брон кардан', en: 'Book', tr: 'Rezerve et', az: 'Bron et', tk: 'Bron etmek' },
  'Yuk egasi': { uz: 'Yuk egasi', ru: 'Грузовладелец', kk: 'Жүк иесі', ky: 'Жүк ээси', tg: 'Соҳиби бор', en: 'Shipper', tr: 'Yük sahibi', az: 'Yük sahibi', tk: 'Ýük eýesi' },
  Haydovchi: { uz: 'Haydovchi', ru: 'Водитель', kk: 'Жүргізуші', ky: 'Айдоочу', tg: 'Ронанда', en: 'Driver', tr: 'Şoför', az: 'Sürücü', tk: 'Sürüji' },
  Tashuvchi: { uz: 'Tashuvchi', ru: 'Перевозчик', kk: 'Тасымалдаушы', ky: 'Ташуучу', tg: 'Интиқолдиҳанда', en: 'Carrier', tr: 'Taşıyıcı', az: 'Daşıyıcı', tk: 'Daşaýjy' },
  Ekspeditor: { uz: 'Ekspeditor', ru: 'Экспедитор', kk: 'Экспедитор', ky: 'Экспедитор', tg: 'Экспедитор', en: 'Forwarder', tr: 'Forwarder', az: 'Ekspeditor', tk: 'Ekspeditor' },
  Navalom: { uz: 'Navalom', ru: 'Навалом', kk: 'Үйіндімен', ky: 'Үймө менен', tg: 'Фалла', en: 'In bulk', tr: 'Dökme', az: 'Tökmə', tk: 'Üýşmeli' },
  Palleta: { uz: 'Palleta', ru: 'Паллета', kk: 'Паллета', ky: 'Паллета', tg: 'Паллета', en: 'Pallet', tr: 'Palet', az: 'Palet', tk: 'Palet' },
};

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Longest first, so "Bron qilish" wins over "Bron".
const terms = Object.keys(GLOSSARY).sort((a, b) => b.length - a.length);
const PATTERN = new RegExp(`(?<![\\p{L}\\p{N}])(?:${terms.map(escapeRegex).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
const byLower = new Map(terms.map((term) => [term.toLowerCase(), term]));

export const glossarySentinel = (index) => `\uE010${index}\uE011`;

export function applyGlossary(text, target) {
  const tokens = [];
  const out = text.replace(PATTERN, (found) => {
    const term = byLower.get(found.toLowerCase());
    const value = term ? GLOSSARY[term][target] : undefined;
    if (!value) return found;
    const first = found[0];
    const lowered = first === first.toLowerCase() && first !== first.toUpperCase();
    tokens.push(lowered ? value[0].toLowerCase() + value.slice(1) : value);
    return glossarySentinel(tokens.length - 1);
  });
  return { text: out, tokens };
}

export function restoreGlossary(text, tokens) {
  return text.replace(/\uE010(\d+)\uE011/g, (_, index) => tokens[Number(index)] ?? '');
}
