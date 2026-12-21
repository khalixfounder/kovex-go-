import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Pressable, Text } from '../../i18n';
import { formatTonnes } from '../../domain/loadCapacity';
import { RouteStops } from '../../shared/ui';
import { formatPriceText } from '../../utils/numberFormatting';
import ContactCard from '../../components/ContactCard';
import { roleLabel } from '../../shared/contact';
import { useHome } from '../shared/HomeContext';

// Carrier company: loads the company took, and which of its drivers runs each one.
export function CarrierTrips() {
  const { language, fullName, phoneKey, driverTripRequests, companyDrivers, assignDriver, onTabChange } = useHome();
  const lang = language === 'ru' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const t = {
    title: { uz: 'Kompaniya reyslari', ru: 'Рейсы компании', en: 'Company trips' }[lang],
    empty: { uz: 'Hali yuk olinmagan. «Yuklar» bo‘limidan kompaniya nomidan yuk oling.', ru: 'Грузов пока нет. Возьмите груз во вкладке «Грузы».', en: 'No loads yet. Take one from the Loads tab.' }[lang],
    find: { uz: 'Yuk topish', ru: 'Найти груз', en: 'Find loads' }[lang],
    assign: { uz: 'Haydovchini biriktiring', ru: 'Назначьте водителя', en: 'Assign a driver' }[lang],
    assigned: { uz: 'Biriktirilgan', ru: 'Назначен', en: 'Assigned' }[lang],
    noDrivers: { uz: 'Avval «Haydovchilar» bo‘limida haydovchi qo‘shing.', ru: 'Сначала добавьте водителя во вкладке «Водители».', en: 'Add a driver in the Drivers tab first.' }[lang],
    status: {
      requested: { uz: 'So‘rov yuborildi · yuk egasi javobi kutilmoqda', ru: 'Запрос отправлен · ждём грузовладельца', en: 'Requested · waiting for the shipper' }[lang],
      accepted: { uz: 'Yuk egasi tasdiqladi', ru: 'Грузовладелец подтвердил', en: 'Confirmed by the shipper' }[lang],
      rejected: { uz: 'Rad etildi', ru: 'Отклонено', en: 'Declined' }[lang],
      delivered: { uz: 'Yetkazildi · reys yakunlangan', ru: 'Доставлено · рейс завершён', en: 'Delivered · trip completed' }[lang],
      cancelled: { uz: 'Bekor qilindi', ru: 'Отменено', en: 'Cancelled' }[lang],
    },
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>{t.title}</Text>
      {driverTripRequests.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>{t.empty}</Text>
          <Pressable onPress={() => onTabChange('loads')} style={styles.findButton} accessibilityRole="button">
            <MaterialCommunityIcons name="magnify" size={18} color="#FFFFFF" />
            <Text style={styles.findText}>{t.find}</Text>
          </Pressable>
        </View>
      ) : driverTripRequests.map((trip) => (
        <View key={trip.id} style={styles.card}>
          <Text style={styles.route}>{trip.route}</Text>
          <RouteStops from={trip.originPoint?.label ?? trip.from} to={trip.destinationPoint?.label ?? trip.to} fromPoint={trip.originPoint} toPoint={trip.destinationPoint} />
          <Text style={styles.meta}>
            {trip.cargo}{trip.tonnes ? ` · ${formatTonnes(trip.tonnes)} t` : ''} · {formatPriceText(trip.price)}
          </Text>
          <Text style={[styles.status, (trip.status === 'rejected' || trip.status === 'cancelled') && styles.statusRejected]}>{t.status[trip.status]}</Text>
          {trip.status !== 'rejected' && trip.status !== 'cancelled' && !!trip.ownerPhone && (
            <ContactCard
              loadId={trip.loadId}
              me={{ phone: phoneKey, name: fullName }}
              peer={{ name: trip.ownerName ?? roleLabel('shipper', language) ?? '', phone: trip.ownerPhone, roleLabel: roleLabel('shipper', language) }}
              subtitle={`${trip.route} · ${trip.cargo}`}
              language={language}
            />
          )}
          {trip.status !== 'rejected' && trip.status !== 'cancelled' && trip.status !== 'delivered' && (
            <View style={styles.assignBox}>
              <Text style={styles.assignLabel}>
                {trip.assignedDriver ? `${t.assigned}: ${trip.assignedDriver.name} · ${trip.assignedDriver.plate}` : t.assign}
              </Text>
              {companyDrivers.length === 0 ? (
                <Pressable onPress={() => onTabChange('fleet')} accessibilityRole="button">
                  <Text style={styles.link}>{t.noDrivers}</Text>
                </Pressable>
              ) : (
                <View style={styles.chips}>
                  {companyDrivers.map((driver) => {
                    const active = trip.assignedDriver?.id === driver.id;
                    return (
                      <Pressable
                        key={driver.id}
                        onPress={() => { void assignDriver(trip.id, active ? null : driver); }}
                        style={[styles.chip, active && styles.chipActive]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                      >
                        <MaterialCommunityIcons name={active ? 'check-circle' : 'account-outline'} size={15} color={active ? '#FFFFFF' : '#15211A'} />
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{driver.fullName} · {driver.plate}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12, marginTop: 4 },
  title: { color: '#15211A', fontSize: 18, fontWeight: '700' },
  empty: { gap: 12, padding: 18, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5' },
  emptyText: { color: '#5D6A62', fontSize: 14, lineHeight: 20 },
  findButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 14, backgroundColor: '#0B7A48' },
  findText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  card: { gap: 8, padding: 16, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5' },
  route: { color: '#15211A', fontSize: 16, fontWeight: '700' },
  meta: { color: '#5D6A62', fontSize: 13 },
  status: { color: '#0B7A48', fontSize: 13, fontWeight: '600' },
  statusRejected: { color: '#DC2626' },
  assignBox: { gap: 8, padding: 12, borderRadius: 14, backgroundColor: '#F1F5F2' },
  assignLabel: { color: '#15211A', fontSize: 13, fontWeight: '600' },
  link: { color: '#0B7A48', fontSize: 13, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: '#F1F5F2', borderWidth: 1, borderColor: '#E3EAE5' },
  chipActive: { backgroundColor: '#0B7A48', borderColor: '#0B7A48' },
  chipText: { color: '#15211A', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#FFFFFF' },
});
