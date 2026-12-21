import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../i18n';
import type { LocationPoint } from './locationTypes';
import { fetchRoadRoute } from './roadRouting';

type Language = 'uz-Latn' | 'uz-Cyrl' | 'ru' | 'tj' | 'en';

type RouteEstimateProps = {
  origin: LocationPoint | null;
  destination: LocationPoint | null;
  language: Language;
};

type RouteStatistics = {
  distanceMeters: number;
  durationSeconds: number;
};

const copy: Record<Language, {
  title: string;
  distance: string;
  duration: string;
  selectPoints: string;
  loading: string;
  error: string;
  note: string;
  days: string;
  hours: string;
  minutes: string;
  driving: string;
}> = {
  'uz-Latn': {
    title: 'Yo‘l hisobi',
    distance: 'Yo‘l masofasi',
    duration: 'Taxminiy yetib borish',
    selectPoints: 'Masofani hisoblash uchun ikkala manzilni ham xaritadan tanlang.',
    loading: 'Masofa va vaqt hisoblanmoqda…',
    error: 'Yo‘lni hisoblab bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.',
    note: 'OSRM vaqtiga yuk mashinasi uchun 20% zaxira qo‘shildi; kuniga 8 soat rulda. Tirbandlik, chegara va dam olish vaqti kiritilmagan.',
    days: 'kun',
    hours: 'soat',
    minutes: 'daqiqa',
    driving: 'rulda',
  },
  'uz-Cyrl': {
    title: 'Йўл ҳисоби',
    distance: 'Йўл масофаси',
    duration: 'Тахминий етиб бориш',
    selectPoints: 'Масофани ҳисоблаш учун иккала манзилни ҳам харитадан танланг.',
    loading: 'Масофа ва вақт ҳисобланмоқда…',
    error: 'Йўлни ҳисоблаб бўлмади. Интернетни текшириб, қайта уриниб кўринг.',
    note: 'OSRM вақтига юк машинаси учун 20% захира қўшилди; кунига 8 соат рулда. Тирбандлик, чегара ва дам олиш вақти киритилмаган.',
    days: 'кун',
    hours: 'соат',
    minutes: 'дақиқа',
    driving: 'рулда',
  },
  ru: {
    title: 'Расстояние и время',
    distance: 'Расстояние по дороге',
    duration: 'Примерное время в пути',
    selectPoints: 'Для расчёта выберите обе точки на карте.',
    loading: 'Рассчитываем расстояние и время…',
    error: 'Не удалось рассчитать маршрут. Проверьте интернет и попробуйте снова.',
    note: 'Время OSRM увеличено на 20% для грузовика; 8 часов за рулём в день. Пробки, границы и отдых не учтены.',
    days: 'дн.',
    hours: 'ч',
    minutes: 'мин',
    driving: 'за рулём',
  },
  tj: {
    title: 'Ҳисоби масофа ва вақт',
    distance: 'Масофаи роҳ',
    duration: 'Вақти тахминии расидан',
    selectPoints: 'Барои ҳисоб ҳар ду нуқтаро дар харита интихоб кунед.',
    loading: 'Масофа ва вақт ҳисоб мешавад…',
    error: 'Ҳисоб кардани роҳ муяссар нашуд. Интернетро санҷида, аз нав кӯшиш кунед.',
    note: 'Ба вақти OSRM барои мошини боркаш 20% илова шудааст; дар як рӯз 8 соат рондан. Сарҳад, роҳбандӣ ва истироҳат ҳисоб нашудаанд.',
    days: 'рӯз',
    hours: 'соат',
    minutes: 'дақиқа',
    driving: 'дар рул',
  },
  en: {
    title: 'Route estimate',
    distance: 'Road distance',
    duration: 'Estimated travel time',
    selectPoints: 'Select both locations on the map to calculate the route.',
    loading: 'Calculating distance and travel time…',
    error: 'Could not calculate the route. Check your internet connection and try again.',
    note: 'OSRM time includes a 20% truck allowance; 8 driving hours per day. Traffic, border delays, and rest stops are not included.',
    days: 'days',
    hours: 'hours',
    minutes: 'minutes',
    driving: 'driving',
  },
};

export default function RouteEstimate({ origin, destination, language }: RouteEstimateProps) {
  const [statistics, setStatistics] = useState<RouteStatistics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const labels = copy[language];

  useEffect(() => {
    if (!origin || !destination) {
      setStatistics(null);
      setLoading(false);
      setError('');
      return;
    }

    const points = [origin, destination];
    if (points.some((point) =>
      point.latitude < -90 || point.latitude > 90 || point.longitude < -180 || point.longitude > 180
    )) {
      setStatistics(null);
      setLoading(false);
      setError(labels.error);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setStatistics(null);
    setLoading(true);
    setError('');
    const timeout = setTimeout(() => controller.abort(), 15_000);

    void (async () => {
      try {
        const route = await fetchRoadRoute(origin, destination, { signal: controller.signal });
        if (active) {
          setStatistics({
            distanceMeters: route.distanceMeters,
            durationSeconds: route.durationSeconds,
          });
        }
      } catch (routeError) {
        if (!active) return;
        console.error('Could not calculate route distance and duration:', routeError);
        setError(labels.error);
      } finally {
        clearTimeout(timeout);
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [destination?.latitude, destination?.longitude, labels.error, language, origin?.latitude, origin?.longitude]);

  const estimatedMinutes = statistics ? Math.ceil(statistics.durationSeconds * 1.2 / 60) : 0;
  const estimatedDays = estimatedMinutes === 0 ? 0 : Math.ceil(estimatedMinutes / (8 * 60));
  const estimatedHours = Math.floor(estimatedMinutes / 60);
  const remainingMinutes = estimatedMinutes % 60;

  return (
    <View style={{ marginTop: 12, padding: 14, borderRadius: 14, backgroundColor: '#F1F5F2' }}>
      <Text style={{ color: '#15211A', fontSize: 15, fontWeight: '600', marginBottom: 6 }}>
        {labels.title}
      </Text>
      {loading ? (
        <Text style={{ color: '#5D6A62', fontSize: 13 }}>{labels.loading}</Text>
      ) : error ? (
        <Text style={{ color: '#DC2626', fontSize: 13 }}>{error}</Text>
      ) : statistics ? (
        <>
          <Text style={{ color: '#5D6A62', fontSize: 14 }}>
            {labels.distance}: <Text style={{ fontWeight: '600' }}>{(statistics.distanceMeters / 1000).toFixed(1)} km</Text>
          </Text>
          <Text style={{ color: '#5D6A62', fontSize: 14, marginTop: 3 }}>
            {labels.duration}: <Text style={{ fontWeight: '600' }}>
              {estimatedMinutes <= 8 * 60
                ? `~${estimatedHours > 0 ? `${estimatedHours} ${labels.hours} ` : ''}${remainingMinutes} ${labels.minutes}`
                : `~${estimatedDays} ${labels.days} (${labels.driving}: ${estimatedHours} ${labels.hours} ${remainingMinutes} ${labels.minutes})`}
            </Text>
          </Text>
          <Text style={{ color: '#5D6A62', fontSize: 12, marginTop: 6 }}>{labels.note}</Text>
        </>
      ) : (
        <Text style={{ color: '#5D6A62', fontSize: 13 }}>{labels.selectPoints}</Text>
      )}
    </View>
  );
}
