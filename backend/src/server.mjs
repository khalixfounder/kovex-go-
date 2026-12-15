import 'dotenv/config';
import { createServer } from 'node:http';
import OpenAI, { toFile } from 'openai';
import { assistants, generalAssistant } from './assistants/index.mjs';

const port = Number(process.env.PORT ?? 3001);
const maxBodyBytes = 18 * 1024 * 1024;
const supportPhone = process.env.SUPPORT_PHONE ?? '';
const model = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';
const transcribeModel = process.env.OPENAI_TRANSCRIBE_MODEL ?? 'gpt-4o-mini-transcribe';
const audioTypes = new Map([['audio/webm', 'webm'], ['audio/ogg', 'ogg'], ['audio/mp4', 'm4a'], ['audio/m4a', 'm4a'], ['audio/x-m4a', 'm4a'], ['audio/aac', 'm4a'], ['audio/mpeg', 'mp3'], ['audio/wav', 'wav'], ['audio/x-wav', 'wav']]);
const requestWindowMs = 60_000;
const requestLimit = Number(process.env.AI_REQUESTS_PER_MINUTE ?? 30);
const requestCounts = new Map();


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

const server = createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    response.writeHead(204, {
      'Access-Control-Allow-Origin': process.env.CORS_ORIGIN ?? '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    });
    return response.end();
  }
  if (request.method === 'GET' && request.url === '/health') {
    return send(response, 200, { ok: true, aiConfigured: Boolean(process.env.OPENAI_API_KEY), assistants: Object.keys(assistants) });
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
  const now = Date.now();
  const ip = request.socket.remoteAddress ?? 'unknown';
  const recent = (requestCounts.get(ip) ?? []).filter((timestamp) => now - timestamp < requestWindowMs);
  if (recent.length >= requestLimit) {
    requestCounts.set(ip, recent);
    return send(response, 429, { error: 'Too many requests', escalate: true, supportPhone });
  }
  recent.push(now);
  requestCounts.set(ip, recent);
  if (requestCounts.size > 1000) {
    for (const [address, timestamps] of requestCounts) {
      if (timestamps.every((timestamp) => now - timestamp >= requestWindowMs)) requestCounts.delete(address);
    }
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
      const language = typeof body.language === 'string' ? body.language.slice(0, 2) : undefined;
      const transcription = await client.audio.transcriptions.create({
        file: await toFile(audio, `voice.${extension}`, { type: mimeType }),
        model: transcribeModel,
        ...(language && ['uz', 'ru', 'en', 'tg'].includes(language) ? { language } : {}),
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
        { role: 'system', content: assistant.prompt },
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

server.listen(port, '0.0.0.0', () => {
  console.log(`KoveX AI service listening on port ${port}`);
});
