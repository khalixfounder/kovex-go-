import { useEffect, useRef } from 'react';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { Platform, StyleSheet, View } from 'react-native';
import type { LocationPoint } from './locationTypes';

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

const TASHKENT = { latitude: 41.3111, longitude: 69.2797 };

export default function MarketplaceMap({ loads, onSelect }: Props) {
  const firstPoint = loads[0]?.point ?? TASHKENT;
  const mapRef = useRef<MapView>(null);
  const mapReadyRef = useRef(false);
  const coordinates = loads.map(({ point }) => ({
    latitude: point.latitude,
    longitude: point.longitude,
  }));
  const signature = coordinates.map(({ latitude, longitude }) => `${latitude},${longitude}`).join('|');
  const fitMarkers = () => {
    if (mapReadyRef.current && coordinates.length > 1) {
      mapRef.current?.fitToCoordinates(coordinates, {
        edgePadding: { top: 36, right: 36, bottom: 36, left: 36 },
        animated: false,
      });
    }
  };

  useEffect(() => {
    fitMarkers();
  }, [signature]);

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
        style={StyleSheet.absoluteFill}
        initialRegion={{
          latitude: firstPoint.latitude,
          longitude: firstPoint.longitude,
          latitudeDelta: 0.1,
          longitudeDelta: 0.1,
        }}
        onMapReady={() => {
          mapReadyRef.current = true;
          fitMarkers();
        }}
      >
        {loads.map(({ id, title, description, point }) => (
          <Marker
            key={id}
            coordinate={{ latitude: point.latitude, longitude: point.longitude }}
            title={title}
            description={description}
            onPress={() => onSelect(id)}
          />
        ))}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 280, backgroundColor: '#E3EAE5' },
});
