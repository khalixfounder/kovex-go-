import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Platform, StyleSheet, View } from 'react-native';
import { Pressable, Text } from '../i18n';
import { type WalletEntry, formatMoney, mainCurrency, summarize } from '../domain/wallet';

// Driver home: a compact wallet card (today, this month, still owed) that opens the wallet.

type Lang = 'uz' | 'ru' | 'en';

const copy = {
  wallet: { uz: 'Hamyon', ru: 'Кошелёк', en: 'Wallet' },
  today: { uz: 'Bugun', ru: 'Сегодня', en: 'Today' },
  month: { uz: 'Shu oy', ru: 'Этот месяц', en: 'This month' },
  owed: { uz: 'Olinmagan', ru: 'Не получено', en: 'Owed' },
  expenses: { uz: 'Xarajatlar', ru: 'Расходы', en: 'Expenses' },
  open: { uz: 'Batafsil', ru: 'Подробнее', en: 'Details' },
};

export default function WalletSummary({ language, entries, onOpenWallet, onOpenExpenses }: {
  language: string;
  entries: WalletEntry[];
  onOpenWallet: () => void;
  onOpenExpenses: () => void;
}) {
  const lang: Lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const currency = mainCurrency(entries);
  const today = summarize(entries, [], currency, 'today');
  const month = summarize(entries, [], currency, 'month');
  return (
    <View style={styles.shadow}>
      <View style={[styles.card, { backgroundColor: '#075C36' }]}>
        <Pressable onPress={onOpenWallet} accessibilityRole="button" accessibilityLabel={copy.wallet[lang]} style={styles.main}>
        <View style={styles.head}>
          <View style={styles.badge}>
            <MaterialCommunityIcons name="wallet" size={15} color="#FFFFFF" />
            <Text style={styles.badgeText}>{copy.wallet[lang]}</Text>
          </View>
          <View style={styles.more}>
            <Text style={styles.moreText}>{copy.open[lang]}</Text>
            <MaterialCommunityIcons name="chevron-right" size={18} color="#FFFFFF" />
          </View>
        </View>
        <Text style={styles.label}>{copy.today[lang]}</Text>
        <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>{formatMoney(today.earned, currency)}</Text>
        <View style={styles.row}>
          <View style={styles.cell}>
            <Text style={styles.cellLabel}>{copy.month[lang]}</Text>
            <Text style={styles.cellValue} numberOfLines={1}>{formatMoney(month.earned, currency)}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.cell}>
            <Text style={styles.cellLabel}>{copy.owed[lang]}</Text>
            <Text style={[styles.cellValue, month.owed > 0 && styles.owed]} numberOfLines={1}>{formatMoney(month.owed, currency)}</Text>
          </View>
        </View>
        </Pressable>
        <Pressable onPress={onOpenExpenses} style={styles.expense} accessibilityRole="button" accessibilityLabel={copy.expenses[lang]}>
          <MaterialCommunityIcons name="receipt-text-outline" size={16} color="#15211A" />
          <Text style={styles.expenseText}>{copy.expenses[lang]}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { marginBottom: 16, borderRadius: 16, ...Platform.select<object>({
    web: { boxShadow: '0 10px 30px rgba(0,0,0,0.35)' },
    default: { shadowColor: '#15211A', shadowOpacity: 0.35, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  }) },
  card: { borderRadius: 16, overflow: 'hidden' },
  main: { padding: 18, paddingRight: 130 },
  glow: { position: 'absolute', right: -50, top: -50, width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(0,0,0,0.06)' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: -112 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  more: { flexDirection: 'row', alignItems: 'center' },
  moreText: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '700' },
  label: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700', marginTop: 14 },
  value: { color: '#FFFFFF', fontSize: 32, fontWeight: '700', letterSpacing: -0.8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12 },
  cell: { flexShrink: 1 },
  cellLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '700' },
  cellValue: { color: '#FFFFFF', fontSize: 15, fontWeight: '700', marginTop: 1 },
  owed: { color: '#E3EAE5' },
  divider: { width: 1, height: 28, backgroundColor: 'rgba(255,255,255,0.15)' },
  expense: { position: 'absolute', right: 18, bottom: 18, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 999, backgroundColor: '#FFFFFF' },
  expenseText: { color: '#15211A', fontSize: 12, fontWeight: '600' },
});
