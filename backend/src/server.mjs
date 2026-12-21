import 'dotenv/config';
import { createServer } from 'node:http';
import OpenAI, { toFile } from 'openai';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assistants, generalAssistant } from './assistants/index.mjs';
import { systemPromptFor, transcribeLanguages } from './assistants/common.mjs';
import { googleProvider, openaiProvider } from './translate/providers.mjs';
import { createTranslateService } from './translate/service.mjs';

const port = Number(process.env.PORT ?? 3001);
const maxBodyBytes = 18 * 1024 * 1024;
const supportPhone = process.env.SUPPORT_PHONE ?? '';
const model = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';
const transcribeModel = process.env.OPENAI_TRANSCRIBE_MODEL ?? 'gpt-4o-mini-transcribe';
const audioTypes = new Map([['audio/webm', 'webm'], ['audio/ogg', 'ogg'], ['audio/mp4', 'm4a'], ['audio/m4a', 'm4a'], ['audio/x-m4a', 'm4a'], ['audio/aac', 'm4a'], ['audio/mpeg', 'mp3'], ['audio/wav', 'wav'], ['audio/x-wav', 'wav']]);
const requestWindowMs = 60_000;
const requestLimit = Number(process.env.AI_REQUESTS_PER_MINUTE ?? 30);
const requestCounts = new Map();
const translateTargets = new Set(['uz', 'ru', 'tg', 'en', 'kk', 'ky', 'tk', 'tr', 'az']);
const translateLimit = Number(process.env.TRANSLATE_REQUESTS_PER_MINUTE ?? 120);
const translateCacheFile = fileURLToPath(new URL('../.cache/translations.json', import.meta.url));

/** Google when its key is set, else OpenAI, else none (the route answers 503). */
function defaultTranslate() {
  if (process.env.GOOGLE_TRANSLATE_API_KEY) {
    return { name: 'google', service: createTranslateService({ provider: googleProvider(process.env.GOOGLE_TRANSLATE_API_KEY), cacheFile: translateCacheFile }) };
  }
  if (process.env.OPENAI_API_KEY) {
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    return { name: 'openai', service: createTranslateService({ provider: openaiProvider(client, model), cacheFile: translateCacheFile }) };
  }
  return { name: null, service: null };
}

/** Sliding one-minute window per IP; true when this request is over the limit. */
function overLimit(counts, ip, limit) {
  const now = Date.now();
  const recent = (counts.get(ip) ?? []).filter((timestamp) => now - timestamp < requestWindowMs);
  if (recent.length >= limit) {
    counts.set(ip, recent);
    return true;
  }
  recent.push(now);
  counts.set(ip, recent);
  if (counts.size > 1000) {
    for (const [address, timestamps] of counts) {
      if (timestamps.every((timestamp) => now - timestamp >= requestWindowMs)) counts.delete(address);
    }
  }
  return false;
}

function badTranslateBody(body) {
  if (!body || !Array.isArray(body.texts) || !body.texts.every((text) => typeof text === 'string')) return 'texts must be an array of strings';
  if (body.texts.length > 50) return 'At most 50 strings';
  if (body.texts.some((text) => text.length > 5000)) return 'Each string at most 5000 characters';
  if (body.texts.reduce((sum, text) => sum + text.length, 0) > 20000) return 'At most 20000 characters';
  if (typeof body.target !== 'string' || !translateTargets.has(body.target)) return 'Unknown target';
  return null;
}


function send(response, status, data) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': process.env.CORS_ORIGIN ?? '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  response.end(JSON.stringify(data));
}

async function readJson(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > maxBodyBytes) throw Object.assign(new Error('Request too large'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('Invalid JSON'), { status: 400 });
  }
}

function dataUrlParts(value) {
  const match = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(value ?? '');
  if (!match) throw Object.assign(new Error('Unsupported media format'), { status: 400 });
  return Buffer.from(match[1], 'base64');
}

export function createAppServer(deps = {}) {
  const fallback = 'translateService' in deps ? null : defaultTranslate();
  const translateService = fallback ? fallback.service : deps.translateService;
  const translateProviderName = fallback ? fallback.name : deps.translateProviderName ?? null;
  const translateCounts = new Map();
  return createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Origin': process.env.CORS_ORIGIN ?? '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return response.end();
  }
  if (request.method === 'GET' && request.url === '/health') {
    return send(response, 200, { ok: true, aiConfigured: Boolean(process.env.OPENAI_API_KEY), assistants: Object.keys(assistants), translateProvider: translateProviderName });
  }
  if (request.method === 'POST' && request.url === '/api/translate') {
    if (!translateService) return send(response, 503, { error: 'Translation not configured' });
    if (overLimit(translateCounts, request.socket.remoteAddress ?? 'unknown', translateLimit)) {
      return send(response, 429, { error: 'Too many requests' });
    }
    try {
      const body = await readJson(request);
      const problem = badTranslateBody(body);
      if (problem) return send(response, 400, { error: problem });
      const results = await translateService.translate(body.texts, body.target);
      return send(response, 200, { translations: results.map((item) => item.text), sources: results.map((item) => item.source) });
    } catch (error) {
      console.error('Translate request failed:', error);
      return send(response, error.status ?? 502, { error: 'Translate request failed' });
    }
  }
  // One chat service per role: /api/assistant/{driver|shipper|carrier|forwarder}/chat.
  // /api/assistant/chat stays as the general assistant for older clients.
  const chatMatch = request.method === 'POST'
    ? /^\/api\/assistant(?:\/(driver|shipper|carrier|forwarder))?\/chat$/.exec(request.url ?? '')
    : null;
  const isChat = Boolean(chatMatch);
  const assistant = chatMatch?.[1] ? assistants[chatMatch[1]] : generalAssistant;
  const isTranscribe = request.method === 'POST' && request.url === '/api/assistant/transcribe';
  if (!isChat && !isTranscribe) {
    return send(response, 404, { error: 'Not found' });
  }
  if (overLimit(requestCounts, request.socket.remoteAddress ?? 'unknown', requestLimit)) {
    return send(response, 429, { error: 'Too many requests', escalate: true, supportPhone });
  }
  if (!process.env.OPENAI_API_KEY) {
    return send(response, 503, { error: 'AI is not configured', escalate: true, supportPhone });
  }

  try {
    const body = await readJson(request);
    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    if (isTranscribe) {
      const mimeType = String(body.mimeType ?? '').split(';')[0].trim().toLowerCase();
      const extension = audioTypes.get(mimeType);
      if (!extension || typeof body.audioBase64 !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(body.audioBase64)) {
        return send(response, 400, { error: 'Unsupported audio format' });
      }
      const audio = Buffer.from(body.audioBase64, 'base64');
      if (audio.length < 512) return send(response, 400, { error: 'Audio is too short' });
      const language = typeof body.language === 'string'
        ? transcribeLanguages[body.language] ?? transcribeLanguages[body.language.slice(0, 2)]
        : undefined;
      const transcription = await client.audio.transcriptions.create({
        file: await toFile(audio, `voice.${extension}`, { type: mimeType }),
        model: transcribeModel,
        ...(language ? { language } : {}),
      });
      return send(response, 200, { text: transcription.text ?? '' });
    }

    if (typeof body.message !== 'string' || body.message.trim().length === 0) {
      return send(response, 400, { error: 'Message is required' });
    }
    const content = [{ type: 'text', text: body.message.slice(0, 8000) }];
    if (body.imageDataUrl) {
      dataUrlParts(body.imageDataUrl);
      content.push({ type: 'image_url', image_url: { url: body.imageDataUrl, detail: 'high' } });
    }

    const history = Array.isArray(body.history)
      ? body.history.slice(-8).filter((item) =>
          (item?.role === 'user' || item?.role === 'assistant') &&
          typeof item?.content === 'string',
        ).map((item) => ({
          role: item.role,
          content: item.content.slice(0, 2000),
        }))
      : [];
    const result = await client.chat.completions.create({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPromptFor(assistant, body.language) },
        ...history,
        { role: 'user', content },
      ],
    });
    const parsed = JSON.parse(result.choices[0]?.message?.content ?? '{}');
    const confidence = Number(parsed.confidence);
    const escalate = parsed.escalate === true || !Number.isFinite(confidence) || confidence < 0.65;
    return send(response, 200, {
      answer: typeof parsed.answer === 'string' ? parsed.answer : '',
      escalate,
      reason: typeof parsed.reason === 'string' ? parsed.reason : '',
      assistant: assistant.role,
      supportPhone,
    });
  } catch (error) {
    console.error('Assistant request failed:', error);
    return send(response, error.status ?? 502, {
      error: 'Assistant request failed',
      escalate: true,
      supportPhone,
    });
  }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  createAppServer().listen(port, '0.0.0.0', () => {
    console.log(`KoveX AI service listening on port ${port}`);
  });
}
