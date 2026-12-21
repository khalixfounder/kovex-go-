// Frame shared by every role: header, back bar, the role's own screens,
import { baseLanguage } from '../i18n/languages';
// chat, profile and the bottom tabs. Each role's screens live in src/roles/<role>/.
import AssistantChat from '../assistant/AssistantChat';
import { styles } from '../shared/styles';
import { CarrierFleet } from './carrier/CarrierFleet';
import { CarrierHome } from './carrier/CarrierHome';
import { DriverExpenses } from './driver/DriverExpenses';
import { DriverHome } from './driver/DriverHome';
import { DriverOverlays } from './driver/DriverOverlays';
import { DriverWalletTab } from './driver/DriverWalletTab';
import { ForwarderHome } from './forwarder/ForwarderHome';
import { ForwarderLoads } from './forwarder/ForwarderLoads';
import { AppTopBar } from './shared/AppTopBar';
import { SideMenu } from './shared/SideMenu';
import { HomeContext } from './shared/HomeContext';
import { tabsFor } from './shared/tabs';
import { LoadMarket } from './shared/LoadMarket';
import { ProfileScreen } from './shared/ProfileScreen';
import { type RoleHomeProps, useRoleHome } from './shared/useRoleHome';
import { CreateLoad } from './shipper/CreateLoad';
import { ShipperHome } from './shipper/ShipperHome';
import { ShipperLoads } from './shipper/ShipperLoads';
import { useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';

export function RoleHome(props: RoleHomeProps) {
  const home = useRoleHome(props);
  const {
    role,
    language,
    fullName,
    phone,
    profilePhoto,
    activeTab,
    onTabChange,
    screen,
    setScreen,
    setProfileSection,
    roleName,
    canGoBack,
    goBack,
    selectedLoad,
    selectedBooking,
  } = home;
  const { width } = useWindowDimensions();
  const [menuOpen, setMenuOpen] = useState(false);
  const wide = width >= 700;
  const copyLanguage = baseLanguage(language);
  const lang = copyLanguage === 'ru' ? 'ru' : copyLanguage === 'en' ? 'en' : 'uz';
  const tabs = tabsFor(role, language);
  const tabLabel = tabs.find((item) => item.tab === activeTab)?.label ?? '';
  const firstName = (fullName || '').trim().split(/\s+/)[0];
  const pageTitle = screen === 'create'
    ? { uz: 'Yangi yuk', ru: 'Новый груз', en: 'New load' }[lang]
    : screen === 'expenses'
      ? { uz: 'Xarajatlar', ru: 'Расходы', en: 'Expenses' }[lang]
      : selectedLoad
        ? { uz: 'Yuk tafsilotlari', ru: 'Детали груза', en: 'Load details' }[lang]
        : selectedBooking
          ? { uz: 'Reys tafsilotlari', ru: 'Детали рейса', en: 'Trip details' }[lang]
          : activeTab === 'home'
            ? (firstName ? `${{ uz: 'Salom', ru: 'Привет', en: 'Hi' }[lang]}, ${firstName}` : roleName)
            : tabLabel;
  return (
    <HomeContext.Provider value={home}>
    <View style={[styles.homeWrap, wide && styles.homeWrapWide]}>
    <View style={[styles.appColumn, wide && styles.appColumnWide]}>
      <AppTopBar
        title={pageTitle}
        subtitle={roleName}
        canGoBack={canGoBack}
        backLabel={lang === 'ru' ? 'Назад' : lang === 'en' ? 'Back' : 'Orqaga'}
        onBack={goBack}
        onOpenMenu={() => setMenuOpen(true)}
        initial={(fullName || roleName).charAt(0).toUpperCase()}
        photo={profilePhoto}
        onOpenProfile={() => { setProfileSection('overview'); onTabChange('profile'); }}
      />
      <ScrollView
        key={`${activeTab}-${screen}`}
        style={styles.homeBody}
        contentContainerStyle={styles.homeBodyContent}
        keyboardShouldPersistTaps="handled"
      >
      {screen === 'main' && activeTab === 'home' && role === 'shipper' && <ShipperHome />}
      {screen === 'main' && activeTab === 'home' && role === 'driver' && <DriverHome />}
      {screen === 'main' && activeTab === 'home' && role === 'carrier' && <CarrierHome />}
      {screen === 'main' && activeTab === 'home' && role === 'forwarder' && <ForwarderHome />}

      {screen === 'main' && activeTab === 'loads' && (
        role === 'forwarder' ? <ForwarderLoads /> : role === 'shipper' ? <ShipperLoads /> : <LoadMarket />
      )}
      {screen === 'main' && activeTab === 'wallet' && role === 'driver' && <DriverWalletTab />}
      {screen === 'main' && activeTab === 'fleet' && role === 'carrier' && <CarrierFleet />}
      {screen === 'main' && activeTab === 'fleet' && role === 'forwarder' && <LoadMarket />}
      {screen === 'create' && role === 'shipper' && <CreateLoad />}
      {screen === 'main' && activeTab === 'chat' && (
        <AssistantChat key={`${role ?? 'driver'}-${phone}`} language={language} role={role ?? 'driver'} owner={phone} />
      )}
      {screen === 'expenses' && role === 'driver' && <DriverExpenses />}
      {screen === 'main' && activeTab === 'profile' && <ProfileScreen />}
      </ScrollView>

      <SideMenu
        open={menuOpen}
        items={tabs}
        active={activeTab}
        name={fullName}
        roleName={roleName}
        photo={profilePhoto}
        onClose={() => setMenuOpen(false)}
        onSelect={(tab) => {
          setMenuOpen(false);
          setScreen('main');
          if (tab !== 'profile') setProfileSection('overview');
          onTabChange(tab);
        }}
      />
      {role === 'driver' && <DriverOverlays />}
    </View>
    </View>
    </HomeContext.Provider>
  );
}
