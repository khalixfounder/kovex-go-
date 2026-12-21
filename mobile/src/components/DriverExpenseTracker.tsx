import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Alert, Pressable, Text, TextInput } from '../i18n';
import { formatNumberWithSpaces, normalizeNumericInput } from '../utils/numberFormatting';

const categories = [
  { key: 'fuel', label: 'Yoqilg‘i', icon: 'gas-station-outline' },
  { key: 'road', label: 'Yo‘l to‘lovi', icon: 'road-variant' },
  { key: 'border', label: 'Chegara / bojxona', icon: 'passport' },
  { key: 'food', label: 'Ovqat', icon: 'food-outline' },
  { key: 'parking', label: 'Turargoh', icon: 'parking' },
  { key: 'service', label: 'Ta’mirlash / servis', icon: 'wrench-outline' },
  { key: 'other', label: 'Boshqa', icon: 'cash-multiple' },
] as const;

type ExpenseCategory = typeof categories[number]['key'];
type Currency = 'UZS' | 'USD' | 'RUB' | 'KZT' | 'TJS';
type DriverTrip = {
  id: string;
  route: string;
  cargo: string;
  status: 'requested' | 'accepted';
};
type ExpenseEntry = {
  id: string;
  tripId: string;
  route: string;
  cargo: string;
  category: ExpenseCategory;
  amount: number;
  currency: Currency;
  note: string;
  createdAt: string;
};

const currencyOptions: Currency[] = ['UZS', 'USD', 'RUB', 'KZT', 'TJS'];

function isExpenseCategory(value: unknown): value is ExpenseCategory {
  return categories.some(({ key }) => key === value);
}

function isCurrency(value: unknown): value is Currency {
  return currencyOptions.some((code) => code === value);
}

function isExpenseEntry(value: unknown): value is ExpenseEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.id === 'string' &&
    typeof entry.tripId === 'string' &&
    typeof entry.route === 'string' &&
    typeof entry.cargo === 'string' &&
    isExpenseCategory(entry.category) &&
    typeof entry.amount === 'number' &&
    Number.isFinite(entry.amount) &&
    entry.amount > 0 &&
    isCurrency(entry.currency) &&
    typeof entry.note === 'string' &&
    typeof entry.createdAt === 'string';
}

function formatAmount(amount: number) {
  return formatNumberWithSpaces(amount);
}

export default function DriverExpenseTracker({
  storageKey,
  trips,
  defaultTripId,
}: {
  storageKey: string;
  trips: DriverTrip[];
  defaultTripId?: string;
}) {
  const [entries, setEntries] = useState<ExpenseEntry[]>([]);
  const [selectedTripId, setSelectedTripId] = useState(defaultTripId ?? trips[0]?.id ?? '');
  const [category, setCategory] = useState<ExpenseCategory>('fuel');
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>('UZS');
  const [note, setNote] = useState('');
  const trip = trips.find((candidate) => candidate.id === selectedTripId);
  const tripEntries = entries.filter((entry) => entry.tripId === selectedTripId);
  const tripTotal = tripEntries.reduce((total, entry) => total + entry.amount, 0);
  const selectedCategory = categories.find((item) => item.key === category) ?? categories[0];
  const maxCategoryTotal = Math.max(
    1,
    ...categories.map(({ key }) =>
      tripEntries.filter((entry) => entry.category === key && entry.currency === currency)
        .reduce((total, entry) => total + entry.amount, 0),
    ),
  );
  const accountTotals = entries.reduce<Record<Currency, number>>((totals, entry) => {
    totals[entry.currency] += entry.amount;
    return totals;
  }, { UZS: 0, USD: 0, RUB: 0, KZT: 0, TJS: 0 });
  const numericAmount = Number(amount);
  const canAdd = Boolean(trip) && Number.isFinite(numericAmount) && numericAmount > 0;

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey)
      .then((saved) => {
        if (!active || !saved) return;
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) {
          Alert.alert('Xarajatlar ochilmadi', 'Saqlangan hisobot formati noto‘g‘ri.');
          return;
        }
        const validEntries = parsed.filter(isExpenseEntry);
        if (validEntries.length !== parsed.length) {
          console.error('Some saved driver expense entries have an invalid format.');
          Alert.alert('Xarajatlar tekshirildi', 'Noto‘g‘ri formatdagi ayrim yozuvlar ko‘rsatilmadi.');
        }
        setEntries(validEntries);
      })
      .catch((error: unknown) => {
        console.error('Could not load driver expense entries:', error);
        Alert.alert('Xarajatlar ochilmadi', 'Qayta urinib ko‘ring.');
      });
    return () => { active = false; };
  }, [storageKey]);

  useEffect(() => {
    if (defaultTripId && trips.some((candidate) => candidate.id === defaultTripId)) {
      setSelectedTripId(defaultTripId);
    } else if (!selectedTripId && trips.length > 0) {
      setSelectedTripId(trips[0].id);
    } else if (selectedTripId && !trips.some((candidate) => candidate.id === selectedTripId)) {
      setSelectedTripId(trips[0]?.id ?? '');
    }
  }, [defaultTripId, selectedTripId, trips]);

  const addExpense = async () => {
    if (!trip || !canAdd) return;
    const entry: ExpenseEntry = {
      id: `${Date.now()}`,
      tripId: trip.id,
      route: trip.route,
      cargo: trip.cargo,
      category,
      amount: numericAmount,
      currency,
      note: note.trim(),
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...entries];
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(next));
      setEntries(next);
      setAmount('');
      setNote('');
    } catch (error) {
      console.error('Could not save driver expense:', error);
      Alert.alert('Xarajat qo‘shilmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
    }
  };

  const deleteExpense = async (entryId: string) => {
    const next = entries.filter((entry) => entry.id !== entryId);
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(next));
      setEntries(next);
    } catch (error) {
      console.error('Could not remove driver expense:', error);
      Alert.alert('Xarajat o‘chirilmadi', 'Qayta urinib ko‘ring.');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <Text style={styles.title}>Safar xarajatlari</Text>
        <Text style={styles.subtitle}>Zakaz yo‘nalishi avtomatik olinadi. Har bir sarfni qo‘shganingizda jami yangilanadi.</Text>
      </View>

      {trips.length === 0 ? (
        <View style={styles.emptyCard}>
          <MaterialCommunityIcons name="truck-fast-outline" size={30} color="#97A39C" />
          <Text style={styles.emptyTitle}>Hisoblash uchun safar topilmadi</Text>
          <Text style={styles.emptyText}>Avval yukdan zakaz so‘rovi yuboring yoki tasdiqlangan reysni oching.</Text>
        </View>
      ) : (
        <>
          {trips.length > 1 && (
            <View style={styles.tripPicker}>
              <Text style={styles.sectionTitle}>Xarajat qo‘shiladigan zakaz</Text>
              {trips.map((candidate) => (
                <Pressable
                  key={candidate.id}
                  onPress={() => setSelectedTripId(candidate.id)}
                  style={[styles.tripOption, candidate.id === selectedTripId && styles.tripOptionActive]}
                >
                  <View style={styles.tripOptionText}>
                    <Text style={styles.tripRoute}>{candidate.route}</Text>
                    <Text style={styles.tripCargo}>{candidate.cargo}</Text>
                  </View>
                  <MaterialCommunityIcons
                    name={candidate.id === selectedTripId ? 'check-circle' : 'circle-outline'}
                    size={21}
                    color={candidate.id === selectedTripId ? '#0B7A48' : '#97A39C'}
                  />
                </Pressable>
              ))}
            </View>
          )}

          {trip && (
            <>
              <View style={styles.routeCard}>
                <View style={styles.routeIcon}>
                  <MaterialCommunityIcons name="map-marker-path" size={22} color="#0B7A48" />
                </View>
                <View style={styles.routeText}>
                  <Text style={styles.routeEyebrow}>Tanlangan zakaz</Text>
                  <Text style={styles.tripRoute}>{trip.route}</Text>
                  <Text style={styles.tripCargo}>{trip.cargo}</Text>
                </View>
                <Text style={[styles.tripStatus, trip.status === 'accepted' && styles.tripStatusAccepted]}>
                  {trip.status === 'accepted' ? 'Tasdiqlangan' : 'Kutilmoqda'}
                </Text>
              </View>

              <View style={styles.totalCard}>
                <View>
                  <Text style={styles.totalEyebrow}>Shu safar jami sarfi</Text>
                  <Text style={styles.totalValue}>{formatAmount(tripTotal)} {currency}</Text>
                </View>
                <MaterialCommunityIcons name="chart-donut" size={32} color="#0B7A48" />
              </View>

              <View style={styles.addCard}>
                <Text style={styles.sectionTitle}>Xarajat qo‘shish</Text>
                <View style={styles.addRow}>
                  <Pressable onPress={() => setCategoryPickerOpen(true)} style={styles.categoryButton}>
                    <MaterialCommunityIcons name={selectedCategory.icon} size={19} color="#0B7A48" />
                    <Text style={styles.categoryButtonText}>{selectedCategory.label}</Text>
                    <MaterialCommunityIcons name="chevron-down" size={18} color="#5D6A62" />
                  </Pressable>
                  <TextInput
                    value={formatNumberWithSpaces(amount)}
                    onChangeText={(value) => setAmount(normalizeNumericInput(value))}
                    placeholder="Summa"
                    keyboardType="decimal-pad"
                    style={styles.amountInput}
                  />
                </View>
                <View style={styles.currencyChoices}>
                  {currencyOptions.map((code) => (
                    <Pressable
                      key={code}
                      onPress={() => setCurrency(code)}
                      style={[styles.currencyChoice, currency === code && styles.currencyChoiceActive]}
                    >
                      <Text style={[styles.currencyText, currency === code && styles.currencyTextActive]}>{code}</Text>
                    </Pressable>
                  ))}
                </View>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  placeholder="Izoh (masalan, 80 litr dizel)"
                  style={styles.noteInput}
                />
                <Pressable
                  disabled={!canAdd}
                  onPress={() => void addExpense()}
                  style={[styles.addButton, !canAdd && styles.disabled]}
                >
                  <MaterialCommunityIcons name="plus" size={19} color="#FFFFFF" />
                  <Text style={styles.addButtonText}>Xarajatni qo‘shish</Text>
                </Pressable>
              </View>

              <View style={styles.chartCard}>
                <View style={styles.chartHeading}>
                  <Text style={styles.sectionTitle}>Xarajatlar diagrammasi</Text>
                  <Text style={styles.chartCurrency}>{currency}</Text>
                </View>
                {tripEntries.length === 0 ? (
                  <Text style={styles.emptyText}>Xarajat qo‘shilgach diagramma avtomatik to‘ladi.</Text>
                ) : categories.map(({ key, label }) => {
                  const categoryTotal = tripEntries
                    .filter((entry) => entry.category === key && entry.currency === currency)
                    .reduce((sum, entry) => sum + entry.amount, 0);
                  if (categoryTotal === 0) return null;
                  return (
                    <View key={key} style={styles.chartRow}>
                      <Text style={styles.chartLabel}>{label}</Text>
                      <View style={styles.chartTrack}>
                        <View style={[styles.chartBar, { width: `${Math.max(4, categoryTotal / maxCategoryTotal * 100)}%` }]} />
                      </View>
                      <Text style={styles.chartAmount}>{formatAmount(categoryTotal)}</Text>
                    </View>
                  );
                })}
              </View>

              <View style={styles.entriesHeader}>
                <Text style={styles.sectionTitle}>Qo‘shilgan xarajatlar</Text>
                <Text style={styles.entryCount}>{tripEntries.length} ta</Text>
              </View>
              {tripEntries.length === 0 ? (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>Birinchi xarajatni qo‘shing — hisob shu yerdan yuradi.</Text>
                </View>
              ) : tripEntries.map((entry) => {
                const entryCategory = categories.find((item) => item.key === entry.category) ?? categories[0];
                return (
                  <View key={entry.id} style={styles.entryCard}>
                    <View style={styles.entryIcon}>
                      <MaterialCommunityIcons name={entryCategory.icon} size={19} color="#0B7A48" />
                    </View>
                    <View style={styles.entryDetails}>
                      <Text style={styles.entryTitle}>{entryCategory.label}</Text>
                      {entry.note ? <Text style={styles.entryNote}>{entry.note}</Text> : null}
                      <Text style={styles.entryDate}>{new Date(entry.createdAt).toLocaleString()}</Text>
                    </View>
                    <Text style={styles.entryAmount}>{formatAmount(entry.amount)} {entry.currency}</Text>
                    <Pressable onPress={() => void deleteExpense(entry.id)} accessibilityRole="button" accessibilityLabel="Xarajatni o‘chirish">
                      <MaterialCommunityIcons name="close-circle-outline" size={19} color="#97A39C" />
                    </Pressable>
                  </View>
                );
              })}

              <View style={styles.accountSummary}>
                <Text style={styles.sectionTitle}>Barcha safarlar xarajati</Text>
                {Object.entries(accountTotals).filter(([, value]) => value > 0).length === 0 ? (
                  <Text style={styles.emptyText}>Hozircha xarajat yo‘q.</Text>
                ) : Object.entries(accountTotals).filter(([, value]) => value > 0).map(([code, value]) => (
                  <View key={code} style={styles.accountTotalRow}>
                    <Text style={styles.tripCargo}>{code}</Text>
                    <Text style={styles.accountTotalValue}>{formatAmount(value)}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </>
      )}

      <Text style={styles.localNote}>Hisobotlar hozircha shu qurilmada saqlanadi.</Text>

      <Modal transparent visible={categoryPickerOpen} animationType="fade" onRequestClose={() => setCategoryPickerOpen(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setCategoryPickerOpen(false)}>
          <View style={styles.categoryModal}>
            <Text style={styles.sectionTitle}>Xarajat turi</Text>
            {categories.map((item) => (
              <Pressable
                key={item.key}
                onPress={() => {
                  setCategory(item.key);
                  setCategoryPickerOpen(false);
                }}
                style={styles.categoryOption}
              >
                <MaterialCommunityIcons name={item.icon} size={20} color="#0B7A48" />
                <Text style={styles.categoryOptionText}>{item.label}</Text>
                {category === item.key && <MaterialCommunityIcons name="check" size={19} color="#0B7A48" />}
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingBottom: 18 },
  heading: { gap: 5, marginBottom: 2 },
  title: { color: '#15211A', fontSize: 21, fontWeight: '700' },
  subtitle: { color: '#5D6A62', fontSize: 13, lineHeight: 19 },
  sectionTitle: { color: '#15211A', fontSize: 15, fontWeight: '600' },
  tripPicker: { gap: 8, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, padding: 16, shadowColor: '#15211A', shadowOpacity: 0.04, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
  tripOption: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 12, backgroundColor: '#F1F5F2' },
  tripOptionActive: { backgroundColor: '#F1F5F2', borderWidth: 1, borderColor: '#E3EAE5' },
  tripOptionText: { flex: 1, gap: 3 },
  tripRoute: { color: '#15211A', fontSize: 14, fontWeight: '600' },
  tripCargo: { color: '#5D6A62', fontSize: 11 },
  tripStatus: { color: '#B45309', fontSize: 10, fontWeight: '700' },
  tripStatusAccepted: { color: '#0B7A48' },
  routeCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, padding: 16, shadowColor: '#15211A', shadowOpacity: 0.04, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
  routeIcon: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#F1F5F2' },
  routeText: { flex: 1, gap: 3 },
  routeEyebrow: { color: '#5D6A62', fontSize: 10, fontWeight: '700' },
  totalCard: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F1F5F2', borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, padding: 18 },
  totalEyebrow: { color: '#5D6A62', fontSize: 12, fontWeight: '700' },
  totalValue: { color: '#15211A', fontSize: 23, fontWeight: '700', marginTop: 4 },
  addCard: { gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, padding: 16, shadowColor: '#15211A', shadowOpacity: 0.05, shadowRadius: 15, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  addRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  categoryButton: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderColor: '#CCD6CF', borderRadius: 12, paddingHorizontal: 10 },
  categoryButtonText: { flex: 1, color: '#5D6A62', fontSize: 12, fontWeight: '700' },
  amountInput: { width: 125, height: 48, borderWidth: 1, borderColor: '#CCD6CF', borderRadius: 12, paddingHorizontal: 10, textAlign: 'right', color: '#15211A' },
  currencyChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  currencyChoice: { borderWidth: 1, borderColor: '#CCD6CF', borderRadius: 13, paddingVertical: 5, paddingHorizontal: 9 },
  currencyChoiceActive: { backgroundColor: '#F1F5F2', borderColor: '#0B7A48' },
  currencyText: { color: '#5D6A62', fontSize: 10, fontWeight: '700' },
  currencyTextActive: { color: '#15211A' },
  noteInput: { height: 44, borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 11, paddingHorizontal: 12, color: '#15211A', fontSize: 12 },
  addButton: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, backgroundColor: '#0B7A48' },
  disabled: { backgroundColor: '#CCD6CF' },
  addButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  chartCard: { gap: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, padding: 16, shadowColor: '#15211A', shadowOpacity: 0.04, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
  chartHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chartCurrency: { color: '#0B7A48', fontSize: 11, fontWeight: '600' },
  chartRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chartLabel: { width: 102, color: '#5D6A62', fontSize: 10 },
  chartTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: '#E3EAE5', overflow: 'hidden' },
  chartBar: { height: '100%', borderRadius: 5, backgroundColor: '#0B7A48' },
  chartAmount: { width: 74, color: '#5D6A62', fontSize: 10, textAlign: 'right', fontWeight: '700' },
  entriesHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 3 },
  entryCount: { color: '#5D6A62', fontSize: 11, fontWeight: '700' },
  entryCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, padding: 13 },
  entryIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#F1F5F2' },
  entryDetails: { flex: 1, gap: 2 },
  entryTitle: { color: '#15211A', fontSize: 12, fontWeight: '600' },
  entryNote: { color: '#5D6A62', fontSize: 10 },
  entryDate: { color: '#97A39C', fontSize: 9 },
  entryAmount: { color: '#15211A', fontSize: 11, fontWeight: '600' },
  accountSummary: { gap: 9, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, padding: 16 },
  accountTotalRow: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#F1F5F2', paddingTop: 7 },
  accountTotalValue: { color: '#15211A', fontSize: 12, fontWeight: '600' },
  emptyCard: { minHeight: 116, alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: '#F1F5F2', borderRadius: 12, padding: 16 },
  emptyTitle: { color: '#5D6A62', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  emptyText: { color: '#5D6A62', fontSize: 12, lineHeight: 18, textAlign: 'center' },
  localNote: { color: '#97A39C', fontSize: 10, textAlign: 'center', marginTop: 2 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.42)' },
  categoryModal: { gap: 5, padding: 18, paddingBottom: 28, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: '#FFFFFF' },
  categoryOption: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F2' },
  categoryOptionText: { flex: 1, color: '#5D6A62', fontSize: 13, fontWeight: '600' },
});
