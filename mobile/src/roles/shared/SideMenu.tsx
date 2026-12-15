import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { Animated, Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import type { RoleTab } from './tabs';

// Side menu (Yandex Go style): every section of the role, opened from the ☰ button.

type Item = { tab: RoleTab; icon: keyof typeof MaterialCommunityIcons.glyphMap; activeIcon: keyof typeof MaterialCommunityIcons.glyphMap; label: string };

type Props = {
  open: boolean;
  items: Item[];
  active: RoleTab;
  name: string;
  roleName: string;
  photo?: string | null;
  onSelect: (tab: RoleTab) => void;
  onClose: () => void;
};

export function SideMenu({ open, items, active, name, roleName, photo, onSelect, onClose }: Props) {
  const slide = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(slide, { toValue: open ? 1 : 0, duration: 220, useNativeDriver: Platform.OS !== 'web' }).start();
  }, [open, slide]);
  if (!open) return null;
  const translateX = slide.interpolate({ inputRange: [0, 1], outputRange: [-320, 0] });
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View style={[styles.backdrop, { opacity: slide }]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Menyuni yopish" />
      </Animated.View>
      <Animated.View style={[styles.panel, { transform: [{ translateX }] }]}>
        <LinearGradient colors={['#1E3A8A', '#2563EB']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.head}>
          <View style={styles.brandRow}>
            <View style={styles.logo}><Text style={styles.logoText}>K</Text><View style={styles.logoDot} /></View>
            <Text style={styles.brand}>KoveX Go</Text>
          </View>
          <View style={styles.userRow}>
            <View style={styles.avatar}>
              {photo ? <Image source={{ uri: photo }} style={styles.avatarImage} /> : <Text style={styles.avatarText}>{(name || roleName).charAt(0).toUpperCase()}</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={1}>{name || roleName}</Text>
              <Text style={styles.role} numberOfLines={1}>{roleName}</Text>
            </View>
          </View>
        </LinearGradient>
        <View style={styles.list}>
          {items.map(({ tab, icon, activeIcon, label }) => {
            const on = tab === active;
            return (
              <Pressable
                key={tab}
                onPress={() => onSelect(tab)}
                style={[styles.item, on && styles.itemOn]}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={label}
              >
                <View style={[styles.itemIcon, on && styles.itemIconOn]}>
                  <MaterialCommunityIcons name={on ? activeIcon : icon} size={21} color={on ? '#FFFFFF' : '#1D4ED8'} />
                </View>
                <Text style={[styles.itemText, on && styles.itemTextOn]}>{label}</Text>
                <MaterialCommunityIcons name="chevron-right" size={20} color={on ? '#1D4ED8' : '#CBD5E1'} />
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.footer}>KoveX Go · yuk tashish platformasi</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,23,42,0.45)' },
  panel: {
    position: 'absolute', top: 0, bottom: 0, left: 0, width: 300, maxWidth: '84%', backgroundColor: '#FFFFFF',
    borderTopRightRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden',
    shadowColor: '#0F172A', shadowOpacity: 0.25, shadowRadius: 30, shadowOffset: { width: 8, height: 0 }, elevation: 24,
  },
  head: { paddingTop: Platform.OS === 'web' ? 22 : 56, paddingBottom: 20, paddingHorizontal: 20, gap: 18 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logo: { width: 36, height: 36, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  logoText: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', fontStyle: 'italic' },
  logoDot: { position: 'absolute', right: 6, bottom: 6, width: 6, height: 6, borderRadius: 3, backgroundColor: '#F97316' },
  brand: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', letterSpacing: 0.3 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#F97316', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { color: '#1D4ED8', fontSize: 18, fontWeight: '900' },
  name: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  role: { color: '#BFDBFE', fontSize: 12, fontWeight: '700', marginTop: 2 },
  list: { padding: 12, gap: 4, flex: 1 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 16 },
  itemOn: { backgroundColor: '#EFF6FF' },
  itemIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  itemIconOn: { backgroundColor: '#2563EB' },
  itemText: { flex: 1, color: '#0F172A', fontSize: 15, fontWeight: '700' },
  itemTextOn: { color: '#1D4ED8', fontWeight: '900' },
  footer: { color: '#94A3B8', fontSize: 11, fontWeight: '600', textAlign: 'center', paddingBottom: Platform.OS === 'ios' ? 30 : 16 },
});
