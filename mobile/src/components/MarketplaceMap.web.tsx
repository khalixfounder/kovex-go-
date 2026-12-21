import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../i18n';
import type { LocationPoint } from './locationTypes';
import { addOpenStreetMapTiles, loadLeaflet, pinIcon, removeMapSafely } from './leafletMaps.web';
import type { LatLng, LeafletMap } from './leafletMaps.web';

type LoadMarker = {
  id: string;
  title: string;
  description: string;
  point: LocationPoint;
};

type Props = {
  loads: LoadMarker[];
  onSelect: (id: string) => void;
};

const TASHKENT: LatLng = [41.3111, 69.2797];

export default function MarketplaceMap({ loads, onSelect }: Props) {
  const id = useMemo(() => `kovex-market-map-${Math.random().toString(36).slice(2)}`, []);
  const [mapError, setMapError] = useState('');
  const [loading, setLoading] = useState(true);
  const onSelectRef = useRef(onSelect);
  const signature = JSON.stringify(loads.map(({ id: loadId, title, description, point }) => ({
    id: loadId,
    title,
    description,
    latitude: point.latitude,
    longitude: point.longitude,
  })));

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    let active = true;
    let map: LeafletMap | null = null;
    loadLeaflet()
      .then((leaflet) => {
        const element = document.getElementById(id);
        if (!active || !element) return;
        const points = JSON.parse(signature) as {
          id: string;
          title: string;
          description: string;
          latitude: number;
          longitude: number;
        }[];
        const coordinates: LatLng[] = points.map(({ latitude, longitude }) => [latitude, longitude]);
        const center = coordinates[0] ?? TASHKENT;
        map = leaflet.map(element, { scrollWheelZoom: false }).setView(center, points.length > 1 ? 5 : 12);
        addOpenStreetMapTiles(leaflet, map);
        points.forEach((point) => {
          const marker = leaflet.marker([point.latitude, point.longitude], {
            title: `${point.title} · ${point.description}`,
            alt: point.title,
            icon: pinIcon(leaflet, '#0B7A48', point.description),
          }).addTo(map!);
          marker.on('click', () => onSelectRef.current(point.id));
        });
        if (coordinates.length > 1) map.fitBounds(coordinates, { padding: [36, 36] });
        requestAnimationFrame(() => map?.invalidateSize());
        setMapError('');
        setLoading(false);
      })
      .catch((error: unknown) => {
        console.error('Could not load marketplace map:', error);
        if (active) {
          setMapError('Xarita yuklanmadi. Internet ulanishini tekshiring.');
          setLoading(false);
        }
      });

    return () => {
      active = false;
      removeMapSafely(map);
    };
  }, [id, signature]);

  return (
    <View style={{ flex: 1, minHeight: 280, backgroundColor: '#E3EAE5' }}>
      <View nativeID={id} style={{ flex: 1, minHeight: 280 }} />
      {(loading || !!mapError) && (
        <View style={{ position: 'absolute', top: 12, left: 12, right: 12, padding: 12, borderRadius: 10, backgroundColor: '#FFFFFF' }}>
          <Text style={{ color: mapError ? '#DC2626' : '#5D6A62', fontWeight: '700' }}>
            {mapError || 'Xarita yuklanmoqda…'}
          </Text>
        </View>
      )}
    </View>
  );
}
