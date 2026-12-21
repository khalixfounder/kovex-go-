import { useEffect, useRef, useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Modal, Platform, SafeAreaView, StyleSheet, View } from 'react-native';
import { Alert, Pressable, Text, TextInput } from '../i18n';
import * as Location from 'expo-location';
import MapPicker from './MapPicker';
import type { LocationPoint } from './locationTypes';
import { reverseGeocodeWeb, searchAddress } from '../utils/localityAddress';

type Props = {
  title: string;
  value: LocationPoint | null;
  onChange: (point: LocationPoint | null) => void;
};

function getBrowserCoordinates(options: PositionOptions) {
  return new Promise<{ latitude: number; longitude: number }>((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      reject,
      options,
    );
  });
}

function withTimeout<T>(operation: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => reject(new Error(message)), timeoutMs);
  });
  return Promise.race([operation, timeoutPromise]).finally(() => {
    if (timeout) clearTimeout(timeout);
  });
}

// Laptops often have no GPS: a fast Wi-Fi fix first, then a precise attempt.
async function getBrowserPosition() {
  try {
    return await getBrowserCoordinates({ enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
  } catch (error) {
    if (getBrowserLocationErrorCode(error) === 1) throw error;
    return getBrowserCoordinates({ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  }
}

// Last resort when the browser cannot locate the device: a city-level
// position from the network. The label says it is approximate.
async function getApproximatePosition() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch('https://get.geojs.io/v1/ip/geo.json', { signal: controller.signal });
    const data = await response.json() as { latitude?: string; longitude?: string };
    const latitude = Number(data.latitude);
    const longitude = Number(data.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) throw new Error('No approximate position');
    return { latitude, longitude };
  } finally {
    clearTimeout(timer);
  }
}

const isMac = () => typeof navigator !== 'undefined' && /Mac/i.test(navigator.platform || navigator.userAgent);

function getBrowserLocationErrorCode(error: unknown) {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined;
  return typeof error.code === 'number' ? error.code : undefined;
}

export default function LocationField({ title, value, onChange }: Props) {
  const [mapOpen, setMapOpen] = useState(false);
  const [label, setLabel] = useState(value?.label ?? '');
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<LocationPoint[]>([]);
  const lookupId = useRef(0);
  const [notice, setNotice] = useState('');
  // The text the current point was taken from; typing something else means a new address.
  const pointText = useRef(value?.label ?? '');

  // Follow a point chosen elsewhere; a cleared point must not erase what the user is typing.
  useEffect(() => {
    if (value) setLabel(value.label);
  }, [value]);

  // Show the point at once, then replace the raw coordinates with a place name.
  const applyPoint = (point: LocationPoint, resolveName: boolean) => {
    const id = ++lookupId.current;
    setResults([]);
    setLabel(point.label);
    pointText.current = point.label;
    onChange(point);
    if (!resolveName) return;
    reverseGeocodeWeb(point)
      .then((name) => {
        if (lookupId.current !== id) return;
        setLabel(name);
        pointText.current = name;
        onChange({ ...point, label: name });
      })
      .catch((error: unknown) => console.warn('Could not resolve place name:', error));
  };

  // autoPick: used when the user typed an address and moved on; the best
  // match becomes the point, and the other matches stay listed to choose from.
  const runSearch = async (autoPick = false) => {
    const query = label.trim();
    if (query.length < 2) return;
    setSearching(true);
    setLocationError('');
    setNotice('');
    try {
      const found = await searchAddress(query);
      if (found.length === 0) {
        setResults([]);
        setLocationError('Manzil topilmadi. Boshqacha yozib ko‘ring yoki xaritadan tanlang.');
      } else if (autoPick) {
        const [best, ...rest] = found;
        lookupId.current += 1;
        pointText.current = query;
        onChange({ ...best, label: query });
        setResults(rest);
        setNotice(`Xaritada topildi: ${best.label}`);
      } else {
        setResults(found);
      }
    } catch (error) {
      console.error('Address search failed:', error);
      setLocationError('Manzilni qidirib bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.');
    } finally {
      setSearching(false);
    }
  };

  const useCurrentLocation = async () => {
    setLocating(true);
    setLocationError('');
    try {
      let coords: { latitude: number; longitude: number };
      let approximate = false;
      setNotice('');
      if (Platform.OS === 'web') {
        if (!navigator.geolocation) {
          throw new Error('Bu brauzer geolokatsiyani qo‘llab-quvvatlamaydi.');
        }
        if (!window.isSecureContext) {
          throw new Error('Joylashuv uchun ilovani HTTPS yoki localhost manzilida oching.');
        }
        try {
          coords = await withTimeout(getBrowserPosition(), 25000, 'Joylashuvni aniqlash vaqti tugadi.');
        } catch (browserError) {
          if (getBrowserLocationErrorCode(browserError) === 1) throw browserError;
          console.warn('Browser location failed, using approximate position:', browserError);
          coords = await getApproximatePosition().catch(() => { throw browserError; });
          approximate = true;
        }
      } else {
        const permission = await withTimeout(
          Location.requestForegroundPermissionsAsync(),
          12000,
          'Joylashuv ruxsatini kutish vaqti tugadi.',
        );
        if (!permission.granted) {
          throw new Error('Joylashuv ruxsati berilmadi. Ilova sozlamalarida ruxsatni yoqing.');
        }
        const servicesEnabled = await Location.hasServicesEnabledAsync();
        if (!servicesEnabled) {
          throw new Error('Qurilmada GPS / joylashuv xizmati o‘chiq. Sozlamalardan yoqing.');
        }
        const lastKnown = await Location.getLastKnownPositionAsync({ maxAge: 120000 });
        const location = lastKnown ?? await withTimeout(
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          15000,
          'GPS 15 soniyada javob bermadi. Joylashuv xizmatini tekshirib qayta urinib ko‘ring.',
        );
        coords = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        };
      }
      const point = {
        label: `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`,
        latitude: coords.latitude,
        longitude: coords.longitude,
      };
      applyPoint(point, true);
      if (approximate) {
        setNotice('Taxminiy joylashuv (internet orqali, shahar darajasida). Aniq nuqta uchun «Xaritadan» tugmasini bosing yoki manzilni yozing.');
      }
    } catch (error) {
      console.error('Could not read device location:', error);
      const code = getBrowserLocationErrorCode(error);
      const message = code === 1
        ? 'Brauzer sozlamalarida ushbu sayt uchun joylashuv ruxsatini yoqing.'
        : code === 2 || code === 3
          ? Platform.OS === 'web' && isMac()
            ? 'Joylashuv aniqlanmadi. Mac’da: Tizim sozlamalari → Maxfiylik va xavfsizlik → Joylashuv xizmatlari → brauzeringizni yoqing. Yoki manzilni yozing / xaritadan tanlang.'
            : 'Joylashuv aniqlanmadi. GPS yoki Wi-Fi yoqilganini tekshiring, yoki manzilni yozing / xaritadan tanlang.'
            : error instanceof Error ? error.message : 'GPS yoqilganini tekshirib qayta urinib ko‘ring.';
      setLocationError(message);
      if (Platform.OS !== 'web') Alert.alert('Joylashuv olinmadi', message);
    } finally {
      setLocating(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{title}</Text>
      <TextInput
        value={label}
        onChangeText={(text) => {
          lookupId.current += 1;
          setLabel(text);
          setNotice('');
          // A different address no longer matches the old point on the map.
          if (value) onChange(null);
        }}
        onBlur={() => {
          if (label.trim().length >= 3 && label.trim() !== pointText.current && !searching) void runSearch(true);
        }}
        onSubmitEditing={() => { void runSearch(); }}
        returnKeyType="search"
        placeholder="Manzil nomi (shahar, ko‘cha)"
        style={styles.input}
      />
      {results.length > 0 && (
        <View style={styles.results}>
          {results.map((item) => (
            <Pressable
              key={`${item.latitude},${item.longitude}`}
              onPress={() => applyPoint(item, false)}
              style={styles.resultRow}
              accessibilityRole="button"
            >
              <Text style={styles.resultText} numberOfLines={2}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <View style={styles.actions}>
        <Pressable
          onPress={() => { void runSearch(); }}
          disabled={searching || label.trim().length < 2}
          accessibilityRole="button"
          accessibilityLabel="Manzilni qidirish"
          style={[styles.actionButton, (searching || label.trim().length < 2) && styles.actionDisabled]}
        >
          <MaterialCommunityIcons name="magnify" size={16} color="#0B7A48" />
          <Text style={styles.actionText} numberOfLines={1}>{searching ? 'Qidirilmoqda…' : 'Qidirish'}</Text>
        </Pressable>
        <Pressable onPress={() => setMapOpen(true)} style={styles.actionButton} accessibilityRole="button" accessibilityLabel="Xaritadan tanlash">
          <MaterialCommunityIcons name="map-marker-radius-outline" size={16} color="#0B7A48" />
          <Text style={styles.actionText} numberOfLines={1}>Xaritadan</Text>
        </Pressable>
        <Pressable onPress={useCurrentLocation} disabled={locating} style={styles.actionButton} accessibilityRole="button" accessibilityLabel="Hozirgi joylashuv">
          <MaterialCommunityIcons name="crosshairs-gps" size={16} color="#0B7A48" />
          <Text style={styles.actionText} numberOfLines={1}>{locating ? 'Aniqlanmoqda…' : 'Hozirgi joy'}</Text>
        </Pressable>
      </View>
      {!!notice && <Text style={styles.notice}>{notice}</Text>}
      {!!locationError && <Text accessibilityRole="alert" style={styles.locationError}>{locationError}</Text>}
      <Modal visible={mapOpen} animationType="slide" onRequestClose={() => setMapOpen(false)}>
        <SafeAreaView style={styles.modal}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Pressable onPress={() => setMapOpen(false)} style={styles.closeButton}>
              <Text style={styles.close}>‹ Orqaga</Text>
            </Pressable>
          </View>
          <Text style={styles.mapHint}>Aniq nuqtani tanlash uchun xaritaga teging.</Text>
          <View style={styles.map}>
            <MapPicker
              value={value}
              onSelect={(point) => applyPoint(point, true)}
            />
          </View>
          <Pressable
            disabled={!value}
            style={[styles.confirm, !value && styles.disabled]}
            onPress={() => setMapOpen(false)}
          >
            <Text style={styles.confirmText}>Joylashuvni tasdiqlash</Text>
          </Pressable>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 16 },
  title: { color: '#5D6A62', fontSize: 13, fontWeight: '700', marginBottom: 6 },
  input: { height: 54, borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 14, paddingHorizontal: 15, color: '#15211A', backgroundColor: '#F1F5F2', fontSize: 14 },
  notice: { color: '#0B7A48', fontSize: 12, lineHeight: 17, marginTop: 8 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  actionButton: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: '#F1F5F2', borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, paddingVertical: 9, paddingHorizontal: 8 },
  actionDisabled: { opacity: 0.5 },
  results: { marginTop: 6, borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  resultRow: { paddingVertical: 11, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: '#E3EAE5' },
  resultText: { color: '#15211A', fontSize: 13 },
  actionText: { color: '#15211A', fontSize: 12, fontWeight: '700' },
  locationError: { color: '#DC2626', fontSize: 12, lineHeight: 17, marginTop: 7 },
  modal: { flex: 1, padding: 16, backgroundColor: '#FFFFFF' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10 },
  modalTitle: { color: '#15211A', fontSize: 18, fontWeight: '600' },
  closeButton: { paddingVertical: 8, paddingLeft: 12 },
  close: { color: '#0B7A48', fontWeight: '700' },
  mapHint: { color: '#5D6A62', fontSize: 12, marginBottom: 8 },
  map: { flex: 1, minHeight: 280, borderRadius: 14, overflow: 'hidden' },
  confirm: { height: 52, backgroundColor: '#0B7A48', alignItems: 'center', justifyContent: 'center', borderRadius: 14, marginTop: 14 },
  confirmText: { color: '#FFFFFF', fontWeight: '600' },
  disabled: { backgroundColor: '#CCD6CF' },
});
