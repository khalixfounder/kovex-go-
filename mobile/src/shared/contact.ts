import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';

// Reaching the other side of a deal: phone, WhatsApp and the in-app deal chat.

export const digitsOf = (phone?: string) => (phone ?? '').replace(/\D/g, '');

/** 998901234567 → +998 90 123 45 67 */
export function formatPhone(phone?: string) {
  const d = digitsOf(phone);
  if (!d) return '';
  if (d.startsWith('998') && d.length === 12) return `+998 ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}`;
  if ((d.startsWith('7') && d.length === 11)) return `+7 ${d.slice(1, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}`;
  return `+${d.replace(/(\d{3})(?=\d)/g, '$1 ')}`;
}

export function callPhone(phone?: string) {
  const d = digitsOf(phone);
  if (d) void Linking.openURL(`tel:+${d}`);
}

export function openWhatsApp(phone?: string, text?: string) {
  const d = digitsOf(phone);
  if (!d) return;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  void Linking.openURL(`https://wa.me/${d}${query}`);
}

export type DealMessage = { id: string; from: string; name: string; text: string; at: string; read?: boolean };

/** One thread per load and pair of people, whoever opens it first. */
export function dealThreadId(loadId: string, a?: string, b?: string) {
  return `${loadId}:${[digitsOf(a), digitsOf(b)].sort().join('-')}`;
}

const keyOf = (threadId: string) => `kovex.dealChat.${threadId}`;

export async function loadDealMessages(threadId: string): Promise<DealMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(keyOf(threadId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((m): m is DealMessage => typeof m === 'object' && m !== null && typeof (m as DealMessage).text === 'string' && typeof (m as DealMessage).from === 'string')
      : [];
  } catch {
    return [];
  }
}

export async function saveDealMessages(threadId: string, messages: DealMessage[]) {
  await AsyncStorage.setItem(keyOf(threadId), JSON.stringify(messages.slice(-300)));
}

export async function unreadFor(threadId: string, me: string) {
  const messages = await loadDealMessages(threadId);
  return messages.filter((m) => m.from !== digitsOf(me) && !m.read).length;
}

export function roleLabel(role: string | undefined, language: string) {
  const lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const labels: Record<string, Record<string, string>> = {
    shipper: { uz: 'Yuk egasi', ru: 'Грузовладелец', en: 'Shipper' },
    driver: { uz: 'Haydovchi', ru: 'Водитель', en: 'Driver' },
    carrier: { uz: 'Tashuvchi kompaniya', ru: 'Перевозчик', en: 'Carrier company' },
    forwarder: { uz: 'Broker', ru: 'Брокер', en: 'Broker' },
  };
  return role && labels[role] ? labels[role][lang] : undefined;
}
