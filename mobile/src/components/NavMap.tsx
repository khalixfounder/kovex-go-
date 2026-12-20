import MapView, { Marker, Polyline } from 'react-native-maps';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Coord } from './navigation';

// Native navigator map: route line, truck arrow and target, with a
// camera that follows the truck and turns with it.

type Props = {
  route: Coord[];
  position: Coord | null;
  heading: number;
  target: Coord | null;
  targetColor: string;
  follow: boolean;
  onUserMove: () => void;
};

export default function NavMap({ route, position, heading, target, targetColor, follow, onUserMove }: Props) {
  const mapRef = useRef<MapView>(null);

  useEffect(() => {
    if (!follow || !position) return;
    mapRef.current?.animateCamera({ center: position, heading, pitch: 45, zoom: 17 }, { duration: 600 });
  }, [position, heading, follow]);

  useEffect(() => {
    if (follow || route.length < 2) return;
    mapRef.current?.fitToCoordinates(route, { edgePadding: { top: 160, right: 60, bottom: 260, left: 60 }, animated: true });
  }, [route, follow]);

  return (
    <MapView
      ref={mapRef}
      style={StyleSheet.absoluteFill}
      initialRegion={{ latitude: position?.latitude ?? 41.3111, longitude: position?.longitude ?? 69.2797, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
      onPanDrag={onUserMove}
      showsCompass={false}
      toolbarEnabled={false}
    >
      {route.length > 1 && <Polyline coordinates={route} strokeColor="#11111155" strokeWidth={11} />}
      {route.length > 1 && <Polyline coordinates={route} strokeColor="#2563EB" strokeWidth={7} />}
      {target && (
        <Marker coordinate={target} anchor={{ x: 0.5, y: 1 }}>
          <MaterialCommunityIcons name="map-marker" size={40} color={targetColor} />
        </Marker>
      )}
      {position && (
        <Marker coordinate={position} anchor={{ x: 0.5, y: 0.5 }} flat rotation={heading}>
          <View style={styles.truckHalo}>
            <View style={styles.truck}>
              <MaterialCommunityIcons name="navigation" size={16} color="#FFFFFF" />
            </View>
          </View>
        </Marker>
      )}
    </MapView>
  );
}

const styles = StyleSheet.create({
  truckHalo: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(37,99,235,0.18)' },
  truck: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#111111', borderWidth: 3, borderColor: '#FFFFFF' },
});
