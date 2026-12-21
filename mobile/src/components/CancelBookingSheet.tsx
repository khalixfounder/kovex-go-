import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { Pressable, Text, TextInput } from '../i18n';
import { type CancelLang, type CancelReason, CANCEL_REASONS, cancelNeedsNote, cancelReasonLabel } from '../domain/bookingCancel';

export const cancelLang = (language: string): CancelLang =>
  language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';

const copy = {
  cancelTitle: { uz: 'Reysni nega bekor qilyapsiz?', ru: 'Почему вы отменяете рейс?', en: 'Why are you cancelling the trip?' },
  cancelBody: { uz: 'Yuk egasi sababni ko‘radi. Yuk boshqa haydovchilarga yana ochiladi.', ru: 'Грузовладелец увидит причину. Груз снова откроется для других водителей.', en: 'The shipper sees the reason. The load opens to other drivers again.' },
  withdrawTitle: { uz: 'So‘rovni qaytarib olasizmi?', ru: 'Отозвать запрос?', en: 'Withdraw the request?' },
  withdrawBody: { uz: 'Yuk egasi so‘rovingizni endi ko‘rmaydi. Keyin yana so‘rov yuborishingiz mumkin.', ru: 'Грузовладелец больше не увидит запрос. Позже можно отправить снова.', en: 'The shipper will no longer see your request. You can send it again later.' },
  note: { uz: 'Izoh', ru: 'Комментарий', en: 'Comment' },
  noteRequired: { uz: 'Sababni yozing', ru: 'Опишите причину', en: 'Describe the reason' },
  confirmCancel: { uz: 'Reysni bekor qilish', ru: 'Отменить рейс', en: 'Cancel trip' },
  confirmWithdraw: { uz: 'So‘rovni qaytarib olish', ru: 'Отозвать запрос', en: 'Withdraw request' },
  back: { uz: 'Ortga', ru: 'Назад', en: 'Back' },
};

type Props = {
  visible: boolean;
  mode: 'withdraw' | 'cancel';
  language: string;
  /** Route line shown under the title, e.g. "Toshkent → Samarqand". */
  subtitle?: string;
  onConfirm: (input: { reason?: CancelReason; note?: string }) => void;
  onClose: () => void;
};

export default function CancelBookingSheet({ visible, mode, language, subtitle, onConfirm, onClose }: Props) {
  const lang = cancelLang(language);
  const [reason, setReason] = useState<CancelReason | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => {
    if (visible) { setReason(null); setNote(''); }
  }, [visible]);
  const ready = mode === 'withdraw' || (!!reason && (!cancelNeedsNote(reason) || note.trim().length > 0));
  const confirm = () => {
    if (!ready) return;
    onConfirm(mode === 'withdraw' ? {} : { reason: reason ?? undefined, note: note.trim() || undefined });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={() => undefined}>
          <Text style={styles.title}>{mode === 'withdraw' ? copy.withdrawTitle[lang] : copy.cancelTitle[lang]}</Text>
          {!!subtitle && <Text style={styles.body}>{subtitle}</Text>}
          <Text style={styles.body}>{mode === 'withdraw' ? copy.withdrawBody[lang] : copy.cancelBody[lang]}</Text>
          {mode === 'cancel' && (
            <>
              <View style={styles.reasonList}>
                {CANCEL_REASONS.map((item) => {
                  const on = reason === item;
                  return (
                    <Pressable key={item} onPress={() => setReason(item)} style={[styles.reason, on && styles.reasonOn]} accessibilityRole="radio" accessibilityState={{ checked: on }}>
                      <MaterialCommunityIcons name={on ? 'radiobox-marked' : 'radiobox-blank'} size={20} color={on ? '#0B7A48' : '#97A39C'} />
                      <Text style={[styles.reasonText, on && styles.reasonTextOn]}>{cancelReasonLabel(item, lang)}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <TextInput
                value={note}
                onChangeText={setNote}
                placeholder={reason && cancelNeedsNote(reason) ? copy.noteRequired[lang] : copy.note[lang]}
                placeholderTextColor="#97A39C"
                multiline
                maxLength={300}
                style={styles.noteInput}
                accessibilityLabel={copy.note[lang]}
              />
            </>
          )}
          <Pressable onPress={confirm} disabled={!ready} style={[styles.button, !ready && styles.buttonOff]} accessibilityRole="button" accessibilityState={{ disabled: !ready }}>
            <Text style={styles.buttonText}>{mode === 'withdraw' ? copy.confirmWithdraw[lang] : copy.confirmCancel[lang]}</Text>
          </Pressable>
          <Pressable onPress={onClose} style={styles.secondary} accessibilityRole="button">
            <Text style={styles.secondaryText}>{copy.back[lang]}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { alignItems: 'stretch', gap: 10, padding: 24, paddingBottom: 32, borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: '#FFFFFF', width: '100%', maxWidth: 560, alignSelf: 'center' },
  title: { color: '#15211A', fontSize: 20, fontWeight: '700' },
  body: { color: '#5D6A62', fontSize: 14, lineHeight: 20 },
  reasonList: { gap: 8, marginTop: 4 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E3EAE5' },
  reasonOn: { borderColor: '#0B7A48', backgroundColor: '#F1F5F2' },
  reasonText: { color: '#5D6A62', fontSize: 14, fontWeight: '600', flex: 1 },
  reasonTextOn: { color: '#15211A' },
  noteInput: { minHeight: 64, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: '#E3EAE5', color: '#15211A', fontSize: 14, textAlignVertical: 'top' },
  button: { alignItems: 'center', marginTop: 8, paddingVertical: 16, borderRadius: 12, backgroundColor: '#DC2626' },
  buttonOff: { backgroundColor: '#E5C4C4' },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  secondary: { alignItems: 'center', paddingVertical: 12 },
  secondaryText: { color: '#5D6A62', fontSize: 15, fontWeight: '600' },
});
