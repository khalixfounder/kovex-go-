import { MaterialCommunityIcons } from '@expo/vector-icons';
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
            <MaterialCommunityIcons name="arrow-left" size={22} color="#111111" />
          </Pressable>
        ) : (
          <Pressable onPress={onOpenMenu} style={styles.menu} accessibilityRole="button" accessibilityLabel="Menyu" hitSlop={8}>
            <View style={[styles.logo, { backgroundColor: '#111111' }]}>
              <MaterialCommunityIcons name="menu" size={22} color="#FFFFFF" />
            </View>
          </Pressable>
        )}
      </View>
      <View style={styles.titles}>
        <Text style={styles.subtitle} numberOfLines={1}>{subtitle || 'KoveX Go'}</Text>
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
      </View>
      <Pressable onPress={onOpenProfile} style={styles.avatarRing} accessibilityRole="button" accessibilityLabel="Profilni ochish">
        <View style={[styles.avatarGradient, { backgroundColor: '#EBEBEB' }]}>
          <View style={styles.avatar}>
            {photo
              ? <Image source={{ uri: photo }} style={styles.avatarImage} />
              : <Text style={styles.avatarText}>{initial}</Text>}
          </View>
        </View>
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
    borderBottomColor: '#EBEBEB',
    zIndex: 1200,
    ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(14px)' } as object) : {}),
  },
  left: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
  back: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F4F4', borderWidth: 1, borderColor: '#EBEBEB' },
  logo: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  menu: { borderRadius: 13 },
  titles: { flex: 1, minWidth: 0 },
  subtitle: { color: '#6B6B6B', fontSize: 11, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  title: { color: '#111111', fontSize: 18, fontWeight: '700', marginTop: 1 },
  avatarRing: { borderRadius: 16 },
  avatarGradient: { width: 42, height: 42, borderRadius: 21, padding: 2 },
  avatar: { flex: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F4F4', borderWidth: 2, borderColor: '#FFFFFF', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { color: '#111111', fontSize: 16, fontWeight: '700' },
});
