import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import LocationMap from './LocationMap';
import MarketplaceMap from './MarketplaceMap';
import VehicleArt, { type VehicleKind } from './VehicleArt';
import SwipeToAccept from './SwipeToAccept';
import type { LocationPoint } from './locationTypes';

// Map-first home screen in KoveX's own style: a full-width map, a floating
// glass top bar, and a bottom sheet with the main action.
// Shippers: route → vehicle class → "Post a load".
// Drivers: loads around them on the map plus the best offers.

type Lang = 'uz' | 'ru' | 'en';
type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export type VehicleClass = {
  id: string;
  icon: IconName;
  title: Record<Lang, string>;
  capacity: Record<Lang, string>;
  badge?: Record<Lang, string>;
  trailerType: string;
  weight: string;
};

export const vehicleClasses: VehicleClass[] = [
  { id: 'gazel', icon: 'truck-outline', title: { uz: 'Gazel', ru: 'Газель', en: 'Gazelle' }, capacity: { uz: '1,5–3 t', ru: '1,5–3 т', en: '1.5–3 t' }, trailerType: 'Furgon', weight: '3' },
  { id: 'medium', icon: 'truck', title: { uz: 'Isuzu', ru: 'Isuzu', en: 'Isuzu' }, capacity: { uz: '5–10 t', ru: '5–10 т', en: '5–10 t' }, trailerType: 'Tent', weight: '10' },
  { id: 'fura', icon: 'truck-trailer', title: { uz: 'Fura', ru: 'Фура', en: 'Semi' }, capacity: { uz: '20–22 t · tent', ru: '20–22 т · тент', en: '20–22 t · tent' }, badge: { uz: 'Ommabop', ru: 'Популярно', en: 'Popular' }, trailerType: 'Tent', weight: '20' },
  { id: 'reefer', icon: 'snowflake', title: { uz: 'Refrijerator', ru: 'Рефрижератор', en: 'Reefer' }, capacity: { uz: '20 t · sovutgich', ru: '20 т · холод', en: '20 t · chilled' }, trailerType: 'Refrijerator', weight: '20' },
];

export const popularDestinations: LocationPoint[] = [
  { label: 'Olmaota, Qozog‘iston', latitude: 43.2389, longitude: 76.8897 },
  { label: 'Moskva, Rossiya', latitude: 55.7558, longitude: 37.6173 },
  { label: 'Dushanbe, Tojikiston', latitude: 38.5598, longitude: 68.787 },
  { label: 'Bishkek, Qirg‘iziston', latitude: 42.8746, longitude: 74.5698 },
  { label: 'Istanbul, Turkiya', latitude: 41.0082, longitude: 28.9784 },
];

const copy = {
  hello: { uz: 'Xush kelibsiz', ru: 'Добро пожаловать', en: 'Welcome' },
  shipperTitle: { uz: 'Yukni qayerga yuboramiz?', ru: 'Куда отправим груз?', en: 'Where are we shipping?' },
  driverTitle: { uz: 'Bugun qayerga yo‘l olasiz?', ru: 'Куда едете сегодня?', en: 'Where are you heading today?' },
  from: { uz: 'Qayerdan', ru: 'Откуда', en: 'From' },
  fromEmpty: { uz: 'Manzilni profilda belgilang', ru: 'Укажите адрес в профиле', en: 'Set your address in profile' },
  to: { uz: 'Qayerga', ru: 'Куда', en: 'To' },
  whereTo: { uz: 'Manzilni kiriting', ru: 'Введите адрес', en: 'Enter destination' },
  popular: { uz: 'Ommabop yo‘nalishlar', ru: 'Популярные направления', en: 'Popular routes' },
  vehicle: { uz: 'Transport turi', ru: 'Тип транспорта', en: 'Vehicle type' },
  post: { uz: 'Yuk joylash', ru: 'Разместить груз', en: 'Post a load' },
  escrow: { uz: 'Xavfsiz to‘lov', ru: 'Безопасная оплата', en: 'Secure payment' },
  verified: { uz: 'Tekshirilgan haydovchilar', ru: 'Проверенные водители', en: 'Verified drivers' },
  support: { uz: '24/7 yordam', ru: 'Поддержка 24/7', en: '24/7 support' },
  driverSearch: { uz: 'Yo‘nalish bo‘yicha yuk qidirish', ru: 'Поиск груза по маршруту', en: 'Search loads by route' },
  available: { uz: 'Mavjud yuk', ru: 'Доступно', en: 'Available' },
  best: { uz: 'Eng yuqori narx', ru: 'Лучшая цена', en: 'Top price' },
  onMap: { uz: 'yuk xaritada', ru: 'грузов на карте', en: 'loads on map' },
  recommended: { uz: 'Siz uchun tanlangan', ru: 'Подобрано для вас', en: 'Picked for you' },
  all: { uz: 'Barchasi', ru: 'Все', en: 'See all' },
  findLoads: { uz: 'Yuk topish', ru: 'Найти груз', en: 'Find loads' },
  goOnline: { uz: 'Liniyaga chiqish', ru: 'Выйти на линию', en: 'Go online' },
  goOnlineSub: { uz: 'Buyurtmalar o‘zi keladi', ru: 'Заказы будут приходить сами', en: 'Orders will come to you' },
  onlineNow: { uz: 'Liniyadasiz', ru: 'Вы на линии', en: 'You are online' },
  onlineSub: { uz: 'Yangi buyurtmalar kutilmoqda…', ru: 'Ждём новые заказы…', en: 'Waiting for new orders…' },
  swipeOnline: { uz: 'Surib liniyaga chiqing', ru: 'Сдвиньте, чтобы выйти на линию', en: 'Slide to go online' },
  swipeOffline: { uz: 'Surib liniyadan chiqing', ru: 'Сдвиньте, чтобы уйти с линии', en: 'Slide to go offline' },
  offlineDone: { uz: 'Liniyadan chiqdingiz', ru: 'Вы ушли с линии', en: 'You are offline' },
  tripActive: { uz: 'Faol reys', ru: 'Активный рейс', en: 'Active trip' },
  tripOpen: { uz: 'Navigatorga qaytish', ru: 'Вернуться в навигатор', en: 'Back to navigator' },
  tripStages: { uz: ['Yuklash joyiga', 'Yuk ortilmoqda', 'Tushirish joyiga', 'Yakunlandi'], ru: ['К погрузке', 'Погрузка', 'К выгрузке', 'Завершён'], en: ['To pickup', 'Loading', 'To drop-off', 'Done'] },
  empty: { uz: 'Hozircha yuk yo‘q. Tez orada yangilari chiqadi.', ru: 'Пока грузов нет. Скоро появятся новые.', en: 'No loads yet. New ones are coming soon.' },
};

export type GoHomeLoad = {
  id: string;
  from: string;
  to: string;
  price: string;
  cargo: string;
  point?: LocationPoint;
};

type Props = {
  role: 'shipper' | 'driver';
  language: string;
  name: string;
  photo: string | null;
  home: LocationPoint | null;
  loads: GoHomeLoad[];
  onOpenProfile: () => void;
  onPost: (vehicle: VehicleClass, destination: LocationPoint | null) => void;
  onSelectLoad: (id: string) => void;
  onOpenLoads: () => void;
  online?: boolean;
  onToggleOnline?: () => void;
  activeTrip?: { route: string; stage: number; onOpen: () => void } | null;
};

const priceValue = (price: string) => Number(price.replace(/[^\d.]/g, '')) || 0;
const shortCity = (label: string) => label.split(',')[0];

export default function GoHome({ role, language, name, photo, home, loads, onOpenProfile, onPost, onSelectLoad, onOpenLoads, online = false, onToggleOnline, activeTrip }: Props) {
  const lang: Lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const { height } = useWindowDimensions();
  const mapHeight = Math.round(Math.min(440, Math.max(280, height * 0.44)));
  const [vehicleId, setVehicleId] = useState('fura');
  const [destination, setDestination] = useState<LocationPoint | null>(null);
  const vehicle = vehicleClasses.find((item) => item.id === vehicleId) ?? vehicleClasses[3];
  const mapLoads = loads.flatMap((load) => load.point
    ? [{ id: load.id, title: `${load.from} → ${load.to}`, description: load.price, point: load.point }]
    : []);
  const topLoad = loads.reduce<GoHomeLoad | null>((best, load) => (!best || priceValue(load.price) > priceValue(best.price) ? load : best), null);

  return (
    <View style={styles.bleed}>
      <View style={[styles.map, { height: mapHeight }]}>
        {role === 'driver'
          ? <MarketplaceMap loads={mapLoads} onSelect={onSelectLoad} />
          : <LocationMap origin={home} destination={destination} />}

        {role === 'driver' && (
          <View style={styles.mapChip} pointerEvents="none">
            <View style={styles.liveDot} />
            <Text style={styles.mapChipText}>{mapLoads.length} {copy.onMap[lang]}</Text>
          </View>
        )}
      </View>

      <View style={styles.sheet}>
        <View style={styles.handle} />

        {role === 'shipper' ? (
          <>
            <Text style={styles.title}>{copy.shipperTitle[lang]}</Text>

            <View style={styles.routeCard}>
              <View style={styles.timeline}>
                <View style={[styles.timelineDot, styles.dotFrom]} />
                <View style={styles.timelineLine} />
                <View style={[styles.timelineDot, styles.dotTo]} />
              </View>
              <View style={styles.routeFields}>
                <Pressable onPress={onOpenProfile} style={styles.routeRow} accessibilityRole="button" accessibilityLabel={copy.from[lang]}>
                  <Text style={styles.routeLabel}>{copy.from[lang]}</Text>
                  <Text style={[styles.routeValue, !home && styles.routeMuted]} numberOfLines={1}>{home?.label ?? copy.fromEmpty[lang]}</Text>
                </Pressable>
                <View style={styles.routeDivider} />
                <Pressable onPress={() => onPost(vehicle, destination)} style={styles.routeRow} accessibilityRole="button" accessibilityLabel="Qayerga?">
                  <Text style={styles.routeLabel}>{copy.to[lang]}</Text>
                  <Text style={[styles.routeValue, styles.routeTo]} numberOfLines={1}>
                    {destination?.label ?? copy.whereTo[lang]}
                  </Text>
                </Pressable>
              </View>
              <View style={styles.routeAction}>
                <MaterialCommunityIcons name="magnify" size={20} color="#2563EB" />
              </View>
            </View>

            <Text style={styles.sectionLabel}>{copy.popular[lang]}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {popularDestinations.map((place) => {
                const active = destination?.label === place.label;
                return (
                  <Pressable
                    key={place.label}
                    onPress={() => setDestination(active ? null : place)}
                    style={[styles.chip, active && styles.chipActive]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <MaterialCommunityIcons name={active ? 'check-circle' : 'map-marker-outline'} size={15} color={active ? '#FFFFFF' : '#2563EB'} />
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{shortCity(place.label)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.sectionLabel}>{copy.vehicle[lang]}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tariffs}>
              {vehicleClasses.map((item) => {
                const active = item.id === vehicleId;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setVehicleId(item.id)}
                    style={[styles.tariff, active && styles.tariffActive]}
                    accessibilityRole="button"
                    accessibilityLabel={item.title[lang]}
                    accessibilityState={{ selected: active }}
                  >
                    {item.badge && <Text style={styles.badge}>{item.badge[lang]}</Text>}
                    <View style={[styles.tariffIcon, active && styles.tariffIconActive]}>
                      <VehicleArt kind={item.id as VehicleKind} active={active} width={104} />
                    </View>
                    <Text style={styles.tariffTitle} numberOfLines={1}>{item.title[lang]}</Text>
                    <Text style={styles.tariffCapacity} numberOfLines={1}>{item.capacity[lang]}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            <Pressable onPress={() => onPost(vehicle, destination)} accessibilityRole="button" accessibilityLabel={copy.post[lang]} style={styles.ctaShadow}>
              <LinearGradient colors={['#FB923C', '#F97316', '#EA580C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cta}>
                <View style={styles.ctaTexts}>
                  <Text style={styles.ctaText}>{copy.post[lang]}</Text>
                  <Text style={styles.ctaSub} numberOfLines={1}>
                    {vehicle.title[lang]} · {vehicle.capacity[lang]}{destination ? ` · ${shortCity(destination.label)}` : ''}
                  </Text>
                </View>
                <View style={styles.ctaArrow}>
                  <MaterialCommunityIcons name="arrow-right" size={22} color="#EA580C" />
                </View>
              </LinearGradient>
            </Pressable>

            <View style={styles.trust}>
              <TrustItem icon="shield-check" text={copy.escrow[lang]} />
              <TrustItem icon="account-check" text={copy.verified[lang]} />
              <TrustItem icon="headset" text={copy.support[lang]} />
            </View>
          </>
        ) : (
          <>
            <Text style={styles.title}>{copy.driverTitle[lang]}</Text>
            {activeTrip ? (
              <Pressable onPress={activeTrip.onOpen} accessibilityRole="button" accessibilityLabel={copy.tripOpen[lang]} style={styles.ctaShadow}>
                <LinearGradient colors={['#2563EB', '#1D4ED8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cta}>
                  <MaterialCommunityIcons name="navigation-variant" size={26} color="#FFFFFF" style={styles.onlineIcon} />
                  <View style={styles.ctaTexts}>
                    <Text style={styles.ctaText}>{copy.tripOpen[lang]}</Text>
                    <Text style={styles.ctaSub} numberOfLines={1}>{copy.tripActive[lang]} · {activeTrip.route} · {copy.tripStages[lang][Math.min(activeTrip.stage, 3)]}</Text>
                  </View>
                  <View style={styles.ctaArrow}>
                    <MaterialCommunityIcons name="arrow-right" size={22} color="#1D4ED8" />
                  </View>
                </LinearGradient>
              </Pressable>
            ) : onToggleOnline && (
              <View style={styles.onlineBlock}>
                {online && (
                  <View style={styles.onlineStatus}>
                    <View style={styles.onlinePulse}><View style={styles.onlineDot} /></View>
                    <View style={styles.ctaTexts}>
                      <Text style={styles.onlineTitle}>{copy.onlineNow[lang]}</Text>
                      <Text style={styles.onlineSub}>{copy.onlineSub[lang]}</Text>
                    </View>
                  </View>
                )}
                <SwipeToAccept
                  key={online ? 'online' : 'offline'}
                  tone={online ? 'red' : 'green'}
                  knobIcon="power"
                  doneIcon={online ? 'power-off' : 'check-circle'}
                  delay={350}
                  label={online ? copy.swipeOffline[lang] : copy.swipeOnline[lang]}
                  doneLabel={online ? copy.offlineDone[lang] : copy.onlineNow[lang]}
                  onAccept={onToggleOnline}
                />
              </View>
            )}
            <Pressable onPress={onOpenLoads} style={styles.search} accessibilityRole="button" accessibilityLabel={copy.driverSearch[lang]}>
              <View style={styles.searchIcon}>
                <MaterialCommunityIcons name="magnify" size={20} color="#FFFFFF" />
              </View>
              <Text style={styles.searchText}>{copy.driverSearch[lang]}</Text>
              <MaterialCommunityIcons name="tune-variant" size={20} color="#64748B" />
            </Pressable>

            <View style={styles.stats}>
              <LinearGradient colors={['#2563EB', '#1D4ED8']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.statCard}>
                <MaterialCommunityIcons name="package-variant-closed" size={20} color="rgba(255,255,255,0.85)" />
                <Text style={styles.statValueLight}>{loads.length}</Text>
                <Text style={styles.statLabelLight}>{copy.available[lang]}</Text>
              </LinearGradient>
              <View style={[styles.statCard, styles.statCardLight]}>
                <MaterialCommunityIcons name="cash-multiple" size={20} color="#16A34A" />
                <Text style={styles.statValue} numberOfLines={1}>{topLoad?.price || '—'}</Text>
                <Text style={styles.statLabel}>{copy.best[lang]}</Text>
              </View>
            </View>

            <View style={styles.listHeader}>
              <Text style={styles.sectionLabel}>{copy.recommended[lang]}</Text>
              <Pressable onPress={onOpenLoads} accessibilityRole="button">
                <Text style={styles.link}>{copy.all[lang]}</Text>
              </Pressable>
            </View>
            {loads.length === 0 && <Text style={styles.empty}>{copy.empty[lang]}</Text>}
            {loads.slice(0, 3).map((load) => (
              <Pressable key={load.id} onPress={() => onSelectLoad(load.id)} style={styles.loadCard} accessibilityRole="button">
                <View style={styles.loadTimeline}>
                  <View style={[styles.smallDot, styles.dotFrom]} />
                  <View style={styles.smallLine} />
                  <View style={[styles.smallDot, styles.dotTo]} />
                </View>
                <View style={styles.loadTexts}>
                  <Text style={styles.loadCity} numberOfLines={1}>{load.from}</Text>
                  <Text style={styles.loadCity} numberOfLines={1}>{load.to}</Text>
                  <Text style={styles.loadCargo} numberOfLines={1}>{load.cargo}</Text>
                </View>
                <View style={styles.loadPriceBox}>
                  <Text style={styles.loadPrice} numberOfLines={1}>{load.price}</Text>
                  <MaterialCommunityIcons name="chevron-right" size={20} color="#94A3B8" />
                </View>
              </Pressable>
            ))}

          </>
        )}
      </View>
    </View>
  );
}

function TrustItem({ icon, text }: { icon: IconName; text: string }) {
  return (
    <View style={styles.trustItem}>
      <MaterialCommunityIcons name={icon} size={16} color="#16A34A" />
      <Text style={styles.trustText} numberOfLines={2}>{text}</Text>
    </View>
  );
}

const shadow = (opacity: number, radius: number, y: number, color = '15, 23, 42') => Platform.select<object>({
  web: { boxShadow: `0 ${y}px ${radius * 2}px rgba(${color}, ${opacity})` },
  default: { shadowColor: `rgb(${color})`, shadowOpacity: opacity, shadowRadius: radius, shadowOffset: { width: 0, height: y }, elevation: Math.round(radius / 2) },
});
const glassBlur = Platform.select<object>({ web: { backdropFilter: 'blur(14px)' }, default: {} });

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -20, marginTop: -16, marginBottom: 18 },
  map: { width: '100%', backgroundColor: '#E2E8F0', overflow: 'hidden' },
  topBar: { position: 'absolute', top: 14, left: 56, right: 14, zIndex: 1100, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  glass: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 6, paddingRight: 16, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.86)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.9)', ...glassBlur, ...shadow(0.14, 12, 6) },
  logo: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#FFFFFF', fontSize: 17, fontWeight: '900', fontStyle: 'italic' },
  glassText: { flexShrink: 1 },
  glassHello: { color: '#64748B', fontSize: 11, fontWeight: '700', letterSpacing: 0.3 },
  glassName: { color: '#0F172A', fontSize: 15, fontWeight: '900' },
  avatarRing: { borderRadius: 26, ...shadow(0.2, 10, 5) },
  avatarGradient: { width: 50, height: 50, borderRadius: 25, padding: 2.5 },
  avatar: { flex: 1, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF', borderWidth: 2, borderColor: '#FFFFFF', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { color: '#1D4ED8', fontSize: 18, fontWeight: '900' },
  mapChip: { position: 'absolute', left: 14, bottom: 42, zIndex: 1100, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(15,23,42,0.82)', ...glassBlur },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#22C55E' },
  mapChipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },

  sheet: { marginTop: -28, zIndex: 1200, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 22, gap: 14, borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: '#FFFFFF', ...shadow(0.12, 18, -8) },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#E2E8F0' },
  title: { color: '#0F172A', fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },

  routeCard: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, paddingRight: 12, borderRadius: 22, backgroundColor: '#F6F8FC', borderWidth: 1, borderColor: '#E8EDF5' },
  timeline: { alignItems: 'center', paddingVertical: 22 },
  timelineDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#FFFFFF', ...shadow(0.15, 3, 1) },
  timelineLine: { width: 2, height: 34, marginVertical: 3, backgroundColor: '#CBD5E1', borderRadius: 1 },
  dotFrom: { backgroundColor: '#16A34A' },
  dotTo: { backgroundColor: '#F97316' },
  routeFields: { flex: 1, minWidth: 0 },
  routeRow: { justifyContent: 'center', minHeight: 54 },
  routeLabel: { color: '#94A3B8', fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  routeValue: { color: '#0F172A', fontSize: 15, fontWeight: '700', marginTop: 2 },
  routeMuted: { color: '#64748B', fontWeight: '600' },
  routeTo: { fontSize: 17, fontWeight: '900' },
  routeDivider: { height: 1, backgroundColor: '#E2E8F0' },
  routeAction: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', ...shadow(0.08, 6, 2) },

  sectionLabel: { color: '#0F172A', fontSize: 15, fontWeight: '900' },
  chips: { gap: 8, paddingRight: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#DBEAFE' },
  chipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  chipText: { color: '#1D4ED8', fontSize: 13, fontWeight: '800' },
  chipTextActive: { color: '#FFFFFF' },

  tariffs: { gap: 10, paddingRight: 4, paddingTop: 10, paddingBottom: 6, paddingLeft: 2 },
  tariff: { width: 140, gap: 3, padding: 10, borderRadius: 20, borderWidth: 2, borderColor: '#EEF2F7', backgroundColor: '#FFFFFF', ...shadow(0.05, 8, 3) },
  tariffActive: { borderColor: '#2563EB', backgroundColor: '#F5F9FF', ...shadow(0.18, 12, 6, '37, 99, 235') },
  tariffIcon: { height: 64, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5FB', marginBottom: 6 },
  tariffIconActive: { backgroundColor: '#DBEAFE' },
  tariffTitle: { color: '#0F172A', fontSize: 14, fontWeight: '900' },
  tariffCapacity: { color: '#64748B', fontSize: 12, fontWeight: '600' },
  badge: { position: 'absolute', top: -10, right: 10, zIndex: 2, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: '#F97316', color: '#FFFFFF', fontSize: 10, fontWeight: '900' },

  ctaShadow: { borderRadius: 22, ...shadow(0.32, 14, 8, '234, 88, 12') },
  cta: { flexDirection: 'row', alignItems: 'center', minHeight: 64, paddingLeft: 22, paddingRight: 10, borderRadius: 22 },
  ctaTexts: { flex: 1 },
  ctaText: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', letterSpacing: -0.2 },
  ctaSub: { color: 'rgba(255,255,255,0.9)', fontSize: 12, fontWeight: '700', marginTop: 2 },
  ctaArrow: { width: 44, height: 44, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },

  onlineIcon: { marginRight: 12 },
  onlineBlock: { gap: 10 },
  onlineStatus: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#BBF7D0' },
  onlineCard: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingLeft: 16, paddingRight: 10, borderRadius: 22, backgroundColor: '#F0FDF4', borderWidth: 1.5, borderColor: '#86EFAC' },
  onlinePulse: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#BBF7D0' },
  onlineDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#16A34A' },
  onlineTitle: { color: '#15803D', fontSize: 17, fontWeight: '900' },
  onlineSub: { color: '#166534', fontSize: 12, fontWeight: '600', marginTop: 1 },
  onlineStop: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#DCFCE7' },
  onlineStopText: { color: '#15803D', fontSize: 13, fontWeight: '900' },
  trust: { flexDirection: 'row', gap: 8 },
  trustItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, padding: 10, borderRadius: 14, backgroundColor: '#F0FDF4' },
  trustText: { flex: 1, color: '#166534', fontSize: 11, fontWeight: '800' },

  search: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, paddingLeft: 8, paddingRight: 16, borderRadius: 20, backgroundColor: '#F6F8FC', borderWidth: 1, borderColor: '#E8EDF5' },
  searchIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#2563EB' },
  searchText: { flex: 1, color: '#0F172A', fontSize: 15, fontWeight: '800' },
  stats: { flexDirection: 'row', gap: 10 },
  statCard: { flex: 1, gap: 2, padding: 16, borderRadius: 20 },
  statCardLight: { backgroundColor: '#F0FDF4', borderWidth: 1, borderColor: '#DCFCE7' },
  statValueLight: { color: '#FFFFFF', fontSize: 26, fontWeight: '900', marginTop: 6 },
  statLabelLight: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '700' },
  statValue: { color: '#0F172A', fontSize: 20, fontWeight: '900', marginTop: 8 },
  statLabel: { color: '#166534', fontSize: 12, fontWeight: '700' },
  listHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  link: { color: '#2563EB', fontSize: 14, fontWeight: '800' },
  empty: { color: '#64748B', fontSize: 14 },
  loadCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7', ...shadow(0.05, 8, 3) },
  loadTimeline: { alignItems: 'center' },
  smallDot: { width: 10, height: 10, borderRadius: 5 },
  smallLine: { width: 2, height: 16, marginVertical: 2, backgroundColor: '#CBD5E1' },
  loadTexts: { flex: 1, minWidth: 0, gap: 2 },
  loadCity: { color: '#0F172A', fontSize: 14, fontWeight: '800' },
  loadCargo: { color: '#64748B', fontSize: 12, marginTop: 2 },
  loadPriceBox: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  loadPrice: { color: '#16A34A', fontSize: 16, fontWeight: '900' },
});
