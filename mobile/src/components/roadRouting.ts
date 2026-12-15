import type { LocationPoint } from './locationTypes';

export type RoadCoordinate = Pick<LocationPoint, 'latitude' | 'longitude'>;

export type RoadRoute = {
  distanceMeters: number;
  durationSeconds: number;
  coordinates: RoadCoordinate[];
};

type RoadRouteOptions = {
  signal?: AbortSignal;
  includeGeometry?: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export async function fetchRoadRoute(
  origin: LocationPoint,
  destination: LocationPoint,
  options: RoadRouteOptions = {},
): Promise<RoadRoute> {
  const coordinates = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
  const geometryParameters = options.includeGeometry
    ? 'overview=full&geometries=geojson'
    : 'overview=false';
  const url = `https://router.project-osrm.org/route/v1/driving/${coordinates}?${geometryParameters}&steps=false`;
  const response = await fetch(url, { signal: options.signal });
  if (!response.ok) throw new Error(`Routing service returned ${response.status}`);

  const data: unknown = await response.json();
  if (!isRecord(data) || !Array.isArray(data.routes) || data.routes.length === 0) {
    throw new Error('Routing service returned no route');
  }

  const routeValue: unknown = data.routes[0];
  if (!isRecord(routeValue)) throw new Error('Routing service returned an invalid route');
  const { distance, duration, geometry } = routeValue;
  if (
    typeof distance !== 'number' ||
    !Number.isFinite(distance) ||
    distance < 0 ||
    typeof duration !== 'number' ||
    !Number.isFinite(duration) ||
    duration < 0
  ) {
    throw new Error('Routing service returned invalid distance or duration');
  }

  let routeCoordinates: RoadCoordinate[] = [];
  if (options.includeGeometry) {
    if (!isRecord(geometry) || !Array.isArray(geometry.coordinates) || geometry.coordinates.length < 2) {
      throw new Error('Routing service returned no route geometry');
    }
    routeCoordinates = geometry.coordinates.map((coordinate: unknown) => {
      if (
        !Array.isArray(coordinate) ||
        typeof coordinate[0] !== 'number' ||
        !Number.isFinite(coordinate[0]) ||
        typeof coordinate[1] !== 'number' ||
        !Number.isFinite(coordinate[1]) ||
        coordinate[0] < -180 ||
        coordinate[0] > 180 ||
        coordinate[1] < -90 ||
        coordinate[1] > 90
      ) {
        throw new Error('Routing service returned invalid route coordinates');
      }
      return { longitude: coordinate[0], latitude: coordinate[1] };
    });
  }

  return {
    distanceMeters: distance,
    durationSeconds: duration,
    coordinates: routeCoordinates,
  };
}
