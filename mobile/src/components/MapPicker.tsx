import { MapPressEvent, Marker, PROVIDER_GOOGLE, default as MapView } from 'react-native-maps';
import { Platform, StyleSheet } from 'react-native';
import type { LocationPoint } from './locationTypes';

type Props = {
  value: LocationPoint | null;
  onSelect: (point: LocationPoint) => void;
};

const TASHKENT = { latitude: 41.3111, longitude: 69.2797 };

export default function MapPicker({ value, onSelect }: Props) {
  const center = value
    ? { latitude: value.latitude, longitude: value.longitude }
    : TASHKENT;

  const selectCoordinate = (coordinate: { latitude: number; longitude: number }) => {
    onSelect({
      label: `${coordinate.latitude.toFixed(6)}, ${coordinate.longitude.toFixed(6)}`,
      ...coordinate,
    });
  };

  return (
    <MapView
      provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
      style={StyleSheet.absoluteFill}
      initialRegion={{ ...center, latitudeDelta: 0.06, longitudeDelta: 0.06 }}
      onPress={(event: MapPressEvent) => selectCoordinate(event.nativeEvent.coordinate)}
    >
      {value && (
        <Marker
          coordinate={{ latitude: value.latitude, longitude: value.longitude }}
          draggable
          onDragEnd={(event) => selectCoordinate(event.nativeEvent.coordinate)}
          title={value.label}
        />
      )}
    </MapView>
  );
}
