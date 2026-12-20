import type { MaterialCommunityIcons } from '@expo/vector-icons';
import type { KoveXRole } from '../../domain/roleProfiles';

// Bottom tabs per role. Each role sees only its own sections.

export type RoleTab = 'home' | 'loads' | 'wallet' | 'fleet' | 'chat' | 'profile';
type Lang = 'uz' | 'ru' | 'en';
type IconName = keyof typeof MaterialCommunityIcons.glyphMap;
type TabDef = { tab: RoleTab; icon: IconName; activeIcon?: IconName; label: Record<Lang, string> };

const chat: TabDef = { tab: 'chat', icon: 'robot-outline', activeIcon: 'robot', label: { uz: 'Chat', ru: 'Чат', en: 'Chat' } };
const profile: TabDef = { tab: 'profile', icon: 'account-circle-outline', activeIcon: 'account-circle', label: { uz: 'Profil', ru: 'Профиль', en: 'Profile' } };

const TABS: Record<KoveXRole, TabDef[]> = {
  // Shipper: posts loads and picks a carrier from the offers.
  shipper: [
    { tab: 'home', icon: 'home-outline', activeIcon: 'home', label: { uz: 'Asosiy', ru: 'Главная', en: 'Home' } },
    { tab: 'loads', icon: 'package-variant-closed', activeIcon: 'package-variant', label: { uz: 'Yuklarim', ru: 'Мои грузы', en: 'My loads' } },
    chat,
    profile,
  ],
  // Driver: works on their own: goes online, takes orders, drives with the navigator.
  driver: [
    { tab: 'home', icon: 'steering', label: { uz: 'Reyslar', ru: 'Рейсы', en: 'Trips' } },
    { tab: 'loads', icon: 'package-variant-closed', activeIcon: 'package-variant', label: { uz: 'Yuklar', ru: 'Грузы', en: 'Loads' } },
    { tab: 'wallet', icon: 'wallet-outline', activeIcon: 'wallet', label: { uz: 'Hamyon', ru: 'Кошелёк', en: 'Wallet' } },
    chat,
    profile,
  ],
  // Carrier company: takes loads for the company and hands them to its drivers.
  carrier: [
    { tab: 'home', icon: 'office-building-outline', activeIcon: 'office-building', label: { uz: 'Kompaniya', ru: 'Компания', en: 'Company' } },
    { tab: 'loads', icon: 'package-variant-closed', activeIcon: 'package-variant', label: { uz: 'Yuklar', ru: 'Грузы', en: 'Loads' } },
    { tab: 'fleet', icon: 'account-group-outline', activeIcon: 'account-group', label: { uz: 'Haydovchilar', ru: 'Водители', en: 'Drivers' } },
    chat,
    profile,
  ],
  // Forwarder / broker: links shippers with carrier companies or takes a load straight to a driver.
  forwarder: [
    { tab: 'home', icon: 'swap-horizontal', activeIcon: 'swap-horizontal-bold', label: { uz: 'Broker', ru: 'Брокер', en: 'Broker' } },
    { tab: 'loads', icon: 'magnify', label: { uz: 'Moslash', ru: 'Подбор', en: 'Matching' } },
    { tab: 'fleet', icon: 'handshake-outline', activeIcon: 'handshake', label: { uz: 'Bozor', ru: 'Биржа', en: 'Market' } },
    chat,
    profile,
  ],
};

export function tabsFor(role: KoveXRole | null, language: string) {
  const lang: Lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  return TABS[role ?? 'driver'].map((item) => ({ tab: item.tab, icon: item.icon, activeIcon: item.activeIcon ?? item.icon, label: item.label[lang] }));
}
