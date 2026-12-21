import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { Text } from '../i18n';
import * as Location from 'expo-location';
import type { LocationPoint } from './locationTypes';
import { fetchRoadRoute, type RoadCoordinate } from './roadRouting';
import { formatLocalityAddress } from '../utils/localityAddress';

type Props = {
  origin: LocationPoint | null;
  destination?: LocationPoint | null;
};

const HOME = { latitude: 41.3111, longitude: 69.2797 };

function withTimeout<T>(operation: Promise<T>, timeoutMs: number): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timeout = setTimeout(() => reject(new Error('Reverse geocoding timed out.')), timeoutMs);
  });
  return Promise.race([operation, timeoutPromise]).finally(() => {
    if (timeout) clearTimeout(timeout);
  });
}

export default function LocationMap({ origin, destination }: Props) {
  const [roadCoordinates, setRoadCoordinates] = useState<RoadCoordinate[]>([]);
  const [routeError, setRouteError] = useState('');
  const [selectedLocation, setSelectedLocation] = useState<{ point: LocationPoint; locality: string } | null>(null);
  const lookupVersionRef = useRef(0);
  const center = origin ?? destination ?? HOME;
  const hasRoute = Boolean(origin && destination);
  const latitudeDelta = hasRoute && origin && destination
    ? Math.max(1, Math.abs(origin.latitude - destination.latitude) * 1.6)
    : 0.06;
  const longitudeDelta = hasRoute && origin && destination
    ? Math.max(1, Math.abs(origin.longitude - destination.longitude) * 1.6)
    : 0.06;
  const showExactLocation = async (point: LocationPoint) => {
    const lookupVersion = ++lookupVersionRef.current;
    setSelectedLocation({ point, locality: 'Tuman yoki shaharcha aniqlanmoqda…' });
    try {
      const addresses = await withTimeout(
        Location.reverseGeocodeAsync({ latitude: point.latitude, longitude: point.longitude }),
        8000,
      );
      const address = addresses[0];
      if (!address) throw new Error('No locality details returned for this point.');
      const locality = formatLocalityAddress({
        road: address.street ?? undefined,
        neighbourhood: address.name ?? undefined,
        district: address.district ?? undefined,
        subregion: address.subregion ?? undefined,
        city: address.city ?? undefined,
        state: address.region ?? undefined,
        country: address.country ?? undefined,
      });
      if (lookupVersion === lookupVersionRef.current) {
        setSelectedLocation({ point, locality: locality || 'Tuman yoki shaharcha topilmadi.' });
      }
    } catch (error) {
      console.error('Could not reverse-geocode native map marker:', error);
      if (lookupVersion === lookupVersionRef.current) {
        setSelectedLocation({ point, locality: 'Tuman yoki shaharcha aniqlanmadi.' });
      }
    }
  };

  useEffect(() => {
    if (!origin || !destination) {
      setRoadCoordinates([]);
      setRouteError('');
      return;
    }

    const controller = new AbortController();
    let active = true;
    setRoadCoordinates([]);
    setRouteError('');
    const timeout = setTimeout(() => controller.abort(), 15_000);
    fetchRoadRoute(origin, destination, { signal: controller.signal, includeGeometry: true })
      .then((route) => {
        if (active) setRoadCoordinates(route.coordinates);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error('Could not load native road route:', error);
        setRouteError('Yo‘l yo‘nalishini yuklab bo‘lmadi.');
      })
      .finally(() => clearTimeout(timeout));

    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [destination?.latitude, destination?.longitude, origin?.latitude, origin?.longitude]);

  return (
    <>
      <MapView
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...center, latitudeDelta, longitudeDelta }}
        showsCompass
        toolbarEnabled={false}
      >
        {origin && (
          <Marker
            coordinate={origin}
            title={origin.label}
            description={`${origin.latitude.toFixed(6)}, ${origin.longitude.toFixed(6)}`}
            pinColor="#2563EB"
            onPress={() => { void showExactLocation(origin); }}
          />
        )}
        {destination && (
          <Marker
            coordinate={destination}
            title={destination.label}
            description={`${destination.latitude.toFixed(6)}, ${destination.longitude.toFixed(6)}`}
            pinColor="#15211A"
            onPress={() => { void showExactLocation(destination); }}
          />
        )}
        {roadCoordinates.length > 1 && (
          <Polyline coordinates={roadCoordinates} strokeColor="#2563EB" strokeWidth={5} />
        )}
      </MapView>
      {!!routeError && (
        <Text style={{
          position: 'absolute',
          top: 12,
          left: 12,
          right: 12,
          padding: 10,
          borderRadius: 10,
          overflow: 'hidden',
          color: '#DC2626',
          backgroundColor: '#FFFFFF',
          fontWeight: '700',
        }}>
          {routeError}
        </Text>
      )}
      {selectedLocation && (
        <Text style={{
          position: 'absolute',
          bottom: 12,
          left: 12,
          right: 12,
          padding: 12,
          borderRadius: 12,
          overflow: 'hidden',
          color: '#15211A',
          backgroundColor: '#FFFFFF',
          fontWeight: '700',
        }}>
          {selectedLocation.point.label}{'\n'}
          {selectedLocation.locality}{'\n'}
          {selectedLocation.point.latitude.toFixed(6)}, {selectedLocation.point.longitude.toFixed(6)}
        </Text>
      )}
    </>
  );
}
