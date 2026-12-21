import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Modal, Platform, StyleSheet, View } from 'react-native';
import { Pressable, Text, TextInput } from '../i18n';
import type { PriceCurrency } from '../shared/core';
import {
  type ExpenseLike, type PaymentUndoReason, type WalletEntry, type WalletPeriod,
  PAYMENT_UNDO_REASONS, currenciesIn, dailyEarnings, formatMoney, mainCurrency, summarize, undoNeedsNote,
} from '../domain/wallet';

// Driver wallet: earnings for a period, expenses and net profit, money still
// owed by shippers, a 7-day chart and every finished trip.

type Lang = 'uz' | 'ru' | 'en';
type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

type Props = {
  language: string;
  entries: WalletEntry[];
  expenses: ExpenseLike[];
  /** Taking a paid mark back must carry a reason. */
  onTogglePaid: (id: string, undo?: { reason: PaymentUndoReason; note?: string }) => void;
  onOpenExpenses: () => void;
  onFindLoads: () => void;
};

const copy = {
  wallet: { uz: 'Hamyon', ru: 'Кошелёк', en: 'Wallet' },
  earned: { uz: 'Ishlab topilgan', ru: 'Заработано', en: 'Earned' },
  net: { uz: 'Sof foyda', ru: 'Чистая прибыль', en: 'Net profit' },
  trips: { uz: 'reys', ru: 'рейс.', en: 'trips' },
  periods: {
    today: { uz: 'Bugun', ru: 'Сегодня', en: 'Today' },
    week: { uz: 'Hafta', ru: 'Неделя', en: 'Week' },
    month: { uz: 'Oy', ru: 'Месяц', en: 'Month' },
    all: { uz: 'Hammasi', ru: 'Всё', en: 'All' },
  },
  withdraw: { uz: 'Pul yechish', ru: 'Вывести', en: 'Withdraw' },
  addExpense: { uz: 'Xarajatlar', ru: 'Расходы', en: 'Expenses' },
  income: { uz: 'Daromad', ru: 'Доход', en: 'Income' },
  spent: { uz: 'Xarajat', ru: 'Расход', en: 'Spent' },
  owedTitle: { uz: 'Sizga to‘lanmagan', ru: 'Вам ещё не заплатили', en: 'Still owed to you' },
  owedSub: { uz: 'Pulni olganingizda reysda «Pul oldim» ni bosing', ru: 'Получив деньги, нажмите «Деньги получены» у рейса', en: 'Tap “Got paid” on a trip once the money is in hand' },
  allPaid: { uz: 'Barcha reyslar uchun pul olingan', ru: 'За все рейсы деньги получены', en: 'Every trip is paid' },
  week7: { uz: 'Oxirgi 7 kun', ru: 'Последние 7 дней', en: 'Last 7 days' },
  history: { uz: 'Reyslar tarixi', ru: 'История рейсов', en: 'Trip history' },
  verified: { uz: 'GPS va CMR bilan tasdiqlangan', ru: 'Подтверждено GPS и CMR', en: 'Verified by GPS and CMR' },
  paid: { uz: 'To‘landi', ru: 'Оплачен', en: 'Paid' },
  pending: { uz: 'Kutilmoqda', ru: 'Ожидает', en: 'Pending' },
  gotPaid: { uz: 'Pul oldim', ru: 'Деньги получены', en: 'Got paid' },
  undo: { uz: 'Bekor qilish', ru: 'Отменить', en: 'Undo' },
  emptyTitle: { uz: 'Hali yakunlangan reys yo‘q', ru: 'Завершённых рейсов пока нет', en: 'No finished trips yet' },
  emptySub: { uz: 'Reysni navigatorda «Yukni topshirdim» bilan yakunlang — pul shu yerda ko‘rinadi.', ru: 'Завершите рейс в навигаторе кнопкой «Груз сдан» — деньги появятся здесь.', en: 'Finish a trip in the navigator with “Delivered” and the money shows up here.' },
  find: { uz: 'Yuk topish', ru: 'Найти груз', en: 'Find loads' },
  startTitle: { uz: 'Birinchi reysingizni toping', ru: 'Найдите первый рейс', en: 'Find your first trip' },
  startSub: { uz: 'Reysni yakunlaganingizda daromad, to‘lovlar va haftalik grafik shu yerda paydo bo‘ladi.', ru: 'Когда завершите рейс, здесь появятся доход, оплаты и график за неделю.', en: 'Once you finish a trip, your earnings, payments and weekly chart show up here.' },
  withdrawTitle: { uz: 'Pul yechish', ru: 'Вывод денег', en: 'Withdrawals' },
  withdrawBody: {
    uz: 'Hozircha to‘lov yuk egasi bilan to‘g‘ridan-to‘g‘ri (naqd yoki bank orqali) amalga oshiriladi. Kartaga avtomatik yechish to‘lov tizimi (Payme, Click yoki Uzcard) ulangach ishga tushadi.',
    ru: 'Пока оплата идёт напрямую от грузовладельца (наличными или через банк). Автоматический вывод на карту заработает после подключения платёжной системы (Payme, Click или Uzcard).',
    en: 'For now the shipper pays you directly (cash or bank). Automatic payout to your card starts once a payment provider (Payme, Click or Uzcard) is connected.',
  },
  ok: { uz: 'Tushunarli', ru: 'Понятно', en: 'Got it' },
  undoTitle: { uz: 'To‘lov nega bekor qilinmoqda?', ru: 'Почему отменяется оплата?', en: 'Why is the payment being undone?' },
  undoBody: { uz: 'Sababi reys tarixida saqlanadi.', ru: 'Причина сохранится в истории рейса.', en: 'The reason is kept in the trip history.' },
  undoReasons: {
    refunded: { uz: 'Pul yuk egasiga qaytarildi', ru: 'Деньги возвращены грузовладельцу', en: 'Money refunded to the shipper' },
    'not-received': { uz: 'Pul kelmadi / to‘lov o‘tmadi', ru: 'Деньги не пришли / платёж не прошёл', en: 'Money never arrived / payment failed' },
    partial: { uz: 'Faqat qisman to‘landi', ru: 'Оплачено только частично', en: 'Only partly paid' },
    mistake: { uz: 'Xato bosilgan edi', ru: 'Отмечено по ошибке', en: 'Marked by mistake' },
    other: { uz: 'Boshqa sabab', ru: 'Другая причина', en: 'Other reason' },
  } as Record<PaymentUndoReason, Record<Lang, string>>,
  undoNote: { uz: 'Izoh (masalan: qancha qaytarildi, kimga)', ru: 'Комментарий (например: сколько вернули, кому)', en: 'Comment (e.g. how much was refunded, to whom)' },
  undoNoteRequired: { uz: 'Sababni yozing', ru: 'Опишите причину', en: 'Describe the reason' },
  undoConfirm: { uz: 'To‘lovni bekor qilish', ru: 'Отменить оплату', en: 'Undo payment' },
  undoCancel: { uz: 'Ortga', ru: 'Назад', en: 'Back' },
  undoneLabel: { uz: 'To‘lov bekor qilingan', ru: 'Оплата отменена', en: 'Payment undone' },
  days: { uz: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'], ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] },
};

function shortDate(iso: string, lang: Lang) {
  const d = new Date(iso);
  const months = {
    uz: ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'],
    ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  }[lang];
  return `${d.getDate()} ${months[d.getMonth()]}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function DriverWallet({ language, entries, expenses, onTogglePaid, onOpenExpenses, onFindLoads }: Props) {
  const lang: Lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const [period, setPeriod] = useState<WalletPeriod>('month');
  const currencies = useMemo(() => currenciesIn(entries), [entries]);
  const [picked, setPicked] = useState<PriceCurrency | null>(null);
  const currency = picked && currencies.includes(picked) ? picked : mainCurrency(entries);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [undoFor, setUndoFor] = useState<WalletEntry | null>(null);
  const [undoReason, setUndoReason] = useState<PaymentUndoReason | null>(null);
  const [undoNote, setUndoNote] = useState('');
  const openUndo = (entry: WalletEntry) => { setUndoFor(entry); setUndoReason(null); setUndoNote(''); };
  const closeUndo = () => setUndoFor(null);
  const undoReady = !!undoReason && (!undoNeedsNote(undoReason) || undoNote.trim().length > 0);
  const confirmUndo = () => {
    if (!undoFor || !undoReason || !undoReady) return;
    onTogglePaid(undoFor.id, { reason: undoReason, note: undoNote.trim() || undefined });
    closeUndo();
  };
  const [barIndex, setBarIndex] = useState<number | null>(null);

  const totals = useMemo(() => summarize(entries, expenses, currency, period), [entries, expenses, currency, period]);
  const days = useMemo(() => dailyEarnings(entries, currency, 7), [entries, currency]);
  const maxDay = Math.max(1, ...days.map((d) => d.amount));
  const sorted = useMemo(() => [...entries].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt)), [entries]);
  const shownBar = barIndex ?? 6;

  return (
    <View style={styles.wrap}>
      <View style={[styles.hero, { backgroundColor: '#075C36' }]}>
        <View style={styles.heroTop}>
          <View style={styles.heroBadge}>
            <MaterialCommunityIcons name="wallet" size={16} color="#FFFFFF" />
            <Text style={styles.heroBadgeText}>{copy.wallet[lang]}</Text>
          </View>
          {currencies.length > 1 && (
            <View style={styles.currencyRow}>
              {currencies.map((c) => (
                <Pressable key={c} onPress={() => setPicked(c)} style={[styles.currencyChip, c === currency && styles.currencyChipOn]} accessibilityRole="button" accessibilityState={{ selected: c === currency }}>
                  <Text style={[styles.currencyText, c === currency && styles.currencyTextOn]}>{c}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <Text style={styles.heroLabel}>{copy.earned[lang]} · {copy.periods[period][lang].toLowerCase()}</Text>
        <Text style={styles.heroValue} numberOfLines={1} adjustsFontSizeToFit>{formatMoney(totals.earned, currency)}</Text>
        <View style={styles.heroMeta}>
          <Text style={styles.heroMetaText}>{copy.net[lang]}: <Text style={[styles.heroMetaStrong, totals.net < 0 && styles.negative]}>{formatMoney(totals.net, currency)}</Text></Text>
          <View style={styles.heroDot} />
          <Text style={styles.heroMetaText}>{totals.trips} {copy.trips[lang]}</Text>
        </View>

        <View style={styles.periods}>
          {(['today', 'week', 'month', 'all'] as WalletPeriod[]).map((p) => (
            <Pressable key={p} onPress={() => setPeriod(p)} style={[styles.period, p === period && styles.periodOn]} accessibilityRole="button" accessibilityState={{ selected: p === period }}>
              <Text style={[styles.periodText, p === period && styles.periodTextOn]}>{copy.periods[p][lang]}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.actions}>
        <Action icon="bank-transfer-out" label={copy.withdraw[lang]} onPress={() => setWithdrawOpen(true)} primary />
        <Action icon="receipt-text-outline" label={copy.addExpense[lang]} onPress={onOpenExpenses} />
        <Action icon="magnify" label={copy.find[lang]} onPress={onFindLoads} />
      </View>

      {entries.length === 0 ? (
        <View style={styles.start}>
          <View style={styles.emptyIcon}><MaterialCommunityIcons name="truck-fast-outline" size={30} color="#0B7A48" /></View>
          <Text style={styles.emptyTitle}>{copy.startTitle[lang]}</Text>
          <Text style={styles.emptySub}>{copy.startSub[lang]}</Text>
          <Pressable onPress={onFindLoads} style={styles.startButton} accessibilityRole="button">
            <MaterialCommunityIcons name="magnify" size={20} color="#FFFFFF" />
            <Text style={styles.startButtonText}>{copy.find[lang]}</Text>
          </Pressable>
        </View>
      ) : (
      <>
      <View style={styles.statRow}>
        <Stat icon="arrow-down-circle" tint="#0B7A48" bg="#F1F5F2" label={copy.income[lang]} value={formatMoney(totals.earned, currency)} />
        <Stat icon="arrow-up-circle" tint="#DC2626" bg="#F1F5F2" label={copy.spent[lang]} value={formatMoney(totals.spent, currency)} />
      </View>

      <View style={[styles.owed, totals.owed > 0 ? styles.owedOpen : styles.owedClear]}>
        <View style={[styles.owedIcon, { backgroundColor: totals.owed > 0 ? '#F1F5F2' : '#F1F5F2' }]}>
          <MaterialCommunityIcons name={totals.owed > 0 ? 'clock-alert-outline' : 'check-decagram'} size={22} color={totals.owed > 0 ? '#B45309' : '#0B7A48'} />
        </View>
        <View style={styles.flex}>
          {totals.owed > 0 ? (
            <>
              <Text style={styles.owedLabel}>{copy.owedTitle[lang]}</Text>
              <Text style={styles.owedValue}>{formatMoney(totals.owed, currency)}</Text>
              <Text style={styles.owedSub}>{copy.owedSub[lang]}</Text>
            </>
          ) : (
            <Text style={styles.owedDone}>{entries.length ? copy.allPaid[lang] : copy.owedSub[lang]}</Text>
          )}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle}>{copy.week7[lang]}</Text>
          <Text style={styles.cardValue}>{formatMoney(days[shownBar].amount, currency)}</Text>
        </View>
        <View style={styles.chart} accessibilityLabel={days.map((d, i) => `${copy.days[lang][(d.date.getDay() + 6) % 7]} ${formatMoney(d.amount, currency)}${i === 6 ? '' : ','}`).join(' ')}>
          {days.map((d, i) => {
            const active = i === shownBar;
            const h = d.amount > 0 ? Math.max(6, Math.round((d.amount / maxDay) * 96)) : 3;
            return (
              <Pressable key={d.date.toISOString()} onPress={() => setBarIndex(i)} style={styles.barSlot} accessibilityRole="button" accessibilityLabel={`${copy.days[lang][(d.date.getDay() + 6) % 7]}: ${formatMoney(d.amount, currency)}`}>
                <View style={styles.barTrack}>
                  <View style={[styles.bar, { height: h }, active ? styles.barOn : d.amount > 0 ? styles.barOff : styles.barEmpty]} />
                </View>
                <Text style={[styles.barLabel, active && styles.barLabelOn]}>{copy.days[lang][(d.date.getDay() + 6) % 7]}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Text style={styles.section}>{copy.history[lang]}</Text>
      {sorted.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}><MaterialCommunityIcons name="truck-check-outline" size={30} color="#0B7A48" /></View>
          <Text style={styles.emptyTitle}>{copy.emptyTitle[lang]}</Text>
          <Text style={styles.emptySub}>{copy.emptySub[lang]}</Text>
        </View>
      ) : sorted.map((e) => (
        <View key={e.id} style={styles.row}>
          <View style={[styles.rowIcon, { backgroundColor: e.paid ? '#F1F5F2' : '#F1F5F2' }]}>
            <MaterialCommunityIcons name={e.paid ? 'cash-check' : 'truck-delivery'} size={20} color={e.paid ? '#0B7A48' : '#B45309'} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.rowRoute} numberOfLines={1}>{e.route}</Text>
            <Text style={styles.rowSub} numberOfLines={1}>{shortDate(e.completedAt, lang)}{e.cargo ? ` · ${e.cargo}` : ''}</Text>
            {e.verified && (
              <View style={styles.verified}>
                <MaterialCommunityIcons name="shield-check" size={13} color="#0B7A48" />
                <Text style={styles.verifiedText}>{copy.verified[lang]}</Text>
              </View>
            )}
            {lastUndo(e) && (
              <View style={styles.undoneRow}>
                <MaterialCommunityIcons name="cash-refund" size={13} color="#B45309" />
                <Text style={styles.undoneText} numberOfLines={2}>
                  {copy.undoneLabel[lang]}: {copy.undoReasons[lastUndo(e)!.reason][lang]}{lastUndo(e)!.note ? ` — ${lastUndo(e)!.note}` : ''} · {shortDate(lastUndo(e)!.at, lang)}
                </Text>
              </View>
            )}
            <Pressable onPress={() => (e.paid ? openUndo(e) : onTogglePaid(e.id))} style={[styles.paidButton, e.paid && styles.paidButtonDone]} accessibilityRole="button">
              <MaterialCommunityIcons name={e.paid ? 'undo-variant' : 'check'} size={14} color={e.paid ? '#5D6A62' : '#FFFFFF'} />
              <Text style={[styles.paidButtonText, e.paid && styles.paidButtonTextDone]}>{e.paid ? copy.undo[lang] : copy.gotPaid[lang]}</Text>
            </Pressable>
          </View>
          <View style={styles.rowRight}>
            <Text style={styles.rowAmount}>+{formatMoney(e.amount, e.currency)}</Text>
            <Text style={[styles.rowStatus, { color: e.paid ? '#0B7A48' : '#B45309' }]}>{e.paid ? copy.paid[lang] : copy.pending[lang]}</Text>
          </View>
        </View>
      ))}
      </>
      )}

      <Modal visible={!!undoFor} transparent animationType="fade" onRequestClose={closeUndo}>
        <Pressable style={styles.backdrop} onPress={closeUndo}>
          <Pressable style={[styles.sheet, styles.undoSheet]} onPress={() => undefined}>
            <Text style={styles.sheetTitle}>{copy.undoTitle[lang]}</Text>
            {undoFor && <Text style={[styles.sheetBody, styles.left]}>{undoFor.route} · {formatMoney(undoFor.amount, undoFor.currency)}</Text>}
            <Text style={[styles.sheetBody, styles.left]}>{copy.undoBody[lang]}</Text>
            <View style={styles.reasonList}>
              {PAYMENT_UNDO_REASONS.map((reason) => {
                const on = undoReason === reason;
                return (
                  <Pressable key={reason} onPress={() => setUndoReason(reason)} style={[styles.reason, on && styles.reasonOn]} accessibilityRole="radio" accessibilityState={{ checked: on }}>
                    <MaterialCommunityIcons name={on ? 'radiobox-marked' : 'radiobox-blank'} size={20} color={on ? '#0B7A48' : '#97A39C'} />
                    <Text style={[styles.reasonText, on && styles.reasonTextOn]}>{copy.undoReasons[reason][lang]}</Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={undoNote}
              onChangeText={setUndoNote}
              placeholder={undoReason && undoNeedsNote(undoReason) ? copy.undoNoteRequired[lang] : copy.undoNote[lang]}
              placeholderTextColor="#97A39C"
              multiline
              maxLength={300}
              style={styles.noteInput}
              accessibilityLabel={copy.undoNote[lang]}
            />
            <Pressable onPress={confirmUndo} disabled={!undoReady} style={[styles.sheetButton, !undoReady && styles.sheetButtonOff]} accessibilityRole="button" accessibilityState={{ disabled: !undoReady }}>
              <Text style={styles.sheetButtonText}>{copy.undoConfirm[lang]}</Text>
            </Pressable>
            <Pressable onPress={closeUndo} style={styles.sheetSecondary} accessibilityRole="button">
              <Text style={styles.sheetSecondaryText}>{copy.undoCancel[lang]}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={withdrawOpen} transparent animationType="fade" onRequestClose={() => setWithdrawOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setWithdrawOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => undefined}>
            <View style={styles.sheetIcon}><MaterialCommunityIcons name="credit-card-fast-outline" size={30} color="#0B7A48" /></View>
            <Text style={styles.sheetTitle}>{copy.withdrawTitle[lang]}</Text>
            <Text style={styles.sheetBody}>{copy.withdrawBody[lang]}</Text>
            <Pressable onPress={() => setWithdrawOpen(false)} style={styles.sheetButton} accessibilityRole="button">
              <Text style={styles.sheetButtonText}>{copy.ok[lang]}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function lastUndo(entry: WalletEntry) {
  return entry.paymentUndos?.[entry.paymentUndos.length - 1];
}

function Action({ icon, label, onPress, primary }: { icon: IconName; label: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable onPress={onPress} style={styles.action} accessibilityRole="button" accessibilityLabel={label}>
      <View style={[styles.actionIcon, primary && styles.actionIconPrimary]}>
        <MaterialCommunityIcons name={icon} size={24} color={primary ? '#FFFFFF' : '#15211A'} />
      </View>
      <Text style={styles.actionText} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

function Stat({ icon, tint, bg, label, value }: { icon: IconName; tint: string; bg: string; label: string; value: string }) {
  return (
    <View style={[styles.stat, { backgroundColor: bg }]}>
      <MaterialCommunityIcons name={icon} size={20} color={tint} />
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );
}

const shadow = (opacity: number, radius: number, y: number, color = '0, 0, 0') => Platform.select<object>({
  web: { boxShadow: `0 ${y}px ${radius * 2}px rgba(${color}, ${opacity})` },
  default: { shadowColor: `rgb(${color})`, shadowOpacity: opacity, shadowRadius: radius, shadowOffset: { width: 0, height: y }, elevation: Math.round(radius / 2) },
});

const styles = StyleSheet.create({
  wrap: { gap: 14, paddingBottom: 24 },
  flex: { flex: 1, minWidth: 0 },
  hero: { borderRadius: 16, padding: 20, overflow: 'hidden', ...shadow(0.28, 18, 10, '7, 92, 54') },
  heroGlow: { position: 'absolute', right: -60, top: -60, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(0,0,0,0.06)' },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  heroBadgeText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  currencyRow: { flexDirection: 'row', gap: 4, padding: 3, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  currencyChip: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  currencyChipOn: { backgroundColor: '#FFFFFF' },
  currencyText: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '600' },
  currencyTextOn: { color: '#15211A' },
  heroLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '700', marginTop: 18 },
  heroValue: { color: '#FFFFFF', fontSize: 40, fontWeight: '700', letterSpacing: -1, marginTop: 2 },
  heroMeta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  heroMetaText: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '600' },
  heroMetaStrong: { color: '#E3EAE5', fontWeight: '700' },
  negative: { color: '#DC2626' },
  heroDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.4)' },
  periods: { flexDirection: 'row', gap: 4, marginTop: 18, padding: 4, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.08)' },
  period: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 12 },
  periodOn: { backgroundColor: '#FFFFFF' },
  periodText: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '600' },
  periodTextOn: { color: '#15211A' },

  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', ...shadow(0.05, 8, 3) },
  actionIcon: { width: 46, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F2' },
  actionIconPrimary: { backgroundColor: '#0B7A48' },
  actionText: { color: '#15211A', fontSize: 12, fontWeight: '600' },

  statRow: { flexDirection: 'row', gap: 10 },
  stat: { flex: 1, gap: 4, padding: 14, borderRadius: 12 },
  statLabel: { color: '#5D6A62', fontSize: 12, fontWeight: '700', marginTop: 4 },
  statValue: { color: '#15211A', fontSize: 19, fontWeight: '700' },

  owed: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1 },
  owedOpen: { backgroundColor: '#F1F5F2', borderColor: '#E3EAE5' },
  owedClear: { backgroundColor: '#F1F5F2', borderColor: '#E3EAE5' },
  owedIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  owedLabel: { color: '#B45309', fontSize: 12, fontWeight: '600' },
  owedValue: { color: '#15211A', fontSize: 20, fontWeight: '700', marginTop: 1 },
  owedSub: { color: '#B45309', fontSize: 11, fontWeight: '600', marginTop: 2 },
  owedDone: { color: '#5D6A62', fontSize: 13, fontWeight: '600' },

  card: { padding: 16, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', ...shadow(0.05, 8, 3) },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  cardTitle: { color: '#15211A', fontSize: 15, fontWeight: '700' },
  cardValue: { color: '#15211A', fontSize: 15, fontWeight: '700' },
  start: { alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E3EAE5', paddingVertical: 28, paddingHorizontal: 22, marginTop: 4 },
  startButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#0B7A48', borderRadius: 14, minHeight: 50, paddingHorizontal: 26, marginTop: 18 },
  startButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  chart: { flexDirection: 'row', gap: 2, marginTop: 14, borderBottomWidth: 1, borderBottomColor: '#E3EAE5' },
  barSlot: { flex: 1, alignItems: 'center' },
  barTrack: { height: 100, width: '100%', justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '62%', maxWidth: 26, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barOn: { backgroundColor: '#0B7A48' },
  barOff: { backgroundColor: '#E3EAE5' },
  barEmpty: { backgroundColor: '#E3EAE5' },
  barLabel: { color: '#5D6A62', fontSize: 11, fontWeight: '700', marginTop: 6, marginBottom: 2 },
  barLabelOn: { color: '#15211A', fontWeight: '700' },

  section: { color: '#15211A', fontSize: 17, fontWeight: '700', marginTop: 4 },
  empty: { alignItems: 'center', gap: 6, padding: 22, borderRadius: 16, backgroundColor: '#F1F5F2', borderWidth: 1, borderColor: '#E3EAE5' },
  emptyIcon: { width: 60, height: 60, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F2', marginBottom: 4 },
  emptyTitle: { color: '#15211A', fontSize: 15, fontWeight: '700' },
  emptySub: { color: '#5D6A62', fontSize: 13, textAlign: 'center', lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5' },
  rowIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowRoute: { color: '#15211A', fontSize: 14, fontWeight: '600' },
  rowSub: { color: '#5D6A62', fontSize: 12, marginTop: 2 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  verifiedText: { color: '#0B7A48', fontSize: 11, fontWeight: '600' },
  rowRight: { alignItems: 'flex-end', gap: 4 },
  rowAmount: { color: '#0B7A48', fontSize: 15, fontWeight: '700' },
  rowStatus: { fontSize: 11, fontWeight: '600' },
  paidButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#0B7A48' },
  paidButtonDone: { backgroundColor: '#F1F5F2' },
  paidButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  paidButtonTextDone: { color: '#5D6A62' },

  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { alignItems: 'center', gap: 10, padding: 24, paddingBottom: 32, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: '#FFFFFF', width: '100%', maxWidth: 560, alignSelf: 'center' },
  sheetIcon: { width: 64, height: 64, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F2' },
  sheetTitle: { color: '#15211A', fontSize: 20, fontWeight: '700' },
  sheetBody: { color: '#5D6A62', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  sheetButton: { alignSelf: 'stretch', alignItems: 'center', marginTop: 8, paddingVertical: 16, borderRadius: 12, backgroundColor: '#0B7A48' },
  sheetButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  sheetButtonOff: { backgroundColor: '#CCD6CF' },
  sheetSecondary: { alignSelf: 'stretch', alignItems: 'center', paddingVertical: 12 },
  sheetSecondaryText: { color: '#5D6A62', fontSize: 15, fontWeight: '600' },
  undoSheet: { alignItems: 'stretch' },
  left: { textAlign: 'left' },
  reasonList: { gap: 8, marginTop: 4 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E3EAE5' },
  reasonOn: { borderColor: '#0B7A48', backgroundColor: '#F1F5F2' },
  reasonText: { color: '#5D6A62', fontSize: 14, fontWeight: '600', flex: 1 },
  reasonTextOn: { color: '#15211A' },
  noteInput: { minHeight: 64, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E3EAE5', color: '#15211A', fontSize: 14, textAlignVertical: 'top' },
  undoneRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4, marginTop: 4 },
  undoneText: { color: '#B45309', fontSize: 11, fontWeight: '600', flex: 1 },
});
