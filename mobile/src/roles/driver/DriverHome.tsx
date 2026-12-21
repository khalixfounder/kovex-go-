import GoHome from '../../components/GoHome';
import { baseLanguage } from '../../i18n/languages';
import LocationMap from '../../components/LocationMap';
import RouteEstimate from '../../components/RouteEstimate';
import { formatTonnes } from '../../domain/loadCapacity';
import { styles } from '../../shared/styles';
import { RouteStops, RouteTitle, cityOf } from '../../shared/ui';
import { formatNumberWithSpaces, formatPriceText } from '../../utils/numberFormatting';
import ContactCard from '../../components/ContactCard';
import { roleLabel } from '../../shared/contact';
import { useHome } from '../shared/HomeContext';
import WalletSummary from '../../components/WalletSummary';
import { useSos } from '../../components/useSos';
import { colors } from '../../shared/theme';
import { formatMoney, mainCurrency, summarize } from '../../domain/wallet';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Pressable, Text } from '../../i18n';
import { useState } from 'react';
import CancelBookingSheet from '../../components/CancelBookingSheet';
import { canCancel } from '../../domain/bookingCancel';
import type { BookingRequest } from '../../shared/core';

// Driver home: map with loads, go online, expenses and active trips.
export function DriverHome() {
  const {
    role,
    language,
    fullName,
    phoneKey,
    homeLocation,
    profilePhoto,
    onTabChange,
    setScreen,
    setProfileSection,
    setOrigin,
    setDestination,
    setOriginPoint,
    setDestinationPoint,
    setWeight,
    setTrailerType,
    setCreateStep,
    selectedBooking,
    setSelectedBooking,
    expandedTripId,
    setExpandedTripId,
    labels,
    driverTripRequests,
    driverTripOffersByLoad,
    driverTripLoadIds,
    resetLoadForm,
    openMarketplaceLoad,
    marketplaceLoads,
    online,
    setOnline,
    setSkippedOrders,
    activeTrip,
    setNavigatorOpen,
    activeTripBooking,
    openNavigatorFor,
    walletEntries,
    cancelBooking,
  } = useHome();
  // Delivered trips live in the wallet and cancelled ones in the profile history, not among the active trips.
  const activeTripLoadIds = driverTripLoadIds.filter((loadId) => {
    const status = driverTripRequests.find((request) => request.loadId === loadId)?.status;
    return status !== 'delivered' && status !== 'cancelled';
  });
  const [cancelTarget, setCancelTarget] = useState<{ booking: BookingRequest; mode: 'withdraw' | 'cancel' } | null>(null);
  const tr = (uz: string, ru: string, en: string) => (language === 'ru' || language === 'tj' ? ru : language === 'en' ? en : uz);
  const sos = useSos(phoneKey);
  const sosT = (uz: string, ru: string, en: string) => (language === 'ru' || language === 'tj' ? ru : language === 'en' ? en : uz);
  return (
    <>
      <View>
        <GoHome
          role="driver"
          language={language}
          name={fullName}
          photo={profilePhoto}
          home={homeLocation}
          loads={marketplaceLoads.map((item) => ({
            id: item.id,
            from: cityOf(item.from),
            to: cityOf(item.to),
            price: formatPriceText(item.price),
            cargo: item.cargo,
            point: item.originPoint,
          }))}
          onOpenProfile={() => { setProfileSection('overview'); onTabChange('profile'); }}
          onPost={(vehicle, target) => {
            resetLoadForm();
            if (homeLocation) { setOriginPoint(homeLocation); setOrigin(homeLocation.label); }
            if (target) { setDestinationPoint(target); setDestination(target.label); }
            setTrailerType(vehicle.trailerType);
            setWeight(vehicle.weight);
            setCreateStep(0);
            setScreen('create');
          }}
          onSelectLoad={(id) => {
            const selected = marketplaceLoads.find((item) => item.id === id);
            if (selected) { onTabChange('loads'); openMarketplaceLoad(selected); }
          }}
          onOpenLoads={() => onTabChange('loads')}
          online={online}
          onToggleOnline={() => { setOnline((value) => !value); setSkippedOrders([]); }}
          balance={{
            text: formatMoney(summarize(walletEntries, [], mainCurrency(walletEntries), 'today').earned, mainCurrency(walletEntries)),
            onPress: () => onTabChange('wallet'),
          }}
          activeTrip={activeTrip && activeTripBooking ? {
            route: activeTripBooking.route,
            stage: activeTrip.stage,
            onOpen: () => setNavigatorOpen(true),
          } : null}
        />


        {role === 'driver' && (
          <WalletSummary
            language={language}
            entries={walletEntries}
            onOpenWallet={() => onTabChange('wallet')}
            onOpenExpenses={() => setScreen('expenses')}
          />
        )}

        {sos.ready && sos.contacts.length === 0 && (
          <Pressable
            onPress={() => { setProfileSection('sos'); onTabChange('profile'); }}
            style={nudge.card}
            accessibilityRole="button"
          >
            <View style={nudge.icon}><MaterialCommunityIcons name="shield-alert-outline" size={22} color={colors.danger} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={nudge.title}>{sosT('SOS uchun yaqinlaringizni qo‘shing', 'Добавьте близких для SOS', 'Add your people for SOS')}</Text>
              <Text style={nudge.sub}>{sosT('Xavf bo‘lsa, ularga joylashuvingiz boradi', 'В беде им уйдёт ваше местоположение', 'In trouble, they get your location')}</Text>
            </View>
            <Text style={nudge.action}>{sosT('Qo‘shish', 'Добавить', 'Add')}</Text>
          </Pressable>
        )}

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>{labels.active}</Text>
        </View>
        {activeTripLoadIds.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>◎</Text>
            <Text style={styles.emptyText}>{labels.none}</Text>
          </View>
        ) : (
          <>
            {activeTripLoadIds.map((loadId) => {
              const booking = driverTripRequests.find((request) => request.loadId === loadId);
              const offer = driverTripOffersByLoad.get(loadId);
              const relatedLoad = marketplaceLoads.find((load) => load.id === loadId);
              const route = booking?.route ?? offer?.route ??
                (relatedLoad ? `${relatedLoad.from} → ${relatedLoad.to}` : 'Safar');
              const cargo = booking?.cargo ?? offer?.cargo ?? relatedLoad?.cargo;
              const expanded = expandedTripId === loadId || selectedBooking?.loadId === loadId;
              const tripOrigin = booking?.originPoint ?? relatedLoad?.originPoint;
              const tripDestination = booking?.destinationPoint ?? relatedLoad?.destinationPoint;
              const offerStatus = offer?.status === 'accepted'
                ? language === 'ru' ? 'Предложение принято' : language === 'en' ? 'Offer accepted' : 'Taklif qabul qilindi'
                : offer?.status === 'rejected'
                  ? language === 'ru' ? 'Предложение отклонено' : language === 'en' ? 'Offer declined' : 'Taklif rad etildi'
                  : language === 'ru' ? 'Цена отправлена · ожидает ответа' : language === 'en' ? 'Price sent · awaiting response' : 'Narx yuborildi · javob kutilmoqda';
              return (
                <View key={loadId}>
                <Pressable
                  onPress={() => {
                    setSelectedBooking(null);
                    setExpandedTripId((current) => (current === loadId || selectedBooking?.loadId === loadId ? null : loadId));
                  }}
                  style={[styles.loadCard, expanded && styles.loadCardExpanded]}
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  accessibilityLabel={`${route}, ${cargo ?? ''}`}
                >
                  <Text style={styles.loadRoute}><RouteTitle route={route} fromPoint={tripOrigin} toPoint={tripDestination} /></Text>
                  <RouteStops
                    from={booking?.originPoint?.label ?? relatedLoad?.originPoint?.label}
                    to={booking?.destinationPoint?.label ?? relatedLoad?.destinationPoint?.label}
                    fromPoint={tripOrigin}
                    toPoint={tripDestination}
                  />
                  {!!cargo && <Text style={styles.loadDetails}>{cargo}</Text>}
                  {!!(booking?.tonnes ?? offer?.tonnes) && (
                    <Text style={styles.loadStatus}>
                      {language === 'ru' ? 'Ваша часть' : language === 'en' ? 'Your share' : 'Sizning qismingiz'}: {formatTonnes((booking?.tonnes ?? offer?.tonnes) as number)} t
                    </Text>
                  )}
                  {!!booking?.details && <Text style={styles.loadDetails}>{booking.details}</Text>}
                  {booking && (
                    <>
                      <Text style={styles.loadDetails}>{formatPriceText(booking.price)}</Text>
                      <Text style={[styles.loadStatus, booking.status === 'rejected' && styles.rejectedStatus]}>
                        {booking.status === 'delivered' ? 'Yetkazildi · reys yakunlangan' : booking.status === 'accepted' ? 'Bron tasdiqlandi' : booking.status === 'rejected' ? 'So‘rov rad etildi' : 'Bron so‘rovi yuborildi · javob kutilmoqda'}
                      </Text>
                    </>
                  )}
                  {offer && (
                    <>
                      <Text style={styles.loadDetails}>
                        {language === 'ru' ? 'Ваша цена' : language === 'en' ? 'Your offer' : 'Sizning narxingiz'}:
                        {' '}{formatNumberWithSpaces(offer.amount)} {offer.currency ?? relatedLoad?.currency ?? 'USD'}
                      </Text>
                      <Text style={[styles.loadStatus, offer.status === 'rejected' && styles.rejectedStatus]}>
                        {offerStatus}
                      </Text>
                    </>
                  )}
                  <Text style={styles.detailLink}>
                    {expanded
                      ? (language === 'ru' ? 'Скрыть карту ▲' : language === 'en' ? 'Hide map ▲' : 'Xaritani yopish ▲')
                      : 'Xarita va tafsilotlar ›'}
                  </Text>
                </Pressable>
                {expanded && (
                  <View style={styles.tripInline}>
                    {(tripOrigin || tripDestination) && (
                      <View style={styles.routeMap}>
                        <LocationMap origin={tripOrigin ?? null} destination={tripDestination} />
                      </View>
                    )}
                    <RouteEstimate origin={tripOrigin ?? null} destination={tripDestination ?? null} language={baseLanguage(language)} />
                    {!!relatedLoad?.details && <Text style={styles.loadDetails}>{relatedLoad.details}</Text>}
                  </View>
                )}
                {(booking?.status ?? offer?.status) !== 'rejected' && !!(booking?.ownerPhone ?? relatedLoad?.ownerPhone ?? offer?.ownerPhone) && (
                  <View style={{ marginTop: -4, marginBottom: 10 }}>
                    <ContactCard
                      loadId={loadId}
                      me={{ phone: phoneKey, name: fullName }}
                      peer={{
                        name: booking?.ownerName ?? relatedLoad?.ownerName ?? offer?.ownerName ?? roleLabel('shipper', language) ?? '',
                        phone: booking?.ownerPhone ?? relatedLoad?.ownerPhone ?? offer?.ownerPhone,
                        roleLabel: roleLabel('shipper', language),
                      }}
                      subtitle={`${route}${cargo ? ` · ${cargo}` : ''}`}
                      language={language}
                    />
                  </View>
                )}
                {booking?.status === 'accepted' && (
                  <Pressable onPress={() => openNavigatorFor(booking)} style={styles.navigatorButton} accessibilityRole="button">
                    <MaterialCommunityIcons name="navigation-variant" size={18} color="#FFFFFF" />
                    <Text style={styles.navigatorButtonText}>{language === 'ru' ? 'Навигатор' : language === 'en' ? 'Navigator' : 'Navigatorni ochish'}</Text>
                  </Pressable>
                )}
                {booking && (() => {
                  const kind = canCancel(booking.status, activeTrip?.bookingId === booking.id ? activeTrip.stage : null, booking.loadedAt);
                  if (kind === 'loaded') {
                    return <Text style={cancelUi.loaded}>{tr('Yuk mashinada. Bekor qilish uchun yuk egasi bilan bog‘laning', 'Груз в машине. Чтобы отменить, свяжитесь с грузовладельцем', 'Cargo is on the truck. To cancel, contact the shipper')}</Text>;
                  }
                  if (!kind) return null;
                  return (
                    <Pressable onPress={() => setCancelTarget({ booking, mode: kind })} style={cancelUi.button} accessibilityRole="button">
                      <Text style={cancelUi.buttonText}>
                        {kind === 'withdraw' ? tr('So‘rovni qaytarib olish', 'Отозвать запрос', 'Withdraw request') : tr('Reysni bekor qilish', 'Отменить рейс', 'Cancel trip')}
                      </Text>
                    </Pressable>
                  );
                })()}
                </View>
              );
            })}
          </>
        )}
      </View>
      <CancelBookingSheet
        visible={!!cancelTarget}
        mode={cancelTarget?.mode ?? 'cancel'}
        language={language}
        subtitle={cancelTarget?.booking.route}
        onClose={() => setCancelTarget(null)}
        onConfirm={(input) => {
          if (cancelTarget) void cancelBooking(cancelTarget.booking.id, input);
          setCancelTarget(null);
        }}
      />
    </>
  );
}

const cancelUi = StyleSheet.create({
  button: { alignItems: 'center', justifyContent: 'center', marginTop: -4, marginBottom: 14, paddingVertical: 11, borderRadius: 14, borderWidth: 1, borderColor: '#F3C9C9', backgroundColor: colors.white },
  buttonText: { color: colors.danger, fontSize: 15, fontWeight: '600' },
  loaded: { color: colors.ink2, fontSize: 13, lineHeight: 18, marginTop: -4, marginBottom: 14, textAlign: 'center' },
});

const nudge = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 14, marginTop: 14, marginBottom: 10 },
  icon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#FDECEC', alignItems: 'center', justifyContent: 'center' },
  title: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  sub: { color: colors.ink2, fontSize: 13, marginTop: 2 },
  action: { color: colors.brand, fontSize: 15, fontWeight: '700' },
});
