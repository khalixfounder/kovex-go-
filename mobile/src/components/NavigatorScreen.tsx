import SosButton from './SosButton';
import { Place, RouteTitle } from '../shared/ui';
import CancelBookingSheet from './CancelBookingSheet';
import type { CancelReason } from '../domain/bookingCancel';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Linking, Modal, Platform, StyleSheet, View } from 'react-native';
import { Alert, Pressable, Text } from '../i18n';
import NavMap from './NavMap';
import {
  bearing, distanceKm, fetchNavRoute, formatDistance, formatDuration, instruction, maneuverIcon,
  pointAlong, routeProgress, straightRoute, type Coord, type NavRoute,
} from './navigation';
import type { LocationPoint } from './locationTypes';
import ContactCard from './ContactCard';
import { roleLabel } from '../shared/contact';
import { isLanguage } from '../i18n/languages';
import { voiceCopyLanguage } from '../i18n/speech';
import type { Language } from '../shared/core';
import { earlyPrompt, nowPrompt, resetVoices, speak, stagePrompts, stopSpeaking } from './navVoice';
import * as ImagePicker from 'expo-image-picker';
import { type GpsFix, type ProofPhoto, type StageProof, checkArrival, photosMissing } from '../domain/tripProof';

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
  onStage: (stage: number, proof: StageProof) => void;
  onClose: () => void;
  me?: { phone: string; name: string };
  /** Opens the SOS contacts in Profile; the navigator closes first. */
  onEditContacts?: () => void;
  /** Cancel the trip before loading (stages 0–1); the sheet asks for the reason. */
  onCancelTrip?: (input: { reason?: CancelReason; note?: string }) => void;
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
  noGps: { uz: 'GPS yoqing: joylashuvingiz aniqlanmadi', ru: 'Включите GPS: местоположение не определено', en: 'Turn on GPS: location unknown' },
  staleGps: { uz: 'GPS yangilanmoqda…', ru: 'GPS обновляется…', en: 'Updating GPS…' },
  weakGps: { uz: 'GPS aniqligi past', ru: 'Низкая точность GPS', en: 'GPS accuracy too low' },
  toGo: { uz: 'Manzilgacha', ru: 'До адреса', en: 'To the address' },
  verifiedAt: { uz: 'Joyingiz tasdiqlandi', ru: 'Местоположение подтверждено', en: 'Location confirmed' },
  cargoPhoto: { uz: 'Yuk rasmi', ru: 'Фото груза', en: 'Cargo photo' },
  cmrPhoto: { uz: 'CMR / yo‘l varaqasi', ru: 'CMR / путевой лист', en: 'CMR / waybill' },
  podCargo: { uz: 'Tushirilgan yuk', ru: 'Выгруженный груз', en: 'Unloaded cargo' },
  podDoc: { uz: 'Imzolangan CMR', ru: 'Подписанный CMR', en: 'Signed CMR' },
  takePhotos: { uz: 'Rasmga oling', ru: 'Сделайте фото', en: 'Take the photos' },
  proofHint: { uz: 'Rasm shu joyda, kamera orqali olinadi. Vaqt va GPS nuqtasi bilan saqlanadi.', ru: 'Фото делается на месте камерой и сохраняется со временем и точкой GPS.', en: 'Photos are taken on the spot with the camera and saved with time and GPS.' },
  cameraDenied: { uz: 'Kameraga ruxsat bering', ru: 'Разрешите доступ к камере', en: 'Allow camera access' },
  doneHint: { uz: 'Yuk egasi tasdiqlagach to‘lov o‘tkaziladi.', ru: 'Оплата поступит после подтверждения грузовладельцем.', en: 'Payment is released once the shipper confirms.' },
};

const TASHKENT: Coord = { latitude: 41.3111, longitude: 69.2797 };

export default function NavigatorScreen({ trip, stage, language, fallbackStart, onStage, onClose, me, onEditContacts, onCancelTrip }: Props) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const reader: Language = isLanguage(language) ? language : 'uz-Latn';
  const lang: Lang = voiceCopyLanguage(reader);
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
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [photos, setPhotos] = useState<ProofPhoto[]>([]);
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setClock(Date.now()), 5000); return () => clearInterval(t); }, []);
  useEffect(() => { setPhotos([]); }, [stage]);
  const spoken = useRef(new Set<string>());
  const routeSerial = useRef(0);

  const target = stage <= 1 ? trip?.originPoint ?? null : trip?.destinationPoint ?? null;
  const targetColor = stage <= 1 ? '#0B7A48' : '#15211A';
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
          (p) => {
            setGps({ latitude: p.coords.latitude, longitude: p.coords.longitude });
            setFix({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy ?? null, at: Date.now() });
          },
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
          setFix({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy ?? null, at: Date.now() });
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
    let settled = false;
    setRouting(true);
    fetchNavRoute(from, target, controller.signal)
      .then(setRoute)
      .catch((error) => { if ((error as Error).name !== 'AbortError') setRoute(straightRoute(from, target)); })
      .finally(() => { settled = true; setRouting(false); });
    return () => {
      controller.abort();
      // Aborted before it finished (e.g. a parent re-render): let the next run fetch again.
      if (!settled && routeFor.current === key) routeFor.current = '';
    };
  // position is read once per new key on purpose
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip, target, stage, positionKnown, progress?.offRoute, demo]);

  // Demo drive: moves the truck along the route
  useEffect(() => {
    if (!demo || !route) return undefined;
    const step = Math.max(25, route.distance / 220);
    const timer = setInterval(() => {
      demoMetres.current = Math.min(route.distance, demoMetres.current + step);
      const p = pointAlong(route, demoMetres.current);
      setDemoPos(p);
      if (demoMetres.current >= route.distance) setDemo(false);
    }, 250);
    return () => clearInterval(timer);
  }, [demo, route]);

  useEffect(() => { demoMetres.current = 0; }, [route]);

  // ---- Voice guidance in the app language ----
  useEffect(() => { resetVoices(); }, [reader]);
  useEffect(() => () => stopSpeaking(), []);
  useEffect(() => { if (!voiceOn) stopSpeaking(); }, [voiceOn]);
  useEffect(() => {
    if (!route) return;
    routeSerial.current += 1;
    if (voiceOn && (stage === 0 || stage === 2)) speak((stage === 0 ? stagePrompts.toPickup : stagePrompts.toDrop)[lang], reader);
  // a new route is announced once
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route]);
  useEffect(() => {
    if (stage === 3 && voiceOn) speak(stagePrompts.delivered[lang], reader);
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
      speak(step.type === 'arrive' ? stagePrompts.arrived[lang] : nowPrompt(step, lang), reader);
    } else if (!spoken.current.has(`${key}:early`)) {
      spoken.current.add(`${key}:early`);
      // a long straight stretch is not worth a word
      if (step.type !== 'arrive' && (step.modifier ?? 'straight') === 'straight' && step.type !== 'roundabout' && step.type !== 'rotary') return;
      speak(earlyPrompt(step, progress.toNext, lang), reader);
    }
  }, [voiceOn, route, progress, stage, demo, demoStep, lang, reader]);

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

  // Dev only: while the demo truck is placed, it stands in for GPS so real fixes cannot pull it back.
  const activeFix: GpsFix | null = __DEV__ && demoPos ? { ...demoPos, accuracy: 5, at: clock } : fix;
  const arrival = checkArrival(activeFix, target, clock);
  const missing = photosMissing(stage, photos);
  const needPhotos = missing.cargo + missing.document > 0;
  const canAdvance = arrival.ok && !needPhotos;
  const blockedText = !arrival.ok
    ? arrival.reason === 'no-gps' ? copy.noGps[lang]
      : arrival.reason === 'stale' ? copy.staleGps[lang]
      : arrival.reason === 'inaccurate' ? `${copy.weakGps[lang]} (±${Math.round(fix?.accuracy ?? 0)} m)`
      : `${copy.toGo[lang]} ${formatDistance(arrival.distance ?? 0, lang)}`
    : needPhotos ? copy.takePhotos[lang] : '';
  const takePhoto = async (kind: ProofPhoto['kind']) => {
    try {
      if (Platform.OS !== 'web') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) { Alert.alert(copy.cameraDenied[lang]); return; }
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.35, base64: Platform.OS === 'web' });
      const asset = result.canceled ? undefined : result.assets[0];
      if (!asset) return;
      const uri = Platform.OS === 'web' && asset.base64 ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}` : asset.uri;
      setPhotos((current) => [...current.filter((p) => p.kind !== kind), { uri, kind, at: new Date().toISOString() }]);
    } catch (error) {
      console.error('Could not take proof photo:', error);
    }
  };
  const advance = () => {
    if (!canAdvance) return;
    const proof: StageProof = {
      stage,
      at: new Date().toISOString(),
      position: activeFix ? { latitude: activeFix.latitude, longitude: activeFix.longitude, accuracy: activeFix.accuracy } : null,
      photos,
    };
    // The truck stays where it is: loading happens at the pickup, and the next route starts there.
    setDemo(false);
    setRoute(null);
    routeFor.current = '';
    setFollow(true);
    onStage(stage + 1, proof);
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
          <View style={[styles.banner, { backgroundColor: '#0B7A48' }]}>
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
                  {!!nextStep?.road && <Text style={styles.bannerRoad} numberOfLines={1} translate="name">{nextStep.road}</Text>}
                </>
              )}
            </View>
            {!near && afterStep && (
              <View style={styles.thenBox}>
                <Text style={styles.thenText}>{lang === 'ru' ? 'Затем' : lang === 'en' ? 'Then' : 'Keyin'}</Text>
                <MaterialCommunityIcons name={maneuverIcon(afterStep) as IconName} size={20} color="#FFFFFF" />
              </View>
            )}
          </View>
        )}

        {stage < 3 && (
          <View style={styles.sideButtons}>
            <Pressable onPress={onClose} style={styles.roundButton} accessibilityRole="button" accessibilityLabel={copy.close[lang]}>
              <MaterialCommunityIcons name="close" size={22} color="#15211A" />
            </Pressable>
            <Pressable
              onPress={() => setVoiceOn((value) => !value)}
              style={styles.roundButton}
              accessibilityRole="button"
              accessibilityLabel={voiceOn ? copy.voiceOn[lang] : copy.voiceOff[lang]}
            >
              <MaterialCommunityIcons name={voiceOn ? 'volume-high' : 'volume-off'} size={22} color={voiceOn ? '#0B7A48' : '#97A39C'} />
            </Pressable>
            {!follow && (
              <Pressable onPress={() => setFollow(true)} style={styles.roundButton} accessibilityRole="button" accessibilityLabel={copy.recenter[lang]}>
                <MaterialCommunityIcons name="crosshairs-gps" size={22} color="#0B7A48" />
              </Pressable>
            )}
            {me && trip && (
              <View style={styles.sosSlot}>
                <SosButton
                  variant="round"
                  me={me}
                  language={language}
                  trip={{ id: trip.id, route: `${trip.from} → ${trip.to}` }}
                  onEditContacts={onEditContacts ?? onClose}
                />
              </View>
            )}
          </View>
        )}

        <View style={[styles.panel, stage >= 3 && styles.panelDone]}>
          {stage >= 3 ? (
            <View style={styles.done}>
              <View style={[styles.doneBadge, { backgroundColor: '#0B7A48' }]}>
                <MaterialCommunityIcons name="check-bold" size={44} color="#FFFFFF" />
              </View>
              <Text style={styles.doneTitle}>{copy.delivered[lang]}</Text>
              <Text style={styles.doneRoute}><RouteTitle from={trip.from} to={trip.to} fromPoint={trip.originPoint ?? undefined} toPoint={trip.destinationPoint ?? undefined} /></Text>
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
                <View style={[styles.stageChip, { backgroundColor: stage <= 1 ? '#F1F5F2' : '#F1F5F2' }]}>
                  <MaterialCommunityIcons name={stageIcon} size={16} color={stage <= 1 ? '#0B7A48' : '#B45309'} />
                  <Text style={[styles.stageText, { color: stage <= 1 ? '#0B7A48' : '#B45309' }]}>{stageTitle}</Text>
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
                  <Text style={styles.addressCity}><Place point={target ?? undefined} label={stage <= 1 ? trip.from : trip.to} city /></Text>
                  {!!target && <Text style={styles.addressLine} numberOfLines={1}><Place point={target} label={target.label} /></Text>}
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
                    <MaterialCommunityIcons name="open-in-new" size={18} color="#0B7A48" />
                    <Text style={styles.toolText}>{copy.external[lang]}</Text>
                  </Pressable>
                )}
                {!!onCancelTrip && stage <= 1 && (
                  <Pressable onPress={() => setCancelOpen(true)} style={styles.tool} accessibilityRole="button">
                    <MaterialCommunityIcons name="close-circle-outline" size={18} color="#DC2626" />
                    <Text style={[styles.toolText, { color: '#DC2626' }]}>{lang === 'ru' ? 'Отменить рейс' : lang === 'en' ? 'Cancel trip' : 'Reysni bekor qilish'}</Text>
                  </Pressable>
                )}
                {__DEV__ && stage === 1 && !arrival.ok && target && (
                  <Pressable onPress={() => setDemoPos({ latitude: target.latitude, longitude: target.longitude })} style={styles.tool} accessibilityRole="button">
                    <MaterialCommunityIcons name="play" size={18} color="#0B7A48" />
                    <Text style={styles.toolText}>{copy.demo[lang]}</Text>
                  </Pressable>
                )}
                {__DEV__ && stage !== 1 && (
                  <Pressable onPress={() => { setFollow(true); setDemo((value) => !value); }} style={styles.tool} accessibilityRole="button">
                    <MaterialCommunityIcons name={demo ? 'pause' : 'play'} size={18} color="#0B7A48" />
                    <Text style={styles.toolText}>{demo ? copy.stopDemo[lang] : copy.demo[lang]}</Text>
                  </Pressable>
                )}
              </View>

              {(stage === 1 || (stage === 2 && arrival.ok)) && (
                <View style={styles.proofBlock}>
                  <View style={styles.proofRow}>
                    {(['cargo', 'document'] as const).map((kind) => {
                      const photo = photos.find((p) => p.kind === kind);
                      const label = stage === 1 ? (kind === 'cargo' ? copy.cargoPhoto : copy.cmrPhoto) : (kind === 'cargo' ? copy.podCargo : copy.podDoc);
                      return (
                        <Pressable key={kind} onPress={() => { void takePhoto(kind); }} style={[styles.proofTile, photo && styles.proofTileDone]} accessibilityRole="button" accessibilityLabel={label[lang]}>
                          {photo ? <Image source={{ uri: photo.uri }} style={styles.proofImage} /> : <MaterialCommunityIcons name="camera-outline" size={24} color="#15211A" />}
                          <View style={styles.proofLabelRow}>
                            {photo && <MaterialCommunityIcons name="check-circle" size={14} color="#0B7A48" />}
                            <Text style={styles.proofLabel} numberOfLines={1}>{label[lang]}</Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                  <Text style={styles.proofHint}>{copy.proofHint[lang]}</Text>
                </View>
              )}

              <View style={styles.checkRow}>
                <MaterialCommunityIcons
                  name={arrival.ok ? 'map-marker-check' : 'map-marker-distance'}
                  size={16}
                  color={arrival.ok ? '#0B7A48' : '#5D6A62'}
                />
                <Text style={[styles.checkText, arrival.ok && styles.checkTextOk]} numberOfLines={1}>
                  {arrival.ok ? `${copy.verifiedAt[lang]} · ${formatDistance(arrival.distance, lang)}` : blockedText}
                </Text>
              </View>

              <Pressable onPress={advance} disabled={!canAdvance} accessibilityRole="button" accessibilityState={{ disabled: !canAdvance }} style={styles.primaryShadow}>
                <View style={[styles.primary, { backgroundColor: canAdvance ? '#0B7A48' : '#CCD6CF' }]}>
                  <Text style={styles.primaryText}>{stage === 0 ? copy.arrived[lang] : stage === 1 ? copy.loaded[lang] : copy.deliver[lang]}</Text>
                </View>
              </Pressable>
            </>
          )}
        </View>
      </View>
      {!!onCancelTrip && (
        <CancelBookingSheet
          visible={cancelOpen && stage <= 1}
          mode="cancel"
          language={language}
          subtitle={trip ? `${trip.from} → ${trip.to}` : undefined}
          onClose={() => setCancelOpen(false)}
          onConfirm={(input) => { setCancelOpen(false); onCancelTrip(input); }}
        />
      )}
    </Modal>
  );
}

const shadow = Platform.select<object>({
  web: { boxShadow: '0 -8px 30px rgba(0,0,0,0.18)' },
  default: { shadowColor: '#15211A', shadowOpacity: 0.18, shadowRadius: 15, shadowOffset: { width: 0, height: -6 }, elevation: 12 },
});
const smallShadow = Platform.select<object>({
  web: { boxShadow: '0 4px 14px rgba(0,0,0,0.22)' },
  default: { shadowColor: '#15211A', shadowOpacity: 0.22, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 6 },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#E3EAE5' },
  banner: { position: 'absolute', top: Platform.OS === 'web' ? 12 : 52, left: 12, right: 12, zIndex: 1500, flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, ...smallShadow },
  bannerIcon: { width: 58, height: 58, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)' },
  bannerText: { flex: 1, minWidth: 0 },
  bannerDistance: { color: '#FFFFFF', fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  bannerMain: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
  bannerRoad: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600', marginTop: 1 },
  thenBox: { alignItems: 'center', gap: 2, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.12)' },
  thenText: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '600' },
  sideButtons: { position: 'absolute', right: 14, top: Platform.OS === 'web' ? 120 : 160, zIndex: 1500, gap: 10 },
  sosSlot: { marginTop: 8 },
  roundButton: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', ...smallShadow },
  panel: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 1500, gap: 14, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 26, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: '#FFFFFF', ...shadow },
  panelDone: { top: 0, justifyContent: 'center', borderRadius: 0 },
  stageRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  stageChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  stageText: { fontSize: 13, fontWeight: '700' },
  steps: { flexDirection: 'row', gap: 4 },
  stepBar: { width: 22, height: 5, borderRadius: 3, backgroundColor: '#E3EAE5' },
  stepBarActive: { backgroundColor: '#0B7A48' },
  stats: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderRadius: 12, backgroundColor: '#F1F5F2' },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { color: '#15211A', fontSize: 16, fontWeight: '700' },
  statLabel: { color: '#5D6A62', fontSize: 11, fontWeight: '700' },
  statDivider: { width: 1, height: 30, backgroundColor: '#E3EAE5' },
  address: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addressDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, borderColor: '#FFFFFF', ...smallShadow },
  addressTexts: { flex: 1, minWidth: 0 },
  addressCity: { color: '#15211A', fontSize: 17, fontWeight: '700' },
  addressLine: { color: '#5D6A62', fontSize: 13, marginTop: 1 },
  hint: { color: '#5D6A62', fontSize: 14, lineHeight: 20, padding: 12, borderRadius: 14, backgroundColor: '#F1F5F2' },
  tools: { flexDirection: 'row', gap: 8 },
  tool: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 11, borderRadius: 14, backgroundColor: '#F1F5F2' },
  toolText: { color: '#15211A', fontSize: 12, fontWeight: '600' },
  primaryShadow: { borderRadius: 12 },
  proofBlock: { gap: 8 },
  proofRow: { flexDirection: 'row', gap: 10 },
  proofTile: { flex: 1, height: 96, alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: '#CCD6CF', backgroundColor: '#F1F5F2', overflow: 'hidden' },
  proofTileDone: { borderStyle: 'solid', borderColor: '#0B7A48' },
  proofImage: { ...StyleSheet.absoluteFillObject, opacity: 0.35 },
  proofLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6 },
  proofLabel: { color: '#15211A', fontSize: 12, fontWeight: '600' },
  proofHint: { color: '#5D6A62', fontSize: 11, lineHeight: 15 },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  checkText: { flex: 1, color: '#5D6A62', fontSize: 13, fontWeight: '600' },
  checkTextOk: { color: '#0B7A48' },
  primary: { alignItems: 'center', justifyContent: 'center', minHeight: 60, borderRadius: 12, backgroundColor: '#0B7A48', alignSelf: 'stretch' },
  primaryText: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  done: { alignItems: 'center', gap: 8, maxWidth: 480, width: '100%', alignSelf: 'center' },
  doneBadge: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  doneTitle: { color: '#15211A', fontSize: 28, fontWeight: '700' },
  doneRoute: { color: '#5D6A62', fontSize: 16, fontWeight: '700' },
  doneLabel: { color: '#5D6A62', fontSize: 13, fontWeight: '700', marginTop: 18 },
  donePrice: { color: '#0B7A48', fontSize: 40, fontWeight: '700', letterSpacing: -1 },
  doneHint: { color: '#5D6A62', fontSize: 13, textAlign: 'center', marginBottom: 18 },
});
