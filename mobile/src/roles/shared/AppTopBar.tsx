import { MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

// The one top bar of every page: same height, same place, never scrolls away.
// Left: the KoveX mark on a root page, or the single Back button on an inner page.

export const TOP_BAR_HEIGHT = 64;

type Props = {
  title: string;
  subtitle?: string;
  canGoBack: boolean;
  backLabel: string;
  onBack: () => void;
  onOpenMenu: () => void;
  initial: string;
  photo?: string | null;
  onOpenProfile: () => void;
};

export function AppTopBar({ title, subtitle, canGoBack, backLabel, onBack, onOpenMenu, initial, photo, onOpenProfile }: Props) {
  return (
    <View style={styles.bar}>
      <View style={styles.left}>
        {canGoBack ? (
          <Pressable onPress={onBack} style={styles.back} accessibilityRole="button" accessibilityLabel={backLabel} hitSlop={8}>
            <MaterialCommunityIcons name="arrow-left" size={22} color="#1D4ED8" />
          </Pressable>
        ) : (
          <Pressable onPress={onOpenMenu} style={styles.menu} accessibilityRole="button" accessibilityLabel="Menyu" hitSlop={8}>
            <LinearGradient colors={['#2563EB', '#1E3A8A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.logo}>
              <MaterialCommunityIcons name="menu" size={22} color="#FFFFFF" />
            </LinearGradient>
          </Pressable>
        )}
      </View>
      <View style={styles.titles}>
        <Text style={styles.subtitle} numberOfLines={1}>{subtitle || 'KoveX Go'}</Text>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
      </View>
      <Pressable onPress={onOpenProfile} style={styles.avatarRing} accessibilityRole="button" accessibilityLabel="Profilni ochish">
        <LinearGradient colors={['#F97316', '#2563EB']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.avatarGradient}>
          <View style={styles.avatar}>
            {photo
              ? <Image source={{ uri: photo }} style={styles.avatarImage} />
              : <Text style={styles.avatarText}>{initial}</Text>}
          </View>
        </LinearGradient>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: TOP_BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(255,255,255,0.94)',
    borderBottomWidth: 1,
    borderBottomColor: '#E8EDF5',
    zIndex: 1200,
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(14px)' } as object) : {}),
  },
  left: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  back: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#DBEAFE' },
  logo: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  menu: { borderRadius: 13 },
  titles: { flex: 1, minWidth: 0 },
  subtitle: { color: '#64748B', fontSize: 11, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  title: { color: '#0F172A', fontSize: 18, fontWeight: '900', marginTop: 1 },
  avatarRing: { borderRadius: 22 },
  avatarGradient: { width: 42, height: 42, borderRadius: 21, padding: 2 },
  avatar: { flex: 1, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF', borderWidth: 2, borderColor: '#FFFFFF', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { color: '#1D4ED8', fontSize: 16, fontWeight: '900' },
});
