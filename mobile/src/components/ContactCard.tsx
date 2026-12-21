import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Pressable, Text, useNameText, useTranslated } from '../i18n';
import { callPhone, dealThreadId, formatPhone, openWhatsApp, unreadFor } from '../shared/contact';
import DealChat from './DealChat';

// The other side of a deal: name, phone, and call / WhatsApp / in-app chat.

type Props = {
  loadId: string;
  me: { phone: string; name: string };
  peer: { name: string; phone?: string; roleLabel?: string };
  subtitle?: string;
  language: string;
  compact?: boolean;
};

export default function ContactCard({ loadId, me, peer, subtitle, language, compact }: Props) {
  const lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const threadId = dealThreadId(loadId, me.phone, peer.phone || peer.name);
  const [chatOpen, setChatOpen] = useState(false);
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    if (chatOpen) { setUnread(0); return undefined; }
    let alive = true;
    const check = () => { void unreadFor(threadId, me.phone).then((n) => { if (alive) setUnread(n); }); };
    check();
    const timer = setInterval(check, 2500);
    return () => { alive = false; clearInterval(timer); };
  }, [threadId, me.phone, chatOpen]);

  const label = {
    call: { uz: 'Qo‘ng‘iroq', ru: 'Позвонить', en: 'Call' }[lang],
    chat: { uz: 'Chat', ru: 'Чат', en: 'Chat' }[lang],
  };
  // Spoken labels: the verb is translated, the name only changes script, never sent to the translator.
  const shownName = useNameText(peer.name);
  const callLabel = `${useTranslated(label.call) ?? label.call} ${shownName}`;
  const chatLabel = `${useTranslated(label.chat) ?? label.chat} ${shownName}`;
  const initial = (peer.name || '?').trim().charAt(0).toUpperCase();

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.top}>
        <View style={[styles.avatarRing, { backgroundColor: '#E3EAE5' }]}>
          <View style={styles.avatar}><Text style={styles.avatarText}>{initial}</Text></View>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1} translate="name">{peer.name}</Text>
          <Text style={styles.phone} numberOfLines={1} selectable>
            {[peer.roleLabel, formatPhone(peer.phone)].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        {!!peer.phone && (
          <Pressable onPress={() => callPhone(peer.phone)} style={[styles.action, styles.call]} accessibilityRole="button" accessibilityLabel={callLabel} translate="none">
            <MaterialCommunityIcons name="phone" size={17} color="#FFFFFF" />
            {!compact && <Text style={styles.actionText}>{label.call}</Text>}
          </Pressable>
        )}
        {!!peer.phone && (
          <Pressable onPress={() => openWhatsApp(peer.phone, subtitle)} style={[styles.action, styles.wa]} accessibilityRole="button" accessibilityLabel={`WhatsApp ${shownName}`} translate="none">
            <MaterialCommunityIcons name="whatsapp" size={18} color="#FFFFFF" />
            {!compact && <Text style={styles.actionText}>WhatsApp</Text>}
          </Pressable>
        )}
        <Pressable onPress={() => setChatOpen(true)} style={[styles.action, styles.chat]} accessibilityRole="button" accessibilityLabel={chatLabel} translate="none">
          <MaterialCommunityIcons name="chat-processing" size={17} color="#FFFFFF" />
          {!compact && <Text style={styles.actionText}>{label.chat}</Text>}
          {unread > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{unread}</Text></View>}
        </Pressable>
      </View>
      <DealChat
        visible={chatOpen}
        threadId={threadId}
        me={me}
        peer={peer}
        subtitle={subtitle}
        language={language}
        onClose={() => setChatOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 14, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', shadowColor: '#15211A', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  cardCompact: { padding: 10, gap: 8, borderRadius: 14, shadowOpacity: 0 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarRing: { width: 44, height: 44, borderRadius: 22, padding: 2 },
  avatar: { flex: 1, borderRadius: 12, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#15211A', fontWeight: '600', fontSize: 16 },
  name: { color: '#15211A', fontWeight: '600', fontSize: 15 },
  phone: { color: '#5D6A62', fontWeight: '600', fontSize: 13, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 40, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  actionText: { color: '#FFFFFF', fontWeight: '600', fontSize: 13 },
  call: { backgroundColor: '#0B7A48' },
  wa: { backgroundColor: '#0B7A48' },
  chat: { backgroundColor: '#0B7A48' },
  badge: { position: 'absolute', top: -6, right: -4, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '600' },
});
