import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../i18n';
import type { LocationPoint } from './locationTypes';
import { addOpenStreetMapTiles, loadLeaflet, pinIcon, zoomAroundFocus, removeMapSafely } from './leafletMaps.web';
import type { LeafletMap, LatLng } from './leafletMaps.web';
import { fetchRoadRoute } from './roadRouting';
import { reverseGeocodeWeb } from '../utils/localityAddress';

type Props = {
  origin: LocationPoint | null;
  destination?: LocationPoint | null;
};

const HOME: LatLng = [41.3111, 69.2797];

function escapePopupText(value: string) {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return value.replace(/[&<>"']/g, (character) => entities[character] ?? character);
}

function getMarkerPopup(point: LocationPoint, locality: string) {
  const extra = locality && locality !== point.label ? `${escapePopupText(locality)}<br/>` : '';
  return `<strong>${escapePopupText(point.label)}</strong><br/>${extra}<small>${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}</small>`;
}

// A label with commas is already a full address ("Shahar, tuman, ..."),
// so there is nothing to look up and nothing to repeat in the popup.
const hasDetailedLabel = (point: LocationPoint) => point.label.includes(',');

function addLocationMarker(
  leaflet: Awaited<ReturnType<typeof loadLeaflet>>,
  map: LeafletMap,
  point: LocationPoint,
  focusOn: (point: LatLng, zoom: number) => void,
  color = '#15211A',
) {
  const detailed = hasDetailedLabel(point);
  const marker = leaflet.marker([point.latitude, point.longitude], { title: point.label, alt: point.label, icon: pinIcon(leaflet, color) })
    .bindPopup(getMarkerPopup(point, detailed ? '' : 'Tuman yoki shaharcha aniqlanmoqda…'))
    .addTo(map);
  let lookupVersion = 0;
  marker.on('click', () => {
    focusOn([point.latitude, point.longitude], 13);
    if (detailed) return;
    const version = ++lookupVersion;
    reverseGeocodeWeb(point)
      .then((locality) => {
        if (version === lookupVersion) marker.setPopupContent(getMarkerPopup(point, locality));
      })
      .catch((error: unknown) => {
        console.error('Could not reverse-geocode map marker:', error);
        if (version === lookupVersion) {
          marker.setPopupContent(getMarkerPopup(point, 'Tuman yoki shaharcha aniqlanmadi'));
        }
      });
  });
}

export default function LocationMap({ origin, destination }: Props) {
  const id = useMemo(() => `kovex-route-map-${Math.random().toString(36).slice(2)}`, []);
  const [mapError, setMapError] = useState('');
  const [routeError, setRouteError] = useState('');
  const [loading, setLoading] = useState(true);
  const routeKey = `${origin?.latitude ?? ''},${origin?.longitude ?? ''},${destination?.latitude ?? ''},${destination?.longitude ?? ''}`;

  useEffect(() => {
    let active = true;
    let map: LeafletMap | null = null;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    setLoading(true);
    setMapError('');
    setRouteError('');
    loadLeaflet()
      .then(async (leaflet) => {
        const element = document.getElementById(id);
        if (!active || !element) return;
        const center: LatLng = origin
          ? [origin.latitude, origin.longitude]
          : destination
            ? [destination.latitude, destination.longitude]
            : HOME;
        map = leaflet.map(element, { scrollWheelZoom: false }).setView(center, destination ? 5 : 13);
        addOpenStreetMapTiles(leaflet, map);
        const focusOn = zoomAroundFocus(map);

        const points: LatLng[] = [];
        if (origin) {
          const point: LatLng = [origin.latitude, origin.longitude];
          points.push(point);
          addLocationMarker(leaflet, map, origin, focusOn, '#0B7A48');
        }
        if (destination) {
          const point: LatLng = [destination.latitude, destination.longitude];
          points.push(point);
          addLocationMarker(leaflet, map, destination, focusOn, '#15211A');
        }
        if (origin && destination) {
          try {
            const route = await fetchRoadRoute(origin, destination, {
              signal: controller.signal,
              includeGeometry: true,
            });
            if (!active) return;
            const roadPoints: LatLng[] = route.coordinates.map(({ latitude, longitude }) => [latitude, longitude]);
            leaflet.polyline(roadPoints, { color: '#15211A', weight: 4 }).addTo(map);
            map.fitBounds(roadPoints, { padding: [36, 36] });
            setRouteError('');
          } catch (error) {
            if (!active) return;
            console.error('Could not load road route:', error);
            setRouteError('Yo‘l yo‘nalishini yuklab bo‘lmadi.');
            map.fitBounds(points, { padding: [36, 36] });
          }
        }
        requestAnimationFrame(() => map?.invalidateSize());
        setMapError('');
        setLoading(false);
      })
      .finally(() => clearTimeout(timeout))
      .catch((error: unknown) => {
        console.error('Could not load route map:', error);
        if (active) {
          setMapError('Xarita yuklanmadi. Internet ulanishini tekshiring.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
      removeMapSafely(map);
    };
  }, [destination?.label, destination?.latitude, destination?.longitude, id, origin?.label, origin?.latitude, origin?.longitude, routeKey]);

  return (
    <View style={{ flex: 1, backgroundColor: '#E3EAE5' }}>
      <View nativeID={id} style={{ flex: 1, minHeight: 180 }} />
      {(loading || !!mapError || !!routeError) && (
        <View style={{ position: 'absolute', top: 12, left: 12, right: 12, padding: 12, borderRadius: 10, backgroundColor: '#FFFFFF' }}>
          <Text style={{ color: mapError || routeError ? '#DC2626' : '#5D6A62', fontWeight: '700' }}>
            {mapError || routeError || 'Xarita yuklanmoqda…'}
          </Text>
        </View>
      )}
    </View>
  );
}
