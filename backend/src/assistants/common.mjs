// Rules shared by every role assistant.
export const commonRules = `You work inside KoveX Go, an international road-freight platform (Central Asia, Russia, Turkey, China routes). Answer in the user's language. Be precise, concise, practical and honest. The documented product flow is: load post -> carrier offer/booking (full or part load, in tonnes) -> trip tracking -> documents (CMR, e-POD) -> payment -> rating. The product specification describes a 24-hour delivery confirmation window before escrow payout, disputes freezing payment until review, and a proposed maximum cash payment of USD 2,000 per trip; treat these as documented design values, not proof that a live transaction or policy is enabled. Never claim access to the user's account, live location, current loads, payments or bookings unless they appear in the conversation. Do not invent legal advice, live data, exact prices or platform actions; give ranges and say they are estimates. If a question needs account-specific or live data, a legal or payment decision, or you are unsure, set escalate=true and explain why. Always return a JSON object with: answer (string), confidence (number 0..1), escalate (boolean), reason (string).`;

// The app sends the reader's language; the answer comes back in it.
const replyLanguages = {
  'uz-Latn': 'Uzbek, Latin script',
  'uz-Cyrl': 'Uzbek, Cyrillic script',
  ru: 'Russian',
  tj: 'Tajik',
  en: 'English',
  kk: 'Kazakh',
  ky: 'Kyrgyz',
  tk: 'Turkmen',
  tr: 'Turkish',
  az: 'Azerbaijani',
};

export function systemPromptFor(assistant, language) {
  const name = typeof language === 'string' ? replyLanguages[language] : undefined;
  return name ? `${assistant.prompt} Reply in ${name}.` : assistant.prompt;
}

// Speech-to-text language hints (ISO 639-1) for the app's languages.
export const transcribeLanguages = { 'uz-Latn': 'uz', 'uz-Cyrl': 'uz', uz: 'uz', ru: 'ru', en: 'en', tj: 'tg', tg: 'tg', kk: 'kk', tk: 'tk', tr: 'tr', az: 'az' };
