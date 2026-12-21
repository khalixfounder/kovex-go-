import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';
import { Alert, nameIn, peekTranslation, Pressable, Text, TextInput, useReaderLanguage, useTranslated } from '../i18n';
import { type AddContactError, MAX_SOS_CONTACTS, mapsLink, sosLang, sosReasonLabel } from '../domain/sos';
import { formatPhone } from '../shared/contact';
import { styles } from '../shared/styles';
import { colors } from '../shared/theme';
import { primeSosLocation, useSos } from './useSos';

// Profile → "SOS kontaktlari": up to three people who get the driver's location
// when SOS is pressed, and the list of past SOS events.

const pad = (n: number) => String(n).padStart(2, '0');
const when = (iso: string) => {
  const d = new Date(iso);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function SosContacts({ phoneKey, language }: { phoneKey: string; language: string }) {
  const lang = sosLang(language);
  const t = (uz: string, ru: string, en: string) => (lang === 'ru' ? ru : lang === 'en' ? en : uz);
  const reader = useReaderLanguage();
  const removeWord = t('O‘chirish', 'Удалить', 'Remove');
  const removeLabel = useTranslated(removeWord) ?? removeWord;
  const { contacts, log, addContact, removeContact } = useSos(phoneKey);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<AddContactError | null>(null);

  const errorText: Record<AddContactError, string> = {
    name: t('Ismni yozing', 'Укажите имя', 'Enter a name'),
    phone: t('Telefon raqami noto‘g‘ri', 'Неверный номер телефона', 'That phone number is not valid'),
    duplicate: t('Bu raqam allaqachon bor', 'Этот номер уже добавлен', 'This number is already added'),
    full: t(`Ko‘pi bilan ${MAX_SOS_CONTACTS} ta kontakt`, `Не больше ${MAX_SOS_CONTACTS} контактов`, `Up to ${MAX_SOS_CONTACTS} contacts`),
  };

  const submit = () => {
    const result = addContact({ name, phone });
    if (!result.ok) { setError(result.error); return; }
    // Ask for location now, not for the first time in an emergency.
    if (contacts.length === 0) primeSosLocation();
    setError(null);
    setName('');
    setPhone('');
  };

  const confirmRemove = (contactPhone: string, contactName: string) => {
    const title = t('Kontaktni o‘chirish', 'Удалить контакт', 'Remove contact');
    const body = t(`${contactName} SOS ro‘yxatidan o‘chirilsinmi?`, `Удалить ${contactName} из SOS-контактов?`, `Remove ${contactName} from SOS contacts?`);
    if (Platform.OS === 'web') {
      if (window.confirm(peekTranslation(`${title}\n\n${body}`))) removeContact(contactPhone);
      return;
    }
    Alert.alert(title, body, [
      { text: t('Bekor', 'Отмена', 'Cancel'), style: 'cancel' },
      { text: t('O‘chirish', 'Удалить', 'Remove'), style: 'destructive', onPress: () => removeContact(contactPhone) },
    ]);
  };

  return (
    <>
      <View style={styles.profileCard}>
        <View style={s.head}>
          <View style={s.headIcon}><MaterialCommunityIcons name="shield-alert-outline" size={22} color={colors.danger} /></View>
          <Text style={styles.sectionTitle}>{t('SOS kontaktlari', 'SOS-контакты', 'SOS contacts')}</Text>
        </View>
        <Text style={styles.settingsSectionHint}>
          {t(
            'SOS bosilganda shu odamlarga joylashuvingiz yuboriladi.',
            'При нажатии SOS этим людям уйдёт ваше местоположение.',
            'When you press SOS, these people get your location.',
          )}
        </Text>

        {contacts.map((contact) => (
          <View key={contact.phone} style={s.contact}>
            <View style={s.avatar}><Text style={s.avatarText}>{contact.name.slice(0, 1).toUpperCase()}</Text></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={s.contactName} numberOfLines={1}>{contact.name}</Text>
              <Text style={s.contactPhone}>{formatPhone(contact.phone)}</Text>
            </View>
            <Pressable
              onPress={() => confirmRemove(contact.phone, contact.name)}
              style={s.remove}
              accessibilityRole="button"
              accessibilityLabel={`${removeLabel}: ${nameIn(reader, contact.name)}`}
              translate="none"
            >
              <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.ink2} />
            </Pressable>
          </View>
        ))}

        {contacts.length < MAX_SOS_CONTACTS && (
          <View style={s.form}>
            <TextInput
              value={name}
              onChangeText={(v) => { setName(v); setError(null); }}
              placeholder={t('Ism (masalan, Onam)', 'Имя (например, Мама)', 'Name (e.g. Mum)')}
              placeholderTextColor={colors.ink3}
              style={s.input}
            />
            <TextInput
              value={phone}
              onChangeText={(v) => { setPhone(v); setError(null); }}
              placeholder="+998 90 123 45 67"
              placeholderTextColor={colors.ink3}
              keyboardType="phone-pad"
              style={s.input}
              onSubmitEditing={submit}
            />
            {error && <Text style={s.error}>{errorText[error]}</Text>}
            <Pressable onPress={submit} style={s.add} accessibilityRole="button">
              <MaterialCommunityIcons name="account-plus-outline" size={18} color={colors.white} />
              <Text style={s.addText}>{t('Qo‘shish', 'Добавить', 'Add')}</Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={styles.profileCard}>
        <Text style={styles.sectionTitle}>{t('SOS tarixi', 'История SOS', 'SOS history')}</Text>
        {log.length === 0 ? (
          <Text style={s.empty}>{t('Hali SOS bosilmagan', 'SOS ещё не нажимали', 'No SOS yet')}</Text>
        ) : (
          log.map((event) => (
            <View key={event.id} style={s.event}>
              <Text style={s.eventTop}>{when(event.at)} · {sosReasonLabel(event.reason, lang)}</Text>
              <View style={s.eventBottom}>
                {event.position ? (
                  <Pressable onPress={() => { void Linking.openURL(mapsLink(event.position!)); }} accessibilityRole="link">
                    <Text style={s.link}>{t('Xaritada', 'На карте', 'On the map')}</Text>
                  </Pressable>
                ) : (
                  <Text style={s.muted}>{t('joylashuvsiz', 'без местоположения', 'no location')}</Text>
                )}
                {event.tripRoute ? <Text style={s.muted} numberOfLines={1}> · {event.tripRoute}</Text> : null}
              </View>
            </View>
          ))
        )}
      </View>
    </>
  );
}

const s = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#FDECEC', alignItems: 'center', justifyContent: 'center' },
  contact: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line },
  avatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.brandSoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: colors.brandDeep, fontSize: 16, fontWeight: '700' },
  contactName: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  contactPhone: { color: colors.ink2, fontSize: 13, marginTop: 2 },
  remove: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  form: { gap: 10, marginTop: 8 },
  input: { borderWidth: 1, borderColor: colors.lineStrong, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.ink, backgroundColor: colors.white },
  error: { color: colors.danger, fontSize: 13, fontWeight: '600' },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.brand, borderRadius: 12, minHeight: 48 },
  addText: { color: colors.white, fontSize: 15, fontWeight: '600' },
  empty: { color: colors.ink2, fontSize: 14, marginTop: 8 },
  event: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.line, marginTop: 6 },
  eventTop: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  eventBottom: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  link: { color: colors.brand, fontSize: 13, fontWeight: '600' },
  muted: { color: colors.ink2, fontSize: 13, flexShrink: 1 },
});
