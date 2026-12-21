import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Pressable, Text } from '../i18n';

// A tap-to-pick date field (no typing). Value is "YYYY-MM-DD" or "".

type Lang = 'uz' | 'ru' | 'en';

const months: Record<Lang, string[]> = {
  uz: ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const weekdays: Record<Lang, string[]> = {
  uz: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'],
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
};
const words = {
  today: { uz: 'Bugun', ru: 'Сегодня', en: 'Today' },
  tomorrow: { uz: 'Ertaga', ru: 'Завтра', en: 'Tomorrow' },
  afterTomorrow: { uz: 'Indinga', ru: 'Послезавтра', en: 'In 2 days' },
  pick: { uz: 'Kalendardan tanlash', ru: 'Выбрать в календаре', en: 'Pick on calendar' },
  done: { uz: 'Tayyor', ru: 'Готово', en: 'Done' },
  clear: { uz: 'Tozalash', ru: 'Очистить', en: 'Clear' },
};

const pad = (value: number) => String(value).padStart(2, '0');
export const toIsoDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const addDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
};
const parse = (value: string) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : null;
};

type Props = {
  value: string;
  onChange: (value: string) => void;
  label: string;
  language: string;
  /** Earliest allowed day; default today. Pass null to allow any past day. */
  minDate?: string | null;
  /** Show the "today / tomorrow / in 2 days" shortcuts. */
  quickPicks?: boolean;
  clearable?: boolean;
};

export default function DateField({ value, onChange, label, language, minDate = toIsoDate(new Date()), quickPicks = false, clearable = false }: Props) {
  const lang: Lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const [open, setOpen] = useState(false);
  const selected = parse(value);
  const [cursor, setCursor] = useState(() => {
    const base = selected ?? new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7; // Monday first
    const count = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    return [...Array.from({ length: offset }, () => null), ...Array.from({ length: count }, (_, i) => i + 1)];
  }, [cursor]);

  const display = selected
    ? `${selected.getDate()} ${months[lang][selected.getMonth()].toLowerCase()} ${selected.getFullYear()}`
    : label;
  const quick = [
    { key: 'today', value: addDays(0), text: words.today[lang] },
    { key: 'tomorrow', value: addDays(1), text: words.tomorrow[lang] },
    { key: 'after', value: addDays(2), text: words.afterTomorrow[lang] },
  ];
  const openCalendar = () => {
    const base = selected ?? new Date();
    setCursor(new Date(base.getFullYear(), base.getMonth(), 1));
    setOpen(true);
  };
  const shiftMonth = (delta: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + delta, 1));
  const canGoBack = !minDate || toIsoDate(new Date(cursor.getFullYear(), cursor.getMonth(), 0)) >= minDate;

  return (
    <View style={styles.wrap}>
      {quickPicks && (
        <View style={styles.quickRow}>
          {quick.map((item) => (
            <Pressable
              key={item.key}
              onPress={() => onChange(item.value)}
              style={[styles.quick, value === item.value && styles.quickActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: value === item.value }}
            >
              <Text style={[styles.quickText, value === item.value && styles.quickTextActive]}>{item.text}</Text>
            </Pressable>
          ))}
        </View>
      )}
      <Pressable onPress={openCalendar} style={[styles.field, !!selected && styles.fieldFilled]} accessibilityRole="button" accessibilityLabel={label}>
        <MaterialCommunityIcons name="calendar-month-outline" size={20} color={selected ? '#0B7A48' : '#97A39C'} />
        <Text style={[styles.fieldText, !selected && styles.placeholder]}>{display}</Text>
        <Text style={styles.fieldHint}>{words.pick[lang]}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <View style={styles.header}>
              <Pressable onPress={() => shiftMonth(-1)} disabled={!canGoBack} style={[styles.nav, !canGoBack && styles.navDisabled]} accessibilityRole="button" accessibilityLabel="Previous month">
                <MaterialCommunityIcons name="chevron-left" size={24} color="#15211A" />
              </Pressable>
              <Text style={styles.month}>{months[lang][cursor.getMonth()]} {cursor.getFullYear()}</Text>
              <Pressable onPress={() => shiftMonth(1)} style={styles.nav} accessibilityRole="button" accessibilityLabel="Next month">
                <MaterialCommunityIcons name="chevron-right" size={24} color="#15211A" />
              </Pressable>
            </View>
            <View style={styles.grid}>
              {weekdays[lang].map((day) => <Text key={day} style={styles.weekday}>{day}</Text>)}
              {cells.map((day, index) => {
                if (day === null) return <View key={`blank-${index}`} style={styles.cell} />;
                const iso = toIsoDate(new Date(cursor.getFullYear(), cursor.getMonth(), day));
                const disabled = Boolean(minDate && iso < minDate);
                const active = iso === value;
                const today = iso === toIsoDate(new Date());
                return (
                  <Pressable
                    key={iso}
                    disabled={disabled}
                    onPress={() => { onChange(iso); setOpen(false); }}
                    style={[styles.cell, styles.day, today && styles.today, active && styles.dayActive]}
                    accessibilityRole="button"
                    accessibilityLabel={iso}
                    accessibilityState={{ selected: active, disabled }}
                  >
                    <Text style={[styles.dayText, disabled && styles.dayDisabled, active && styles.dayTextActive]}>{day}</Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.footer}>
              {clearable && !!value ? (
                <Pressable onPress={() => { onChange(''); setOpen(false); }} accessibilityRole="button">
                  <Text style={styles.clear}>{words.clear[lang]}</Text>
                </Pressable>
              ) : <View />}
              <Pressable onPress={() => setOpen(false)} style={styles.done} accessibilityRole="button">
                <Text style={styles.doneText}>{words.done[lang]}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  quickRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  quick: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, borderWidth: 1, borderColor: '#E3EAE5', backgroundColor: '#F1F5F2' },
  quickActive: { backgroundColor: '#0B7A48', borderColor: '#0B7A48' },
  quickText: { color: '#15211A', fontSize: 13, fontWeight: '700' },
  quickTextActive: { color: '#FFFFFF' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingHorizontal: 15, borderRadius: 14, borderWidth: 1, borderColor: '#E3EAE5', backgroundColor: '#F1F5F2' },
  fieldFilled: { borderColor: '#E3EAE5', backgroundColor: '#F1F5F2' },
  fieldText: { flex: 1, color: '#15211A', fontSize: 15, fontWeight: '600' },
  placeholder: { color: '#97A39C', fontWeight: '400' },
  fieldHint: { color: '#0B7A48', fontSize: 12, fontWeight: '700' },
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { width: '100%', maxWidth: 380, padding: 16, borderRadius: 16, backgroundColor: '#FFFFFF' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  nav: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F2' },
  navDisabled: { opacity: 0.3 },
  month: { color: '#15211A', fontSize: 17, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  weekday: { width: `${100 / 7}%`, textAlign: 'center', color: '#97A39C', fontSize: 12, fontWeight: '700', paddingVertical: 6 },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  day: { borderRadius: 999 },
  today: { borderWidth: 1, borderColor: '#0B7A48' },
  dayActive: { backgroundColor: '#0B7A48', borderColor: '#0B7A48' },
  dayText: { color: '#15211A', fontSize: 15, fontWeight: '600' },
  dayDisabled: { color: '#CCD6CF' },
  dayTextActive: { color: '#FFFFFF', fontWeight: '600' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  clear: { color: '#DC2626', fontSize: 14, fontWeight: '700' },
  done: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: '#0B7A48' },
  doneText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});
