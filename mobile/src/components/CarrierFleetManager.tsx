import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { nameIn, Pressable, Text, TextInput, useReaderLanguage, useTranslated } from '../i18n';
import {
  getSuggestedBodyType,
  getVehicleSuggestions,
  vehicleBodyTypes,
  type VehicleBodyType,
} from '../domain/vehicleCatalog';

export type CompanyDriver = {
  id: string;
  fullName: string;
  phone: string;
  vehicle: string;
  plate: string;
  payloadTons?: string;
  volumeM3?: string;
  bodyType?: VehicleBodyType;
};

type Props = {
  drivers: CompanyDriver[];
  onAdd: (driver: Omit<CompanyDriver, 'id'>) => Promise<boolean>;
  onRemove: (driverId: string) => Promise<boolean>;
};

export default function CarrierFleetManager({ drivers, onAdd, onRemove }: Props) {
  const reader = useReaderLanguage();
  const removeLabel = useTranslated('O‘chirish') ?? 'O‘chirish';
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicle, setVehicle] = useState('');
  const [plate, setPlate] = useState('');
  const [bodyType, setBodyType] = useState<VehicleBodyType | ''>('');
  const [payloadTons, setPayloadTons] = useState('');
  const [volumeM3, setVolumeM3] = useState('');
  const vehicleSuggestions = getVehicleSuggestions(vehicle);
  const exactVehicle = vehicleSuggestions.find(
    ({ make, model }) => `${make} ${model}`.trim().toLocaleLowerCase() === vehicle.trim().replace(/\s+/g, ' ').toLocaleLowerCase(),
  );
  useEffect(() => {
    if (exactVehicle) setBodyType(getSuggestedBodyType(exactVehicle.make, exactVehicle.model));
  }, [exactVehicle?.make, exactVehicle?.model]);
  const canAddDriver = Boolean(
    fullName.trim() &&
    phone.trim() &&
    vehicle.trim() &&
    bodyType &&
    plate.trim() &&
    Number.isFinite(Number(payloadTons)) &&
    Number(payloadTons) > 0 &&
    (!volumeM3 || (Number.isFinite(Number(volumeM3)) && Number(volumeM3) > 0)),
  );

  const addDriver = async () => {
    if (!canAddDriver) return;
    const saved = await onAdd({
      fullName: fullName.trim(),
      phone: phone.trim(),
      vehicle: vehicle.trim(),
      plate: plate.trim().toUpperCase(),
      bodyType: bodyType || undefined,
      payloadTons: payloadTons.trim(),
      volumeM3: volumeM3.trim(),
    });
    if (!saved) return;
    setFullName('');
    setPhone('');
    setVehicle('');
    setPlate('');
    setBodyType('');
    setPayloadTons('');
    setVolumeM3('');
  };

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <View>
          <Text style={styles.title}>Haydovchilar parki</Text>
          <Text style={styles.subtitle}>{drivers.length} ta haydovchi</Text>
        </View>
        <MaterialCommunityIcons name="account-group-outline" size={28} color="#0B7A48" />
      </View>
      <Text style={styles.note}>Haydovchilar ro‘yxati hozircha ushbu qurilmada saqlanadi.</Text>
      <View style={styles.form}>
        <Text style={styles.sectionTitle}>Haydovchi qo‘shish</Text>
        <TextInput value={fullName} onChangeText={setFullName} placeholder="Ism va familiya" style={styles.input} />
        <TextInput value={phone} onChangeText={setPhone} placeholder="Telefon raqami" keyboardType="phone-pad" style={styles.input} />
        <TextInput
          value={vehicle}
          onChangeText={(value) => {
            setVehicle(value);
            setBodyType('');
          }}
          placeholder="Mashina brendi yoki modeli"
          style={styles.input}
        />
        {vehicleSuggestions.length > 0 && (
          <ScrollView style={styles.suggestions} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            <Text style={styles.suggestionsTitle}>{vehicleSuggestions.length} ta mos model</Text>
            {vehicleSuggestions.map(({ make, model }) => (
              <Pressable
                key={`${make}-${model}`}
                onPress={() => {
                  setVehicle(`${make} ${model}`);
                  setBodyType(getSuggestedBodyType(make, model));
                }}
                style={styles.suggestion}
              >
                <MaterialCommunityIcons name="truck-outline" size={18} color="#0B7A48" />
                <View style={styles.suggestionDetails}>
                  <Text style={styles.suggestionText}>{make} {model}</Text>
                  <Text style={styles.suggestionHint}>Tavsiya: {getSuggestedBodyType(make, model)}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={18} color="#97A39C" />
              </Pressable>
            ))}
          </ScrollView>
        )}
        {!!vehicle.trim() && (
          <View style={styles.bodyTypeSection}>
            <Text style={styles.fieldLabel}>Kuzov turi · modelga mos tavsiya avtomatik tanlanadi</Text>
            <View style={styles.bodyTypeChoices}>
              {vehicleBodyTypes.map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: bodyType === option }}
                  onPress={() => setBodyType(option)}
                  style={[styles.bodyTypeChoice, bodyType === option && styles.bodyTypeChoiceActive]}
                >
                  <Text style={[styles.bodyTypeText, bodyType === option && styles.bodyTypeTextActive]}>{option}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        <TextInput value={plate} onChangeText={setPlate} placeholder="Davlat raqami" autoCapitalize="characters" style={styles.input} />
        <TextInput
          value={payloadTons}
          onChangeText={(value) => setPayloadTons(value.replace(/[^\d.]/g, ''))}
          placeholder="Yuk ko‘tarish quvvati (tonna)"
          keyboardType="decimal-pad"
          style={styles.input}
        />
        <TextInput
          value={volumeM3}
          onChangeText={(value) => setVolumeM3(value.replace(/[^\d.]/g, ''))}
          placeholder="Kuzov hajmi (m³, ixtiyoriy)"
          keyboardType="decimal-pad"
          style={styles.input}
        />
        <Pressable
          disabled={!canAddDriver}
          onPress={() => void addDriver()}
          style={[styles.addButton, !canAddDriver && styles.disabled]}
        >
          <Text style={styles.addButtonText}>Haydovchini saqlash</Text>
        </Pressable>
      </View>
      {drivers.length === 0 ? (
        <View style={styles.empty}>
          <MaterialCommunityIcons name="truck-outline" size={28} color="#97A39C" />
          <Text style={styles.emptyText}>Hali haydovchi qo‘shilmagan</Text>
        </View>
      ) : drivers.map((driver) => (
        <View key={driver.id} style={styles.driverCard}>
          <View style={styles.driverIcon}>
            <MaterialCommunityIcons name="account-outline" size={21} color="#15211A" />
          </View>
          <View style={styles.driverDetails}>
            <Text style={styles.driverName} translate="name">{driver.fullName}</Text>
            <Text style={styles.driverMeta}>{driver.phone}</Text>
            <Text style={styles.driverMeta}>{driver.vehicle} · {driver.plate}{driver.bodyType ? ` · ${driver.bodyType}` : ''}</Text>
            {!!driver.payloadTons && (
              <Text style={styles.driverMeta}>
                {driver.payloadTons} t yuk · {driver.volumeM3 ? `${driver.volumeM3} m³ kuzov` : 'hajm ko‘rsatilmagan'}
              </Text>
            )}
          </View>
          <Pressable onPress={() => void onRemove(driver.id)} accessibilityRole="button" accessibilityLabel={`${removeLabel}: ${nameIn(reader, driver.fullName)}`} translate="none">
            <MaterialCommunityIcons name="delete-outline" size={22} color="#DC2626" />
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingBottom: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 },
  title: { color: '#15211A', fontSize: 21, fontWeight: '700' },
  subtitle: { color: '#5D6A62', fontSize: 13, marginTop: 3 },
  note: { color: '#5D6A62', fontSize: 12, lineHeight: 18 },
  form: { backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E3EAE5', padding: 20, gap: 12, shadowColor: '#15211A', shadowOpacity: 0.05, shadowRadius: 18, shadowOffset: { width: 0, height: 7 }, elevation: 2 },
  sectionTitle: { color: '#15211A', fontSize: 15, fontWeight: '600', marginBottom: 2 },
  input: { height: 54, borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 14, paddingHorizontal: 15, color: '#15211A', backgroundColor: '#F1F5F2', fontSize: 14 },
  suggestions: { maxHeight: 230, borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, backgroundColor: '#F1F5F2', paddingHorizontal: 10, paddingVertical: 6 },
  suggestionsTitle: { color: '#5D6A62', fontSize: 11, fontWeight: '700', paddingVertical: 6 },
  suggestion: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 9, borderTopWidth: 1, borderTopColor: '#E3EAE5' },
  suggestionDetails: { flex: 1, gap: 2 },
  suggestionText: { color: '#15211A', fontSize: 13, fontWeight: '600' },
  suggestionHint: { color: '#5D6A62', fontSize: 11 },
  bodyTypeSection: { gap: 4 },
  fieldLabel: { color: '#5D6A62', fontSize: 12, fontWeight: '700' },
  bodyTypeChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  bodyTypeChoice: { borderWidth: 1, borderColor: '#CCD6CF', borderRadius: 12, paddingVertical: 7, paddingHorizontal: 10 },
  bodyTypeChoiceActive: { backgroundColor: '#F1F5F2', borderColor: '#0B7A48' },
  bodyTypeText: { color: '#5D6A62', fontSize: 11, fontWeight: '700' },
  bodyTypeTextActive: { color: '#15211A' },
  addButton: { minHeight: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B7A48', marginTop: 4, shadowColor: '#15211A', shadowOpacity: 0.15, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  disabled: { backgroundColor: '#CCD6CF', shadowOpacity: 0 },
  addButtonText: { color: '#FFFFFF', fontWeight: '600' },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24, backgroundColor: '#F1F5F2', borderRadius: 12 },
  emptyText: { color: '#5D6A62', fontSize: 13, fontWeight: '600' },
  driverCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, borderWidth: 1, borderColor: '#E3EAE5', shadowColor: '#15211A', shadowOpacity: 0.04, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
  driverIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E3EAE5' },
  driverDetails: { flex: 1, gap: 3 },
  driverName: { color: '#15211A', fontSize: 14, fontWeight: '600' },
  driverMeta: { color: '#5D6A62', fontSize: 12 },
});
