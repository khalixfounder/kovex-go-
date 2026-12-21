import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Linking, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Alert, nameIn, Pressable, Text, useReaderLanguage } from '../i18n';
import Svg, { Circle } from 'react-native-svg';
import {
  EMERGENCY_NUMBERS,
  SOS_HOLD_MS,
  SOS_REASONS,
  type SosPosition,
  type SosReason,
  buildSosMessage,
  smsUrl,
  sosLang,
  sosReasonLabel,
} from '../domain/sos';
import { openWhatsApp } from '../shared/contact';
import { colors } from '../shared/theme';
import { type SosPermission, sosLocationPermission, useSos } from './useSos';

// The driver's red SOS button. It only fires after a 3-second hold, so a pocket
// tap never calls anyone. Firing records the SOS at once and opens a sheet with
// 112/102/103 and a prefilled location message to the driver's trusted people.

type Props = {
  me: { phone: string; name: string };
  language: string;
  trip?: { id: string; route: string };
  variant: 'floating' | 'round';
  onEditContacts: () => void;
  /** True from the start of a hold until the hold is let go early or the sheet closes. */
  onActiveChange?: (active: boolean) => void;
  /** Called when the driver closes the sheet. */
  onSheetClosed?: () => void;
  /** Keep the "hold for 3 seconds" hint showing (after the order card's SOS). */
  showHint?: boolean;
};

type Locating = 'pending' | 'found' | 'failed';

const COPY = {
  hint: { uz: '3 soniya bosib turing', ru: 'Удерживайте 3 секунды', en: 'Hold for 3 seconds' },
  label: { uz: 'SOS — 3 soniya bosib turing', ru: 'SOS — удерживайте 3 секунды', en: 'SOS — hold for 3 seconds' },
  sub: { uz: 'Favqulodda yordam', ru: 'Экстренная помощь', en: 'Emergency help' },
  call: { uz: '112 ga qo‘ng‘iroq', ru: 'Позвонить 112', en: 'Call 112' },
  police: { uz: 'Politsiya', ru: 'Полиция', en: 'Police' },
  ambulance: { uz: 'Tez yordam', ru: 'Скорая', en: 'Ambulance' },
  message: { uz: 'Yaqinlarimga xabar', ru: 'Сообщить близким', en: 'Message my people' },
  addPeople: { uz: 'Yaqinlarni qo‘shish', ru: 'Добавить близких', en: 'Add my people' },
  noPeople: { uz: 'Joylashuvni yuborish uchun yaqinlaringizni qo‘shing', ru: 'Добавьте близких, чтобы отправлять им местоположение', en: 'Add your people to send them your location' },
  reason: { uz: 'Nima bo‘ldi? (ixtiyoriy)', ru: 'Что случилось? (необязательно)', en: 'What happened? (optional)' },
  where: { uz: 'Joylashuvingiz', ru: 'Ваше местоположение', en: 'Your location' },
  locating: { uz: 'Joylashuv aniqlanmoqda…', ru: 'Определяем местоположение…', en: 'Finding your location…' },
  failed: { uz: 'Joylashuv aniqlanmadi', ru: 'Местоположение не определено', en: 'Location not found' },
  safe: { uz: 'Men xavfsizman', ru: 'Я в безопасности', en: 'I’m safe' },
  retry: { uz: 'Qayta urinish', ru: 'Повторить', en: 'Try again' },
  settings: { uz: 'Sozlamalar', ru: 'Настройки', en: 'Settings' },
  deniedWeb: { uz: 'Brauzer joylashuvni bloklagan. Manzil satridagi belgini bosib, joylashuvga ruxsat bering.', ru: 'Браузер блокирует геолокацию. Нажмите на значок в адресной строке и разрешите доступ к местоположению.', en: 'The browser blocks location. Tap the icon in the address bar and allow location.' },
  deniedApp: { uz: 'Telefon sozlamalarida ilovaga joylashuvga ruxsat bering.', ru: 'Разрешите приложению доступ к местоположению в настройках телефона.', en: 'Allow location for the app in your phone settings.' },
  prompt: { uz: 'Joylashuvga ruxsat so‘ralmoqda — «Ruxsat berish»ni bosing.', ru: 'Запрашивается доступ к местоположению — нажмите «Разрешить».', en: 'Location access is being requested — tap “Allow”.' },
  unavailable: { uz: 'Qurilmada joylashuv xizmati o‘chiq bo‘lishi mumkin. Uni yoqib, «Qayta urinish»ni bosing.', ru: 'Возможно, на устройстве выключена служба геолокации. Включите её и нажмите «Повторить».', en: 'Location services may be off on this device. Turn them on and tap “Try again”.' },
  a11yHint: { uz: 'Bosib turing yoki ekran o‘quvchi menyusidan «SOS yuborish» ni tanlang', ru: 'Удерживайте или выберите «Отправить SOS» в меню экранного диктора', en: 'Hold, or choose “Send SOS” from the screen reader actions' },
  a11yAction: { uz: 'SOS yuborish', ru: 'Отправить SOS', en: 'Send SOS' },
  fired: { uz: 'SOS yoqildi', ru: 'SOS включён', en: 'SOS started' },
  noDialer: { uz: 'Qo‘ng‘iroq qilib bo‘lmadi. Boshqa telefondan {n} ga qo‘ng‘iroq qiling.', ru: 'Не удалось позвонить. Позвоните на {n} с другого телефона.', en: 'Could not place the call. Call {n} from another phone.' },
  driver: { uz: 'Haydovchi', ru: 'Водитель', en: 'Driver' },
};

export default function SosButton({ me, language, trip, variant, onEditContacts, onActiveChange, onSheetClosed, showHint: keepHint }: Props) {
  const lang = sosLang(language);
  const reader = useReaderLanguage();
  const { contacts, record, updateEvent, locate } = useSos(me.phone);
  const [progress, setProgress] = useState(0);
  const [hint, setHint] = useState(false);
  const [open, setOpen] = useState(false);
  const [eventAt, setEventAt] = useState(new Date());
  const [reason, setReason] = useState<SosReason>('emergency');
  const [position, setPosition] = useState<SosPosition | null>(null);
  const [locating, setLocating] = useState<Locating>('pending');
  const [permission, setPermission] = useState<SosPermission>('unknown');
  const eventId = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const justFired = useRef(false);
  const active = useRef(false);
  const activeChange = useRef(onActiveChange);
  activeChange.current = onActiveChange;

  const setActive = (value: boolean) => {
    if (active.current === value) return;
    active.current = value;
    activeChange.current?.(value);
  };

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    if (active.current) activeChange.current?.(false);
  }, []);

  // The sheet says "not found" after 8 s so the driver is never left waiting,
  // but the request keeps running for a minute: a permission answered late or
  // a slow GPS still fills in the sheet and the SOS record.
  const findPosition = (id: string) => {
    setLocating('pending');
    void sosLocationPermission().then((state) => { if (eventId.current === id) setPermission(state); });
    const giveUp = setTimeout(() => {
      if (eventId.current === id) setLocating((current) => (current === 'pending' ? 'failed' : current));
    }, 8000);
    void locate(60000).then((found) => {
      clearTimeout(giveUp);
      if (eventId.current !== id) return;
      if (found) {
        setPosition(found);
        setLocating('found');
        setPermission('granted');
        updateEvent(id, { position: found });
      } else {
        setLocating((current) => (current === 'found' ? current : 'failed'));
        void sosLocationPermission().then((state) => { if (eventId.current === id) setPermission(state); });
      }
    });
  };

  const fire = () => {
    const event = record({ reason: 'emergency', position: null, tripId: trip?.id, tripRoute: trip?.route });
    eventId.current = event.id;
    setEventAt(new Date(event.at));
    setReason('emergency');
    setPosition(null);
    setActive(true);
    setOpen(true);
    AccessibilityInfo.announceForAccessibility(COPY.fired[lang]);
    findPosition(event.id);
  };

  const closeSheet = () => {
    setOpen(false);
    setActive(false);
    onSheetClosed?.();
  };

  const startHold = () => {
    if (timer.current) return;
    justFired.current = false;
    setHint(false);
    setActive(true);
    const started = Date.now();
    timer.current = setInterval(() => {
      const value = Math.min(1, (Date.now() - started) / SOS_HOLD_MS);
      setProgress(value);
      if (value >= 1) {
        if (timer.current) clearInterval(timer.current);
        timer.current = null;
        setProgress(0);
        justFired.current = true;
        setTimeout(() => { justFired.current = false; }, 800);
        fire();
      }
    }, 50);
  };

  const showHint = () => {
    setHint(true);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => setHint(false), 2000);
  };

  const endHold = () => {
    if (!timer.current) return;
    clearInterval(timer.current);
    timer.current = null;
    setProgress(0);
    setActive(false);
    showHint();
  };

  // A quick tap may never reach onPressIn on the web; onPress still fires, so
  // it shows the hint too. Right after a completed hold it stays quiet.
  const tapped = () => {
    if (justFired.current) { justFired.current = false; return; }
    showHint();
  };

  const chooseReason = (next: SosReason) => {
    const value = reason === next ? 'emergency' : next;
    setReason(value);
    if (eventId.current) updateEvent(eventId.current, { reason: value });
  };

  const message = () => buildSosMessage({
    name: me.name.trim() || COPY.driver[lang],
    reason,
    lang,
    position,
    tripRoute: trip?.route,
    at: eventAt,
  });

  const call = (number: string) => {
    Linking.openURL(`tel:${number}`).catch(() => {
      Alert.alert('SOS', COPY.noDialer[lang].replace('{n}', number));
    });
  };
  const sendSms = (phones: string[]) => {
    const platform = Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
    void Linking.openURL(smsUrl(phones, message(), platform)).catch(() => undefined);
  };
  // Close the sheet first and open the contacts once it is gone, so two native
  // modals (sheet and navigator) are never dismissed in the same moment.
  const editContacts = () => {
    closeSheet();
    setTimeout(onEditContacts, 450);
  };

  const size = variant === 'floating' ? 64 : 48;
  const stroke = variant === 'floating' ? 4 : 3;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const holding = progress > 0;
  const secondsLeft = Math.max(1, Math.ceil((1 - progress) * (SOS_HOLD_MS / 1000)));

  return (
    <>
      <View style={variant === 'floating' ? s.floatingWrap : s.roundWrap} pointerEvents="box-none">
        {(hint || (keepHint && !holding)) && (
          <View style={s.hint} pointerEvents="none">
            <Text style={s.hintText}>{COPY.hint[lang]}</Text>
          </View>
        )}
        <Pressable
          onPressIn={startHold}
          onPressOut={endHold}
          onPress={tapped}
          accessibilityRole="button"
          accessibilityLabel={COPY.label[lang]}
          accessibilityHint={COPY.a11yHint[lang]}
          accessibilityActions={[{ name: 'longpress', label: COPY.a11yAction[lang] }, { name: 'sos', label: COPY.a11yAction[lang] }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'longpress' || e.nativeEvent.actionName === 'sos') fire();
          }}
          style={[s.button, { width: size, height: size, borderRadius: size / 2 }, holding && s.buttonHolding]}
        >
          <Svg width={size} height={size} style={StyleSheet.absoluteFill} pointerEvents="none">
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke="#FFFFFF"
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={circumference * (1 - progress)}
              strokeLinecap="round"
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
              opacity={holding ? 1 : 0}
            />
          </Svg>
          <Text style={[s.buttonText, variant === 'round' && s.buttonTextSmall]}>{holding ? secondsLeft : 'SOS'}</Text>
        </Pressable>
      </View>

      <Modal visible={open} animationType="slide" onRequestClose={closeSheet}>
        <View style={s.sheet}>
          <View style={s.header}>
            <MaterialCommunityIcons name="alarm-light-outline" size={30} color="#FFFFFF" />
            <View style={{ flex: 1 }}>
              <Text style={s.headerTitle}>SOS</Text>
              <Text style={s.headerSub}>{COPY.sub[lang]}</Text>
            </View>
          </View>
          <ScrollView contentContainerStyle={s.body}>
            <Pressable onPress={() => call(EMERGENCY_NUMBERS.general)} style={s.callBig} accessibilityRole="button">
              <MaterialCommunityIcons name="phone" size={26} color="#FFFFFF" />
              <Text style={s.callBigText}>{COPY.call[lang]}</Text>
            </Pressable>
            <View style={s.row}>
              <Pressable onPress={() => call(EMERGENCY_NUMBERS.police)} style={s.callSmall} accessibilityRole="button">
                <MaterialCommunityIcons name="police-badge-outline" size={20} color={colors.danger} />
                <Text style={s.callSmallText}>{EMERGENCY_NUMBERS.police} {COPY.police[lang]}</Text>
              </Pressable>
              <Pressable onPress={() => call(EMERGENCY_NUMBERS.ambulance)} style={s.callSmall} accessibilityRole="button">
                <MaterialCommunityIcons name="ambulance" size={20} color={colors.danger} />
                <Text style={s.callSmallText}>{EMERGENCY_NUMBERS.ambulance} {COPY.ambulance[lang]}</Text>
              </Pressable>
            </View>

            {contacts.length > 0 ? (
              <>
                <Pressable onPress={() => sendSms(contacts.map((c) => c.phone))} style={s.message} accessibilityRole="button">
                  <MaterialCommunityIcons name="message-alert-outline" size={22} color="#FFFFFF" />
                  <Text style={s.messageText}>{COPY.message[lang]}</Text>
                </Pressable>
                {contacts.map((contact) => (
                  <View key={contact.phone} style={s.person}>
                    <Text style={s.personName} numberOfLines={1}>{contact.name}</Text>
                    <Pressable
                      onPress={() => sendSms([contact.phone])}
                      style={s.whats}
                      accessibilityRole="button"
                      accessibilityLabel={`SMS: ${nameIn(reader, contact.name)}`}
                      translate="none"
                    >
                      <MaterialCommunityIcons name="message-text-outline" size={18} color={colors.brand} />
                      <Text style={s.whatsText}>SMS</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => openWhatsApp(contact.phone, message())}
                      style={s.whats}
                      accessibilityRole="button"
                      accessibilityLabel={`WhatsApp: ${nameIn(reader, contact.name)}`}
                      translate="none"
                    >
                      <MaterialCommunityIcons name="whatsapp" size={18} color={colors.brand} />
                      <Text style={s.whatsText}>WhatsApp</Text>
                    </Pressable>
                  </View>
                ))}
              </>
            ) : (
              <>
                <Pressable onPress={editContacts} style={s.addPeople} accessibilityRole="button">
                  <MaterialCommunityIcons name="account-plus-outline" size={22} color={colors.brand} />
                  <Text style={s.addPeopleText}>{COPY.addPeople[lang]}</Text>
                </Pressable>
                <Text style={s.note}>{COPY.noPeople[lang]}</Text>
              </>
            )}

            <Text style={s.label}>{COPY.reason[lang]}</Text>
            <View style={s.chips}>
              {SOS_REASONS.filter((r) => r !== 'emergency').map((r) => (
                <Pressable
                  key={r}
                  onPress={() => chooseReason(r)}
                  style={[s.chip, reason === r && s.chipActive]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: reason === r }}
                >
                  <Text style={[s.chipText, reason === r && s.chipTextActive]}>{sosReasonLabel(r, lang)}</Text>
                </Pressable>
              ))}
            </View>

            <View style={s.where}>
              <MaterialCommunityIcons
                name={locating === 'found' ? 'crosshairs-gps' : locating === 'failed' ? 'crosshairs-off' : 'crosshairs'}
                size={20}
                color={locating === 'failed' ? colors.danger : colors.ink2}
              />
              <Text style={s.whereText}>
                {locating === 'found' && position
                  ? `${COPY.where[lang]}: ${position.latitude.toFixed(2)}, ${position.longitude.toFixed(2)}${position.accuracy != null ? ` (±${Math.round(position.accuracy)} m)` : ''}`
                  : locating === 'failed' ? COPY.failed[lang] : COPY.locating[lang]}
              </Text>
              {locating === 'failed' && eventId.current && (
                <Pressable onPress={() => findPosition(eventId.current!)} style={s.retry} accessibilityRole="button">
                  <Text style={s.retryText}>{COPY.retry[lang]}</Text>
                </Pressable>
              )}
            </View>
            {locating !== 'found' && (permission === 'prompt' || locating === 'failed') && (
              <View style={s.fix}>
                <Text style={s.fixText}>
                  {permission === 'denied'
                    ? (Platform.OS === 'web' ? COPY.deniedWeb[lang] : COPY.deniedApp[lang])
                    : permission === 'prompt' ? COPY.prompt[lang] : COPY.unavailable[lang]}
                </Text>
                {permission === 'denied' && Platform.OS !== 'web' && (
                  <Pressable onPress={() => { void Linking.openSettings(); }} style={s.retry} accessibilityRole="button">
                    <Text style={s.retryText}>{COPY.settings[lang]}</Text>
                  </Pressable>
                )}
              </View>
            )}

            <Pressable onPress={closeSheet} style={s.safe} accessibilityRole="button">
              <Text style={s.safeText}>{COPY.safe[lang]}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}

const noSelect = Platform.OS === 'web' ? ({ userSelect: 'none', touchAction: 'none' } as object) : {};

const s = StyleSheet.create({
  floatingWrap: { position: 'absolute', right: 18, bottom: 28, zIndex: 900, alignItems: 'flex-end' },
  roundWrap: { alignItems: 'flex-end' },
  button: {
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#7F1D1D',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
    ...noSelect,
  },
  buttonHolding: { backgroundColor: '#B91C1C', transform: [{ scale: 1.08 }] },
  buttonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '800', letterSpacing: 0.5 },
  buttonTextSmall: { fontSize: 14 },
  hint: { position: 'absolute', right: '100%', marginRight: 10, top: 6, backgroundColor: colors.ink, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 },
  hintText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600', ...(Platform.OS === 'web' ? ({ whiteSpace: 'nowrap' } as object) : {}) },
  sheet: { flex: 1, backgroundColor: '#FFFFFF' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.danger, paddingHorizontal: 22, paddingTop: Platform.OS === 'web' ? 24 : 60, paddingBottom: 22 },
  headerTitle: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  headerSub: { color: 'rgba(255,255,255,0.88)', fontSize: 15, marginTop: 2 },
  body: { padding: 20, gap: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
  callBig: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: colors.danger, borderRadius: 18, minHeight: 72 },
  callBigText: { color: '#FFFFFF', fontSize: 22, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 10 },
  callSmall: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 14, minHeight: 52, borderWidth: 1.5, borderColor: '#F5B5B5', backgroundColor: '#FEF2F2' },
  callSmallText: { color: '#991B1B', fontSize: 15, fontWeight: '700' },
  message: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.brand, borderRadius: 16, minHeight: 60, marginTop: 6 },
  messageText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  person: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  personName: { flex: 1, color: colors.ink, fontSize: 15, fontWeight: '600' },
  retry: { borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#FFFFFF' },
  fix: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: -4, paddingHorizontal: 4 },
  fixText: { flex: 1, color: colors.ink2, fontSize: 13, lineHeight: 18 },
  retryText: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  whats: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, paddingHorizontal: 12, paddingVertical: 8, maxWidth: '100%' },
  whatsText: { color: colors.ink, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  addPeople: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderRadius: 16, minHeight: 60, marginTop: 6, borderWidth: 1.5, borderColor: colors.brand, backgroundColor: colors.brandSoft },
  addPeopleText: { color: colors.brandDeep, fontSize: 18, fontWeight: '700' },
  note: { color: colors.ink2, fontSize: 13, textAlign: 'center' },
  label: { color: colors.ink2, fontSize: 14, fontWeight: '600', marginTop: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.lineStrong, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: '#FFFFFF' },
  chipActive: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },
  where: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.fill, borderRadius: 12, padding: 12, marginTop: 6 },
  whereText: { color: colors.ink, fontSize: 14, flex: 1 },
  safe: { alignItems: 'center', justifyContent: 'center', minHeight: 54, borderRadius: 14, borderWidth: 1, borderColor: colors.lineStrong, marginTop: 10 },
  safeText: { color: colors.ink, fontSize: 16, fontWeight: '700' },
});
