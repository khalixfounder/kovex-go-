import LocationField from '../../components/LocationField';
import { cancelledLine } from '../../domain/bookingCancel';
import { cancelLang } from '../../components/CancelBookingSheet';
import ProfileDocuments, { documentSummary } from '../../components/ProfileDocuments';
import SosContacts from '../../components/SosContacts';
import { formatPhone } from '../../shared/contact';
import { formatTonnes } from '../../domain/loadCapacity';
import { isRoleProfileComplete } from '../../domain/roleProfiles';
import { languageOptions } from '../../shared/core';
import { styles } from '../../shared/styles';
import { ProfileChecklist, ProfileRow } from '../../shared/ui';
import { formatNumberWithSpaces, formatPriceText } from '../../utils/numberFormatting';
import { useHome } from './HomeContext';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Alert, Pressable, Text, TextInput } from '../../i18n';

// Profile: overview, account, documents, language and requests.
type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

function Field({ icon, label, last, children }: { icon: IconName; label: string; last?: boolean; children: ReactNode }) {
  return (
    <View style={[ps.field, last && ps.fieldLast]}>
      <MaterialCommunityIcons name={icon} size={20} color="#5D6A62" style={{ marginTop: 18 }} />
      <View style={{ flex: 1 }}>
        <Text style={ps.fieldLabel}>{label}</Text>
        {children}
      </View>
    </View>
  );
}

export function ProfileScreen() {
  const {
    role,
    language,
    fullName,
    city,
    phone,
    phoneKey,
    profilePhoto,
    onTabChange,
    onSelectLanguage,
    onSaveProfile,
    onSaveProfilePhoto,
    ru,
    setScreen,
    profileSection,
    setProfileSection,
    documents,
    saveDocuments,
    profileName,
    setProfileName,
    profileCity,
    setProfileCity,
    profileCompanyName,
    setProfileCompanyName,
    profileCompanyTin,
    setProfileCompanyTin,
    profileHomeLocation,
    setProfileHomeLocation,
    chooseProfilePhoto,
    languageSettingsTitle,
    settingsCopy,
    roleName,
    myPostedLoads,
    visibleBookingRequests,
    visibleBidOffers,
    profileActivityCount,
    profileActivityLabel,
    uploadedDocuments,
    expiredDocuments,
    profileItems,
    profileDone,
    profileComplete,
    openProfileFix,
    resolveBooking,
    resolveBidOffer,
    marketplaceLoads,
    requestActivityLoadIds,
    confirmLogout,
  } = useHome();
  const lang = language === 'ru' || language === 'tj' ? 'ru' : language === 'en' ? 'en' : 'uz';
  const t = (uz: string, ruText: string, en: string) => (lang === 'ru' ? ruText : lang === 'en' ? en : uz);
  const docs = role ? documentSummary(role, documents, language) : null;
  const profilePercent = Math.round((profileDone / Math.max(1, profileItems.length)) * 100);
  const canSaveProfile = Boolean(role && isRoleProfileComplete({
    role,
    fullName: profileName,
    city: profileCity,
    companyName: profileCompanyName,
    companyTin: profileCompanyTin,
    homeLocation: profileHomeLocation,
  }));
  return (
    <>
      <View>
        {profileSection === 'overview' ? (
          <>
            <View style={[ps.hero, { backgroundColor: '#0B7A48' }]}>
              <View style={ps.heroGlow} />
              <View style={ps.heroRow}>
                <Pressable onPress={() => void chooseProfilePhoto()} accessibilityRole="button" accessibilityLabel={t('Rasmni almashtirish', 'Сменить фото', 'Change photo')}>
                  <View style={[ps.heroRing, { backgroundColor: '#E3EAE5' }]}>
                    <View style={ps.heroAvatar}>
                      {profilePhoto
                        ? <Image source={{ uri: profilePhoto }} style={ps.fill} />
                        : <Text style={ps.heroInitial}>{(fullName || roleName).charAt(0).toUpperCase()}</Text>}
                    </View>
                  </View>
                  <View style={ps.camBadge}><MaterialCommunityIcons name="camera" size={13} color="#15211A" /></View>
                </Pressable>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={ps.heroName} numberOfLines={1}>{fullName || roleName}</Text>
                  <View style={ps.heroPills}>
                    <View style={ps.rolePill}><Text style={ps.rolePillText}>{roleName}</Text></View>
                    {profileComplete && (
                      <View style={[ps.rolePill, ps.verifiedPill]}>
                        <MaterialCommunityIcons name="check-decagram" size={13} color="#0B7A48" />
                        <Text style={ps.rolePillText}>{t('Tasdiqlangan', 'Проверен', 'Verified')}</Text>
                      </View>
                    )}
                  </View>
                  {!!city && (
                    <View style={ps.heroMetaRow}>
                      <MaterialCommunityIcons name="map-marker-outline" size={14} color="#E3EAE5" />
                      <Text style={ps.heroMeta} numberOfLines={1}>{city}</Text>
                    </View>
                  )}
                  <View style={ps.heroMetaRow}>
                    <MaterialCommunityIcons name="phone-outline" size={14} color="#E3EAE5" />
                    <Text style={ps.heroMeta}>{formatPhone(phone) || phone}</Text>
                  </View>
                </View>
              </View>
              <View style={ps.heroProgress}>
                <View style={ps.heroProgressHead}>
                  <Text style={ps.heroProgressLabel}>{t('Profil to‘liqligi', 'Заполненность профиля', 'Profile strength')}</Text>
                  <Text style={ps.heroProgressValue}>{profilePercent}%</Text>
                </View>
                <View style={ps.heroTrack}><View style={[ps.heroTrackFill, { width: `${profilePercent}%` }]} /></View>
              </View>
              <View style={ps.heroActions}>
                <Pressable onPress={() => setProfileSection('account')} style={ps.heroButton} accessibilityRole="button">
                  <MaterialCommunityIcons name="account-edit-outline" size={18} color="#15211A" />
                  <Text style={ps.heroButtonText}>{t('Profilni tahrirlash', 'Редактировать профиль', 'Edit profile')}</Text>
                </Pressable>
                {!profileComplete && (
                  <Pressable onPress={openProfileFix} style={ps.heroGhost} accessibilityRole="button">
                    <Text style={ps.heroGhostText}>{t('To‘ldirish', 'Заполнить', 'Complete')}</Text>
                  </Pressable>
                )}
              </View>
            </View>

            <View style={ps.stats}>
              <Pressable onPress={() => onTabChange(role === 'driver' ? 'home' : 'loads')} style={ps.stat} accessibilityRole="button">
                <Text style={ps.statValue}>{profileActivityCount}</Text>
                <Text style={ps.statLabel} numberOfLines={2}>{profileActivityLabel}</Text>
              </Pressable>
              <Pressable onPress={() => setProfileSection('documents')} style={ps.stat} accessibilityRole="button">
                <Text style={ps.statValue}>{docs ? `${docs.done}/${docs.total}` : uploadedDocuments.length}</Text>
                <Text style={ps.statLabel} numberOfLines={2}>{t('hujjat yuklangan', 'документов', 'documents')}</Text>
              </Pressable>
              <View style={ps.stat}>
                <Text style={[ps.statValue, { color: profileComplete ? '#0B7A48' : '#B45309' }]}>{profileDone}/{profileItems.length}</Text>
                <Text style={ps.statLabel} numberOfLines={2}>{t('profil bandlari', 'пункты профиля', 'profile items')}</Text>
              </View>
            </View>

            {docs && (
              <Pressable onPress={() => setProfileSection('documents')} style={ps.docCard} accessibilityRole="button" accessibilityLabel={t('Hujjatlarim', 'Мои документы', 'My documents')}>
                <View style={ps.docHead}>
                  <View style={[ps.docIcon, { backgroundColor: '#0B7A48' }]}>
                    <MaterialCommunityIcons name="folder-account" size={24} color="#FFFFFF" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={ps.docTitleRow}>
                      <Text style={ps.docTitle}>{t('Hujjatlarim', 'Мои документы', 'My documents')}</Text>
                      <View style={ps.docBadge}><Text style={ps.docBadgeText}>{t('Muhim', 'Важно', 'Key')}</Text></View>
                    </View>
                    <Text style={ps.docSub}>
                      {docs.expired > 0
                        ? t(`${docs.expired} ta hujjat muddati o‘tgan`, `Просрочено: ${docs.expired}`, `${docs.expired} expired`)
                        : docs.done === docs.total
                          ? t('Hammasi joyida — tashuvchilar sizga ishonadi', 'Все документы на месте', 'All documents in place')
                          : t(`${docs.total - docs.done} ta hujjat yetishmayapti`, `Не хватает: ${docs.total - docs.done}`, `${docs.total - docs.done} missing`)}
                    </Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={24} color="#97A39C" />
                </View>
                <View style={ps.docTrack}><View style={[ps.docTrackFill, { width: `${Math.round((docs.done / Math.max(1, docs.total)) * 100)}%` }, docs.expired > 0 && { backgroundColor: '#DC2626' }]} /></View>
                {docs.missing.length > 0 && (
                  <View style={ps.docChips}>
                    {docs.missing.slice(0, 3).map((item) => (
                      <View key={item.title} style={ps.docChip}>
                        <MaterialCommunityIcons name={item.icon} size={14} color="#B45309" />
                        <Text style={ps.docChipText} numberOfLines={1}>{item.title}</Text>
                      </View>
                    ))}
                    {docs.missing.length > 3 && <View style={ps.docChip}><Text style={ps.docChipText}>+{docs.missing.length - 3}</Text></View>}
                  </View>
                )}
                {docs.done < docs.total && (
                  <View style={ps.docCta}>
                    <MaterialCommunityIcons name="cloud-upload-outline" size={18} color="#FFFFFF" />
                    <Text style={ps.docCtaText}>{t('Hujjat yuklash', 'Загрузить документ', 'Upload a document')}</Text>
                  </View>
                )}
              </Pressable>
            )}

            {!profileComplete && (
              <ProfileChecklist language={language} items={profileItems} onFix={openProfileFix} />
            )}

            <Text style={ps.groupLabel}>{t('Sozlamalar', 'Настройки', 'Settings')}</Text>
            <View style={ps.group}>
              {[
                { key: 'account', icon: 'account-cog-outline', color: '#0B7A48', bg: '#F1F5F2', title: settingsCopy.account, sub: settingsCopy.accountDescription, onPress: () => setProfileSection('account') },
                { key: 'requests', icon: 'clipboard-text-clock-outline', color: '#0B7A48', bg: '#F1F5F2', title: settingsCopy.requests, sub: settingsCopy.requestsDescription, onPress: () => setProfileSection('requests') },
                { key: 'language', icon: 'translate', color: '#0B7A48', bg: '#F1F5F2', title: settingsCopy.language, sub: languageOptions.find((option) => option.value === language)?.label ?? languageSettingsTitle, onPress: () => setProfileSection('language') },
                ...(role === 'driver' ? [{ key: 'sos', icon: 'shield-alert-outline', color: '#DC2626', bg: '#FDECEC', title: t('SOS kontaktlari', 'SOS-контакты', 'SOS contacts'), sub: t('Yaqinlaringiz va SOS tarixi', 'Близкие и история SOS', 'Your people and SOS history'), onPress: () => setProfileSection('sos') }] : []),
                ...(role === 'driver' ? [{ key: 'expenses', icon: 'calculator-variant-outline', color: '#0B7A48', bg: '#F1F5F2', title: 'Safar xarajatlari', sub: 'Yo‘nalish va sarf hisobotlari', onPress: () => setScreen('expenses') }] : []),
              ].map((row, index, list) => (
                <Pressable key={row.key} onPress={row.onPress} style={[ps.row, index === list.length - 1 && ps.rowLast]} accessibilityRole="button">
                  <View style={[ps.rowIcon, { backgroundColor: row.bg }]}>
                    <MaterialCommunityIcons name={row.icon as IconName} size={21} color={row.color} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={ps.rowTitle}>{row.title}</Text>
                    <Text style={ps.rowSub} numberOfLines={1}>{row.sub}</Text>
                  </View>
                  <MaterialCommunityIcons name="chevron-right" size={22} color="#CCD6CF" />
                </Pressable>
              ))}
            </View>
          </>
        ) : (
          <>
            {profileSection === 'language' && (
              <View style={styles.profileCard}>
                <Text style={styles.sectionTitle}>{settingsCopy.language}</Text>
                <Text style={styles.settingsSectionHint}>{settingsCopy.languageDescription}</Text>
                <View style={styles.trailerChoices}>
                  {languageOptions.map(({ value, label }) => (
                    <Pressable
                      key={value}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: language === value }}
                      onPress={() => { void onSelectLanguage(value); }}
                      style={[styles.trailerChoice, language === value && styles.trailerChoiceActive]}
                    >
                      <Text style={[styles.trailerChoiceText, language === value && styles.trailerChoiceTextActive]}>
                        {label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            {profileSection === 'sos' && role === 'driver' && (
              <SosContacts phoneKey={phoneKey} language={language} />
            )}
            {profileSection === 'documents' && role && (
              <ProfileDocuments role={role} language={language} documents={documents} onSave={saveDocuments} />
            )}
            {profileSection === 'account' && (
              <>
                <View style={ps.accountHead}>
                  <Pressable onPress={() => void chooseProfilePhoto()} accessibilityRole="button" accessibilityLabel={t('Rasm qo‘shish', 'Выбрать фото', 'Choose photo')}>
                    <View style={[ps.accountRing, { backgroundColor: '#E3EAE5' }]}>
                      <View style={ps.accountAvatar}>
                        {profilePhoto
                          ? <Image source={{ uri: profilePhoto }} style={ps.fill} />
                          : <MaterialCommunityIcons name="account" size={44} color="#E3EAE5" />}
                      </View>
                    </View>
                    <View style={[ps.camBadge, ps.camBadgeLarge]}><MaterialCommunityIcons name="camera" size={16} color="#FFFFFF" /></View>
                  </Pressable>
                  <View style={ps.photoLinks}>
                    <Pressable onPress={() => void chooseProfilePhoto()} accessibilityRole="button">
                      <Text style={ps.photoLink}>{profilePhoto ? t('Rasmni almashtirish', 'Сменить фото', 'Change photo') : t('Rasm qo‘shish', 'Выбрать фото', 'Choose photo')}</Text>
                    </Pressable>
                    {profilePhoto && (
                      <Pressable onPress={() => { void onSaveProfilePhoto(null); }} accessibilityRole="button">
                        <Text style={[ps.photoLink, ps.photoLinkDanger]}>{t('Rasmni o‘chirish', 'Удалить фото', 'Remove photo')}</Text>
                      </Pressable>
                    )}
                  </View>
                </View>

                <Text style={ps.groupLabel}>{t('Shaxsiy ma’lumotlar', 'Личные данные', 'Personal details')}</Text>
                <View style={ps.formGroup}>
                  <Field icon="account-outline" label={t('Ism va familiya', 'Имя и фамилия', 'Full name')}>
                    <TextInput value={profileName} onChangeText={setProfileName} placeholder={t('Ism va familiya', 'Имя и фамилия', 'Full name')} placeholderTextColor="#97A39C" style={ps.input} autoCapitalize="words" />
                  </Field>
                  <Field icon="city-variant-outline" label={t('Shahar', 'Город', 'City')}>
                    <TextInput value={profileCity} onChangeText={setProfileCity} placeholder={t('Shahar', 'Город', 'City')} placeholderTextColor="#97A39C" style={ps.input} autoCapitalize="words" />
                  </Field>
                  <Field icon="phone-outline" label={t('Telefon', 'Телефон', 'Phone')} last>
                    <View style={ps.lockedRow}>
                      <Text style={ps.lockedText}>{formatPhone(phone) || phone}</Text>
                      <View style={ps.smsPill}>
                        <MaterialCommunityIcons name="check-decagram" size={13} color="#0B7A48" />
                        <Text style={ps.smsPillText}>SMS</Text>
                      </View>
                    </View>
                  </Field>
                </View>

                <Text style={ps.groupLabel}>{t('Manzil', 'Адрес', 'Address')}</Text>
                <View style={[ps.formGroup, { padding: 12 }]}>
                  <LocationField
                    title={t('Uy / ofis manzili', 'Домашний адрес', 'Home address')}
                    value={profileHomeLocation}
                    onChange={setProfileHomeLocation}
                  />
                </View>

                {(role === 'shipper' || role === 'carrier' || role === 'forwarder') && (
                  <>
                    <Text style={ps.groupLabel}>{t('Kompaniya', 'Компания', 'Company')}</Text>
                    <View style={ps.formGroup}>
                      <Field icon="domain" label={t('Kompaniya nomi', 'Название компании', 'Company name')}>
                        <TextInput value={profileCompanyName} onChangeText={setProfileCompanyName} placeholder={t('Kompaniya nomi', 'Название компании', 'Company name')} placeholderTextColor="#97A39C" style={ps.input} />
                      </Field>
                      <Field icon="file-certificate-outline" label="STIR / INN" last>
                        <TextInput value={profileCompanyTin} onChangeText={(value) => setProfileCompanyTin(value.replace(/\D/g, '').slice(0, 14))} placeholder="STIR / INN" placeholderTextColor="#97A39C" keyboardType="number-pad" style={ps.input} />
                      </Field>
                    </View>
                  </>
                )}

                <Pressable
                  disabled={!canSaveProfile}
                  onPress={async () => {
                    const saved = await onSaveProfile({
                      fullName: profileName,
                      city: profileCity,
                      companyName: profileCompanyName,
                      companyTin: profileCompanyTin,
                      homeLocation: profileHomeLocation,
                    });
                    if (saved) Alert.alert(t('Profil saqlandi', 'Профиль сохранён', 'Profile saved'));
                  }}
                  style={[ps.saveShadow, !canSaveProfile && { opacity: 0.5 }]}
                  accessibilityRole="button"
                >
                  <View style={[ps.save, { backgroundColor: '#0B7A48' }]}>
                    <MaterialCommunityIcons name="content-save-check-outline" size={20} color="#FFFFFF" />
                    <Text style={ps.saveText}>{t('O‘zgarishlarni saqlash', 'Сохранить изменения', 'Save changes')}</Text>
                  </View>
                </Pressable>

                <Text style={ps.groupLabel}>{t('Xavfsizlik', 'Безопасность', 'Security')}</Text>
                <View style={ps.group}>
                  <Pressable onPress={confirmLogout} style={[ps.row, ps.rowLast]} accessibilityRole="button" accessibilityLabel={settingsCopy.logout}>
                    <View style={[ps.rowIcon, { backgroundColor: '#F1F5F2' }]}>
                      <MaterialCommunityIcons name="logout" size={20} color="#DC2626" />
                    </View>
                    <Text style={[ps.rowTitle, { color: '#DC2626', flex: 1 }]}>{settingsCopy.logout}</Text>
                  </Pressable>
                </View>
              </>
            )}
            {profileSection === 'requests' && (
              <View style={styles.profileCard}>
                <Text style={styles.sectionTitle}>{settingsCopy.requests}</Text>
                {requestActivityLoadIds.length === 0 ? (
                  <Text style={styles.emptyText}>{settingsCopy.requestsEmpty}</Text>
                ) : (
                  requestActivityLoadIds.map((loadId) => {
                    const requestsForLoad = visibleBookingRequests.filter((request) => request.loadId === loadId);
                    const offersForLoad = visibleBidOffers.filter((offer) => offer.loadId === loadId);
                    const relatedLoad = myPostedLoads.find((item) => item.id === loadId)
                      ?? marketplaceLoads.find((item) => item.id === loadId);
                    const route = requestsForLoad[0]?.route
                      ?? offersForLoad[0]?.route
                      ?? (relatedLoad
                        ? 'origin' in relatedLoad
                          ? `${relatedLoad.origin} → ${relatedLoad.destination}`
                          : `${relatedLoad.from} → ${relatedLoad.to}`
                        : 'Yuk so‘rovi');
                    const cargo = requestsForLoad[0]?.cargo ?? offersForLoad[0]?.cargo ?? relatedLoad?.cargo;
                    return (
                      <View key={loadId} style={styles.bookingOwnerRow}>
                        <Text style={styles.loadRoute}>{route}</Text>
                        {!!cargo && <Text style={styles.loadDetails}>{cargo}</Text>}
                        {requestsForLoad.map((request) => (
                          <View key={`booking-${request.id}`}>
                            {!!request.details && <Text style={styles.loadDetails}>{request.details}</Text>}
                            <Text style={styles.loadDetails}>
                              {request.carrierName} · {formatPriceText(request.price)}{request.tonnes ? ` · ${formatTonnes(request.tonnes)} t` : ''}
                            </Text>
                            <Text style={[styles.offerStatus, request.status === 'cancelled' && styles.rejectedStatus]}>
                              {request.status === 'cancelled'
                                ? cancelledLine(request, cancelLang(language), role === 'shipper' ? 'shipper' : 'driver')
                                : language === 'ru'
                                ? request.status === 'delivered' ? 'Доставлено' : request.status === 'accepted' ? 'Подтверждено' : request.status === 'rejected' ? 'Отклонено' : 'Ожидает ответа'
                                : language === 'en'
                                  ? request.status === 'delivered' ? 'Delivered' : request.status === 'accepted' ? 'Accepted' : request.status === 'rejected' ? 'Declined' : 'Pending'
                                  : request.status === 'delivered' ? 'Yetkazildi' : request.status === 'accepted' ? 'Bron tasdiqlandi' : request.status === 'rejected' ? 'Bron rad etildi' : 'Bron javob kutmoqda'}
                            </Text>
                            {role === 'shipper' && request.status === 'requested' && (
                              <View style={styles.bookingOwnerActions}>
                                <Pressable onPress={() => { void resolveBooking(request.id, 'accepted'); }} style={styles.acceptRequestButton}>
                                  <Text style={styles.bookButtonText}>Tasdiqlash</Text>
                                </Pressable>
                                <Pressable onPress={() => { void resolveBooking(request.id, 'rejected'); }} style={styles.rejectRequestButton}>
                                  <Text style={styles.rejectRequestText}>Rad etish</Text>
                                </Pressable>
                              </View>
                            )}
                          </View>
                        ))}
                        {offersForLoad.map((offer) => (
                          <View key={`offer-${offer.id}`}>
                            <Text style={styles.loadDetails}>
                              {offer.carrierName} · Taklif: {formatNumberWithSpaces(offer.amount)} {offer.currency ?? relatedLoad?.currency ?? 'USD'}{offer.tonnes ? ` · ${formatTonnes(offer.tonnes)} t` : ''}
                            </Text>
                            <Text style={styles.offerStatus}>
                              {language === 'ru'
                                ? offer.status === 'accepted' ? 'Предложение принято' : offer.status === 'rejected' ? 'Предложение отклонено' : 'Ожидает ответа'
                                : language === 'en'
                                  ? offer.status === 'accepted' ? 'Offer accepted' : offer.status === 'rejected' ? 'Offer declined' : 'Offer pending'
                                  : offer.status === 'accepted' ? 'Taklif qabul qilindi' : offer.status === 'rejected' ? 'Taklif rad etildi' : 'Narx taklifi javob kutmoqda'}
                            </Text>
                            {role === 'shipper' && offer.status === 'active' && (
                              <View style={styles.bookingOwnerActions}>
                                <Pressable onPress={() => { void resolveBidOffer(offer.id, 'accepted'); }} style={styles.acceptRequestButton}>
                                  <Text style={styles.bookButtonText}>Qabul qilish</Text>
                                </Pressable>
                                <Pressable onPress={() => { void resolveBidOffer(offer.id, 'rejected'); }} style={styles.rejectRequestButton}>
                                  <Text style={styles.rejectRequestText}>Rad etish</Text>
                                </Pressable>
                              </View>
                            )}
                          </View>
                        ))}
                      </View>
                    );
                  })
                )}
              </View>
            )}
          </>
        )}
      </View>
    </>
  );
}

const ps = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  hero: { borderRadius: 16, padding: 20, gap: 18, overflow: 'hidden', marginBottom: 14 },
  heroGlow: { position: 'absolute', right: -60, top: -60, width: 200, height: 200, borderRadius: 100, backgroundColor: 'rgba(0,0,0,0.08)' },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  heroRing: { width: 84, height: 84, borderRadius: 42, padding: 3 },
  heroAvatar: { flex: 1, borderRadius: 16, backgroundColor: '#F1F5F2', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 3, borderColor: '#0B7A48' },
  heroInitial: { color: '#15211A', fontSize: 32, fontWeight: '700' },
  camBadge: { position: 'absolute', right: -2, bottom: -2, width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#E3EAE5' },
  camBadgeLarge: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#0B7A48', borderColor: '#FFFFFF', borderWidth: 3, right: 0, bottom: 0 },
  heroName: { color: '#FFFFFF', fontSize: 22, fontWeight: '700' },
  heroPills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6, marginBottom: 4 },
  rolePill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' },
  verifiedPill: { backgroundColor: 'rgba(21,128,61,0.22)', borderColor: 'rgba(21,128,61,0.25)' },
  rolePillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  heroMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  heroMeta: { color: '#E3EAE5', fontSize: 13, fontWeight: '600' },
  heroProgress: { gap: 8 },
  heroProgressHead: { flexDirection: 'row', justifyContent: 'space-between' },
  heroProgressLabel: { color: '#E3EAE5', fontSize: 12, fontWeight: '700' },
  heroProgressValue: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  heroTrack: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  heroTrackFill: { height: '100%', borderRadius: 4, backgroundColor: '#0B7A48' },
  heroActions: { flexDirection: 'row', gap: 10 },
  heroButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, borderRadius: 12, backgroundColor: '#FFFFFF' },
  heroButtonText: { color: '#15211A', fontSize: 15, fontWeight: '700' },
  heroGhost: { minHeight: 48, paddingHorizontal: 18, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(7,92,54,0.92)' },
  heroGhostText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  stats: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  stat: { flex: 1, padding: 14, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', shadowColor: '#15211A', shadowOpacity: 0.05, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  statValue: { color: '#15211A', fontSize: 22, fontWeight: '700' },
  statLabel: { color: '#5D6A62', fontSize: 12, fontWeight: '600', marginTop: 2 },
  docCard: { gap: 12, padding: 16, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#E3EAE5', marginBottom: 14, shadowColor: '#15211A', shadowOpacity: 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  docHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  docIcon: { width: 50, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  docTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  docTitle: { color: '#15211A', fontSize: 17, fontWeight: '700' },
  docBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: '#F1F5F2' },
  docBadgeText: { color: '#B45309', fontSize: 11, fontWeight: '700' },
  docSub: { color: '#5D6A62', fontSize: 13, fontWeight: '600', marginTop: 2 },
  docTrack: { height: 8, borderRadius: 4, backgroundColor: '#F1F5F2', overflow: 'hidden' },
  docTrackFill: { height: '100%', borderRadius: 4, backgroundColor: '#0B7A48' },
  docChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  docChip: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: '#F1F5F2', borderWidth: 1, borderColor: '#E3EAE5' },
  docChipText: { color: '#B45309', fontSize: 12, fontWeight: '700', flexShrink: 1 },
  docCta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 46, borderRadius: 14, backgroundColor: '#0B7A48' },
  docCtaText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  groupLabel: { color: '#5D6A62', fontSize: 14, fontWeight: '600', marginTop: 8, marginBottom: 8, marginLeft: 6 },
  group: { borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', overflow: 'hidden', marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: '#F1F5F2' },
  rowLast: { borderBottomWidth: 0 },
  rowIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { color: '#15211A', fontSize: 15, fontWeight: '600' },
  rowSub: { color: '#5D6A62', fontSize: 12, fontWeight: '600', marginTop: 2 },
  accountHead: { alignItems: 'center', gap: 12, paddingVertical: 10, marginBottom: 6 },
  accountRing: { width: 112, height: 112, borderRadius: 56, padding: 3 },
  accountAvatar: { flex: 1, borderRadius: 16, backgroundColor: '#F1F5F2', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 4, borderColor: '#FFFFFF' },
  photoLinks: { flexDirection: 'row', gap: 18 },
  photoLink: { color: '#0B7A48', fontSize: 14, fontWeight: '600' },
  photoLinkDanger: { color: '#DC2626' },
  formGroup: { borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAE5', marginBottom: 14, overflow: 'hidden' },
  field: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: '#F1F5F2' },
  fieldLast: { borderBottomWidth: 0 },
  fieldLabel: { color: '#5D6A62', fontSize: 12, fontWeight: '700' },
  input: { minHeight: 40, color: '#15211A', fontSize: 16, fontWeight: '600', paddingVertical: 6 },
  lockedRow: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lockedText: { color: '#15211A', fontSize: 16, fontWeight: '700' },
  smsPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: '#F1F5F2' },
  smsPillText: { color: '#0B7A48', fontSize: 11, fontWeight: '700' },
  saveShadow: { borderRadius: 12, marginTop: 4, marginBottom: 14, shadowColor: '#15211A', shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
  save: { minHeight: 56, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  saveText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
