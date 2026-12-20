import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

// The one "Back" button every inner screen has. It goes exactly one step back.
export function BackBar({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.bar} accessibilityRole="button" accessibilityLabel={label} hitSlop={8}>
      <MaterialCommunityIcons name="arrow-left" size={20} color="#111111" />
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 14, paddingLeft: 10, paddingRight: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EBEBEB' },
  text: { color: '#111111', fontSize: 14, fontWeight: '600' },
});
