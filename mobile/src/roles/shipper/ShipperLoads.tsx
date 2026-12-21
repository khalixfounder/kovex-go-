import { claimFits, formatTonnes } from '../../domain/loadCapacity';
import { cancelledLine } from '../../domain/bookingCancel';
import { cancelLang } from '../../components/CancelBookingSheet';
import { styles } from '../../shared/styles';
import { CapacityBar, cityOf, RouteStops, RouteTitle } from '../../shared/ui';
import { formatNumberWithSpaces } from '../../utils/numberFormatting';
import ContactCard from '../../components/ContactCard';
import { roleLabel } from '../../shared/contact';
import { useHome } from '../shared/HomeContext';
import { View } from 'react-native';
import { Pressable, Text } from '../../i18n';

// Shipper: own loads with carriers' requests and price offers.
export function ShipperLoads() {
  const {
    language,
    fullName,
    phoneKey,
    setScreen,
    setCreateStep,
    loadsReady,
    bookingRequests,
    bidOffers,
    labels,
    myPostedLoads,
    resolveBooking,
    resolveBidOffer,
    capacityForLoadId,
  } = useHome();
  return (
    <>
      <View>
        <Pressable style={styles.primaryAction} onPress={() => { setCreateStep(0); setScreen('create'); }}>
          <Text style={styles.primaryActionTitle}>{labels.newLoad}  +</Text>
        </Pressable>
        {myPostedLoads.map((item) => (
          <View key={item.id} style={styles.loadCard}>
            <Text style={styles.loadRoute}><RouteTitle from={cityOf(item.origin)} to={cityOf(item.destination)} fromPoint={item.originPoint} toPoint={item.destinationPoint} /></Text>
            <RouteStops from={item.originPoint?.label ?? item.origin} to={item.destinationPoint?.label ?? item.destination} fromPoint={item.originPoint} toPoint={item.destinationPoint} />
            <Text style={styles.loadDetails}>{item.cargo} · {item.weight} t · {item.trailerType} · {item.freightMode}</Text>
            <Text style={styles.loadDetails}>
              {item.pickupDate} · {item.price ? `${formatNumberWithSpaces(item.price)} ${item.currency}` : 'Takliflar kutiladi'}
            </Text>
            <Text style={styles.loadDetails}>
              {item.trucksCount} ta mashina · {item.paymentMethod === 'escrow' ? 'Eskrou' : item.paymentMethod === 'cash' ? 'Naqd' : 'Bank'} · {item.paymentTerms === 'pickup' ? 'Yuklashda' : item.paymentTerms === 'days' ? '7 kun ichida' : 'Yetkazishda'}
              {item.isAdr ? ` · ADR ${item.adrClass}` : ''}
            </Text>
            <CapacityBar capacity={capacityForLoadId(item.id)} language={language} />
            <Text style={styles.loadStatus}>
              {capacityForLoadId(item.id).full
                ? 'Yuk to‘liq olindi · tashuvchilar tanlandi'
                : capacityForLoadId(item.id).taken > 0
                  ? `Qisman olindi · ${formatTonnes(capacityForLoadId(item.id).remaining)} t hali bo‘sh`
                  : 'E’lon qilindi'}
            </Text>
            {bidOffers.filter((offer) => offer.loadId === item.id).map((offer) => (
              <View key={offer.id} style={styles.bookingOwnerRow}>
                <View style={styles.bookingOwnerHeading}>
                  <Text style={styles.offerText}>
                    {offer.carrierName} · {formatNumberWithSpaces(offer.amount)} {offer.currency ?? item.currency}
                    {offer.tonnes ? ` · ${formatTonnes(offer.tonnes)} t` : ''}
                  </Text>
                  <Text style={styles.offerStatus}>
                    {offer.status === 'active' && !claimFits(offer, capacityForLoadId(item.id))
                      ? 'Qolgan yukka sig‘maydi'
                      : offer.status === 'accepted' ? 'Qabul qilindi' : offer.status === 'rejected' ? 'Rad etildi' : 'Faol taklif'}
                  </Text>
                </View>
                {offer.status !== 'rejected' && (
                  <ContactCard
                    compact
                    loadId={item.id}
                    me={{ phone: phoneKey, name: fullName }}
                    peer={{ name: offer.carrierName, phone: offer.carrierPhone, roleLabel: roleLabel(offer.carrierRole, language) }}
                    subtitle={`${cityOf(item.origin)} → ${cityOf(item.destination)} · ${item.cargo}`}
                    language={language}
                  />
                )}
                {offer.status === 'active' && claimFits(offer, capacityForLoadId(item.id)) && (
                  <View style={styles.bookingOwnerActions}>
                    <Pressable onPress={() => resolveBidOffer(offer.id, 'accepted')} style={styles.acceptRequestButton}>
                      <Text style={styles.bookButtonText}>Qabul qilish</Text>
                    </Pressable>
                    <Pressable onPress={() => resolveBidOffer(offer.id, 'rejected')} style={styles.rejectRequestButton}>
                      <Text style={styles.rejectRequestText}>Rad etish</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            ))}
            {bookingRequests.filter((request) => request.loadId === item.id).map((request) => (
              <View key={request.id} style={styles.bookingOwnerRow}>
                <View style={styles.bookingOwnerHeading}>
                  <Text style={styles.offerText} translate="name">{request.carrierName}{request.tonnes ? ` · ${formatTonnes(request.tonnes)} t` : ''}</Text>
                  <Text style={[styles.offerStatus, request.status === 'cancelled' && styles.rejectedStatus]}>
                    {request.status === 'cancelled' ? cancelledLine(request, cancelLang(language), 'shipper') : request.status === 'delivered' ? 'Yetkazildi' : request.status === 'accepted' ? 'Tasdiqlandi' : request.status === 'rejected' ? 'Rad etildi' : 'Bron so‘rovi'}
                  </Text>
                </View>
                {!!request.assignedDriver && (
                  <Text style={styles.offerStatus}>
                    {language === 'ru' ? 'Водитель' : language === 'en' ? 'Driver' : 'Haydovchi'}: {request.assignedDriver.name} · {request.assignedDriver.plate}
                  </Text>
                )}
                {request.status !== 'rejected' && request.status !== 'cancelled' && (
                  <ContactCard
                    compact
                    loadId={item.id}
                    me={{ phone: phoneKey, name: fullName }}
                    peer={{ name: request.carrierName, phone: request.carrierPhone, roleLabel: roleLabel(request.carrierRole, language) }}
                    subtitle={`${cityOf(item.origin)} → ${cityOf(item.destination)} · ${item.cargo}`}
                    language={language}
                  />
                )}
                {request.status === 'requested' && (
                  <View style={styles.bookingOwnerActions}>
                    <Pressable onPress={() => resolveBooking(request.id, 'accepted')} style={styles.acceptRequestButton}>
                      <Text style={styles.bookButtonText}>Tasdiqlash</Text>
                    </Pressable>
                    <Pressable onPress={() => resolveBooking(request.id, 'rejected')} style={styles.rejectRequestButton}>
                      <Text style={styles.rejectRequestText}>Rad etish</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            ))}
          </View>
        ))}
        {loadsReady && myPostedLoads.length === 0 && (
          <View style={styles.emptyCard}><Text style={styles.emptyText}>Hozircha yuk e’lonlari yo‘q</Text></View>
        )}
      </View>
    </>
  );
}
