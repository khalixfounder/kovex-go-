import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Pressable, Text } from '../i18n';
import SwipeToAccept from './SwipeToAccept';
import { distanceKm } from './navigation';
import type { LocationPoint } from './locationTypes';

// The order card that slides up for an online driver: price, route,
// distance to pickup, a countdown, and "slide to accept".

type Lang = 'uz' | 'ru' | 'en';

export type IncomingOrderLoad = {
  id: string;
  from: string;
  to: string;
  price: string;
  cargo: string;
  tonnes?: string;
  originPoint?: LocationPoint;
  destinationPoint?: LocationPoint;
};

type Props = {
  order: IncomingOrderLoad | null;
  driverPosition: LocationPoint | null;
  language: string;
  seconds?: number;
  onAccept: (id: string) => void;
  onSkip: (id: string) => void;
  /** Closes the card so the driver can reach the SOS button. Calls no one. */
  onSos?: () => void;
};

const copy = {
  title: { uz: 'Yangi buyurtma', ru: 'Новый заказ', en: 'New order' },
  toPickup: { uz: 'yuklash joyigacha', ru: 'до погрузки', en: 'to pickup' },
  trip: { uz: 'yo‘l', ru: 'маршрут', en: 'trip' },
  swipe: { uz: 'Surib qabul qiling', ru: 'Сдвиньте, чтобы принять', en: 'Slide to accept' },
  accepted: { uz: 'Qabul qilindi', ru: 'Принято', en: 'Accepted' },
  skip: { uz: 'O‘tkazib yuborish', ru: 'Пропустить', en: 'Skip' },
  pickup: { uz: 'Yuklash', ru: 'Погрузка', en: 'Pickup' },
  dropoff: { uz: 'Tushirish', ru: 'Выгрузка', en: 'Drop-off' },
};

const km = (value: number) => (value < 10 ? value.toFixed(1) : Math.round(value).toLocaleString('ru-RU')) + ' km';

export default function IncomingOrder({ order, driverPosition, language, seconds = 30, onAccept, onSkip, onSos }: Props) {
  const lang: Lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const [left, setLeft] = useState(seconds);
  const [accepted, setAccepted] = useState(false);
  const orderId = order?.id;

  useEffect(() => {
    setLeft(seconds);
    setAccepted(false);
  }, [orderId, seconds]);

  useEffect(() => {
    if (!orderId || accepted) return undefined;
    if (left <= 0) { onSkip(orderId); return undefined; }
    const timer = setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [orderId, left, accepted, onSkip]);

  if (!order) return null;
  const toPickup = driverPosition && order.originPoint ? distanceKm(driverPosition, order.originPoint) * 1.25 : null;
  const tripKm = order.originPoint && order.destinationPoint ? distanceKm(order.originPoint, order.destinationPoint) * 1.25 : null;
  const progress = Math.max(0, left / seconds);

  return (
    <Modal transparent visible animationType="slide" onRequestClose={() => onSkip(order.id)}>
      <View style={styles.backdrop}>
        <View style={styles.card} accessibilityViewIsModal>
          <View style={styles.timerTrack}>
            <View style={[styles.timerFill, { width: `${progress * 100}%` }, left <= 10 && styles.timerUrgent]} />
          </View>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.pulse}><View style={styles.pulseDot} /></View>
              <Text style={styles.title}>{copy.title[lang]}</Text>
            </View>
            <View style={styles.headerRight}>
              {onSos && (
                <Pressable onPress={onSos} style={styles.sos} accessibilityRole="button" accessibilityLabel="SOS" hitSlop={8}>
                  <Text style={styles.sosText}>SOS</Text>
                </Pressable>
              )}
              <Text style={[styles.seconds, left <= 10 && styles.secondsUrgent]}>{left}s</Text>
            </View>
          </View>

          <Text style={styles.price}>{order.price}</Text>
          <View style={styles.metaRow}>
            {toPickup !== null && (
              <View style={styles.meta}>
                <MaterialCommunityIcons name="navigation-variant" size={15} color="#0B7A48" />
                <Text style={styles.metaText}>{km(toPickup)} {copy.toPickup[lang]}</Text>
              </View>
            )}
            {tripKm !== null && (
              <View style={styles.meta}>
                <MaterialCommunityIcons name="road-variant" size={15} color="#0B7A48" />
                <Text style={styles.metaText}>{km(tripKm)} {copy.trip[lang]}</Text>
              </View>
            )}
          </View>

          <View style={styles.route}>
            <View style={styles.timeline}>
              <View style={[styles.dot, styles.dotFrom]} />
              <View style={styles.line} />
              <View style={[styles.dot, styles.dotTo]} />
            </View>
            <View style={styles.stops}>
              <View>
                <Text style={styles.stopLabel}>{copy.pickup[lang]}</Text>
                <Text style={styles.stopCity} numberOfLines={1}>{order.from}</Text>
                {!!order.originPoint && <Text style={styles.stopAddress} numberOfLines={1}>{order.originPoint.label}</Text>}
              </View>
              <View>
                <Text style={styles.stopLabel}>{copy.dropoff[lang]}</Text>
                <Text style={styles.stopCity} numberOfLines={1}>{order.to}</Text>
                {!!order.destinationPoint && <Text style={styles.stopAddress} numberOfLines={1}>{order.destinationPoint.label}</Text>}
              </View>
            </View>
          </View>

          <View style={styles.cargo}>
            <MaterialCommunityIcons name="package-variant-closed" size={18} color="#5D6A62" />
            <Text style={styles.cargoText} numberOfLines={1}>{order.cargo}{order.tonnes ? ` · ${order.tonnes}` : ''}</Text>
          </View>

          <SwipeToAccept
            label={copy.swipe[lang]}
            doneLabel={copy.accepted[lang]}
            onSlide={() => setAccepted(true)}
            onAccept={() => onAccept(order.id)}
          />
          {!accepted && (
            <Pressable onPress={() => onSkip(order.id)} style={styles.skip} accessibilityRole="button">
              <Text style={styles.skipText}>{copy.skip[lang]}</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  card: { width: '100%', maxWidth: 560, alignSelf: 'center', gap: 14, paddingHorizontal: 20, paddingTop: 0, paddingBottom: 26, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: '#FFFFFF', overflow: 'hidden' },
  timerTrack: { height: 5, marginHorizontal: -20, backgroundColor: '#E3EAE5' },
  timerFill: { height: 5, backgroundColor: '#0B7A48' },
  timerUrgent: { backgroundColor: '#0B7A48' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pulse: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F2' },
  pulseDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#0B7A48' },
  title: { color: '#15211A', fontSize: 17, fontWeight: '700' },
  seconds: { minWidth: 48, textAlign: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, overflow: 'hidden', backgroundColor: '#F1F5F2', color: '#15211A', fontSize: 14, fontWeight: '700' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sos: { backgroundColor: '#DC2626', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  sosText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', letterSpacing: 0.4 },
  secondsUrgent: { backgroundColor: '#F1F5F2', color: '#15211A' },
  price: { color: '#15211A', fontSize: 34, fontWeight: '700', letterSpacing: -1 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#F1F5F2' },
  metaText: { color: '#15211A', fontSize: 12, fontWeight: '600' },
  route: { flexDirection: 'row', gap: 12, padding: 14, borderRadius: 12, backgroundColor: '#F1F5F2' },
  timeline: { alignItems: 'center', paddingTop: 18, paddingBottom: 18 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dotFrom: { backgroundColor: '#0B7A48' },
  dotTo: { backgroundColor: '#0B7A48' },
  line: { flex: 1, width: 2, marginVertical: 3, backgroundColor: '#CCD6CF' },
  stops: { flex: 1, minWidth: 0, gap: 12 },
  stopLabel: { color: '#5D6A62', fontSize: 12, fontWeight: '600' },
  stopCity: { color: '#15211A', fontSize: 17, fontWeight: '700' },
  stopAddress: { color: '#5D6A62', fontSize: 12, marginTop: 1 },
  cargo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cargoText: { flex: 1, color: '#5D6A62', fontSize: 14, fontWeight: '700' },
  skip: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  skipText: { color: '#5D6A62', fontSize: 14, fontWeight: '600' },
});
