// Small UI pieces shared by the role screens.
import { type Capacity, formatTonnes } from '../domain/loadCapacity';
import { type Language } from './core';
import { styles } from './styles';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { View } from 'react-native';
import { Pressable, Text } from '../i18n';

export function cityOf(label: string) {
  return label.split(',')[0]?.trim() || label;
}

// Yandex-style "from / to" block: a dot per stop and the full address
// (city, district, neighbourhood), so a card says exactly where the load is.
export function RouteStops({ from, to }: { from?: string; to?: string }) {
  if (!from && !to) return null;
  return (
    <View style={styles.routeStops}>
      {!!from && (
        <View style={styles.routeStopRow}>
          <View style={[styles.routeStopDot, styles.routeStopFrom]} />
          <Text style={styles.routeStopText} numberOfLines={2}>{from}</Text>
        </View>
      )}
      {!!from && !!to && <View style={styles.routeStopLine} />}
      {!!to && (
        <View style={styles.routeStopRow}>
          <View style={[styles.routeStopDot, styles.routeStopTo]} />
          <Text style={styles.routeStopText} numberOfLines={2}>{to}</Text>
        </View>
      )}
    </View>
  );
}

export function CapacityBar({ capacity, language }: { capacity: Capacity; language: Language }) {
  if (!capacity.known) return null;
  const ratio = capacity.total > 0 ? Math.min(1, capacity.taken / capacity.total) : 0;
  const total = formatTonnes(capacity.total);
  const taken = formatTonnes(capacity.taken);
  const left = formatTonnes(capacity.remaining);
  const text = language === 'ru'
    ? `Всего ${total} т · занято ${taken} т · осталось ${left} т`
    : language === 'en'
      ? `Total ${total} t · taken ${taken} t · left ${left} t`
      : `Jami ${total} t · olindi ${taken} t · qoldi ${left} t`;
  return (
    <View style={styles.capacity} accessibilityLabel={text}>
      <View style={styles.capacityTrack}>
        <View style={[styles.capacityFill, { width: `${Math.round(ratio * 100)}%` }, capacity.full && styles.capacityFull]} />
      </View>
      <Text style={styles.capacityText}>{text}</Text>
    </View>
  );
}

export type ChecklistItem = { key: string; done: boolean; label: { uz: string; ru: string; en: string } };

// What is still missing from the profile. There is no document review on a
// server yet, so the card only reports what the user can actually complete.
export function ProfileChecklist({ items, language, onFix }: { items: ChecklistItem[]; language: Language; onFix: () => void }) {
  const lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const done = items.filter((item) => item.done).length;
  const complete = done === items.length;
  const title = complete
    ? { uz: 'Profil to‘liq', ru: 'Профиль заполнен', en: 'Profile complete' }[lang]
    : { uz: `Profilni to‘ldiring · ${done}/${items.length}`, ru: `Заполните профиль · ${done}/${items.length}`, en: `Complete your profile · ${done}/${items.length}` }[lang];
  const subtitle = complete
    ? { uz: 'Telefon tasdiqlangan, ma’lumotlar to‘liq. Yuk egalari sizga ko‘proq ishonadi.', ru: 'Телефон подтверждён, данные заполнены. Грузовладельцы доверяют таким профилям больше.', en: 'Phone verified and details filled in. Partners trust complete profiles more.' }[lang]
    : { uz: 'To‘liq profil ko‘proq ishonch va taklif olib keladi.', ru: 'Полный профиль вызывает больше доверия и получает больше предложений.', en: 'A complete profile earns more trust and more offers.' }[lang];
  return (
    <Pressable
      onPress={complete ? undefined : onFix}
      disabled={complete}
      accessibilityRole={complete ? undefined : 'button'}
      style={[styles.checklistCard, complete && styles.checklistCardDone]}
    >
      <View style={styles.checklistHeader}>
        <View style={[styles.checklistIcon, complete && styles.checklistIconDone]}>
          <MaterialCommunityIcons name={complete ? 'shield-check' : 'account-edit-outline'} size={20} color="#FFFFFF" />
        </View>
        <View style={styles.verificationTextWrap}>
          <Text style={[styles.checklistTitle, complete && styles.checklistTitleDone]}>{title}</Text>
          <Text style={styles.checklistSubtitle}>{subtitle}</Text>
        </View>
        {!complete && <MaterialCommunityIcons name="chevron-right" size={22} color="#B45309" />}
      </View>
      <View style={styles.checklistTrack}>
        <View style={[styles.checklistFill, { width: `${Math.round((done / items.length) * 100)}%` }, complete && styles.checklistFillDone]} />
      </View>
      {!complete && (
        <View style={styles.checklistItems}>
          {items.map((item) => (
            <View key={item.key} style={styles.checklistRow}>
              <MaterialCommunityIcons
                name={item.done ? 'check-circle' : 'checkbox-blank-circle-outline'}
                size={17}
                color={item.done ? '#0B7A48' : '#CCD6CF'}
              />
              <Text style={[styles.checklistItem, item.done && styles.checklistItemDone]}>{item.label[lang]}</Text>
            </View>
          ))}
        </View>
      )}
    </Pressable>
  );
}

export function ProfileRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.profileRow}>
      <Text style={styles.profileLabel}>{label}</Text>
      <Text style={styles.profileValue}>{value || '—'}</Text>
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.primaryButton,
        disabled && styles.primaryButtonDisabled,
        pressed && !disabled && styles.primaryButtonPressed,
      ]}
    >
      <Text style={styles.primaryButtonText}>{label}</Text>
    </Pressable>
  );
}
