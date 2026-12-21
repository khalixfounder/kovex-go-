import { MaterialCommunityIcons } from '@expo/vector-icons';
import { isLanguage } from '../i18n/languages';
import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Pressable, Text, TextInput } from '../i18n';
import {
  callPhone, digitsOf, formatPhone, loadDealMessages, openWhatsApp, saveDealMessages, type DealMessage,
} from '../shared/contact';

// In-app chat between the two sides of one deal (shipper ↔ driver/company/broker).

type Lang = 'uz' | 'ru' | 'en';
export type ChatPeer = { name: string; phone?: string; roleLabel?: string };

type Props = {
  visible: boolean;
  threadId: string;
  me: { phone: string; name: string };
  peer: ChatPeer;
  subtitle?: string;
  language: string;
  onClose: () => void;
};

const t = {
  placeholder: { uz: 'Xabar yozing…', ru: 'Сообщение…', en: 'Message…' },
  empty: { uz: 'Salomlashing — yuklash vaqti, manzil yoki hujjatlarni shu yerda kelishib oling.', ru: 'Поздоровайтесь — договоритесь о времени погрузки, адресе и документах.', en: 'Say hello — agree on loading time, address and documents here.' },
  quick: {
    uz: ['Yo‘ldaman', 'Yetib keldim', '15 daqiqada yetaman', 'Yuk tayyormi?', 'Hujjatlarni yuboring'],
    ru: ['Я в пути', 'Я на месте', 'Буду через 15 минут', 'Груз готов?', 'Пришлите документы'],
    en: ['On my way', 'I have arrived', 'There in 15 min', 'Is the cargo ready?', 'Send the documents'],
  },
  noAnswer: { uz: 'Telefonni ko‘tarmasa — WhatsApp', ru: 'Не отвечает — WhatsApp', en: 'No answer? WhatsApp' },
  read: { uz: 'o‘qildi', ru: 'прочитано', en: 'read' },
};

const time = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function DealChat({ visible, threadId, me, peer, subtitle, language, onClose }: Props) {
  const lang: Lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const myKey = digitsOf(me.phone);
  const [messages, setMessages] = useState<DealMessage[]>([]);
  const [draft, setDraft] = useState('');
  const scroll = useRef<ScrollView>(null);

  const refresh = useCallback(async () => {
    const list = await loadDealMessages(threadId);
    // Mark the other side's messages as read.
    if (list.some((m) => m.from !== myKey && !m.read)) {
      const marked = list.map((m) => (m.from !== myKey ? { ...m, read: true } : m));
      await saveDealMessages(threadId, marked);
      setMessages(marked);
    } else {
      setMessages((current) => (current.length === list.length && current.every((m, i) => m.read === list[i].read) ? current : list));
    }
  }, [threadId, myKey]);

  useEffect(() => {
    if (!visible) return undefined;
    void refresh();
    const timer = setInterval(() => { void refresh(); }, 1500);
    const onStorage = () => { void refresh(); };
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('storage', onStorage);
    return () => {
      clearInterval(timer);
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
    };
  }, [visible, refresh]);

  useEffect(() => {
    const id = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50);
    return () => clearTimeout(id);
  }, [messages.length, visible]);

  const send = async (text: string) => {
    const body = text.trim();
    if (!body) return;
    setDraft('');
    const list = await loadDealMessages(threadId);
    const next = [...list, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, from: myKey, name: me.name, text: body, at: new Date().toISOString(), lang: isLanguage(language) ? language : undefined }];
    await saveDealMessages(threadId, next);
    setMessages(next);
  };

  const initial = (peer.name || '?').trim().charAt(0).toUpperCase();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { backgroundColor: '#0B7A48' }]}>
          <Pressable onPress={onClose} style={styles.back} accessibilityRole="button" accessibilityLabel={lang === 'ru' ? 'Назад' : lang === 'en' ? 'Back' : 'Orqaga'}>
            <MaterialCommunityIcons name="arrow-left" size={22} color="#FFFFFF" />
          </Pressable>
          <View style={styles.avatar}><Text style={styles.avatarText}>{initial}</Text></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1} translate="name">{peer.name}</Text>
            <Text style={styles.sub} numberOfLines={1}>
              {[peer.roleLabel, formatPhone(peer.phone)].filter(Boolean).join(' · ')}
            </Text>
          </View>
          {!!peer.phone && (
            <>
              <Pressable onPress={() => callPhone(peer.phone)} style={styles.headerAction} accessibilityRole="button" accessibilityLabel="Qo‘ng‘iroq">
                <MaterialCommunityIcons name="phone" size={20} color="#FFFFFF" />
              </Pressable>
              <Pressable onPress={() => openWhatsApp(peer.phone, subtitle)} style={[styles.headerAction, styles.waAction]} accessibilityRole="button" accessibilityLabel="WhatsApp">
                <MaterialCommunityIcons name="whatsapp" size={20} color="#FFFFFF" />
              </Pressable>
            </>
          )}
        </View>
        {!!subtitle && (
          <View style={styles.dealBar}>
            <MaterialCommunityIcons name="truck-fast-outline" size={16} color="#15211A" />
            <Text style={styles.dealText} numberOfLines={1}>{subtitle}</Text>
          </View>
        )}

        <ScrollView ref={scroll} style={styles.list} contentContainerStyle={styles.listContent}>
          {messages.length === 0 && (
            <View style={styles.emptyBox}>
              <MaterialCommunityIcons name="chat-processing-outline" size={36} color="#E3EAE5" />
              <Text style={styles.emptyText}>{t.empty[lang]}</Text>
            </View>
          )}
          {messages.map((m) => {
            const mine = m.from === myKey;
            return (
              <View key={m.id} style={[styles.bubbleRow, mine && styles.bubbleRowMine]}>
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]} lang={m.lang}>{m.text}</Text>
                  <View style={styles.metaRow}>
                    <Text style={[styles.bubbleTime, mine && styles.bubbleTimeMine]}>{time(m.at)}</Text>
                    {mine && <MaterialCommunityIcons name={m.read ? 'check-all' : 'check'} size={14} color={m.read ? '#E3EAE5' : '#E3EAE5'} accessibilityLabel={m.read ? t.read[lang] : undefined} />}
                  </View>
                </View>
              </View>
            );
          })}
        </ScrollView>

        {!!peer.phone && (
          <Pressable onPress={() => openWhatsApp(peer.phone, subtitle)} style={styles.waHint} accessibilityRole="button">
            <MaterialCommunityIcons name="whatsapp" size={16} color="#0B7A48" />
            <Text style={styles.waHintText}>{t.noAnswer[lang]}</Text>
          </Pressable>
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickRow} contentContainerStyle={styles.quickContent}>
          {t.quick[lang].map((q) => (
            <Pressable key={q} onPress={() => { void send(q); }} style={styles.quick} accessibilityRole="button">
              <Text style={styles.quickText}>{q}</Text>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder={t.placeholder[lang]}
            placeholderTextColor="#97A39C"
            style={styles.input}
            onSubmitEditing={() => { void send(draft); }}
            returnKeyType="send"
            accessibilityLabel={t.placeholder[lang]}
          />
          <Pressable onPress={() => { void send(draft); }} disabled={!draft.trim()} style={[styles.sendButton, !draft.trim() && { opacity: 0.45 }]} accessibilityRole="button" accessibilityLabel="Yuborish">
            <MaterialCommunityIcons name="send" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#E3EAE5' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: Platform.OS === 'web' ? 16 : 52, paddingBottom: 14, paddingHorizontal: 12 },
  back: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#0B7A48' },
  avatarText: { color: '#15211A', fontWeight: '600', fontSize: 17 },
  name: { color: '#FFFFFF', fontWeight: '600', fontSize: 16 },
  sub: { color: '#E3EAE5', fontSize: 12, marginTop: 2, fontWeight: '600' },
  headerAction: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.18)' },
  waAction: { backgroundColor: '#0B7A48' },
  dealBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 9, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E3EAE5' },
  dealText: { flex: 1, color: '#15211A', fontWeight: '700', fontSize: 13 },
  list: { flex: 1 },
  listContent: { padding: 14, gap: 6 },
  emptyBox: { alignItems: 'center', gap: 10, padding: 28 },
  emptyText: { textAlign: 'center', color: '#5D6A62', lineHeight: 20 },
  bubbleRow: { flexDirection: 'row', justifyContent: 'flex-start' },
  bubbleRowMine: { justifyContent: 'flex-end' },
  bubble: { maxWidth: '80%', paddingHorizontal: 12, paddingTop: 8, paddingBottom: 6, borderRadius: 12 },
  bubbleMine: { backgroundColor: '#0B7A48', borderBottomRightRadius: 6 },
  bubbleTheirs: { backgroundColor: '#FFFFFF', borderBottomLeftRadius: 6, shadowColor: '#15211A', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  bubbleText: { color: '#15211A', fontSize: 15, lineHeight: 20 },
  bubbleTextMine: { color: '#FFFFFF' },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 4, marginTop: 2 },
  bubbleTime: { color: '#97A39C', fontSize: 11 },
  bubbleTimeMine: { color: '#E3EAE5' },
  waHint: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, backgroundColor: '#F1F5F2', marginBottom: 6 },
  waHintText: { color: '#0B7A48', fontWeight: '700', fontSize: 12 },
  quickRow: { flexGrow: 0 },
  quickContent: { paddingHorizontal: 12, gap: 8, paddingBottom: 8 },
  quick: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5' },
  quickText: { color: '#15211A', fontWeight: '700', fontSize: 13 },
  composer: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, paddingBottom: Platform.OS === 'ios' ? 28 : 12, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E3EAE5' },
  input: { flex: 1, minHeight: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: '#F1F5F2', color: '#15211A', fontSize: 15 },
  sendButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#0B7A48', alignItems: 'center', justifyContent: 'center' },
});
