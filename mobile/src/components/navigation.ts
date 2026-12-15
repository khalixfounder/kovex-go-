import type { LocationPoint } from './locationTypes';

// Turn-by-turn helpers for the driver navigator: an OSRM route with steps,
// instruction text in uz/ru/en, and progress along the route.

export type Coord = { latitude: number; longitude: number };

export type NavStep = {
  type: string;
  modifier?: string;
  road: string;
  distance: number;
  location: Coord;
};

export type NavRoute = {
  coordinates: Coord[];
  steps: NavStep[];
  distance: number;
  duration: number;
};

type Lang = 'uz' | 'ru' | 'en';

export function distanceKm(a: Coord, b: Coord) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

const meters = (a: Coord, b: Coord) => distanceKm(a, b) * 1000;

export async function fetchNavRoute(from: Coord, to: Coord, signal?: AbortSignal): Promise<NavRoute> {
  const url = `https://router.project-osrm.org/route/v1/driving/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=full&geometries=geojson&steps=true`;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Routing service returned ${response.status}`);
  const data = await response.json() as {
    routes?: {
      distance: number;
      duration: number;
      geometry: { coordinates: [number, number][] };
      legs: { steps: { distance: number; name: string; maneuver: { type: string; modifier?: string; location: [number, number] } }[] }[];
    }[];
  };
  const route = data.routes?.[0];
  if (!route) throw new Error('No route');
  return {
    distance: route.distance,
    duration: route.duration,
    coordinates: route.geometry.coordinates.map(([longitude, latitude]) => ({ latitude, longitude })),
    steps: route.legs.flatMap((leg) => leg.steps).map((step) => ({
      type: step.maneuver.type,
      modifier: step.maneuver.modifier,
      road: step.name,
      distance: step.distance,
      location: { latitude: step.maneuver.location[1], longitude: step.maneuver.location[0] },
    })),
  };
}

/** A straight line when the routing service is not reachable. */
export function straightRoute(from: Coord, to: Coord): NavRoute {
  const distance = meters(from, to) * 1.25;
  return {
    coordinates: [from, to],
    steps: [
      { type: 'depart', road: '', distance, location: from },
      { type: 'arrive', road: '', distance: 0, location: to },
    ],
    distance,
    duration: distance / (60 / 3.6),
  };
}

/** Where the driver is along the route: index of the closest geometry point and metres left. */
export function routeProgress(route: NavRoute, position: Coord) {
  let best = 0;
  let bestDistance = Infinity;
  route.coordinates.forEach((point, index) => {
    const d = meters(point, position);
    if (d < bestDistance) { bestDistance = d; best = index; }
  });
  let remaining = 0;
  for (let i = best; i < route.coordinates.length - 1; i += 1) remaining += meters(route.coordinates[i], route.coordinates[i + 1]);
  remaining += Math.min(bestDistance, 200);
  // The next manoeuvre is the first step that is still ahead of the closest point.
  const ahead = new Set(route.coordinates.slice(best + 1).map((point) => `${point.latitude.toFixed(5)},${point.longitude.toFixed(5)}`));
  let next = route.steps.findIndex((step, index) => index > 0 && ahead.has(`${step.location.latitude.toFixed(5)},${step.location.longitude.toFixed(5)}`));
  if (next < 0) next = route.steps.length - 1;
  const toNext = meters(position, route.steps[next]?.location ?? position);
  return { index: best, remaining, nextStep: next, toNext, offRoute: bestDistance > 120 };
}

export function maneuverIcon(step: NavStep | undefined): string {
  if (!step) return 'navigation-variant';
  if (step.type === 'arrive') return 'flag-checkered';
  if (step.type === 'roundabout' || step.type === 'rotary') return 'rotate-right';
  switch (step.modifier) {
    case 'left': case 'sharp left': return 'arrow-left-top';
    case 'slight left': return 'arrow-top-left';
    case 'right': case 'sharp right': return 'arrow-right-top';
    case 'slight right': return 'arrow-top-right';
    case 'uturn': return 'arrow-u-left-top';
    default: return 'arrow-up';
  }
}

const turnText: Record<Lang, Record<string, string>> = {
  uz: { left: 'Chapga buriling', 'sharp left': 'Keskin chapga', 'slight left': 'Chaproqqa', right: 'O‘ngga buriling', 'sharp right': 'Keskin o‘ngga', 'slight right': 'O‘ngroqqa', uturn: 'Orqaga qayriling', straight: 'To‘g‘riga yuring' },
  ru: { left: 'Поверните налево', 'sharp left': 'Резко налево', 'slight left': 'Левее', right: 'Поверните направо', 'sharp right': 'Резко направо', 'slight right': 'Правее', uturn: 'Развернитесь', straight: 'Прямо' },
  en: { left: 'Turn left', 'sharp left': 'Sharp left', 'slight left': 'Bear left', right: 'Turn right', 'sharp right': 'Sharp right', 'slight right': 'Bear right', uturn: 'Make a U-turn', straight: 'Go straight' },
};

export function instruction(step: NavStep | undefined, lang: Lang): string {
  if (!step) return '';
  if (step.type === 'arrive') return { uz: 'Manzilga yetib keldingiz', ru: 'Вы прибыли', en: 'You have arrived' }[lang];
  if (step.type === 'depart') return { uz: 'Yo‘lga chiqing', ru: 'Начните движение', en: 'Start driving' }[lang];
  if (step.type === 'roundabout' || step.type === 'rotary') return { uz: 'Aylanma yo‘lga kiring', ru: 'Въезжайте на круг', en: 'Enter the roundabout' }[lang];
  return turnText[lang][step.modifier ?? 'straight'] ?? turnText[lang].straight;
}

export function formatDistance(metres: number, lang: Lang) {
  if (metres < 1000) return `${Math.max(10, Math.round(metres / 10) * 10)} ${lang === 'ru' ? 'м' : 'm'}`;
  const km = metres / 1000;
  return `${km < 10 ? km.toFixed(1) : Math.round(km).toLocaleString('ru-RU')} ${lang === 'ru' ? 'км' : 'km'}`;
}

export function formatDuration(seconds: number, lang: Lang) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const H = { uz: 'soat', ru: 'ч', en: 'h' }[lang];
  const M = { uz: 'daq', ru: 'мин', en: 'min' }[lang];
  return h ? `${h} ${H} ${m} ${M}` : `${m} ${M}`;
}

export function pointAlong(route: NavRoute, metresFromStart: number): Coord {
  let left = metresFromStart;
  for (let i = 0; i < route.coordinates.length - 1; i += 1) {
    const a = route.coordinates[i];
    const b = route.coordinates[i + 1];
    const d = meters(a, b);
    if (left <= d) {
      const t = d === 0 ? 0 : left / d;
      return { latitude: a.latitude + (b.latitude - a.latitude) * t, longitude: a.longitude + (b.longitude - a.longitude) * t };
    }
    left -= d;
  }
  return route.coordinates[route.coordinates.length - 1];
}

export function bearing(a: Coord, b: Coord) {
  const rad = Math.PI / 180;
  const y = Math.sin((b.longitude - a.longitude) * rad) * Math.cos(b.latitude * rad);
  const x = Math.cos(a.latitude * rad) * Math.sin(b.latitude * rad) - Math.sin(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.cos((b.longitude - a.longitude) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

export type { LocationPoint };
