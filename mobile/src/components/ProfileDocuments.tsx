import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { KoveXRole } from '../domain/roleProfiles';
import DateField from './DateField';

import { type DocumentKind, type Lang, documentKinds, fieldErrors, groupTitles, summaryLine } from '../domain/documentSchemas';

export type DocumentFile = { id: string; uri: string };
export type ProfileDocument = {
  id: string;
  type: string;
  title: string;
  number: string;
  expiresOn: string;
  files: DocumentFile[];
  updatedAt: string;
  /** Structured fields (series, PINFL, plate, categories…) by key. */
  fields?: Record<string, string>;
};

const T = (uz: string, ru: string, en: string): Record<Lang, string> => ({ uz, ru, en });
const kindsFor = (role: KoveXRole): DocumentKind[] => documentKinds[role];
const valuesOf = (document: ProfileDocument | undefined): Record<string, string> =>
  document ? { series: document.number, expiresOn: document.expiresOn, ...(document.fields ?? {}) } : {};
/** Filled in correctly and with a photo of the document. */
const isComplete = (kind: DocumentKind, document: ProfileDocument | undefined) =>
  Boolean(document && document.files.length > 0 && Object.keys(fieldErrors(kind, valuesOf(document))).length === 0);

/** Required document titles for a role, and how many of them are complete. */
export function documentSummary(role: KoveXRole, documents: ProfileDocument[], language: string) {
  const lang = langOf(language);
  const kinds = kindsFor(role);
  const find = (type: string) => documents.find((document) => document.type === type);
  return {
    total: kinds.length,
    done: kinds.filter((kind) => isComplete(kind, find(kind.type))).length,
    missing: kinds.filter((kind) => !isComplete(kind, find(kind.type))).map((kind) => ({ title: kind.title[lang], icon: kind.icon as keyof typeof MaterialCommunityIcons.glyphMap })),
    soon: documents.filter((document) => document.files.length > 0 && expiryState(document) === 'soon').length,
    expired: documents.filter((document) => document.files.length > 0 && expiryState(document) === 'expired').length,
  };
}

const copy = {
  title: T('Hujjatlarim', 'Мои документы', 'My documents'),
  note: T(
    'Ma’lumotlarni hujjatdagidek kiriting va rasmini qo‘shing. Hozircha shu qurilmada saqlanadi.',
    'Введите данные как в документе и добавьте фото. Пока хранится на этом устройстве.',
    'Enter the data exactly as in the document and add a photo. Stored on this device for now.',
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
  required: T('Majburiy maydon', 'Обязательное поле', 'Required'),
  badFormat: T('Format noto‘g‘ri', 'Неверный формат', 'Wrong format'),
  photosTitle: T('Hujjat rasmi', 'Фото документа', 'Photo of the document'),
  incomplete: T('To‘ldirilmagan maydonlar bor', 'Есть незаполненные поля', 'Some fields are missing'),
  others: T('Boshqa hujjatlar', 'Другие документы', 'Other documents'),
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
  const kinds = kindsFor(role);
  const [editing, setEditing] = useState<ProfileDocument | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const find = (type: string) => documents.find((document) => document.type === type);
  const done = kinds.filter((kind) => isComplete(kind, find(kind.type))).length;
  const custom = documents.filter((document) => !kinds.some((kind) => kind.type === document.type));
  const groups = (['person', 'vehicle', 'cargo', 'company'] as const)
    .map((group) => ({ group, items: kinds.filter((kind) => kind.group === group) }))
    .filter((entry) => entry.items.length > 0);

  const open = (kind: DocumentKind | null) => {
    const existing = kind ? find(kind.type) : undefined;
    const document = existing ?? {
      id: newId(),
      type: kind?.type ?? `custom-${newId()}`,
      title: kind?.title[lang] ?? '',
      number: '',
      expiresOn: '',
      files: [],
      updatedAt: new Date().toISOString(),
    };
    setEditing(document);
    setValues(valuesOf(document));
    setTouched(false);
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

  const persist = async (next: ProfileDocument[], after: () => void) => {
    setSaving(true);
    try {
      await onSave(next);
      after();
    } catch (error) {
      console.error('Could not save documents:', error);
      Alert.alert(copy.title[lang], copy.full[lang]);
    } finally {
      setSaving(false);
    }
  };

  if (editing) {
    const kind = kinds.find((item) => item.type === editing.type);
    const errors = kind ? fieldErrors(kind, values) : {};
    const customTitle = kind ? '' : (values.title ?? editing.title);
    const isSaved = documents.some((item) => item.id === editing.id);
    const valid = Object.keys(errors).length === 0 && (kind || customTitle.trim());
    const save = () => {
      setTouched(true);
      if (!valid) return;
      if (editing.files.length === 0) {
        Alert.alert(copy.title[lang], copy.needFile[lang]);
        return;
      }
      const fields = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value));
      const document: ProfileDocument = {
        ...editing,
        title: kind ? kind.title[lang] : customTitle.trim(),
        number: fields.series ?? '',
        expiresOn: fields.expiresOn ?? '',
        fields,
        updatedAt: new Date().toISOString(),
      };
      const next = isSaved ? documents.map((item) => (item.id === document.id ? document : item)) : [...documents, document];
      void persist(next, () => setEditing(null));
    };
    const remove = () => {
      const run = () => void persist(documents.filter((item) => item.id !== editing.id), () => setEditing(null));
      Alert.alert(copy.remove[lang], copy.removeConfirm[lang], [{ text: copy.cancel[lang], style: 'cancel' }, { text: copy.remove[lang], style: 'destructive', onPress: run }]);
    };
    const fields = kind?.fields ?? [
      { key: 'series', label: T('Hujjat raqami', 'Номер документа', 'Document number'), kind: 'text' as const },
      { key: 'expiresOn', label: copy.expiry, kind: 'date' as const },
    ];
    return (
      <View style={styles.sheet}>
        <Pressable onPress={() => setEditing(null)} style={styles.back} accessibilityRole="button">
          <MaterialCommunityIcons name="arrow-left" size={20} color="#111111" />
          <Text style={styles.backText}>{copy.back[lang]}</Text>
        </Pressable>
        <View style={styles.editorHead}>
          <View style={styles.icon}><MaterialCommunityIcons name={(kind?.icon ?? 'file-document-outline') as keyof typeof MaterialCommunityIcons.glyphMap} size={22} color="#111111" /></View>
          {kind ? (
            <Text style={styles.editorTitle}>{kind.title[lang]}</Text>
          ) : (
            <TextInput
              value={customTitle}
              onChangeText={(title) => setValues({ ...values, title })}
              placeholder={copy.otherTitle[lang]}
              placeholderTextColor="#A3A3A3"
              style={[styles.input, styles.flex]}
            />
          )}
        </View>

        {fields.map((field) => {
          const value = values[field.key] ?? '';
          const error = touched || value ? errors[field.key] : undefined;
          const showError = error === 'format' || (touched && error === 'required');
          return (
            <View key={field.key} style={styles.field}>
              <Text style={styles.label}>{field.label[lang]}{'required' in field && field.required ? ' *' : ''}</Text>
              {field.kind === 'date' ? (
                <DateField
                  value={value}
                  onChange={(next) => setValues({ ...values, [field.key]: next })}
                  label={field.label[lang]}
                  language={language}
                  minDate={null}
                  clearable
                />
              ) : field.kind === 'chips' ? (
                <View style={styles.chips}>
                  {('options' in field ? field.options ?? [] : []).map((option) => {
                    const picked = value.split(',').filter(Boolean);
                    const on = picked.includes(option);
                    return (
                      <Pressable
                        key={option}
                        onPress={() => setValues({ ...values, [field.key]: (on ? picked.filter((p) => p !== option) : [...picked, option]).join(',') })}
                        style={[styles.chip, on && styles.chipOn]}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: on }}
                      >
                        <Text style={[styles.chipText, on && styles.chipTextOn]}>{option}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <TextInput
                  value={value}
                  onChangeText={(text) => setValues({ ...values, [field.key]: 'normalize' in field && field.normalize ? field.normalize(text) : text })}
                  placeholder={'placeholder' in field ? field.placeholder : undefined}
                  placeholderTextColor="#A3A3A3"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  keyboardType={'keyboard' in field && field.keyboard === 'number-pad' ? 'number-pad' : 'default'}
                  style={[styles.input, showError && styles.inputError]}
                />
              )}
              {showError ? (
                <Text style={styles.error}>{error === 'required' ? copy.required[lang] : ('hint' in field && field.hint ? field.hint[lang] : copy.badFormat[lang])}</Text>
              ) : 'hint' in field && field.hint ? (
                <Text style={styles.hint}>{field.hint[lang]}</Text>
              ) : null}
            </View>
          );
        })}

        <Text style={styles.label}>{copy.photosTitle[lang]} *</Text>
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
              <Pressable onPress={() => void addPhoto('camera')} style={styles.addTile} accessibilityRole="button">
                <MaterialCommunityIcons name="camera-outline" size={22} color="#111111" />
                <Text style={styles.addTileText}>{copy.camera[lang]}</Text>
              </Pressable>
              <Pressable onPress={() => void addPhoto('gallery')} style={styles.addTile} accessibilityRole="button">
                <MaterialCommunityIcons name="image-outline" size={22} color="#111111" />
                <Text style={styles.addTileText}>{copy.gallery[lang]}</Text>
              </Pressable>
            </>
          )}
        </View>

        <Pressable onPress={save} disabled={saving} style={[styles.primary, saving && styles.disabled]} accessibilityRole="button">
          <Text style={styles.primaryText}>{copy.save[lang]}</Text>
        </Pressable>
        {isSaved && (
          <Pressable onPress={remove} style={styles.danger} accessibilityRole="button">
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

  const status = (kind: DocumentKind | null, document: ProfileDocument | undefined) => {
    if (!document || document.files.length === 0) return { text: copy.missing[lang], tone: styles.statusMissing, icon: null };
    const values = valuesOf(document);
    const line = kind ? summaryLine(kind, values) : document.number;
    const until = document.expiresOn ? (lang === 'ru' ? `${copy.until[lang]} ${document.expiresOn}` : `${document.expiresOn} ${copy.until[lang]}`) : '';
    const text = [line, until].filter(Boolean).join(' · ');
    const state = expiryState(document);
    if (state === 'expired') return { text: `${copy.expired[lang]} · ${text}`, tone: styles.statusExpired, icon: 'alert-circle' as const };
    if (state === 'soon') return { text: `${copy.soon[lang]} · ${text}`, tone: styles.statusSoon, icon: 'clock-alert-outline' as const };
    if (kind && !isComplete(kind, document)) return { text: copy.incomplete[lang], tone: styles.statusSoon, icon: 'pencil-circle-outline' as const };
    return { text, tone: styles.statusOk, icon: 'check-circle' as const };
  };

  const row = (kind: DocumentKind | null, document: ProfileDocument | undefined, key: string) => {
    const info = status(kind, document);
    return (
      <Pressable key={key} onPress={() => (document && !kind ? (setEditing(document), setValues(valuesOf(document)), setTouched(false)) : open(kind))} style={styles.row} accessibilityRole="button">
        <View style={styles.icon}><MaterialCommunityIcons name={(kind?.icon ?? 'file-document-outline') as keyof typeof MaterialCommunityIcons.glyphMap} size={21} color="#111111" /></View>
        <View style={styles.rowText}>
          <Text style={styles.rowTitle} numberOfLines={1}>{kind ? kind.title[lang] : document?.title}</Text>
          <View style={styles.statusRow}>
            {info.icon && <MaterialCommunityIcons name={info.icon} size={13} color={(info.tone as { color: string }).color} />}
            <Text style={[styles.rowStatus, info.tone]} numberOfLines={1}>{info.text}</Text>
          </View>
        </View>
        <MaterialCommunityIcons name={document ? 'chevron-right' : 'plus'} size={22} color={document ? '#A3A3A3' : '#111111'} />
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text style={styles.title}>{copy.title[lang]}</Text>
        <Text style={styles.counter}>{done}/{kinds.length}</Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.round((done / Math.max(1, kinds.length)) * 100)}%` }]} />
      </View>
      <Text style={styles.note}>{copy.note[lang]}</Text>
      {groups.map(({ group, items }) => (
        <View key={group} style={styles.group}>
          <Text style={styles.groupTitle}>{groupTitles[group][lang]}</Text>
          <View style={styles.groupCard}>
            {items.map((kind) => row(kind, find(kind.type), kind.type))}
          </View>
        </View>
      ))}
      {custom.length > 0 && (
        <View style={styles.group}>
          <Text style={styles.groupTitle}>{copy.others[lang]}</Text>
          <View style={styles.groupCard}>{custom.map((document) => row(null, document, document.id))}</View>
        </View>
      )}
      <Pressable onPress={() => open(null)} style={styles.addOther} accessibilityRole="button">
        <MaterialCommunityIcons name="plus" size={18} color="#111111" />
        <Text style={styles.addOtherText}>{copy.other[lang]}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { color: '#111111', fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  counter: { color: '#6B6B6B', fontSize: 15, fontWeight: '600' },
  track: { height: 4, borderRadius: 2, backgroundColor: '#EBEBEB', overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#111111' },
  note: { color: '#6B6B6B', fontSize: 12, lineHeight: 17 },
  group: { gap: 8 },
  groupTitle: { color: '#6B6B6B', fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5, marginLeft: 4 },
  groupCard: { borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EBEBEB', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F4F4F4' },
  icon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F4F4' },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { color: '#111111', fontSize: 15, fontWeight: '600' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  rowStatus: { flex: 1, fontSize: 12, fontWeight: '500' },
  statusMissing: { color: '#A3A3A3' },
  statusOk: { color: '#15803D' },
  statusSoon: { color: '#B45309' },
  statusExpired: { color: '#DC2626' },
  addOther: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 14, backgroundColor: '#F4F4F4' },
  addOtherText: { color: '#111111', fontSize: 14, fontWeight: '600' },

  sheet: { gap: 14 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingVertical: 4 },
  backText: { color: '#111111', fontSize: 14, fontWeight: '600' },
  editorHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  editorTitle: { flex: 1, color: '#111111', fontSize: 20, fontWeight: '700', letterSpacing: -0.3 },
  field: { gap: 6 },
  label: { color: '#6B6B6B', fontSize: 13, fontWeight: '600' },
  input: { minHeight: 50, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: '#EBEBEB', backgroundColor: '#FFFFFF', color: '#111111', fontSize: 16, fontWeight: '500', letterSpacing: 0.5 },
  inputError: { borderColor: '#DC2626' },
  error: { color: '#DC2626', fontSize: 12 },
  hint: { color: '#6B6B6B', fontSize: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minWidth: 48, alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 10, borderWidth: 1, borderColor: '#EBEBEB', backgroundColor: '#FFFFFF' },
  chipOn: { backgroundColor: '#111111', borderColor: '#111111' },
  chipText: { color: '#111111', fontSize: 14, fontWeight: '600' },
  chipTextOn: { color: '#FFFFFF' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  thumbWrap: { width: 96, height: 96 },
  thumb: { width: 96, height: 96, borderRadius: 12, backgroundColor: '#F4F4F4' },
  thumbRemove: { position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.6)' },
  addTile: { width: 96, height: 96, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#F4F4F4' },
  addTileText: { color: '#111111', fontSize: 12, fontWeight: '600' },
  primary: { minHeight: 54, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#111111', marginTop: 4 },
  primaryText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.5 },
  danger: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  dangerText: { color: '#DC2626', fontSize: 14, fontWeight: '600' },
  viewer: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.92)', padding: 16 },
  viewerImage: { width: '100%', height: '85%' },
  viewerClose: { position: 'absolute', top: 24, right: 24, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.15)' },
});
