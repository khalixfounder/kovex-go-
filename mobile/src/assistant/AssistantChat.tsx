import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, Linking, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Alert, Pressable, Text, TextInput } from '../i18n';
import VoiceMessage from '../components/VoiceMessage';
import { baseLanguage } from '../i18n/languages';
import { speechTag } from '../i18n/speech';
import type { Language } from '../shared/core';
import { localAnswer, quickQuestions, type AssistantLanguage, type AssistantRole } from './localKnowledge';
import { useVoiceRecorder } from './useVoiceRecorder';

type Message = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  at: string;
  imageUri?: string;
  audioUri?: string;
  audioDurationSeconds?: number;
  escalate?: boolean;
  suggestions?: string[];
  offline?: boolean;
  /** Written in this language (the reader's): shown as is, not machine-translated. */
  lang?: Language;
};

type Props = {
  language: AssistantLanguage;
  /** Which of the four role assistants this is. */
  role: AssistantRole;
  /** The signed-in account (phone); every account keeps its own history. */
  owner: string;
};

const LEGACY_SHARED_KEY = 'kovex.assistant.v2'; // one history for every account: removed
const historyKey = (role: AssistantRole, owner: string) => `kovex.assistant.v3.${role}.${owner.replace(/\D/g, '') || 'me'}`;

const roleTitles: Record<AssistantRole, { uz: string; ru: string; en: string }> = {
  driver: { uz: 'Haydovchi yordamchisi', ru: 'Помощник водителя', en: 'Driver assistant' },
  shipper: { uz: 'Yuk egasi yordamchisi', ru: 'Помощник грузовладельца', en: 'Shipper assistant' },
  carrier: { uz: 'Tashuvchi kompaniya yordamchisi', ru: 'Помощник перевозчика', en: 'Carrier assistant' },
  forwarder: { uz: 'Ekspeditor yordamchisi', ru: 'Помощник экспедитора', en: 'Forwarder assistant' },
};
const roleWelcome: Record<AssistantRole, { uz: string; ru: string; en: string }> = {
  driver: {
    uz: 'Assalomu alaykum! Men haydovchilar yordamchisiman: yuk topish, qisman yuk, hujjatlar, chegara, dam olish qoidalari va safar xarajatlari bo‘yicha so‘rang. Ovozli xabar ham yuborishingiz mumkin.',
    ru: 'Здравствуйте! Я помощник водителя: поиск грузов, частичная загрузка, документы, граница, режим отдыха и расходы в рейсе. Можно отправить голосовое.',
    en: 'Hello! I help drivers with finding loads, part loads, documents, borders, rest rules and trip expenses. You can send a voice note too.',
  },
  shipper: {
    uz: 'Assalomu alaykum! Men yuk egalari yordamchisiman: yuk joylash, narx, tashuvchi tanlash, hujjatlar, sug‘urta va to‘lov bo‘yicha so‘rang.',
    ru: 'Здравствуйте! Я помощник грузовладельца: размещение груза, цена, выбор перевозчика, документы, страхование и оплата.',
    en: 'Hello! I help shippers with posting loads, prices, choosing carriers, documents, insurance and payment.',
  },
  carrier: {
    uz: 'Assalomu alaykum! Men tashuvchi kompaniyalar yordamchisiman: haydovchilar va mashinalar, litsenziya, kompaniya hujjatlari, yuklarni birlashtirish va to‘lov bo‘yicha so‘rang.',
    ru: 'Здравствуйте! Я помощник перевозчика: водители и автопарк, лицензии, документы компании, догрузка и оплата.',
    en: 'Hello! I help carrier companies with drivers and fleet, licences, company documents, combining loads and payment.',
  },
  forwarder: {
    uz: 'Assalomu alaykum! Men ekspeditor va brokerlar yordamchisiman: yuklarni saralash, tashuvchi topish, marja, javobgarlik va hujjatlar oqimi bo‘yicha so‘rang.',
    ru: 'Здравствуйте! Я помощник экспедитора и брокера: отбор грузов, подбор перевозчика, маржа, ответственность и документооборот.',
    en: 'Hello! I help forwarders and brokers with shortlisting loads, finding carriers, margin, liability and document flow.',
  },
};
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001';

const copy = {
  uz: {
    title: 'KoveX yordamchi', online: 'Onlayn · AI', offline: 'Doim javob beradi · ichki bilim bazasi', checking: 'Ulanmoqda…',
    welcome: 'Assalomu alaykum! Yuk, narx, hujjat, bojxona yoki to‘lov haqida so‘rang. Ovoz yuborishingiz yoki rasm biriktirishingiz mumkin.',
    input: 'Xabar yozing…', typing: 'yozmoqda', call: 'Operatorga qo‘ng‘iroq', clear: 'Suhbatni tozalash',
    clearConfirm: 'Suhbat tarixi o‘chiriladi.', cancel: 'Bekor qilish', imageAttached: 'Rasm biriktirildi', imageQuestion: 'Ushbu rasmda nima borligini tushuntiring.',
    imageOffline: 'Rasmni tahlil qilish uchun AI server ulanishi kerak. Hozircha rasm haqida savolingizni matn bilan yozing.',
    micDenied: 'Mikrofonga ruxsat berilmadi. Brauzer yoki telefon sozlamalarida mikrofonni yoqing.',
    micUnsupported: 'Bu brauzer ovoz yozishni qo‘llab-quvvatlamaydi. Chrome yoki Safari’dan foydalaning.',
    noPhone: 'Operator raqami hali sozlanmagan (backend/.env → SUPPORT_PHONE).', voiceNote: 'Ovozli xabar', releaseToSend: 'Qo‘yib yuborsangiz yuboriladi', tapToSend: 'Yuborish uchun ➤ tugmasini bosing', galleryDenied: 'Galereyaga ruxsat berilmadi. Sozlamalarda ruxsat bering.',
  },
  ru: {
    title: 'Помощник KoveX', online: 'Онлайн · ИИ', offline: 'Всегда отвечает · встроенная база', checking: 'Подключение…',
    welcome: 'Здравствуйте! Спросите о грузе, цене, документах, таможне или оплате. Можно отправить голос или прикрепить фото.',
    input: 'Напишите сообщение…', typing: 'печатает', call: 'Позвонить оператору', clear: 'Очистить чат',
    clearConfirm: 'История чата будет удалена.', cancel: 'Отмена', imageAttached: 'Фото прикреплено', imageQuestion: 'Объясните, что на этом фото.',
    imageOffline: 'Для анализа фото нужно подключение к ИИ-серверу. Пока опишите вопрос текстом.',
    micDenied: 'Нет доступа к микрофону. Разрешите его в настройках браузера или телефона.',
    micUnsupported: 'Этот браузер не поддерживает запись голоса. Используйте Chrome или Safari.',
    noPhone: 'Номер оператора ещё не настроен (backend/.env → SUPPORT_PHONE).', voiceNote: 'Голосовое сообщение', releaseToSend: 'Отпустите, чтобы отправить', tapToSend: 'Нажмите ➤, чтобы отправить', galleryDenied: 'Нет доступа к галерее. Разрешите его в настройках.',
  },
  en: {
    title: 'KoveX assistant', online: 'Online · AI', offline: 'Always answers · built-in knowledge', checking: 'Connecting…',
    welcome: 'Hello! Ask about loads, prices, documents, customs or payments. You can send a voice note or attach a photo.',
    input: 'Write a message…', typing: 'typing', call: 'Call an operator', clear: 'Clear chat',
    clearConfirm: 'The chat history will be deleted.', cancel: 'Cancel', imageAttached: 'Photo attached', imageQuestion: 'Explain what is in this photo.',
    imageOffline: 'Photo analysis needs the AI server. For now, describe your question in text.',
    micDenied: 'Microphone access was denied. Allow it in your browser or phone settings.',
    micUnsupported: 'This browser cannot record audio. Please use Chrome or Safari.',
    noPhone: 'The operator number is not set up yet (backend/.env → SUPPORT_PHONE).', voiceNote: 'Voice message', releaseToSend: 'Release to send', tapToSend: 'Tap ➤ to send', galleryDenied: 'Gallery access was denied. Allow it in settings.',
  },
};

const textFor = (language: AssistantLanguage) => {
  const base = baseLanguage(language);
  return base === 'ru' || base === 'tj' ? copy.ru : base === 'en' ? copy.en : copy.uz;
};

const now = () => new Date().toISOString();
const clock = (iso: string) => {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};
const formatSeconds = (value: number) => `${Math.floor(value / 60)}:${String(Math.floor(value % 60)).padStart(2, '0')}`;

async function postJson<T>(path: string, body: unknown, timeoutMs: number): Promise<{ ok: boolean; status: number; data: T }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${apiUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({})) as T;
    return { ok: response.ok, status: response.status, data };
  } finally {
    clearTimeout(timer);
  }
}

function TypingDots() {
  const values = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    const loops = values.map((value, index) => Animated.loop(Animated.sequence([
      Animated.delay(index * 160),
      Animated.timing(value, { toValue: 1, duration: 320, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(value, { toValue: 0.3, duration: 320, useNativeDriver: Platform.OS !== 'web' }),
      Animated.delay((2 - index) * 160),
    ])));
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [values]);
  return (
    <View style={styles.dots}>
      {values.map((value, index) => <Animated.View key={index} style={[styles.dot, { opacity: value }]} />)}
    </View>
  );
}

export default function AssistantChat({ language, role, owner }: Props) {
  const base = baseLanguage(language);
  const lang = base === 'ru' || base === 'tj' ? 'ru' : base === 'en' ? 'en' : 'uz';
  const t = { ...textFor(language), title: roleTitles[role][lang], welcome: roleWelcome[role][lang] };
  const storageKey = historyKey(role, owner);
  const loadedKeyRef = useRef<string | null>(null);
  const voice = useVoiceRecorder();
  // Fixed height like a messenger: the window fills the screen above the tab bar,
  // new messages appear at the bottom and older ones scroll away upwards.
  const { height: windowHeight } = useWindowDimensions();
  const chatHeight = Math.max(420, windowHeight - 214);
  const scrollRef = useRef<ScrollView>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [draft, setDraft] = useState('');
  const [image, setImage] = useState<{ uri: string; dataUrl: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiOnline, setAiOnline] = useState<boolean | null>(null);
  const [locked, setLocked] = useState(false);
  const [supportPhone, setSupportPhone] = useState(process.env.EXPO_PUBLIC_SUPPORT_PHONE ?? '');

  // Restore history (blob: audio links die with the page, so keep just the text).
  // Each account and role has its own history; switching account loads that one.
  useEffect(() => {
    let active = true;
    loadedKeyRef.current = null;
    setLoaded(false);
    setMessages([]);
    AsyncStorage.removeItem(LEGACY_SHARED_KEY).catch(() => undefined);
    AsyncStorage.getItem(storageKey)
      .then((raw) => {
        const saved = raw ? JSON.parse(raw) as Message[] : [];
        if (active && Array.isArray(saved)) {
          setMessages(saved.filter((item) => !item.audioUri?.startsWith('blob:')));
        }
      })
      .catch((error: unknown) => console.error('Could not load chat history:', error))
      .finally(() => {
        if (!active) return;
        loadedKeyRef.current = storageKey;
        setLoaded(true);
      });
    return () => { active = false; };
  }, [storageKey]);

  useEffect(() => {
    // Never write one account's messages under another account's key.
    if (!loaded || loadedKeyRef.current !== storageKey) return;
    // Very long voice notes are kept for this session only, so storage does not overflow.
    const storable = messages.slice(-60).filter((item) => (item.audioUri?.length ?? 0) < 1_500_000);
    AsyncStorage.setItem(storageKey, JSON.stringify(storable))
      .catch((error: unknown) => console.error('Could not save chat history:', error));
  }, [loaded, messages, storageKey]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    fetch(`${apiUrl}/health`, { signal: controller.signal })
      .then((response) => response.json() as Promise<{ aiConfigured?: boolean }>)
      .then((health) => setAiOnline(Boolean(health.aiConfigured)))
      .catch(() => setAiOnline(false))
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    return () => clearTimeout(timer);
  }, [messages.length, busy, voice.liveText]);

  const push = (message: Omit<Message, 'id' | 'at'>) => {
    const full: Message = { ...message, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, at: now() };
    setMessages((items) => [...items, full]);
    return full.id;
  };

  const reply = async (question: string, history: Message[], attachedImage?: { uri: string; dataUrl: string }) => {
    setBusy(true);
    try {
      if (aiOnline !== false) {
        try {
          const result = await postJson<{ answer?: string; escalate?: boolean; supportPhone?: string; error?: string }>(
            `/api/assistant/${role}/chat`,
            {
              message: question,
              imageDataUrl: attachedImage?.dataUrl,
              language,
              history: history.filter((item) => item.text).slice(-8).map((item) => ({ role: item.role, content: item.text.slice(0, 2000) })),
            },
            25_000,
          );
          if (result.data.supportPhone) setSupportPhone(result.data.supportPhone);
          if (result.ok && result.data.answer) {
            setAiOnline(true);
            push({ role: 'assistant', text: result.data.answer, escalate: result.data.escalate, lang: language });
            return;
          }
          if (result.status === 503) setAiOnline(false);
        } catch {
          setAiOnline(false);
        }
      }
      // Built-in knowledge: the chat still answers without the AI server.
      await new Promise((resolve) => setTimeout(resolve, 450));
      if (attachedImage && !question.replace(t.imageQuestion, '').trim()) {
        push({ role: 'assistant', text: t.imageOffline, offline: true });
        return;
      }
      const local = localAnswer(question, language, role);
      push({ role: 'assistant', text: local.text, escalate: local.escalate, suggestions: local.suggestions, offline: true });
    } finally {
      setBusy(false);
    }
  };

  const send = (value = draft) => {
    const attached = image ?? undefined;
    const text = value.trim() || (attached ? t.imageQuestion : '');
    if (!text || busy) return;
    const history = messages;
    push({ role: 'user', text, imageUri: attached?.uri, lang: language });
    setDraft('');
    setImage(null);
    void reply(text, history, attached);
  };

  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(t.title, t.galleryDenied);
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.7 });
      const asset = result.canceled ? undefined : result.assets[0];
      if (!asset?.base64) return;
      setImage({ uri: asset.uri, dataUrl: `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}` });
    } catch (error) {
      console.error('Could not pick image:', error);
    }
  };

  const startVoice = async (): Promise<boolean> => {
    try {
      await voice.start(speechTag(language));
      return true;
    } catch (error) {
      const code = (error as { code?: string }).code;
      Alert.alert(t.title, code === 'unsupported' ? t.micUnsupported : t.micDenied);
      return false;
    }
  };

  // Telegram-style: the voice note itself is the message. It is sent as is;
  // if the words can be recognised, the assistant also answers them.
  const finishVoice = async () => {
    setLocked(false);
    const history = messages;
    let recording;
    try {
      recording = await voice.stop();
    } catch (error) {
      console.error('Voice recording failed:', error);
    }
    if (!recording || recording.durationSeconds < 0.5) return;
    let audioUri = recording.uri;
    if (Platform.OS === 'web') {
      // Keep the sound inside the message (a data URL): it still plays after a reload.
      try {
        audioUri = `data:${recording.mimeType.split(';')[0] || 'audio/webm'};base64,${await recording.readBase64()}`;
      } catch (error) {
        console.error('Could not keep voice note:', error);
      }
    }
    const messageId = push({ role: 'user', text: '', audioUri, audioDurationSeconds: recording.durationSeconds, lang: language });
    let transcript = recording.transcript;
    if (!transcript && aiOnline) {
      try {
        const result = await postJson<{ text?: string }>('/api/assistant/transcribe', {
          audioBase64: await recording.readBase64(),
          mimeType: recording.mimeType,
          language: speechTag(language),
        }, 30_000);
        transcript = result.ok ? (result.data.text ?? '').trim() : '';
      } catch (error) {
        console.error('Transcription failed:', error);
      }
    }
    if (!transcript) return;
    setMessages((items) => items.map((item) => (item.id === messageId ? { ...item, text: transcript } : item)));
    void reply(transcript, history);
  };

  // Hold the mic to record and release to send. A quick tap locks recording
  // instead; tapping the send button then sends it.
  const pressRef = useRef<{ startedAt: number; starting: Promise<boolean> | null; wasLocked: boolean }>({ startedAt: 0, starting: null, wasLocked: false });
  const onMicIn = () => {
    if (voice.recording) {
      pressRef.current.wasLocked = true;
      return;
    }
    pressRef.current = { startedAt: Date.now(), starting: startVoice(), wasLocked: false };
  };
  const onMicOut = async () => {
    const press = pressRef.current;
    if (press.wasLocked) {
      press.wasLocked = false;
      await finishVoice();
      return;
    }
    // Measure the hold at release, before waiting for the microphone: asking
    // for the mic can take a moment and must not turn a tap into a hold.
    const heldMs = Date.now() - press.startedAt;
    const started = await press.starting;
    press.starting = null;
    if (!started) return;
    if (heldMs >= 400) await finishVoice();
    else setLocked(true);
  };
  const cancelVoice = () => {
    setLocked(false);
    voice.cancel();
  };

  const callSupport = async () => {
    if (!supportPhone) {
      Alert.alert(t.call, t.noPhone);
      return;
    }
    try {
      await Linking.openURL(`tel:${supportPhone}`);
    } catch (error) {
      console.error('Could not open dialer:', error);
    }
  };

  const clearChat = () => {
    const run = () => setMessages([]);
    Alert.alert(t.clear, t.clearConfirm, [{ text: t.cancel, style: 'cancel' }, { text: t.clear, style: 'destructive', onPress: run }]);
  };

  const lastAssistant = [...messages].reverse().find((item) => item.role === 'assistant');
  const chips = messages.length === 0 ? quickQuestions(language, role) : (!busy && lastAssistant === messages[messages.length - 1] ? lastAssistant?.suggestions ?? [] : []);
  const canSend = Boolean(draft.trim() || image);

  return (
    <View style={[styles.wrap, { height: chatHeight }]}>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <MaterialCommunityIcons name="robot-happy-outline" size={24} color="#FFFFFF" />
          <View style={[styles.presence, { backgroundColor: aiOnline ? '#0B7A48' : aiOnline === false ? '#97A39C' : '#97A39C' }]} />
        </View>
        <View style={styles.headerText}>
          <Text style={styles.title}>{t.title}</Text>
          <Text style={styles.status}>{aiOnline === null ? t.checking : aiOnline ? t.online : t.offline}</Text>
        </View>
        {messages.length > 0 && (
          <Pressable onPress={clearChat} accessibilityRole="button" accessibilityLabel={t.clear} style={styles.headerButton}>
            <MaterialCommunityIcons name="delete-outline" size={20} color="#5D6A62" />
          </Pressable>
        )}
      </View>

      <ScrollView ref={scrollRef} style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
        {messages.length === 0 && (
          <View style={[styles.bubble, styles.botBubble]}>
            <Text style={styles.botText}>{t.welcome}</Text>
          </View>
        )}
        {messages.map((message) => {
          const mine = message.role === 'user';
          return (
            <View key={message.id} style={[styles.bubble, mine ? styles.userBubble : styles.botBubble]}>
              {!!message.imageUri && <Image source={{ uri: message.imageUri }} style={styles.image} />}
              {!!message.audioUri && (
                <VoiceMessage uri={message.audioUri} durationSeconds={message.audioDurationSeconds ?? 0} isUser={mine} />
              )}
              {!message.audioUri && !message.text && mine && <Text style={styles.userText}>🎤 {t.voiceNote}</Text>}
              {!!message.text && (
                <Text style={[mine ? styles.userText : styles.botText, !!message.audioUri && styles.transcript]} lang={message.lang}>
                  {message.audioUri ? `“${message.text}”` : message.text}
                </Text>
              )}
              {message.escalate && (
                <Pressable onPress={callSupport} style={styles.callButton} accessibilityRole="button">
                  <MaterialCommunityIcons name="phone" size={15} color="#FFFFFF" />
                  <Text style={styles.callText}>{t.call}</Text>
                </Pressable>
              )}
              <Text style={[styles.time, mine && styles.userTime]}>{clock(message.at)}</Text>
            </View>
          );
        })}
        {busy && (
          <View style={[styles.bubble, styles.botBubble, styles.typingBubble]}>
            <TypingDots />
            <Text style={styles.typingText}>{t.typing}</Text>
          </View>
        )}
      </ScrollView>

      {chips.length > 0 && !voice.recording && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chips} contentContainerStyle={styles.chipsContent}>
          {chips.map((chip) => (
            <Pressable key={chip} onPress={() => send(chip)} style={styles.chip} accessibilityRole="button">
              <Text style={styles.chipText}>{chip}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {!!image && (
        <View style={styles.attachment}>
          <Image source={{ uri: image.uri }} style={styles.attachmentImage} />
          <Text style={styles.attachmentText}>{t.imageAttached}</Text>
          <Pressable onPress={() => setImage(null)} accessibilityRole="button" accessibilityLabel={t.cancel} style={styles.headerButton}>
            <MaterialCommunityIcons name="close" size={18} color="#5D6A62" />
          </Pressable>
        </View>
      )}

      <View style={[styles.inputBar, voice.recording && styles.recordBar]}>
        {voice.recording ? (
          <>
            <Pressable onPress={cancelVoice} accessibilityRole="button" accessibilityLabel={t.cancel} style={styles.recordCancel}>
              <MaterialCommunityIcons name="delete-outline" size={21} color="#DC2626" />
            </Pressable>
            <View style={styles.recordInfo}>
              <View style={styles.recordRow}>
                <View style={styles.recordDot} />
                <Text style={styles.recordTime}>{formatSeconds(voice.elapsed)}</Text>
              </View>
              <Text style={styles.recordLive} numberOfLines={1}>{locked ? t.tapToSend : t.releaseToSend}</Text>
            </View>
          </>
        ) : (
          <>
            <Pressable onPress={() => void pickImage()} disabled={busy} accessibilityRole="button" accessibilityLabel={t.imageAttached} style={styles.iconButton}>
              <MaterialCommunityIcons name="image-plus" size={22} color="#0B7A48" />
            </Pressable>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t.input}
              placeholderTextColor="#97A39C"
              multiline
              style={styles.input}
              onKeyPress={(event) => {
                const native = event.nativeEvent as { key: string; shiftKey?: boolean };
                if (Platform.OS === 'web' && native.key === 'Enter' && !native.shiftKey) {
                  (event as unknown as { preventDefault?: () => void }).preventDefault?.();
                  send();
                }
              }}
            />
          </>
        )}
        {canSend && !voice.recording ? (
          <Pressable onPress={() => send()} disabled={busy} accessibilityRole="button" accessibilityLabel="Send" style={[styles.roundButton, busy && styles.roundDisabled]}>
            {busy ? <ActivityIndicator color="#FFFFFF" size="small" /> : <MaterialCommunityIcons name="send" size={20} color="#FFFFFF" />}
          </Pressable>
        ) : (
          <Pressable
            onPressIn={onMicIn}
            onPressOut={() => { void onMicOut(); }}
            accessibilityRole="button"
            accessibilityLabel={voice.recording ? 'Send voice' : t.voiceNote}
            style={[styles.roundButton, voice.recording ? styles.micActive : styles.micButton]}
          >
            <MaterialCommunityIcons name={voice.recording ? 'send' : 'microphone'} size={22} color="#FFFFFF" />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E3EAE5',
    overflow: 'hidden',
    shadowColor: '#15211A',
    shadowOpacity: 0.06,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#E3EAE5' },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#0B7A48', alignItems: 'center', justifyContent: 'center' },
  presence: { position: 'absolute', right: 0, bottom: 0, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: '#FFFFFF' },
  headerText: { flex: 1 },
  title: { color: '#15211A', fontSize: 16, fontWeight: '600' },
  status: { color: '#5D6A62', fontSize: 12, marginTop: 2 },
  headerButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F2' },
  list: { flex: 1, backgroundColor: '#F1F5F2' },
  listContent: { flexGrow: 1, justifyContent: 'flex-end', padding: 14, gap: 8 },
  bubble: { maxWidth: '86%', paddingHorizontal: 13, paddingTop: 9, paddingBottom: 6, borderRadius: 12 },
  botBubble: { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', borderBottomLeftRadius: 6 },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#0B7A48', borderBottomRightRadius: 6 },
  botText: { color: '#15211A', fontSize: 14, lineHeight: 20 },
  userText: { color: '#FFFFFF', fontSize: 14, lineHeight: 20 },
  transcript: { marginTop: 6, fontStyle: 'italic', opacity: 0.92 },
  time: { alignSelf: 'flex-end', color: '#97A39C', fontSize: 10, marginTop: 3 },
  userTime: { color: 'rgba(255,255,255,0.7)' },
  image: { width: 200, height: 150, borderRadius: 12, marginBottom: 6 },
  callButton: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, marginTop: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: '#0B7A48' },
  callText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  typingBubble: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 9 },
  typingText: { color: '#5D6A62', fontSize: 12 },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#0B7A48' },
  chips: { flexGrow: 0, borderTopWidth: 1, borderTopColor: '#E3EAE5' },
  chipsContent: { gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  chip: { paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999, backgroundColor: '#F1F5F2', borderWidth: 1, borderColor: '#E3EAE5' },
  chipText: { color: '#15211A', fontSize: 13, fontWeight: '700' },
  attachment: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 12, marginTop: 8, padding: 8, borderRadius: 14, backgroundColor: '#F1F5F2' },
  attachmentImage: { width: 40, height: 40, borderRadius: 8 },
  attachmentText: { flex: 1, color: '#5D6A62', fontSize: 13, fontWeight: '600' },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: '#E3EAE5' },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F2' },
  input: { flex: 1, minHeight: 44, maxHeight: 120, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 12, borderRadius: 22, backgroundColor: '#F1F5F2', color: '#15211A', fontSize: 15 },
  roundButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B7A48' },
  micButton: { backgroundColor: '#0B7A48' },
  micActive: { backgroundColor: '#0B7A48', transform: [{ scale: 1.12 }] },
  roundDisabled: { opacity: 0.55 },
  recordBar: { alignItems: 'center', borderTopColor: '#F1F5F2', backgroundColor: '#F1F5F2' },
  recordCancel: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F2' },
  recordInfo: { flex: 1 },
  recordRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  recordDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#DC2626' },
  recordTime: { color: '#DC2626', fontSize: 14, fontWeight: '600' },
  recordLive: { color: '#5D6A62', fontSize: 13, marginTop: 2 },
});
