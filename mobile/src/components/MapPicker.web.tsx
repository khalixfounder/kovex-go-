import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Pressable, Text } from '../i18n';
import type { LocationPoint } from './locationTypes';
import { addOpenStreetMapTiles, loadLeaflet, removeMapSafely } from './leafletMaps.web';
import type { LatLng, LeafletMap, LeafletMarker } from './leafletMaps.web';

type Props = {
  value: LocationPoint | null;
  onSelect: (point: LocationPoint) => void;
};

const TASHKENT: [number, number] = [41.3111, 69.2797];

export default function MapPicker({ value, onSelect }: Props) {
  const id = useMemo(() => `kovex-map-${Math.random().toString(36).slice(2)}`, []);
  const [mapError, setMapError] = useState('');
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
  const selectedPointRef = useRef<LatLng>(value ? [value.latitude, value.longitude] : TASHKENT);
  const onSelectRef = useRef(onSelect);
  const valueRef = useRef(value);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    valueRef.current = value;
    if (value) selectedPointRef.current = [value.latitude, value.longitude];
  }, [value]);

  useEffect(() => {
    let active = true;
    let map: LeafletMap | null = null;
    const handleClick = (event: { latlng: { lat: number; lng: number } }) => {
      const { lat, lng } = event.latlng;
      const position: [number, number] = [lat, lng];
      selectedPointRef.current = position;
      if (markerRef.current) markerRef.current.setLatLng(position);
      else if (map) markerRef.current = window.L?.marker(position, { title: 'Selected location' }).addTo(map) ?? null;
      onSelectRef.current({
        label: `${lat.toFixed(6)}, ${lng.toFixed(6)}`,
        latitude: lat,
        longitude: lng,
      });
    };

    loadLeaflet()
      .then((leaflet) => {
        const element = document.getElementById(id);
        if (!active || !element) return;
        const selected = valueRef.current;
        const center: [number, number] = selected
          ? [selected.latitude, selected.longitude]
          : TASHKENT;
        selectedPointRef.current = center;
        map = leaflet.map(element, { scrollWheelZoom: true, zoomControl: false }).setView(center, 13);
        mapRef.current = map;
        addOpenStreetMapTiles(leaflet, map);
        if (selected) {
          markerRef.current = leaflet.marker(center, { title: selected.label }).addTo(map);
        }
        map.on('click', handleClick);
        requestAnimationFrame(() => map?.invalidateSize());
        setMapError('');
      })
      .catch((error: unknown) => {
        console.error('Could not load web map:', error);
        if (active) setMapError('Xarita yuklanmadi. Internet ulanishini tekshiring yoki GPS joylashuvidan foydalaning.');
      });

    return () => {
      active = false;
      map?.off('click', handleClick);
      removeMapSafely(map);
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [id]);

  useEffect(() => {
    if (!value || !mapRef.current) return;
    const position: [number, number] = [value.latitude, value.longitude];
    selectedPointRef.current = position;
    mapRef.current.setView(position, mapRef.current.getZoom());
    if (markerRef.current) markerRef.current.setLatLng(position);
    else {
      markerRef.current = window.L?.marker(position, { title: value.label }).addTo(mapRef.current) ?? null;
    }
  }, [value?.latitude, value?.longitude]);

  return (
    <View style={styles.container}>
      <View nativeID={id} style={styles.map} />
      <View style={styles.zoomControls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Belgilangan nuqtaga yaqinlashtirish"
          onPress={() => {
            const map = mapRef.current;
            if (map) map.setZoomAround(selectedPointRef.current, Math.min(19, map.getZoom() + 1), { animate: true });
          }}
          style={styles.zoomButton}
        >
          <Text style={styles.zoomButtonText}>+</Text>
        </Pressable>
        <View style={styles.zoomDivider} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Belgilangan nuqtadan uzoqlashtirish"
          onPress={() => {
            const map = mapRef.current;
            if (map) map.setZoomAround(selectedPointRef.current, Math.max(3, map.getZoom() - 1), { animate: true });
          }}
          style={styles.zoomButton}
        >
          <Text style={styles.zoomButtonText}>−</Text>
        </Pressable>
      </View>
      {!!mapError && (
        <View style={{ position: 'absolute', top: 12, left: 12, right: 12, padding: 12, borderRadius: 10, backgroundColor: '#FFFFFF' }}>
          <Text style={{ color: '#DC2626', fontWeight: '700' }}>{mapError}</Text>
          {value && <Text style={{ color: '#5D6A62', marginTop: 6 }}>{value.latitude.toFixed(6)}, {value.longitude.toFixed(6)}</Text>}
        </View>
      )}
    </View>
  );
}

const styles = {
  container: { flex: 1, minHeight: 280, backgroundColor: '#E3EAE5' },
  map: { flex: 1, minHeight: 280 },
  zoomControls: {
    position: 'absolute',
    top: 14,
    left: 14,
    overflow: 'hidden',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CCD6CF',
    backgroundColor: '#FFFFFF',
    shadowColor: '#15211A',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  zoomButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  zoomButtonText: { color: '#15211A', fontSize: 26, lineHeight: 30, fontWeight: '700' },
  zoomDivider: { height: 1, backgroundColor: '#E3EAE5' },
} as const;
