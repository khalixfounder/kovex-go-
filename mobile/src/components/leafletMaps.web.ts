export type LatLng = [number, number];

export type LeafletClickEvent = {
  latlng: { lat: number; lng: number };
};

export type LeafletMap = {
  fitBounds: (points: LatLng[], options?: { padding?: [number, number] }) => void;
  getZoom: () => number;
  invalidateSize: () => void;
  off: (event: 'click', handler: (event: LeafletClickEvent) => void) => void;
  on: (event: 'click', handler: (event: LeafletClickEvent) => void) => void;
  remove: () => void;
  setView: (center: LatLng, zoom?: number, options?: { animate?: boolean }) => LeafletMap;
  setZoomAround: (point: LatLng, zoom: number, options?: { animate?: boolean }) => LeafletMap;
  zoomIn: (delta?: number, options?: unknown) => LeafletMap;
  zoomOut: (delta?: number, options?: unknown) => LeafletMap;
  getMaxZoom: () => number;
  getMinZoom: () => number;
  flyTo: (center: LatLng, zoom?: number, options?: { duration?: number }) => LeafletMap;
};

// Make the +/- zoom buttons zoom around a chosen point (the last tapped
// marker) instead of the map centre. Returns a function that sets the point.
export function zoomAroundFocus(map: LeafletMap) {
  let focus: LatLng | null = null;
  const zoomBy = (delta: number) => {
    const target = Math.min(map.getMaxZoom(), Math.max(map.getMinZoom(), map.getZoom() + delta));
    return focus ? map.setZoomAround(focus, target, { animate: true }) : map.setView(currentCentre(map), target);
  };
  const originalZoomIn = map.zoomIn.bind(map);
  const originalZoomOut = map.zoomOut.bind(map);
  map.zoomIn = (delta = 1, options) => (focus ? zoomBy(delta) : originalZoomIn(delta, options));
  map.zoomOut = (delta = 1, options) => (focus ? zoomBy(-delta) : originalZoomOut(delta, options));
  return (point: LatLng | null, zoomTo?: number) => {
    focus = point;
    if (point && zoomTo !== undefined) map.flyTo(point, Math.max(map.getZoom(), zoomTo), { duration: 0.6 });
  };
}

function currentCentre(map: LeafletMap): LatLng {
  const centre = (map as unknown as { getCenter: () => { lat: number; lng: number } }).getCenter();
  return [centre.lat, centre.lng];
}

export type LeafletMarker = {
  addTo: (map: LeafletMap) => LeafletMarker;
  bindPopup: (content: string) => LeafletMarker;
  on: (event: 'click', handler: () => void) => LeafletMarker;
  setPopupContent: (content: string) => LeafletMarker;
  setLatLng: (position: LatLng) => LeafletMarker;
};

export type LeafletLayer = { addTo: (map: LeafletMap) => LeafletLayer };

export type LeafletApi = {
  map: (element: HTMLElement, options?: { scrollWheelZoom?: boolean; zoomControl?: boolean }) => LeafletMap;
  tileLayer: (
    url: string,
    options: { attribution: string; maxZoom: number; updateWhenIdle?: boolean; keepBuffer?: number; className?: string },
  ) => LeafletLayer;
  marker: (position: LatLng, options?: { title?: string; alt?: string; icon?: unknown }) => LeafletMarker;
  divIcon: (options: { html: string; className: string; iconSize: [number, number]; iconAnchor: [number, number]; popupAnchor?: [number, number] }) => unknown;
  polyline: (
    positions: LatLng[],
    options: { color: string; weight: number },
  ) => LeafletLayer;
};

declare global {
  interface Window {
    L?: LeafletApi;
  }
}

const LEAFLET_VERSION = '1.9.4';
const LEAFLET_SCRIPT_ID = 'kovex-leaflet-script';
const LEAFLET_STYLE_ID = 'kovex-leaflet-style';
const TILE_LAYER = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

let leafletPromise: Promise<LeafletApi> | undefined;

export function loadLeaflet(): Promise<LeafletApi> {
  if (window.L) return Promise.resolve(window.L);
  if (leafletPromise) return leafletPromise;

  const pending = new Promise<LeafletApi>((resolve, reject) => {
    if (!document.getElementById(LEAFLET_STYLE_ID)) {
      const style = document.createElement('link');
      style.id = LEAFLET_STYLE_ID;
      style.rel = 'stylesheet';
      style.href = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css`;
      document.head.appendChild(style);
    }

    const existingScript = document.getElementById(LEAFLET_SCRIPT_ID) as HTMLScriptElement | null;
    const script = existingScript ?? document.createElement('script');
    const handleLoad = () => {
      if (window.L) resolve(window.L);
      else reject(new Error('Leaflet script loaded without its API.'));
    };
    const handleError = () => {
      script.remove();
      reject(new Error('Leaflet script could not be loaded.'));
    };

    script.addEventListener('load', handleLoad, { once: true });
    script.addEventListener('error', handleError, { once: true });
    if (!existingScript) {
      script.id = LEAFLET_SCRIPT_ID;
      script.src = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js`;
      script.async = true;
      document.head.appendChild(script);
    }
  }).catch((error: unknown) => {
    leafletPromise = undefined;
    throw error;
  });

  leafletPromise = pending;
  return pending;
}

// Calm, low-colour map styling shared by every map in the app.
const MAP_STYLE_ID = 'kovex-map-style';
const MAP_CSS = `
.kovex-tiles { filter: saturate(0.2) brightness(1.04) contrast(0.95); }
.leaflet-container { background: #F1F5F2; font-family: inherit; }
.leaflet-bar { border: none !important; border-radius: 12px !important; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.12) !important; }
.leaflet-bar a { width: 36px !important; height: 36px !important; line-height: 36px !important; color: #15211A !important; border-bottom: 1px solid #E3EAE5 !important; font-weight: 500; }
.leaflet-control-attribution { font-size: 9px !important; background: rgba(255,255,255,0.75) !important; color: #5D6A62 !important; }
.leaflet-control-attribution a { color: #5D6A62 !important; }
.leaflet-popup-content-wrapper { border-radius: 12px; box-shadow: 0 4px 16px rgba(0,0,0,0.14); }
.kovex-pin { background: none; border: none; }
`;

function ensureMapStyle() {
  if (typeof document === 'undefined' || document.getElementById(MAP_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = MAP_STYLE_ID;
  style.textContent = MAP_CSS;
  document.head.appendChild(style);
}

export function addOpenStreetMapTiles(leaflet: LeafletApi, map: LeafletMap) {
  ensureMapStyle();
  leaflet.tileLayer(TILE_LAYER, { attribution: ATTRIBUTION, maxZoom: 19, updateWhenIdle: false, keepBuffer: 4, className: 'kovex-tiles' }).addTo(map);
}

/** A small round pin: a coloured dot in a white ring. */
export function pinIcon(leaflet: LeafletApi, color = '#15211A', label?: string) {
  const tag = label
    ? `<div style="position:absolute;left:50%;bottom:26px;transform:translateX(-50%);white-space:nowrap;padding:4px 8px;border-radius:8px;background:#fff;color:#15211A;border:1px solid #E3EAE5;font:700 11px/1.2 -apple-system,system-ui,sans-serif;box-shadow:0 2px 8px rgba(21,33,26,.18)">${label.replace(/[<>&]/g, '')}</div>`
    : '';
  return leaflet.divIcon({
    className: 'kovex-pin',
    html: `<div style="position:relative;width:22px;height:22px">${tag}<div style="width:22px;height:22px;border-radius:11px;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center"><div style="width:12px;height:12px;border-radius:6px;background:${color}"></div></div></div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
  });
}

/** Stop any running pan/zoom animation before removing the map; removing it mid-animation throws "_leaflet_pos". */
export function removeMapSafely(map: LeafletMap | null | undefined) {
  if (!map) return;
  const animated = map as unknown as { stop?: () => void; off?: () => void };
  try {
    animated.stop?.();
    animated.off?.();
    map.remove();
  } catch {
    // already gone
  }
}
