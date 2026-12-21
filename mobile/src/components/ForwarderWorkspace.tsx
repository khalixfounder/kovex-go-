import { MaterialCommunityIcons } from '@expo/vector-icons';
import { RouteTitle } from '../shared/ui';
import { StyleSheet, View } from 'react-native';
import { Pressable, Text } from '../i18n';
import { formatPriceText } from '../utils/numberFormatting';

export type ForwarderLoad = {
  id: string;
  from: string;
  to: string;
  cargo: string;
  price: string;
};

type Lang = 'uz-Latn' | 'uz-Cyrl' | 'ru' | 'tj' | 'en';

const COPY: Record<Lang, Record<'title' | 'subtitle' | 'open' | 'watch' | 'note' | 'listTitle' | 'listSubtitle' | 'empty' | 'added' | 'add', string>> = {
  'uz-Latn': { title: 'Broker ish stoli', subtitle: 'Yuklarni saralab, mijoz va tashuvchi bilan ishlash uchun alohida ro‘yxat.', open: 'Yuklarni ko‘rish', watch: 'Kuzatuv ro‘yxatidagi yuklar', note: 'Ro‘yxat shu qurilmada saqlanadi. Mijozga yuborish va chat uchun server ulanishi kerak.', listTitle: 'Broker uchun yuklar', listSubtitle: 'Kerakli yuklarni broker ro‘yxatiga qo‘shing.', empty: 'Hozircha mos yuk topilmadi', added: 'Ro‘yxatga qo‘shildi', add: 'Broker ro‘yxatiga qo‘shish' },
  'uz-Cyrl': { title: 'Брокер иш столи', subtitle: 'Юкларни саралаб, мижоз ва ташувчи билан ишлаш учун алоҳида рўйхат.', open: 'Юкларни кўриш', watch: 'Кузатув рўйхатидаги юклар', note: 'Рўйхат шу қурилмада сақланади. Мижозга юбориш ва чат учун сервер уланиши керак.', listTitle: 'Брокер учун юклар', listSubtitle: 'Керакли юкларни брокер рўйхатига қўшинг.', empty: 'Ҳозирча мос юк топилмади', added: 'Рўйхатга қўшилди', add: 'Брокер рўйхатига қўшиш' },
  ru: { title: 'Рабочий стол брокера', subtitle: 'Отдельный список, чтобы отбирать грузы и работать с клиентом и перевозчиком.', open: 'Смотреть грузы', watch: 'Грузов в списке наблюдения', note: 'Список хранится на этом устройстве. Для отправки клиенту и чата нужно подключение к серверу.', listTitle: 'Грузы для брокера', listSubtitle: 'Добавьте нужные грузы в список брокера.', empty: 'Подходящих грузов пока нет', added: 'Добавлено в список', add: 'Добавить в список брокера' },
  tj: { title: 'Мизи кории брокер', subtitle: 'Рӯйхати алоҳида барои интихоби борҳо ва кор бо муштарӣ ва интиқолдиҳанда.', open: 'Дидани борҳо', watch: 'Борҳо дар рӯйхати назорат', note: 'Рӯйхат дар ҳамин дастгоҳ нигоҳ дошта мешавад. Барои фиристодан ба муштарӣ ва чат пайваст ба сервер лозим аст.', listTitle: 'Борҳо барои брокер', listSubtitle: 'Борҳои лозимиро ба рӯйхати брокер илова кунед.', empty: 'Ҳоло бори мувофиқ ёфт нашуд', added: 'Ба рӯйхат илова шуд', add: 'Ба рӯйхати брокер илова кардан' },
  en: { title: 'Broker workspace', subtitle: 'A separate list for shortlisting loads and working with clients and carriers.', open: 'View loads', watch: 'Loads on your watchlist', note: 'The list is stored on this device. Sending to clients and chat need a server connection.', listTitle: 'Loads for brokers', listSubtitle: 'Add the loads you need to your broker list.', empty: 'No matching loads yet', added: 'Added to list', add: 'Add to broker list' },
};

type Props = {
  language?: Lang;
  mode: 'dashboard' | 'loads';
  loads: ForwarderLoad[];
  savedLoadIds: string[];
  onOpenLoads: () => void;
  onSaveLoad: (load: ForwarderLoad) => void;
};

export default function ForwarderWorkspace({ language = 'uz-Latn', mode, loads, savedLoadIds, onOpenLoads, onSaveLoad }: Props) {
  const t = COPY[language] ?? COPY['uz-Latn'];
  if (mode === 'dashboard') {
    return (
      <View style={styles.container}>
        <View style={styles.hero}>
          <View style={styles.icon}><MaterialCommunityIcons name="swap-horizontal" size={27} color="#15211A" /></View>
          <Text style={styles.title}>{t.title}</Text>
          <Text style={styles.subtitle}>{t.subtitle}</Text>
          <Pressable onPress={onOpenLoads} style={styles.action}>
            <Text style={styles.actionText}>{t.open}</Text>
            <MaterialCommunityIcons name="arrow-right" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
        <View style={styles.summary}>
          <Text style={styles.summaryNumber}>{savedLoadIds.length}</Text>
          <Text style={styles.summaryLabel}>{t.watch}</Text>
        </View>
        <Text style={styles.note}>{t.note}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{t.listTitle}</Text>
      <Text style={styles.subtitle}>{t.listSubtitle}</Text>
      {loads.length === 0 ? (
        <View style={styles.empty}>
          <MaterialCommunityIcons name="magnify" size={28} color="#97A39C" />
          <Text style={styles.emptyText}>{t.empty}</Text>
        </View>
      ) : loads.map((load) => {
        const saved = savedLoadIds.includes(load.id);
        return (
          <View key={load.id} style={styles.loadCard}>
            <Text style={styles.route}><RouteTitle from={load.from} to={load.to} /></Text>
            <Text style={styles.cargo}>{load.cargo}</Text>
            <Text style={styles.price}>{formatPriceText(load.price)}</Text>
            <Pressable
              disabled={saved}
              onPress={() => onSaveLoad(load)}
              style={[styles.action, saved && styles.savedAction]}
            >
              <Text style={styles.actionText}>{saved ? t.added : t.add}</Text>
              <MaterialCommunityIcons name={saved ? 'check' : 'plus'} size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingBottom: 16 },
  hero: { alignItems: 'flex-start', backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E3EAE5', padding: 20, gap: 11, shadowColor: '#15211A', shadowOpacity: 0.06, shadowRadius: 18, shadowOffset: { width: 0, height: 7 }, elevation: 2 },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#E3EAE5' },
  title: { color: '#15211A', fontSize: 20, fontWeight: '600' },
  subtitle: { color: '#5D6A62', fontSize: 13, lineHeight: 19 },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: '#0B7A48', marginTop: 4 },
  actionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  summary: { backgroundColor: '#F1F5F2', borderWidth: 1, borderColor: '#E3EAE5', borderRadius: 12, padding: 18 },
  summaryNumber: { color: '#15211A', fontSize: 24, fontWeight: '700' },
  summaryLabel: { color: '#5D6A62', fontSize: 13, marginTop: 3 },
  note: { color: '#5D6A62', fontSize: 12, lineHeight: 18 },
  loadCard: { gap: 8, backgroundColor: '#FFFFFF', borderRadius: 12, borderWidth: 1, borderColor: '#E3EAE5', padding: 17, shadowColor: '#15211A', shadowOpacity: 0.05, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  route: { color: '#15211A', fontSize: 16, fontWeight: '600' },
  cargo: { color: '#5D6A62', fontSize: 13 },
  price: { color: '#15211A', fontSize: 15, fontWeight: '600' },
  savedAction: { backgroundColor: '#0B7A48' },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 24, backgroundColor: '#F1F5F2', borderRadius: 12 },
  emptyText: { color: '#5D6A62', fontSize: 13, fontWeight: '600' },
});
