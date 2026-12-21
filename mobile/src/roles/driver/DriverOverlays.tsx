import IncomingOrder from '../../components/IncomingOrder';
import NavigatorScreen from '../../components/NavigatorScreen';
import SosButton from '../../components/SosButton';
import { formatTonnes } from '../../domain/loadCapacity';
import { formatPriceText } from '../../utils/numberFormatting';
import { useHome } from '../shared/HomeContext';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { type StageProof, proofKey } from '../../domain/tripProof';

/** Keeps the GPS point, time and photos of every passed stage with the trip. */
async function saveStageProof(bookingId: string, proof: StageProof) {
  try {
    const saved = await AsyncStorage.getItem(proofKey(bookingId));
    const list: unknown = saved ? JSON.parse(saved) : [];
    const next = [...(Array.isArray(list) ? list : []).filter((item: StageProof) => item.stage !== proof.stage), proof];
    await AsyncStorage.setItem(proofKey(bookingId), JSON.stringify(next));
  } catch (error) {
    console.error('Could not save trip proof:', error);
  }
}

// Driver: incoming order card and the navigator.
export function DriverOverlays() {
  const {
    role,
    language,
    phoneKey,
    fullName,
    homeLocation,
    capacityOf,
    setOnline,
    activeTrip,
    navigatorOpen,
    setNavigatorOpen,
    saveActiveTrip,
    activeTripBooking,
    cancelBooking,
    incomingOrder,
    skipOrder,
    acceptOrder,
    activeTab,
    screen,
    onTabChange,
    setProfileSection,
    sosPaused,
    setSosBusy,
    setSosPaused,
  } = useHome();
  const openSosContacts = () => { setNavigatorOpen(false); setProfileSection('sos'); onTabChange('profile'); };
  return (
    <>
      {role === 'driver' && (
        <IncomingOrder
          order={incomingOrder ? {
            id: incomingOrder.id,
            from: incomingOrder.from,
            to: incomingOrder.to,
            price: formatPriceText(incomingOrder.price),
            cargo: incomingOrder.cargo,
            tonnes: capacityOf(incomingOrder).taken > 0 ? `${language === 'ru' ? 'осталось' : language === 'en' ? 'left' : 'qoldi'} ${formatTonnes(capacityOf(incomingOrder).remaining)} t` : undefined,
            originPoint: incomingOrder.originPoint,
            destinationPoint: incomingOrder.destinationPoint,
          } : null}
          driverPosition={homeLocation}
          language={language}
          onAccept={(id) => { void acceptOrder(id); }}
          onSkip={skipOrder}
          onSos={() => setSosPaused(true)}
        />
      )}
      {role === 'driver' && !navigatorOpen && activeTab === 'home' && screen === 'main' && !incomingOrder && (
        <SosButton
          variant="floating"
          me={{ phone: phoneKey, name: fullName }}
          language={language}
          trip={activeTrip && activeTripBooking ? { id: activeTripBooking.id, route: activeTripBooking.route } : undefined}
          onEditContacts={openSosContacts}
          onActiveChange={setSosBusy}
          onSheetClosed={() => setSosPaused(false)}
          showHint={sosPaused}
        />
      )}
      {role === 'driver' && navigatorOpen && activeTrip && activeTripBooking && (
        <NavigatorScreen
          trip={{
            id: activeTripBooking.id,
            from: activeTripBooking.from ?? activeTripBooking.route.split(' → ')[0],
            to: activeTripBooking.to ?? activeTripBooking.route.split(' → ')[1] ?? '',
            price: formatPriceText(activeTripBooking.price),
            cargo: activeTripBooking.cargo,
            originPoint: activeTripBooking.originPoint,
            destinationPoint: activeTripBooking.destinationPoint,
            ownerPhone: activeTripBooking.ownerPhone,
            ownerName: activeTripBooking.ownerName,
            loadId: activeTripBooking.loadId,
          }}
          stage={activeTrip.stage}
          language={language}
          me={{ phone: phoneKey, name: fullName }}
          onEditContacts={openSosContacts}
          onCancelTrip={(input) => { void cancelBooking(activeTrip.bookingId, input); }}
          fallbackStart={homeLocation}
          onStage={(stage, proof) => {
            void saveStageProof(activeTrip.bookingId, proof);
            saveActiveTrip({ bookingId: activeTrip.bookingId, stage });
          }}
          onClose={() => {
            setNavigatorOpen(false);
            if (activeTrip.stage >= 3) { saveActiveTrip(null); setOnline(false); }
          }}
        />
      )}
    </>
  );
}
