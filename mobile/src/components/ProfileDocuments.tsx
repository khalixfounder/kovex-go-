import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { KoveXRole } from '../domain/roleProfiles';
import DateField from './DateField';

type Lang = 'uz' | 'ru' | 'en';
type Text3 = Record<Lang, string>;

export type DocumentFile = { id: string; uri: string };
export type ProfileDocument = {
  id: string;
  type: string;
  title: string;
  number: string;
  expiresOn: string;
  files: DocumentFile[];
  updatedAt: string;
};

type DocumentType = { type: string; icon: keyof typeof MaterialCommunityIcons.glyphMap; title: Text3; expires?: boolean };

const T = (uz: string, ru: string, en: string): Text3 => ({ uz, ru, en });

const passport: DocumentType = { type: 'passport', icon: 'card-account-details-outline', title: T('Pasport / ID karta', 'Паспорт / ID-карта', 'Passport / ID card'), expires: true };
const companyCert: DocumentType = { type: 'company', icon: 'domain', title: T('Kompaniya guvohnomasi', 'Свидетельство о регистрации', 'Company registration') };
const tinCert: DocumentType = { type: 'tin', icon: 'file-certificate-outline', title: T('STIR (INN) guvohnomasi', 'Свидетельство ИНН', 'Tax ID certificate') };
const insurance: DocumentType = { type: 'insurance', icon: 'shield-car', title: T('Sug‘urta (OSAGO / Green Card)', 'Страховка (ОСАГО / Green Card)', 'Insurance (MTPL / Green Card)'), expires: true };

const documentTypes: Record<KoveXRole, DocumentType[]> = {
  driver: [
    passport,
    { type: 'license', icon: 'card-account-details-star-outline', title: T('Haydovchilik guvohnomasi', 'Водительское удостоверение', 'Driving licence'), expires: true },
    { type: 'intl-license', icon: 'earth', title: T('Xalqaro haydovchilik guvohnomasi', 'Международное водительское удостоверение', 'International driving permit'), expires: true },
    { type: 'vehicle', icon: 'truck-outline', title: T('Avtomobil texpasporti', 'Техпаспорт автомобиля', 'Vehicle registration'), expires: false },
    { type: 'trailer', icon: 'truck-trailer', title: T('Tirkama texpasporti', 'Техпаспорт прицепа', 'Trailer registration'), expires: false },
    insurance,
    { type: 'adr', icon: 'alert-octagon-outline', title: T('ADR guvohnomasi', 'Свидетельство ADR', 'ADR certificate'), expires: true },
    { type: 'medical', icon: 'medical-bag', title: T('Tibbiy ma’lumotnoma', 'Медицинская справка', 'Medical certificate'), expires: true },
  ],
  shipper: [
    passport,
    companyCert,
    tinCert,
    { type: 'contract', icon: 'file-sign', title: T('Shartnoma namunasi', 'Образец договора', 'Contract template') },
    { type: 'certificates', icon: 'certificate-outline', title: T('Yuk sertifikatlari', 'Сертификаты на груз', 'Cargo certificates'), expires: true },
  ],
  carrier: [
    companyCert,
    tinCert,
    { type: 'license', icon: 'license', title: T('Tashish litsenziyasi', 'Лицензия на перевозки', 'Transport licence'), expires: true },
    insurance,
    { type: 'fleet', icon: 'truck-outline', title: T('Mashinalar texpasportlari', 'Техпаспорта автопарка', 'Fleet registrations') },
    { type: 'contract', icon: 'file-sign', title: T('Shartnoma namunasi', 'Образец договора', 'Contract template') },
  ],
  forwarder: [
    companyCert,
    tinCert,
    { type: 'license', icon: 'license', title: T('Ekspeditorlik litsenziyasi', 'Лицензия экспедитора', 'Forwarding licence'), expires: true },
    { type: 'contract', icon: 'file-sign', title: T('Shartnoma namunasi', 'Образец договора', 'Contract template') },
  ],
};

/** Required document titles for a role, and how many of them are uploaded. */
export function documentSummary(role: KoveXRole, documents: ProfileDocument[], language: string) {
  const lang = langOf(language);
  const types = documentTypes[role];
  const has = (type: string) => documents.some((document) => document.type === type && document.files.length > 0);
  return {
    total: types.length,
    done: types.filter((item) => has(item.type)).length,
    missing: types.filter((item) => !has(item.type)).map((item) => ({ title: item.title[lang], icon: item.icon })),
    soon: documents.filter((document) => document.files.length > 0 && expiryState(document) === 'soon').length,
    expired: documents.filter((document) => document.files.length > 0 && expiryState(document) === 'expired').length,
  };
}

const copy = {
  title: T('Hujjatlarim', 'Мои документы', 'My documents'),
  note: T(
    'Hujjatlar shu qurilmada saqlanadi. Yuk egasi yoki nazoratchiga shu yerdan ochib ko‘rsatishingiz mumkin.',
    'Документы хранятся на этом устройстве. Их можно открыть и показать грузовладельцу или инспектору.',
    'Documents are stored on this device. Open them here to show a shipper or an inspector.',
  ),
  uploaded: T('yuklangan', 'загружено', 'uploaded'),
  missing: T('Yuklanmagan', 'Не загружен', 'Not uploaded'),
  photos: T('ta rasm', 'фото', 'photo(s)'),
  until: T('gacha', 'до', 'until'),
  expired: T('Muddati o‘tgan', 'Срок истёк', 'Expired'),
  soon: T('Muddati tugayapti', 'Срок скоро истекает', 'Expires soon'),
  other: T('Boshqa hujjat qo‘shish (CMR, invoys…)', 'Добавить другой документ (CMR, инвойс…)', 'Add another document (CMR, invoice…)'),
  otherTitle: T('Hujjat nomi', 'Название документа', 'Document name'),
  number: T('Hujjat raqami (ixtiyoriy)', 'Номер документа (необязательно)', 'Document number (optional)'),
  expiry: T('Amal qilish muddati', 'Действует до', 'Valid until'),
  gallery: T('Galereya', 'Галерея', 'Gallery'),
  camera: T('Kamera', 'Камера', 'Camera'),
  save: T('Saqlash', 'Сохранить', 'Save'),
  remove: T('Hujjatni o‘chirish', 'Удалить документ', 'Delete document'),
  removeConfirm: T('Hujjat va uning rasmlari o‘chiriladi.', 'Документ и его фото будут удалены.', 'The document and its photos will be deleted.'),
  cancel: T('Bekor qilish', 'Отмена', 'Cancel'),
  back: T('Hujjatlarga qaytish', 'К документам', 'Back to documents'),
  saved: T('Hujjat saqlandi', 'Документ сохранён', 'Document saved'),
  needFile: T('Kamida bitta rasm qo‘shing.', 'Добавьте хотя бы одно фото.', 'Add at least one photo.'),
  badDate: T('Sanani YYYY-MM-DD ko‘rinishida kiriting, masalan 2027-05-01.', 'Введите дату в формате ГГГГ-ММ-ДД, например 2027-05-01.', 'Enter the date as YYYY-MM-DD, e.g. 2027-05-01.'),
  full: T('Xotira to‘ldi. Ba’zi rasmlarni o‘chirib, qayta urinib ko‘ring.', 'Память заполнена. Удалите часть фото и попробуйте снова.', 'Storage is full. Remove some photos and try again.'),
  maxFiles: T('Bitta hujjatga 4 tagacha rasm qo‘shish mumkin.', 'К одному документу можно добавить до 4 фото.', 'Up to 4 photos per document.'),
  permission: T('Rasm qo‘shish uchun ruxsat bering.', 'Разрешите доступ, чтобы добавить фото.', 'Allow access to add photos.'),
};

const MAX_FILES = 4;
const langOf = (language: string): Lang => (language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz');
const storageKey = (owner: string) => `kovex.documents.${owner.replace(/\D/g, '') || 'me'}`;
const newId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T00:00:00`).getTime());

export function expiryState(document: ProfileDocument): 'expired' | 'soon' | 'ok' | 'none' {
  if (!isDate(document.expiresOn)) return 'none';
  const days = (new Date(`${document.expiresOn}T23:59:59`).getTime() - Date.now()) / 86_400_000;
  return days < 0 ? 'expired' : days <= 30 ? 'soon' : 'ok';
}

// Shrinks a photo on the web so a few documents fit into browser storage.
function shrinkOnWeb(dataUrl: string): Promise<string> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return Promise.resolve(dataUrl);
  return new Promise((resolve) => {
    const image = new window.Image();
    image.onload = () => {
      const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const context = canvas.getContext('2d');
      if (!context) return resolve(dataUrl);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.72));
    };
    image.onerror = () => resolve(dataUrl);
    image.src = dataUrl;
  });
}

/** Loads and saves the documents of one account. */
export function useProfileDocuments(owner: string) {
  const [documents, setDocuments] = useState<ProfileDocument[]>([]);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey(owner))
      .then((raw) => {
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        if (active && Array.isArray(parsed)) setDocuments(parsed as ProfileDocument[]);
      })
      .catch((error: unknown) => console.error('Could not load documents:', error));
    return () => { active = false; };
  }, [owner]);
  const save = useCallback(async (next: ProfileDocument[]) => {
    await AsyncStorage.setItem(storageKey(owner), JSON.stringify(next));
    setDocuments(next);
  }, [owner]);
  return { documents, save };
}

type Props = {
  role: KoveXRole;
  language: string;
  documents: ProfileDocument[];
  onSave: (next: ProfileDocument[]) => Promise<void>;
};

export default function ProfileDocuments({ role, language, documents, onSave }: Props) {
  const lang = langOf(language);
  const types = documentTypes[role];
  const [editing, setEditing] = useState<ProfileDocument | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const titleOf = (document: ProfileDocument) => types.find((item) => item.type === document.type)?.title[lang] ?? document.title;
  const uploadedTypes = types.filter((item) => documents.some((document) => document.type === item.type && document.files.length > 0));
  const custom = documents.filter((document) => !types.some((item) => item.type === document.type));

  const open = (type: DocumentType | null) => {
    const existing = type ? documents.find((document) => document.type === type.type) : undefined;
    setEditing(existing ?? {
      id: newId(),
      type: type?.type ?? `custom-${newId()}`,
      title: type?.title[lang] ?? '',
      number: '',
      expiresOn: '',
      files: [],
      updatedAt: new Date().toISOString(),
    });
  };

  const addPhoto = async (source: 'gallery' | 'camera') => {
    if (!editing) return;
    if (editing.files.length >= MAX_FILES) {
      Alert.alert(copy.title[lang], copy.maxFiles[lang]);
      return;
    }
    try {
      const permission = source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(copy.title[lang], copy.permission[lang]);
        return;
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], base64: true, quality: 0.5 };
      const result = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      const asset = result.canceled ? undefined : result.assets[0];
      if (!asset?.base64) return;
      const uri = await shrinkOnWeb(`data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`);
      setEditing((current) => (current ? { ...current, files: [...current.files, { id: newId(), uri }] } : current));
    } catch (error) {
      console.error('Could not add document photo:', error);
    }
  };

  const persist = async (next: ProfileDocument[], done: () => void) => {
    setSaving(true);
    try {
      await onSave(next);
      done();
    } catch (error) {
      console.error('Could not save documents:', error);
      Alert.alert(copy.title[lang], copy.full[lang]);
    } finally {
      setSaving(false);
    }
  };

  const saveEditing = () => {
    if (!editing) return;
    const title = editing.title.trim();
    if (!title) return;
    if (editing.expiresOn && !isDate(editing.expiresOn)) {
      Alert.alert(copy.title[lang], copy.badDate[lang]);
      return;
    }
    if (editing.files.length === 0) {
      Alert.alert(copy.title[lang], copy.needFile[lang]);
      return;
    }
    const document = { ...editing, title, number: editing.number.trim(), updatedAt: new Date().toISOString() };
    const exists = documents.some((item) => item.id === document.id);
    const next = exists ? documents.map((item) => (item.id === document.id ? document : item)) : [...documents, document];
    void persist(next, () => {
      setEditing(null);
      Alert.alert(copy.saved[lang]);
    });
  };

  const removeEditing = () => {
    if (!editing) return;
    const run = () => void persist(documents.filter((item) => item.id !== editing.id), () => setEditing(null));
    Alert.alert(copy.remove[lang], copy.removeConfirm[lang], [{ text: copy.cancel[lang], style: 'cancel' }, { text: copy.remove[lang], style: 'destructive', onPress: run }]);
  };

  const statusLine = (document: ProfileDocument | undefined) => {
    if (!document || document.files.length === 0) return { text: copy.missing[lang], tone: styles.statusMissing };
    const state = expiryState(document);
    const parts = [`${document.files.length} ${copy.photos[lang]}`];
    if (document.number) parts.push(`№ ${document.number}`);
    if (document.expiresOn) parts.push(lang === 'ru' ? `${copy.until[lang]} ${document.expiresOn}` : `${document.expiresOn} ${copy.until[lang]}`);
    if (state === 'expired') return { text: `${copy.expired[lang]} · ${parts.join(' · ')}`, tone: styles.statusExpired };
    if (state === 'soon') return { text: `${copy.soon[lang]} · ${parts.join(' · ')}`, tone: styles.statusSoon };
    return { text: parts.join(' · '), tone: styles.statusOk };
  };

  if (editing) {
    const known = types.find((item) => item.type === editing.type);
    const isSaved = documents.some((item) => item.id === editing.id);
    return (
      <View style={styles.card}>
        <Pressable onPress={() => setEditing(null)} style={styles.back} accessibilityRole="button">
          <MaterialCommunityIcons name="arrow-left" size={18} color="#2563EB" />
          <Text style={styles.backText}>{copy.back[lang]}</Text>
        </Pressable>
        {known ? (
          <View style={styles.editorTitleRow}>
            <View style={styles.icon}><MaterialCommunityIcons name={known.icon} size={22} color="#2563EB" /></View>
            <Text style={styles.editorTitle}>{known.title[lang]}</Text>
          </View>
        ) : (
          <TextInput
            value={editing.title}
            onChangeText={(title) => setEditing({ ...editing, title })}
            placeholder={copy.otherTitle[lang]}
            placeholderTextColor="#94A3B8"
            style={styles.input}
          />
        )}
        <TextInput
          value={editing.number}
          onChangeText={(number) => setEditing({ ...editing, number })}
          placeholder={copy.number[lang]}
          placeholderTextColor="#94A3B8"
          autoCapitalize="characters"
          style={styles.input}
        />
        {(known?.expires ?? true) && (
          <DateField
            value={editing.expiresOn}
            onChange={(expiresOn) => setEditing({ ...editing, expiresOn })}
            label={copy.expiry[lang]}
            language={language}
            minDate={null}
            clearable
          />
        )}
        <View style={styles.grid}>
          {editing.files.map((file) => (
            <View key={file.id} style={styles.thumbWrap}>
              <Pressable onPress={() => setViewer(file.uri)} accessibilityRole="imagebutton">
                <Image source={{ uri: file.uri }} style={styles.thumb} />
              </Pressable>
              <Pressable
                onPress={() => setEditing({ ...editing, files: editing.files.filter((item) => item.id !== file.id) })}
                style={styles.thumbRemove}
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
              >
                <MaterialCommunityIcons name="close" size={14} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
          {editing.files.length < MAX_FILES && (
            <>
              <Pressable onPress={() => void addPhoto('gallery')} style={styles.addTile} accessibilityRole="button">
                <MaterialCommunityIcons name="image-plus" size={24} color="#2563EB" />
                <Text style={styles.addTileText}>{copy.gallery[lang]}</Text>
              </Pressable>
              <Pressable onPress={() => void addPhoto('camera')} style={styles.addTile} accessibilityRole="button">
                <MaterialCommunityIcons name="camera-plus-outline" size={24} color="#2563EB" />
                <Text style={styles.addTileText}>{copy.camera[lang]}</Text>
              </Pressable>
            </>
          )}
        </View>
        <Pressable
          onPress={saveEditing}
          disabled={saving || !editing.title.trim()}
          style={[styles.primary, (saving || !editing.title.trim()) && styles.disabled]}
          accessibilityRole="button"
        >
          <Text style={styles.primaryText}>{copy.save[lang]}</Text>
        </Pressable>
        {isSaved && (
          <Pressable onPress={removeEditing} style={styles.danger} accessibilityRole="button">
            <MaterialCommunityIcons name="delete-outline" size={18} color="#B91C1C" />
            <Text style={styles.dangerText}>{copy.remove[lang]}</Text>
          </Pressable>
        )}
        <Modal visible={Boolean(viewer)} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
          <Pressable style={styles.viewer} onPress={() => setViewer(null)}>
            {!!viewer && <Image source={{ uri: viewer }} style={styles.viewerImage} resizeMode="contain" />}
            <View style={styles.viewerClose}><MaterialCommunityIcons name="close" size={22} color="#FFFFFF" /></View>
          </Pressable>
        </Modal>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{copy.title[lang]}</Text>
      <Text style={styles.note}>{copy.note[lang]}</Text>
      <View style={styles.progressRow}>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.round((uploadedTypes.length / types.length) * 100)}%` }]} />
        </View>
        <Text style={styles.progressText}>{uploadedTypes.length}/{types.length} {copy.uploaded[lang]}</Text>
      </View>
      {types.map((type) => {
        const document = documents.find((item) => item.type === type.type);
        const status = statusLine(document);
        return (
          <Pressable key={type.type} onPress={() => open(type)} style={styles.row} accessibilityRole="button">
            <View style={styles.icon}><MaterialCommunityIcons name={type.icon} size={21} color="#2563EB" /></View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{type.title[lang]}</Text>
              <Text style={[styles.rowStatus, status.tone]} numberOfLines={1}>{status.text}</Text>
            </View>
            {document?.files[0]
              ? <Image source={{ uri: document.files[0].uri }} style={styles.rowThumb} />
              : <MaterialCommunityIcons name="plus-circle" size={24} color="#F97316" />}
          </Pressable>
        );
      })}
      {custom.map((document) => {
        const status = statusLine(document);
        return (
          <Pressable key={document.id} onPress={() => setEditing(document)} style={styles.row} accessibilityRole="button">
            <View style={styles.icon}><MaterialCommunityIcons name="file-document-outline" size={21} color="#2563EB" /></View>
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{titleOf(document)}</Text>
              <Text style={[styles.rowStatus, status.tone]} numberOfLines={1}>{status.text}</Text>
            </View>
            {document.files[0] && <Image source={{ uri: document.files[0].uri }} style={styles.rowThumb} />}
          </Pressable>
        );
      })}
      <Pressable onPress={() => open(null)} style={styles.addOther} accessibilityRole="button">
        <MaterialCommunityIcons name="plus" size={20} color="#2563EB" />
        <Text style={styles.addOtherText}>{copy.other[lang]}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12, padding: 18, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8EDF5' },
  title: { color: '#0F172A', fontSize: 20, fontWeight: '800' },
  note: { color: '#64748B', fontSize: 13, lineHeight: 19 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: '#E2E8F0', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4, backgroundColor: '#16A34A' },
  progressText: { color: '#334155', fontSize: 12, fontWeight: '800' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF' },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { color: '#0F172A', fontSize: 14, fontWeight: '700' },
  rowStatus: { fontSize: 12, marginTop: 2, fontWeight: '600' },
  statusMissing: { color: '#94A3B8' },
  statusOk: { color: '#16A34A' },
  statusSoon: { color: '#D97706' },
  statusExpired: { color: '#DC2626' },
  rowThumb: { width: 40, height: 40, borderRadius: 8, backgroundColor: '#F1F5F9' },
  addOther: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: '#93C5FD', backgroundColor: '#F8FAFF' },
  addOtherText: { color: '#1D4ED8', fontSize: 13, fontWeight: '800' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  backText: { color: '#2563EB', fontSize: 14, fontWeight: '700' },
  editorTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  editorTitle: { flex: 1, color: '#0F172A', fontSize: 18, fontWeight: '800' },
  input: { minHeight: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: '#DCE3EE', backgroundColor: '#F8FAFC', color: '#0F172A', fontSize: 15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  thumbWrap: { width: 96, height: 96 },
  thumb: { width: 96, height: 96, borderRadius: 12, backgroundColor: '#F1F5F9' },
  thumbRemove: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,23,42,0.7)' },
  addTile: { width: 96, height: 96, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderStyle: 'dashed', borderColor: '#93C5FD', backgroundColor: '#F8FAFF' },
  addTileText: { color: '#1D4ED8', fontSize: 12, fontWeight: '700' },
  primary: { minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F97316' },
  primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  disabled: { opacity: 0.5 },
  danger: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44 },
  dangerText: { color: '#B91C1C', fontSize: 14, fontWeight: '700' },
  viewer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,23,42,0.92)', padding: 16 },
  viewerImage: { width: '100%', height: '85%' },
  viewerClose: { position: 'absolute', top: 24, right: 24, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },
});
