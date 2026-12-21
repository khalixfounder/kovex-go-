// Turn masked strings into a target language. Both keep the notranslate spans.

export function googleProvider(apiKey) {
  return async (masked, target) => {
    const response = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: masked, target, format: 'html' }),
    });
    if (!response.ok) throw Object.assign(new Error(`Google Translate ${response.status}`), { status: 502 });
    const data = await response.json();
    const list = data?.data?.translations ?? [];
    return masked.map((item, i) => ({
      text: typeof list[i]?.translatedText === 'string' ? list[i].translatedText : item,
      source: typeof list[i]?.detectedSourceLanguage === 'string' ? list[i].detectedSourceLanguage : '',
    }));
  };
}

const LANGUAGE_NAMES = { uz: 'Uzbek (Latin script)', ru: 'Russian', tg: 'Tajik (Cyrillic script)', en: 'English', kk: 'Kazakh (Cyrillic script)', ky: 'Kyrgyz', tk: 'Turkmen (Latin script)', tr: 'Turkish', az: 'Azerbaijani (Latin script)' };

export function openaiProvider(client, model) {
  return async (masked, target) => {
    const result = await client.chat.completions.create({
      model,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `Translate each item into ${LANGUAGE_NAMES[target] ?? target}. These are short texts from a freight app (loads, trucks, routes). Keep every <span class="notranslate">…</span> exactly as it is, in a natural place. Do not translate personal names or place names. If an item is already in the target language, return it unchanged. Reply {"items":[{"text":"…","source":"<ISO 639-1 code of the original>"}]} with one item per input, in the same order.`,
        },
        { role: 'user', content: JSON.stringify({ items: masked }) },
      ],
    });
    const parsed = JSON.parse(result.choices[0]?.message?.content ?? '{}');
    const items = Array.isArray(parsed.items) ? parsed.items : [];
    return masked.map((item, i) => ({
      text: typeof items[i]?.text === 'string' ? items[i].text : item,
      source: typeof items[i]?.source === 'string' ? items[i].source : '',
    }));
  };
}
