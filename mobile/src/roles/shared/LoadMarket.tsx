import LocationMap from '../../components/LocationMap';
import { baseLanguage } from '../../i18n/languages';
import MarketplaceMap from '../../components/MarketplaceMap';
import RouteEstimate from '../../components/RouteEstimate';
import { formatTonnes, parseTonnes } from '../../domain/loadCapacity';
import { styles } from '../../shared/styles';
import { CapacityBar, ProfileRow, RouteStops, RouteTitle } from '../../shared/ui';
import { formatNumberWithSpaces, formatPriceText, normalizeNumericInput } from '../../utils/numberFormatting';
import { useHome } from './HomeContext';
import { View } from 'react-native';
import { Pressable, Text, TextInput } from '../../i18n';

// Load market for drivers and carrier companies: list, map, details, booking and price offers.
export function LoadMarket() {
  const {
    language,
    ru,
    tajik,
    submittingBookingLoadId,
    loadSearch,
    setLoadSearch,
    marketMapVisible,
    setMarketMapVisible,
    selectedLoad,
    offerPrice,
    setOfferPrice,
    requestTonnes,
    setRequestTonnes,
    offerCurrency,
    setOfferCurrency,
    offerSent,
    setOfferSent,
    labels,
    getDriverBooking,
    getDriverActiveOffer,
    openMarketplaceLoad,
    selectedLoadOffer,
    selectedLoadHasBooking,
    selectedLoadBooking,
    role,
    requestBooking,
    sendBidOffer,
    capacityOf,
    marketplaceLoads,
  } = useHome();
  return (
    <>
      <View>
        {selectedLoad ? (
          <View style={styles.createPanel}>
            <Text style={styles.loadRoute}><RouteTitle from={selectedLoad.from} to={selectedLoad.to} fromPoint={selectedLoad.originPoint} toPoint={selectedLoad.destinationPoint} /></Text>
            <ProfileRow label={language === 'ru' ? 'Откуда' : language === 'en' ? 'From' : 'Qayerdan'} value={selectedLoad.originPoint?.label ?? selectedLoad.from} address point={selectedLoad.originPoint} />
            <ProfileRow label={language === 'ru' ? 'Куда' : language === 'en' ? 'To' : 'Qayerga'} value={selectedLoad.destinationPoint?.label ?? selectedLoad.to} address point={selectedLoad.destinationPoint} />
            <Text style={styles.loadDetails}>{selectedLoad.cargo}</Text>
            {!!selectedLoad.details && <Text style={styles.loadDetails}>{selectedLoad.details}</Text>}
            <CapacityBar capacity={capacityOf(selectedLoad)} language={language} />
            {capacityOf(selectedLoad).known && !selectedLoadHasBooking && (
              <View>
                <Text style={styles.fieldLabel}>
                  {language === 'ru' ? 'Сколько тонн вы берёте?' : language === 'en' ? 'How many tonnes will you take?' : 'Necha tonna olasiz?'}
                  {' '}({language === 'ru' ? 'макс.' : language === 'en' ? 'max' : 'maks.'} {formatTonnes(capacityOf(selectedLoad).remaining)} t)
                </Text>
                <View style={styles.tonnesRow}>
                  <TextInput
                    value={requestTonnes}
                    onChangeText={(value) => { setRequestTonnes(value.replace(/[^0-9.,]/g, '')); setOfferSent(false); }}
                    keyboardType="decimal-pad"
                    placeholder="t"
                    accessibilityLabel="Tonna"
                    style={[styles.formInput, styles.tonnesInput]}
                  />
                  {[5, 10].filter((value) => value < capacityOf(selectedLoad).remaining).map((value) => (
                    <Pressable
                      key={value}
                      onPress={() => { setRequestTonnes(String(value)); setOfferSent(false); }}
                      style={[styles.trailerChoice, parseTonnes(requestTonnes) === value && styles.trailerChoiceActive]}
                    >
                      <Text style={[styles.trailerChoiceText, parseTonnes(requestTonnes) === value && styles.trailerChoiceTextActive]}>{value} t</Text>
                    </Pressable>
                  ))}
                  <Pressable
                    onPress={() => { setRequestTonnes(formatTonnes(capacityOf(selectedLoad).remaining)); setOfferSent(false); }}
                    style={[styles.trailerChoice, parseTonnes(requestTonnes) === capacityOf(selectedLoad).remaining && styles.trailerChoiceActive]}
                  >
                    <Text style={[styles.trailerChoiceText, parseTonnes(requestTonnes) === capacityOf(selectedLoad).remaining && styles.trailerChoiceTextActive]}>
                      {language === 'ru' ? 'Всё' : language === 'en' ? 'All' : 'Hammasi'} ({formatTonnes(capacityOf(selectedLoad).remaining)} t)
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
            {(selectedLoad.originPoint || selectedLoad.destinationPoint) && (
              <View style={styles.routeMap}>
                <LocationMap origin={selectedLoad.originPoint ?? null} destination={selectedLoad.destinationPoint} />
              </View>
            )}
            <RouteEstimate
              origin={selectedLoad.originPoint ?? null}
              destination={selectedLoad.destinationPoint ?? null}
              language={baseLanguage(language)}
            />
            <Text style={styles.loadPrice}>{formatPriceText(selectedLoad.price)}</Text>
            <Text style={styles.profileHint}>Ushbu e’lon platformadagi namunaviy/demo ma’lumot bo‘lishi mumkin.</Text>
            <TextInput
              value={formatNumberWithSpaces(offerPrice)}
              onChangeText={(value) => {
                setOfferPrice(normalizeNumericInput(value));
                setOfferSent(false);
              }}
              keyboardType="decimal-pad"
              placeholder="Taklif narxingiz"
              style={styles.formInput}
              editable={!selectedLoadHasBooking}
            />
            <Text style={styles.fieldLabel}>Taklif valyutasi</Text>
            <View style={styles.trailerChoices}>
              {(['UZS', 'USD', 'RUB', 'TJS', 'KZT'] as const).map((code) => (
                <Pressable
                  key={code}
                  onPress={() => {
                    setOfferCurrency(code);
                    setOfferSent(false);
                  }}
                  style={[styles.trailerChoice, offerCurrency === code && styles.trailerChoiceActive]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: offerCurrency === code }}
                >
                  <Text style={[styles.trailerChoiceText, offerCurrency === code && styles.trailerChoiceTextActive]}>
                    {code}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              disabled={!offerPrice.trim() || offerSent || selectedLoadHasBooking}
              style={[
                styles.bookButton,
                styles.offerSubmitButton,
                (!offerPrice.trim() || offerSent || selectedLoadHasBooking) && styles.disabledAction,
              ]}
              onPress={() => sendBidOffer(selectedLoad)}
            >
              <Text style={styles.bookButtonText}>
                {offerSent ? 'Narx taklifi yuborildi' : selectedLoadOffer ? 'Taklifni yangilash' : 'Narx taklif qilish'}
              </Text>
            </Pressable>
            <Pressable
              disabled={Boolean(selectedLoadOffer) || submittingBookingLoadId === selectedLoad.id}
              style={[
                styles.bookButton,
                styles.detailBookButton,
                (Boolean(selectedLoadOffer) || submittingBookingLoadId === selectedLoad.id) && styles.bookedButton,
              ]}
              onPress={() => requestBooking(selectedLoad)}
              accessibilityRole="button"
            >
              <Text style={styles.bookButtonText}>
                {submittingBookingLoadId === selectedLoad.id
                  ? 'Bron qilinmoqda…'
                  : selectedLoadBooking?.status === 'delivered' ? 'Yetkazilgan · reys yakunlangan'
                  : selectedLoadBooking?.status === 'accepted'
                  ? (role === 'driver' ? 'Bron qilingan · navigatorni ochish' : 'Bron qilingan')
                  : selectedLoadOffer ? 'Narx taklifi yuborilgan'
                  : /\d/.test(selectedLoad.price) ? `Bron qilish · ${formatPriceText(selectedLoad.price)}` : 'Narxni taklif qiling'}
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.sectionTitle}>{labels.market}</Text>
            <TextInput
              value={loadSearch}
              onChangeText={setLoadSearch}
              placeholder={ru ? 'Маршрут, груз или город' : 'Yo‘nalish, yuk yoki shaharni qidiring'}
              style={styles.formInput}
            />
            <View style={styles.marketViewToggle}>
              <Pressable
                onPress={() => setMarketMapVisible(false)}
                style={[styles.marketViewButton, !marketMapVisible && styles.marketViewButtonActive]}
              >
                <Text style={[styles.marketViewText, !marketMapVisible && styles.marketViewTextActive]}>
                  {ru ? 'Список' : language === 'en' ? 'List' : tajik ? 'Рӯйхат' : 'Ro‘yxat'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setMarketMapVisible(true)}
                style={[styles.marketViewButton, marketMapVisible && styles.marketViewButtonActive]}
              >
                <Text style={[styles.marketViewText, marketMapVisible && styles.marketViewTextActive]}>
                  {ru ? 'Карта' : language === 'en' ? 'Map' : tajik ? 'Харита' : 'Xarita'}
                </Text>
              </Pressable>
            </View>
            {marketMapVisible ? (
              <View style={styles.marketMap}>
                <MarketplaceMap
                  loads={marketplaceLoads
                    .flatMap((item) => item.originPoint ? [{
                      id: item.id,
                      title: `${item.from} → ${item.to}`,
                      description: item.price,
                      point: item.originPoint,
                    }] : [])}
                  onSelect={(id) => {
                    const selected = marketplaceLoads.find((item) => item.id === id);
                    if (selected) openMarketplaceLoad(selected);
                  }}
                />
              </View>
            ) : marketplaceLoads.map((item) => {
              const booking = getDriverBooking(item.id);
              const activeOffer = getDriverActiveOffer(item.id);
              return (
                <View key={item.id} style={styles.loadCard}>
                  <Pressable onPress={() => openMarketplaceLoad(item)}>
                    <Text style={styles.loadRoute}><RouteTitle from={item.from} to={item.to} fromPoint={item.originPoint} toPoint={item.destinationPoint} /></Text>
                    <RouteStops from={item.originPoint?.label} to={item.destinationPoint?.label} fromPoint={item.originPoint} toPoint={item.destinationPoint} />
                    <Text style={styles.loadDetails}>{item.cargo}</Text>
                    <CapacityBar capacity={capacityOf(item)} language={language} />
                    {!!item.details && <Text style={styles.loadDetails}>{item.details}</Text>}
                  </Pressable>
                  <View style={styles.loadFooter}>
                    <Text style={styles.loadPrice}>{formatPriceText(item.price)}</Text>
                    <Pressable
                      disabled={submittingBookingLoadId === item.id}
                      style={[
                        styles.bookButton,
                        (booking?.status === 'accepted' || booking?.status === 'delivered' || activeOffer || submittingBookingLoadId === item.id) && styles.bookedButton,
                      ]}
                      onPress={() => {
                        if (activeOffer || !/\d/.test(item.price)) openMarketplaceLoad(item);
                        else void requestBooking(item);
                      }}
                      accessibilityRole="button"
                    >
                      <Text style={styles.bookButtonText}>
                        {submittingBookingLoadId === item.id
                          ? 'Bron qilinmoqda…'
                          : booking?.status === 'delivered' ? 'Yetkazilgan'
                          : booking?.status === 'accepted'
                          ? 'Bron qilingan'
                          : activeOffer ? 'Taklif yuborilgan' : /\d/.test(item.price) ? 'Bron qilish' : 'Taklif berish'}
                      </Text>
                    </Pressable>
                  </View>
                  <Pressable onPress={() => openMarketplaceLoad(item)}>
                    <Text style={styles.detailLink}>Tafsilotlar va takliflar ›</Text>
                  </Pressable>
                </View>
              );
            })}
            {!marketMapVisible && marketplaceLoads.length === 0 && (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>Qidiruv bo‘yicha yuk topilmadi</Text>
              </View>
            )}
          </>
        )}
      </View>
    </>
  );
}
