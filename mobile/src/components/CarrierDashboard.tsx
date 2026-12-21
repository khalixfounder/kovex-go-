import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Pressable, Text } from '../i18n';

type Props = {
  companyName: string;
  driverCount: number;
  onManageDrivers: () => void;
};

export default function CarrierDashboard({ companyName, driverCount, onManageDrivers }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <View style={styles.icon}><MaterialCommunityIcons name="office-building-outline" size={27} color="#15211A" /></View>
        <Text style={styles.title}>{companyName || 'Kompaniya boshqaruvi'}</Text>
        <Text style={styles.subtitle}>Tashuvchi kompaniya uchun alohida ish maydoni.</Text>
      </View>
      <View style={styles.metric}>
        <View style={styles.metricIcon}><MaterialCommunityIcons name="account-group-outline" size={22} color="#0B7A48" /></View>
        <View style={styles.metricText}>
          <Text style={styles.metricValue}>{driverCount}</Text>
          <Text style={styles.metricLabel}>Kompaniya haydovchilari</Text>
        </View>
      </View>
      <Pressable onPress={onManageDrivers} style={styles.action}>
        <Text style={styles.actionText}>Haydovchilar parkini boshqarish</Text>
        <MaterialCommunityIcons name="arrow-right" size={18} color="#FFFFFF" />
      </Pressable>
      <Text style={styles.note}>Bu kabinet haydovchi reyslari va yuk egasi e’lonlaridan alohida ishlaydi.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingBottom: 16 },
  hero: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E3EAE5', padding: 20, gap: 10, shadowColor: '#15211A', shadowOpacity: 0.06, shadowRadius: 18, shadowOffset: { width: 0, height: 7 }, elevation: 2 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#E3EAE5' },
  title: { color: '#15211A', fontSize: 20, fontWeight: '600' },
  subtitle: { color: '#5D6A62', fontSize: 13, lineHeight: 19 },
  metric: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, padding: 16, shadowColor: '#15211A', shadowOpacity: 0.04, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
  metricIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#F1F5F2' },
  metricText: { gap: 2 },
  metricValue: { color: '#15211A', fontSize: 20, fontWeight: '700' },
  metricLabel: { color: '#5D6A62', fontSize: 12 },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, paddingHorizontal: 17, borderRadius: 12, backgroundColor: '#0B7A48', shadowColor: '#15211A', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  actionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  note: { color: '#5D6A62', fontSize: 12, lineHeight: 18 },
});
