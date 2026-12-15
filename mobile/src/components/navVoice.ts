import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { instruction, type NavStep } from './navigation';

// Spoken turn-by-turn prompts in the app language.

export type VoiceLang = 'uz' | 'ru' | 'en';

const speechLanguage: Record<VoiceLang, string> = { uz: 'uz-UZ', ru: 'ru-RU', en: 'en-US' };

// Few devices ship an Uzbek voice. A Turkish voice reads Latin Uzbek far better
// than the default English one, so it is the fallback.
let voiceFor: Partial<Record<VoiceLang, { language: string; voice?: string }>> = {};
let voicesLoaded = false;

async function pickVoice(lang: VoiceLang) {
  if (voiceFor[lang]) return voiceFor[lang]!;
  let voices: Speech.Voice[] = [];
  try {
    voices = await Speech.getAvailableVoicesAsync();
  } catch {
    voices = [];
  }
  // Web browsers load voices lazily; an empty list means "ask again later".
  if (!voices.length && !voicesLoaded) return { language: speechLanguage[lang] };
  voicesLoaded = true;
  const find = (prefix: string) => voices.find((v) => v.language?.toLowerCase().startsWith(prefix));
  const exact = find(lang);
  const chosen = exact ?? (lang === 'uz' ? find('tr') : undefined);
  voiceFor[lang] = chosen
    ? { language: chosen.language, voice: chosen.identifier }
    : { language: speechLanguage[lang] };
  return voiceFor[lang]!;
}

export async function speak(text: string, lang: VoiceLang) {
  if (!text) return;
  const { language, voice } = await pickVoice(lang);
  try {
    Speech.stop();
    Speech.speak(text.replace(/[‘’ʻʼ]/g, "'"), { language, voice, rate: Platform.OS === 'web' ? 1 : 0.95 });
  } catch {
    // speech is a nice-to-have; never break the navigator
  }
}

export function stopSpeaking() {
  try { Speech.stop(); } catch { /* nothing to stop */ }
}

/** Resets the cached voice choice, e.g. after the language changes. */
export function resetVoices() {
  voiceFor = {};
}

function spokenDistance(metres: number, lang: VoiceLang) {
  if (metres >= 1000) {
    const km = metres >= 10000 ? Math.round(metres / 1000) : Math.round(metres / 100) / 10;
    const text = String(km).replace('.', lang === 'en' ? '.' : ',');
    return { uz: `${text} kilometrdan keyin`, ru: `Через ${text} километра`, en: `In ${text} kilometres` }[lang];
  }
  const m = Math.max(50, Math.round(metres / 50) * 50);
  return { uz: `${m} metrdan keyin`, ru: `Через ${m} метров`, en: `In ${m} metres` }[lang];
}

function lowerFirst(text: string) {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** "In 500 metres, turn right" — said when a manoeuvre becomes the next one. */
export function earlyPrompt(step: NavStep, metres: number, lang: VoiceLang) {
  const what = instruction(step, lang);
  if (step.type === 'arrive') {
    return { uz: `${spokenDistance(metres, lang)} manzilga yetasiz`, ru: `${spokenDistance(metres, lang)} вы прибудете`, en: `${spokenDistance(metres, lang)}, you will arrive` }[lang];
  }
  return `${spokenDistance(metres, lang)}${lang === 'uz' ? ' ' : ', '}${lowerFirst(what)}`;
}

/** "Now turn right" — said right before the manoeuvre. */
export function nowPrompt(step: NavStep, lang: VoiceLang) {
  const what = instruction(step, lang);
  if (step.type === 'arrive') return what;
  return { uz: `Hozir ${lowerFirst(what)}`, ru: `Сейчас ${lowerFirst(what)}`, en: `Now ${lowerFirst(what)}` }[lang];
}

export const stagePrompts = {
  toPickup: { uz: 'Marshrut tuzildi. Yuklash joyiga yo‘lga chiqing', ru: 'Маршрут построен. Едем к месту погрузки', en: 'Route ready. Drive to the pickup' },
  toDrop: { uz: 'Yuk ortildi. Tushirish manziliga yo‘lga chiqing', ru: 'Груз погружен. Едем к месту выгрузки', en: 'Cargo loaded. Drive to the drop-off' },
  arrived: { uz: 'Manzilga yetib keldingiz', ru: 'Вы прибыли', en: 'You have arrived' },
  offRoute: { uz: 'Marshrutdan chiqdingiz. Yangi yo‘l tuzilmoqda', ru: 'Вы сошли с маршрута. Перестраиваю', en: 'Off route. Recalculating' },
  delivered: { uz: 'Reys yakunlandi. Rahmat', ru: 'Рейс завершён. Спасибо', en: 'Trip completed. Thank you' },
};
