import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../i18n';
import { addOpenStreetMapTiles, loadLeaflet, removeMapSafely } from './leafletMaps.web';
import type { LatLng, LeafletMap } from './leafletMaps.web';
import { distanceKm, type Coord } from './navigation';

// Navigator map: the route line, the truck arrow (turned to its heading),
// the target flag, and a camera that follows the truck.

type Props = {
  route: Coord[];
  position: Coord | null;
  heading: number;
  target: Coord | null;
  targetColor: string;
  follow: boolean;
  onUserMove: () => void;
};

type Layer = { addTo: (map: LeafletMap) => Layer; remove: () => void; setLatLngs?: (p: LatLng[]) => void; setLatLng?: (p: LatLng) => void; setIcon?: (icon: unknown) => void };
type Extra = {
  divIcon: (options: { html: string; className: string; iconSize: [number, number]; iconAnchor: [number, number] }) => unknown;
  marker: (p: LatLng, options?: { icon?: unknown; interactive?: boolean; zIndexOffset?: number }) => Layer;
  polyline: (p: LatLng[], options: Record<string, unknown>) => Layer;
};
type MapExtra = LeafletMap & { on: (event: string, handler: () => void) => void; panTo: (p: LatLng, o?: { animate?: boolean }) => void };

const toLatLng = (point: Coord): LatLng => [point.latitude, point.longitude];

const truckHtml = (heading: number) => `
  <div style="width:46px;height:46px;border-radius:23px;background:rgba(37,99,235,0.18);display:flex;align-items:center;justify-content:center;">
    <div style="width:34px;height:34px;border-radius:17px;background:#2563EB;border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;transform:rotate(${heading}deg);">
      <svg width="16" height="16" viewBox="0 0 24 24"><path fill="#fff" d="M12 2 4.5 20.3l.7.7L12 18l6.8 3 .7-.7z"/></svg>
    </div>
  </div>`;
const flagHtml = (color: string) => `
  <div style="width:30px;height:30px;border-radius:15px 15px 15px 2px;transform:rotate(-45deg);background:${color};border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,.35);"></div>`;

export default function NavMap({ route, position, heading, target, targetColor, follow, onUserMove }: Props) {
  const id = useMemo(() => `kovex-nav-map-${Math.random().toString(36).slice(2)}`, []);
  const mapRef = useRef<MapExtra | null>(null);
  const leafletRef = useRef<Extra | null>(null);
  const layers = useRef<{ casing?: Layer; line?: Layer; truck?: Layer; flag?: Layer }>({});
  const followRef = useRef(follow);
  const movingByCode = useRef(false);
  const lastPosition = useRef<Coord | null>(null);
  const onUserMoveRef = useRef(onUserMove);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  followRef.current = follow;
  onUserMoveRef.current = onUserMove;

  useEffect(() => {
    let active = true;
    loadLeaflet().then((L) => {
      const element = document.getElementById(id);
      if (!active || !element) return;
      const map = L.map(element, { zoomControl: false }) as MapExtra;
      addOpenStreetMapTiles(L, map);
      map.setView([41.3111, 69.2797], 15);
      map.on('dragstart', () => { if (!movingByCode.current) onUserMoveRef.current(); });
      mapRef.current = map;
      leafletRef.current = L as unknown as Extra;
      setTimeout(() => { if (mapRef.current === map) map.invalidateSize(); }, 200);
      setReady(true);
    }).catch(() => setError('Xarita yuklanmadi'));
    return () => {
      active = false;
      removeMapSafely(mapRef.current);
      mapRef.current = null;
      layers.current = {};
    };
  }, [id]);

  // Route line
  useEffect(() => {
    const map = mapRef.current; const L = leafletRef.current;
    if (!map || !L) return;
    const points = route.map(toLatLng);
    if (layers.current.line && layers.current.casing) {
      layers.current.casing.setLatLngs?.(points);
      layers.current.line.setLatLngs?.(points);
    } else if (points.length > 1) {
      layers.current.casing = L.polyline(points, { color: '#15211A', weight: 11, opacity: 0.35, lineCap: 'round' }).addTo(map);
      layers.current.line = L.polyline(points, { color: '#2563EB', weight: 7, opacity: 1, lineCap: 'round' }).addTo(map);
    }
    if (points.length > 1 && !followRef.current) map.fitBounds(points, { padding: [60, 60] });
  }, [route, follow, ready]);

  // Target flag
  useEffect(() => {
    const map = mapRef.current; const L = leafletRef.current;
    if (!map || !L) return;
    layers.current.flag?.remove();
    layers.current.flag = undefined;
    if (target) {
      const icon = L.divIcon({ html: flagHtml(targetColor), className: '', iconSize: [30, 30], iconAnchor: [15, 30] });
      layers.current.flag = L.marker(toLatLng(target), { icon, interactive: false }).addTo(map);
    }
  }, [target, targetColor, ready]);

  // Truck + camera
  useEffect(() => {
    const map = mapRef.current; const L = leafletRef.current;
    if (!map || !L || !position) return;
    const icon = L.divIcon({ html: truckHtml(heading), className: '', iconSize: [46, 46], iconAnchor: [23, 23] });
    if (layers.current.truck) {
      layers.current.truck.setLatLng?.(toLatLng(position));
      layers.current.truck.setIcon?.(icon);
    } else {
      layers.current.truck = L.marker(toLatLng(position), { icon, interactive: false, zIndexOffset: 1000 }).addTo(map);
    }
    if (follow) {
      movingByCode.current = true;
      // Big jumps (fast demo drive, GPS after a gap) zoom out and move without animation,
      // so the tiles have time to load instead of showing a grey map.
      const jumpKm = lastPosition.current ? distanceKm(lastPosition.current, position) : 0;
      const zoom = jumpKm > 2 ? 11 : jumpKm > 0.4 ? 13 : 16;
      try {
        if (map.getZoom() !== zoom || jumpKm > 0.4) map.setView(toLatLng(position), zoom, { animate: false });
        else map.panTo(toLatLng(position), { animate: true });
      } catch { /* the map is closing */ }
      setTimeout(() => { movingByCode.current = false; }, 300);
    }
    lastPosition.current = position;
  }, [position, heading, follow, ready]);

  return (
    <View style={{ flex: 1, backgroundColor: '#E3EAE5' }}>
      <View nativeID={id} style={{ flex: 1 }} />
      {!!error && (
        <View style={{ position: 'absolute', top: 120, left: 16, right: 16, padding: 12, borderRadius: 12, backgroundColor: '#FFFFFF' }}>
          <Text style={{ color: '#DC2626', fontWeight: '700' }}>{error}</Text>
        </View>
      )}
    </View>
  );
}
