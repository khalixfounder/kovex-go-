import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Location from 'expo-location';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import NavMap from './NavMap';
import {
  bearing, distanceKm, fetchNavRoute, formatDistance, formatDuration, instruction, maneuverIcon,
  pointAlong, routeProgress, straightRoute, type Coord, type NavRoute,
} from './navigation';
import type { LocationPoint } from './locationTypes';
import ContactCard from './ContactCard';
import { roleLabel } from '../shared/contact';
import { earlyPrompt, nowPrompt, resetVoices, speak, stagePrompts, stopSpeaking } from './navVoice';

// Full-screen driver navigator for an accepted load.
// Stages: 0 drive to pickup → 1 loading → 2 drive to drop-off → 3 delivered.

type Lang = 'uz' | 'ru' | 'en';
type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export type NavTrip = {
  id: string;
  from: string;
  to: string;
  price: string;
  cargo: string;
  originPoint?: LocationPoint;
  destinationPoint?: LocationPoint;
  ownerPhone?: string;
  ownerName?: string;
  loadId?: string;
};

type Props = {
  trip: NavTrip | null;
  stage: number;
  language: string;
  fallbackStart: LocationPoint | null;
  onStage: (stage: number) => void;
  onClose: () => void;
  me?: { phone: string; name: string };
};

const copy = {
  toPickup: { uz: 'Yuklash joyiga', ru: 'К месту погрузки', en: 'To pickup' },
  loading: { uz: 'Yuk ortilmoqda', ru: 'Идёт погрузка', en: 'Loading' },
  toDrop: { uz: 'Tushirish joyiga', ru: 'К месту выгрузки', en: 'To drop-off' },
  delivered: { uz: 'Reys yakunlandi', ru: 'Рейс завершён', en: 'Trip completed' },
  arrived: { uz: 'Yetib keldim', ru: 'Я на месте', en: 'I have arrived' },
  loaded: { uz: 'Yuk ortildi · yo‘lga chiqish', ru: 'Загружено · в путь', en: 'Loaded · start trip' },
  deliver: { uz: 'Yukni topshirdim', ru: 'Груз сдан', en: 'Delivered' },
  close: { uz: 'Yopish', ru: 'Закрыть', en: 'Close' },
  arrival: { uz: 'Yetib borish', ru: 'Прибытие', en: 'Arrival' },
  left: { uz: 'qoldi', ru: 'осталось', en: 'left' },
  call: { uz: 'Qo‘ng‘iroq', ru: 'Позвонить', en: 'Call' },
  external: { uz: 'Boshqa navigator', ru: 'Другой навигатор', en: 'Other app' },
  demo: { uz: 'Sinov yurishi', ru: 'Тест-движение', en: 'Demo drive' },
  stopDemo: { uz: 'To‘xtatish', ru: 'Стоп', en: 'Stop' },
  recenter: { uz: 'Markazga', ru: 'Центр', en: 'Recenter' },
  voiceOn: { uz: 'Ovozni o‘chirish', ru: 'Выключить голос', en: 'Mute voice' },
  voiceOff: { uz: 'Ovozni yoqish', ru: 'Включить голос', en: 'Unmute voice' },
  routing: { uz: 'Marshrut tuzilmoqda…', ru: 'Строим маршрут…', en: 'Building route…' },
  nearHint: { uz: 'Manzilga yetib keldingiz', ru: 'Вы на месте', en: 'You are here' },
  loadingHint: { uz: 'Yukni tekshiring, hujjatlarni (CMR) oling va suratga oling.', ru: 'Проверьте груз, возьмите документы (CMR) и сделайте фото.', en: 'Check the cargo, take the documents (CMR) and photos.' },
  earned: { uz: 'Daromad', ru: 'Заработок', en: 'Earned' },
  doneHint: { uz: 'Yuk egasi tasdiqlagach to‘lov o‘tkaziladi.', ru: 'Оплата поступит после подтверждения грузовладельцем.', en: 'Payment is released once the shipper confirms.' },
};

const TASHKENT: Coord = { latitude: 41.3111, longitude: 69.2797 };

export default function NavigatorScreen({ trip, stage, language, fallbackStart, onStage, onClose, me }: Props) {
  const lang: Lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const [gps, setGps] = useState<Coord | null>(null);
  const [demoPos, setDemoPos] = useState<Coord | null>(null);
  const [demo, setDemo] = useState(false);
  const [heading, setHeading] = useState(0);
  const [route, setRoute] = useState<NavRoute | null>(null);
  const [routing, setRouting] = useState(false);
  const [follow, setFollow] = useState(true);
  const lastPos = useRef<Coord | null>(null);
  const demoMetres = useRef(0);
  const routeFor = useRef('');
  const [voiceOn, setVoiceOn] = useState(true);
  const spoken = useRef(new Set<string>());
  const routeSerial = useRef(0);

  const target = stage <= 1 ? trip?.originPoint ?? null : trip?.destinationPoint ?? null;
  const targetColor = stage <= 1 ? '#16A34A' : '#F97316';
  const hasTrip = Boolean(trip);
  const position = useMemo<Coord | null>(
    () => demoPos ?? gps ?? (fallbackStart ? { latitude: fallbackStart.latitude, longitude: fallbackStart.longitude } : hasTrip ? TASHKENT : null),
    [demoPos, gps, fallbackStart, hasTrip],
  );

  // Live GPS
  useEffect(() => {
    if (!trip) return undefined;
    let stop: (() => void) | undefined;
    if (Platform.OS === 'web') {
      if (typeof navigator !== 'undefined' && navigator.geolocation) {
        const watchId = navigator.geolocation.watchPosition(
          (p) => setGps({ latitude: p.coords.latitude, longitude: p.coords.longitude }),
          () => undefined,
          { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
        );
        stop = () => navigator.geolocation.clearWatch(watchId);
      }
    } else {
      let subscription: Location.LocationSubscription | undefined;
      let cancelled = false;
      Location.requestForegroundPermissionsAsync().then(({ status }) => {
        if (status !== 'granted' || cancelled) return undefined;
        return Location.watchPositionAsync({ accuracy: Location.Accuracy.BestForNavigation, distanceInterval: 5 }, (p) => {
          setGps({ latitude: p.coords.latitude, longitude: p.coords.longitude });
          if (typeof p.coords.heading === 'number' && p.coords.heading >= 0) setHeading(p.coords.heading);
        }).then((sub) => { if (cancelled) sub.remove(); else subscription = sub; });
      }).catch(() => undefined);
      stop = () => { cancelled = true; subscription?.remove(); };
    }
    return () => stop?.();
  }, [trip]);

  // Heading from movement
  useEffect(() => {
    if (!position) return;
    const prev = lastPos.current;
    if (prev && distanceKm(prev, position) * 1000 > 3) setHeading(bearing(prev, position));
    lastPos.current = position;
  }, [position]);

  // Route to the current target; rebuilt when the target changes or the truck leaves the route.
  const progress = useMemo(() => (route && position ? routeProgress(route, position) : null), [route, position]);
  const positionKnown = Boolean(position);
  useEffect(() => {
    if (!trip || !target || !positionKnown || stage === 1 || stage >= 3) return undefined;
    const key = `${stage}:${target.latitude},${target.longitude}`;
    const off = progress?.offRoute && !demo;
    if (routeFor.current === key && !off) return undefined;
    routeFor.current = key;
    const from = position as Coord;
    const controller = new AbortController();
    setRouting(true);
    fetchNavRoute(from, target, controller.signal)
      .then(setRoute)
      .catch((error) => { if ((error as Error).name !== 'AbortError') setRoute(straightRoute(from, target)); })
      .finally(() => setRouting(false));
    return () => controller.abort();
  // position is read once per new key on purpose
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip, target, stage, positionKnown, progress?.offRoute, demo]);

  // Demo drive: moves the truck along the route
  useEffect(() => {
    if (!demo || !route) return undefined;
    const step = Math.max(25, route.distance / 220);
    const timer = setInterval(() => {
      demoMetres.current = Math.min(route.distance, demoMetres.current + step);
      setDemoPos(pointAlong(route, demoMetres.current));
      if (demoMetres.current >= route.distance) setDemo(false);
    }, 250);
    return () => clearInterval(timer);
  }, [demo, route]);

  useEffect(() => { demoMetres.current = 0; }, [route]);

  // ---- Voice guidance in the app language ----
  useEffect(() => { resetVoices(); }, [lang]);
  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => { if (!voiceOn) stopSpeaking(); }, [voiceOn]);
  useEffect(() => {
    if (!route) return;
    routeSerial.current += 1;
    if (voiceOn && (stage === 0 || stage === 2)) speak((stage === 0 ? stagePrompts.toPickup : stagePrompts.toDrop)[lang], lang);
  // a new route is announced once
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);
  useEffect(() => {
    if (stage === 3 && voiceOn) speak(stagePrompts.delivered[lang], lang);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage]);
  const demoStep = route ? Math.max(25, route.distance / 220) : 0;
  useEffect(() => {
    if (!voiceOn || !route || !progress || stage === 1 || stage >= 3) return;
    const step = route.steps[progress.nextStep];
    if (!step || step.type === 'depart') return;
    const key = `${routeSerial.current}:${progress.nextStep}`;
    const nowDistance = Math.max(120, demo ? demoStep * 1.5 : 0);
    if (progress.toNext <= nowDistance) {
      if (spoken.current.has(`${key}:now`)) return;
      spoken.current.add(`${key}:now`);
      spoken.current.add(`${key}:early`);
      speak(step.type === 'arrive' ? stagePrompts.arrived[lang] : nowPrompt(step, lang), lang);
    } else if (!spoken.current.has(`${key}:early`)) {
      spoken.current.add(`${key}:early`);
      // a long straight stretch is not worth a word
      if (step.type !== 'arrive' && (step.modifier ?? 'straight') === 'straight' && step.type !== 'roundabout' && step.type !== 'rotary') return;
      speak(earlyPrompt(step, progress.toNext, lang), lang);
    }
  }, [voiceOn, route, progress, stage, demo, demoStep, lang]);

  if (!trip) return null;

  const remaining = progress?.remaining ?? route?.distance ?? 0;
  const remainingSeconds = route && route.distance > 0 ? route.duration * (remaining / route.distance) : 0;
  const near = stage !== 1 && stage < 3 && !!route && remaining < 150;
  const nextStep = route && progress ? route.steps[progress.nextStep] : route?.steps[1];
  const afterStep = route && progress ? route.steps[progress.nextStep + 1] : undefined;
  const eta = new Date(Date.now() + remainingSeconds * 1000);
  const etaText = `${String(eta.getHours()).padStart(2, '0')}:${String(eta.getMinutes()).padStart(2, '0')}`;
  const stageTitle = [copy.toPickup, copy.loading, copy.toDrop, copy.delivered][Math.min(stage, 3)][lang];
  const stageIcon: IconName = (['package-up', 'dolly', 'truck-fast', 'check-decagram'] as IconName[])[Math.min(stage, 3)];

  const advance = () => {
    setDemo(false);
    setDemoPos(null);
    setRoute(null);
    routeFor.current = '';
    setFollow(true);
    onStage(stage + 1);
  };
  const openExternal = () => {
    if (!target) return;
    void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${target.latitude},${target.longitude}&travelmode=driving`);
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={styles.screen}>
        {stage < 3 && (
          <NavMap
            route={stage === 1 ? [] : route?.coordinates ?? []}
            position={position}
            heading={heading}
            target={target}
            targetColor={targetColor}
            follow={follow}
            onUserMove={() => setFollow(false)}
          />
        )}

        {stage !== 1 && stage < 3 && (
          <LinearGradient colors={['#1D4ED8', '#1E40AF']} style={styles.banner}>
            <View style={styles.bannerIcon}>
              <MaterialCommunityIcons name={(near ? 'flag-checkered' : maneuverIcon(nextStep)) as IconName} size={38} color="#FFFFFF" />
            </View>
            <View style={styles.bannerText}>
              {routing && !route ? (
                <Text style={styles.bannerMain}>{copy.routing[lang]}</Text>
              ) : near ? (
                <Text style={styles.bannerMain}>{copy.nearHint[lang]}</Text>
              ) : (
                <>
                  <Text style={styles.bannerDistance}>{formatDistance(progress?.toNext ?? nextStep?.distance ?? 0, lang)}</Text>
                  <Text style={styles.bannerMain} numberOfLines={1}>{instruction(nextStep, lang)}</Text>
                  {!!nextStep?.road && <Text style={styles.bannerRoad} numberOfLines={1}>{nextStep.road}</Text>}
                </>
              )}
            </View>
            {!near && afterStep && (
              <View style={styles.thenBox}>
                <Text style={styles.thenText}>{lang === 'ru' ? 'Затем' : lang === 'en' ? 'Then' : 'Keyin'}</Text>
                <MaterialCommunityIcons name={maneuverIcon(afterStep) as IconName} size={20} color="#FFFFFF" />
              </View>
            )}
          </LinearGradient>
        )}

        {stage < 3 && (
          <View style={styles.sideButtons}>
            <Pressable onPress={onClose} style={styles.roundButton} accessibilityRole="button" accessibilityLabel={copy.close[lang]}>
              <MaterialCommunityIcons name="close" size={22} color="#0F172A" />
            </Pressable>
            <Pressable
              onPress={() => setVoiceOn((value) => !value)}
              style={styles.roundButton}
              accessibilityRole="button"
              accessibilityLabel={voiceOn ? copy.voiceOn[lang] : copy.voiceOff[lang]}
            >
              <MaterialCommunityIcons name={voiceOn ? 'volume-high' : 'volume-off'} size={22} color={voiceOn ? '#2563EB' : '#94A3B8'} />
            </Pressable>
            {!follow && (
              <Pressable onPress={() => setFollow(true)} style={styles.roundButton} accessibilityRole="button" accessibilityLabel={copy.recenter[lang]}>
                <MaterialCommunityIcons name="crosshairs-gps" size={22} color="#2563EB" />
              </Pressable>
            )}
          </View>
        )}

        <View style={[styles.panel, stage >= 3 && styles.panelDone]}>
          {stage >= 3 ? (
            <View style={styles.done}>
              <LinearGradient colors={['#22C55E', '#16A34A']} style={styles.doneBadge}>
                <MaterialCommunityIcons name="check-bold" size={44} color="#FFFFFF" />
              </LinearGradient>
              <Text style={styles.doneTitle}>{copy.delivered[lang]}</Text>
              <Text style={styles.doneRoute}>{trip.from} → {trip.to}</Text>
              <Text style={styles.doneLabel}>{copy.earned[lang]}</Text>
              <Text style={styles.donePrice}>{trip.price}</Text>
              <Text style={styles.doneHint}>{copy.doneHint[lang]}</Text>
              <Pressable onPress={onClose} style={styles.primary} accessibilityRole="button">
                <Text style={styles.primaryText}>{copy.close[lang]}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.stageRow}>
                <View style={[styles.stageChip, { backgroundColor: stage <= 1 ? '#DCFCE7' : '#FFEDD5' }]}>
                  <MaterialCommunityIcons name={stageIcon} size={16} color={stage <= 1 ? '#15803D' : '#C2410C'} />
                  <Text style={[styles.stageText, { color: stage <= 1 ? '#15803D' : '#C2410C' }]}>{stageTitle}</Text>
                </View>
                <View style={styles.steps}>
                  {[0, 1, 2].map((index) => (
                    <View key={index} style={[styles.stepBar, index <= stage && styles.stepBarActive]} />
                  ))}
                </View>
              </View>

              {stage !== 1 && (
                <View style={styles.stats}>
                  <View style={styles.stat}>
                    <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{route ? etaText : '—'}</Text>
                    <Text style={styles.statLabel}>{copy.arrival[lang]}</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.stat}>
                    <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{route ? formatDuration(remainingSeconds, lang) : '—'}</Text>
                    <Text style={styles.statLabel}>{copy.left[lang]}</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.stat}>
                    <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{route ? formatDistance(remaining, lang) : '—'}</Text>
                    <Text style={styles.statLabel}>{lang === 'ru' ? 'путь' : lang === 'en' ? 'distance' : 'masofa'}</Text>
                  </View>
                </View>
              )}

              <View style={styles.address}>
                <View style={[styles.addressDot, { backgroundColor: targetColor }]} />
                <View style={styles.addressTexts}>
                  <Text style={styles.addressCity}>{stage <= 1 ? trip.from : trip.to}</Text>
                  {!!target && <Text style={styles.addressLine} numberOfLines={1}>{target.label}</Text>}
                </View>
              </View>
              {stage === 1 && <Text style={styles.hint}>{copy.loadingHint[lang]}</Text>}

              {!!trip.ownerPhone && !!me && (
                <ContactCard
                  compact
                  loadId={trip.loadId ?? trip.id}
                  me={me}
                  peer={{ name: trip.ownerName ?? roleLabel('shipper', language) ?? '', phone: trip.ownerPhone, roleLabel: roleLabel('shipper', language) }}
                  subtitle={`${trip.from} → ${trip.to} · ${trip.cargo}`}
                  language={language}
                />
              )}
              <View style={styles.tools}>
                {stage !== 1 && (
                  <Pressable onPress={openExternal} style={styles.tool} accessibilityRole="button">
                    <MaterialCommunityIcons name="open-in-new" size={18} color="#2563EB" />
                    <Text style={styles.toolText}>{copy.external[lang]}</Text>
                  </Pressable>
                )}
                {stage !== 1 && (
                  <Pressable onPress={() => { setFollow(true); setDemo((value) => !value); }} style={styles.tool} accessibilityRole="button">
                    <MaterialCommunityIcons name={demo ? 'pause' : 'play'} size={18} color="#2563EB" />
                    <Text style={styles.toolText}>{demo ? copy.stopDemo[lang] : copy.demo[lang]}</Text>
                  </Pressable>
                )}
              </View>

              <Pressable onPress={advance} accessibilityRole="button" style={styles.primaryShadow}>
                <LinearGradient
                  colors={near || stage === 1 ? ['#22C55E', '#16A34A'] : stage === 0 ? ['#2563EB', '#1D4ED8'] : ['#FB923C', '#EA580C']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.primary}
                >
                  <Text style={styles.primaryText}>{stage === 0 ? copy.arrived[lang] : stage === 1 ? copy.loaded[lang] : copy.deliver[lang]}</Text>
                </LinearGradient>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const shadow = Platform.select<object>({
  web: { boxShadow: '0 -8px 30px rgba(15,23,42,0.18)' },
  default: { shadowColor: '#0F172A', shadowOpacity: 0.18, shadowRadius: 15, shadowOffset: { width: 0, height: -6 }, elevation: 12 },
});
const smallShadow = Platform.select<object>({
  web: { boxShadow: '0 4px 14px rgba(15,23,42,0.22)' },
  default: { shadowColor: '#0F172A', shadowOpacity: 0.22, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E2E8F0' },
  banner: { position: 'absolute', top: Platform.OS === 'web' ? 12 : 52, left: 12, right: 12, zIndex: 1500, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22, ...smallShadow },
  bannerIcon: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  bannerText: { flex: 1, minWidth: 0 },
  bannerDistance: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  bannerMain: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  bannerRoad: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600', marginTop: 1 },
  thenBox: { alignItems: 'center', gap: 2, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)' },
  thenText: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '800' },
  sideButtons: { position: 'absolute', right: 14, top: Platform.OS === 'web' ? 120 : 160, zIndex: 1500, gap: 10 },
  roundButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', ...smallShadow },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 1500, gap: 14, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 26, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#FFFFFF', ...shadow },
  panelDone: { top: 0, justifyContent: 'center', borderRadius: 0 },
  stageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  stageChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  stageText: { fontSize: 13, fontWeight: '900' },
  steps: { flexDirection: 'row', gap: 4 },
  stepBar: { width: 22, height: 5, borderRadius: 3, backgroundColor: '#E2E8F0' },
  stepBarActive: { backgroundColor: '#2563EB' },
  stats: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderRadius: 18, backgroundColor: '#F6F8FC' },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { color: '#0F172A', fontSize: 16, fontWeight: '900' },
  statLabel: { color: '#64748B', fontSize: 11, fontWeight: '700' },
  statDivider: { width: 1, height: 30, backgroundColor: '#E2E8F0' },
  address: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addressDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#FFFFFF', ...smallShadow },
  addressTexts: { flex: 1, minWidth: 0 },
  addressCity: { color: '#0F172A', fontSize: 17, fontWeight: '900' },
  addressLine: { color: '#64748B', fontSize: 13, marginTop: 1 },
  hint: { color: '#334155', fontSize: 14, lineHeight: 20, padding: 12, borderRadius: 14, backgroundColor: '#F0FDF4' },
  tools: { flexDirection: 'row', gap: 8 },
  tool: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 14, backgroundColor: '#EFF6FF' },
  toolText: { color: '#1D4ED8', fontSize: 12, fontWeight: '800' },
  primaryShadow: { borderRadius: 20 },
  primary: { alignItems: 'center', justifyContent: 'center', minHeight: 60, borderRadius: 20, backgroundColor: '#16A34A', alignSelf: 'stretch' },
  primaryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  done: { alignItems: 'center', gap: 8, maxWidth: 480, width: '100%', alignSelf: 'center' },
  doneBadge: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  doneTitle: { color: '#0F172A', fontSize: 28, fontWeight: '900' },
  doneRoute: { color: '#475569', fontSize: 16, fontWeight: '700' },
  doneLabel: { color: '#64748B', fontSize: 13, fontWeight: '700', marginTop: 18 },
  donePrice: { color: '#16A34A', fontSize: 40, fontWeight: '900', letterSpacing: -1 },
  doneHint: { color: '#64748B', fontSize: 13, textAlign: 'center', marginBottom: 18 },
});
