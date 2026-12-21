// The data layer every role screen reads from: loads, bookings, offers,
import { type BaseLanguage, baseLanguage } from '../../i18n/languages';
// profile, navigation state and the actions that change them.
import { type CompanyDriver } from '../../components/CarrierFleetManager';
import { type ForwarderLoad } from '../../components/ForwarderWorkspace';
import { expiryState, useProfileDocuments } from '../../components/ProfileDocuments';
import { type LocationPoint } from '../../components/locationTypes';
import { type Capacity, claimFits, claimTonnes, computeCapacity, formatTonnes, parseTonnes } from '../../domain/loadCapacity';
import { type KoveXRole } from '../../domain/roleProfiles';
import type { RoleTab } from './tabs';
import { type CancelReason, applyCancel, canCancel, isLiveBooking, isStaleTrip } from '../../domain/bookingCancel';
import { type BidOffer, type BookingRequest, type CargoDimensions, EMPTY_DIMENSIONS, type EditableProfile, type Language, type LoadDraft, type MarketplaceLoad, type PostedLoad, type PriceCurrency, deduplicateBookingRequests, isBidOffer, isBookingRequest, isCargoDimensions, isCompanyDriver, isLoadDraft, isStoredPostedLoad, isValidPickupDate, normalizeBidOffer, normalizePostedLoad } from '../../shared/core';
import { type ChecklistItem, cityOf } from '../../shared/ui';
import { formatNumberWithSpaces, normalizeNumericInput } from '../../utils/numberFormatting';
import { type PaymentUndo, type PaymentUndoReason, type WalletEntry, isWalletEntry, parsePrice, undoNeedsNote, walletKey } from '../../domain/wallet';
import { SAMPLE_LOADS } from '../../domain/sampleLoads';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { Alert, peekTranslation } from '../../i18n';

export type RoleHomeProps = {
  role: KoveXRole | null;
  language: Language;
  fullName: string;
  city: string;
  companyName: string;
  companyTin: string;
  phone: string;
  homeLocation: LocationPoint | null;
  profilePhoto: string | null;
  activeTab: RoleTab;
  onTabChange: (tab: RoleTab) => void;
  onLogout: () => Promise<void>;
  onSelectLanguage: (language: Language) => Promise<void>;
  onSaveProfile: (updates: EditableProfile) => Promise<boolean>;
  onSaveProfilePhoto: (photo: string | null) => Promise<boolean>;
  backHandlerRef: { current: () => boolean };
};

const tomorrowIso = () => {
  const d = new Date(Date.now() + 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function useRoleHome(props: RoleHomeProps) {
  const { role, language, fullName, city, companyName, companyTin, phone, homeLocation, profilePhoto, activeTab, onTabChange, onLogout, onSelectLanguage, onSaveProfile, onSaveProfilePhoto, backHandlerRef } = props;
  const ru = language === 'ru';
  const tajik = language === 'tj';
  const [screen, setScreen] = useState<'main' | 'create' | 'expenses'>('main');
  const [profileSection, setProfileSection] = useState<'overview' | 'language' | 'account' | 'requests' | 'documents' | 'sos'>('overview');
  const { documents, save: saveDocuments } = useProfileDocuments(phone);
  const [profileName, setProfileName] = useState(fullName);
  const [profileCity, setProfileCity] = useState(city);
  const [profileCompanyName, setProfileCompanyName] = useState(companyName);
  const [profileCompanyTin, setProfileCompanyTin] = useState(companyTin);
  const [profileHomeLocation, setProfileHomeLocation] = useState<LocationPoint | null>(homeLocation);
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [originPoint, setOriginPoint] = useState<LocationPoint | null>(null);
  const [destinationPoint, setDestinationPoint] = useState<LocationPoint | null>(null);
  const [cargo, setCargo] = useState('');
  const [weight, setWeight] = useState('');
  const [volume, setVolume] = useState('');
  const [packaging, setPackaging] = useState('');
  const [dims, setDims] = useState<CargoDimensions>(EMPTY_DIMENSIONS);
  const [volumeTouched, setVolumeTouched] = useState(false);
  const [loadingMethods, setLoadingMethods] = useState<string[]>([]);
  const [isAdr, setIsAdr] = useState(false);
  const [adrClass, setAdrClass] = useState('');
  const [trailerType, setTrailerType] = useState('Tent');
  const [freightMode, setFreightMode] = useState<'FTL' | 'LTL'>('FTL');
  const [trucksCount, setTrucksCount] = useState('1');
  const [temperature, setTemperature] = useState('');
  const [pickupDate, setPickupDate] = useState(tomorrowIso);
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<PriceCurrency>('USD');
  const [paymentMethod, setPaymentMethod] = useState<'escrow' | 'cash' | 'bank'>('escrow');
  const [paymentTerms, setPaymentTerms] = useState<'pickup' | 'delivery' | 'days'>('delivery');
  const [createStep, setCreateStep] = useState(0);
  const [priceNegotiable, setPriceNegotiable] = useState(false);
  const [postedLoads, setPostedLoads] = useState<PostedLoad[]>([]);
  const phoneKey = phone.replace(/\D/g, '');
  // Old records have no phone; for them fall back to the name.
  const isMine = (item: { carrierName: string; carrierPhone?: string }) =>
    item.carrierPhone ? item.carrierPhone === phoneKey : item.carrierName === fullName;
  const [loadsReady, setLoadsReady] = useState(false);
  const [draftLoadedForRole, setDraftLoadedForRole] = useState<string | null>(null);
  const [bookingRequests, setBookingRequests] = useState<BookingRequest[]>([]);
  const [submittingBookingLoadId, setSubmittingBookingLoadId] = useState<string | null>(null);
  const bookingSubmissionIds = useRef(new Set<string>());
  const [selectedBooking, setSelectedBooking] = useState<BookingRequest | null>(null);
  const [bidOffers, setBidOffers] = useState<BidOffer[]>([]);
  const [loadSearch, setLoadSearch] = useState('');
  const [marketMapVisible, setMarketMapVisible] = useState(false);
  const [selectedLoad, setSelectedLoad] = useState<MarketplaceLoad | null>(null);
  const [expandedTripId, setExpandedTripId] = useState<string | null>(null);
  const [offerPrice, setOfferPrice] = useState('');
  const [requestTonnes, setRequestTonnes] = useState('');
  const [offerCurrency, setOfferCurrency] = useState<PriceCurrency>('USD');
  const [offerSent, setOfferSent] = useState(false);
  const [companyDrivers, setCompanyDrivers] = useState<CompanyDriver[]>([]);
  const companyDriversKey = `kovex.companyDrivers.${phone.replace(/\D/g, '') || 'company'}`;
  const brokerLeadsKey = `kovex.brokerLeads.${phone.replace(/\D/g, '') || 'broker'}`;
  const driverExpensesKey = `kovex.driverExpenses.${phone.replace(/\D/g, '') || 'driver'}`;
  const [brokerLeadIds, setBrokerLeadIds] = useState<string[]>([]);

  const chooseProfilePhoto = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Ruxsat kerak', 'Profil rasmi tanlash uchun galereyaga ruxsat bering.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        base64: true,
        quality: 0.65,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset?.base64) {
        Alert.alert('Rasm o‘qilmadi', 'Boshqa rasm tanlab qayta urinib ko‘ring.');
        return;
      }
      if (asset.base64.length > 2_500_000) {
        Alert.alert('Rasm hajmi katta', 'Kichikroq rasm tanlab qayta urinib ko‘ring.');
        return;
      }
      const photo = `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`;
      await onSaveProfilePhoto(photo);
    } catch (photoError) {
      console.error('Profile photo selection failed:', photoError);
      Alert.alert('Rasm tanlanmadi', 'Galereyadan rasm olishda xatolik yuz berdi.');
    }
  };

  useEffect(() => {
    setProfileName(fullName);
    setProfileCity(city);
    setProfileCompanyName(companyName);
    setProfileCompanyTin(companyTin);
    setProfileHomeLocation(homeLocation);
  }, [fullName, city, companyName, companyTin, homeLocation]);

  backHandlerRef.current = () => {
    if (activeTab === 'profile' && profileSection !== 'overview') {
      setProfileSection('overview');
      return true;
    }
    if (screen === 'expenses') {
      setScreen('main');
      return true;
    }
    if (selectedBooking) {
      setSelectedBooking(null);
      return true;
    }
    if (screen === 'create') {
      if (createStep > 0) setCreateStep((step) => step - 1);
      else setScreen('main');
      return true;
    }
    if (selectedLoad) {
      setSelectedLoad(null);
      setOfferSent(false);
      return true;
    }
    if (marketMapVisible) {
      setMarketMapVisible(false);
      return true;
    }
    if (activeTab !== 'home') {
      onTabChange('home');
      return true;
    }
    return false;
  };

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(companyDriversKey)
      .then((saved) => {
        if (!active || !saved) return;
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) setCompanyDrivers(parsed.filter(isCompanyDriver));
      })
      .catch((error: unknown) => {
        console.error('Could not load company drivers:', error);
        Alert.alert('Haydovchilarni ochib bo‘lmadi', 'Qayta urinib ko‘ring.');
      });
    return () => { active = false; };
  }, [companyDriversKey]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(brokerLeadsKey)
      .then((saved) => {
        if (!active || !saved) return;
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.every((id) => typeof id === 'string')) setBrokerLeadIds(parsed);
      })
      .catch((error: unknown) => {
        console.error('Could not load broker shortlist:', error);
        Alert.alert('Broker ro‘yxati ochilmadi', 'Qayta urinib ko‘ring.');
      });
    return () => { active = false; };
  }, [brokerLeadsKey]);

  useEffect(() => {
    let active = true;
    const storageKey = `kovex.loadDraft.${role ?? 'unknown'}.${phoneKey}`;
    setDraftLoadedForRole(null);
    AsyncStorage.getItem(storageKey)
      .then((saved) => {
        if (!active || !saved) return;
        const parsed: unknown = JSON.parse(saved);
        if (!isLoadDraft(parsed)) {
          Alert.alert('Qoralama ochilmadi', 'Saqlangan yuk qoralamasi formati noto‘g‘ri.');
          return;
        }
        setOrigin(parsed.origin);
        setDestination(parsed.destination);
        setOriginPoint(parsed.originPoint);
        setDestinationPoint(parsed.destinationPoint);
        setCargo(parsed.cargo);
        setWeight(parsed.weight);
        setVolume(parsed.volume ?? '');
        setPackaging(parsed.packaging ?? '');
        setDims(isCargoDimensions(parsed.dimensions) ? parsed.dimensions : EMPTY_DIMENSIONS);
        setLoadingMethods(Array.isArray(parsed.loadingMethods) ? parsed.loadingMethods : []);
        setIsAdr(parsed.isAdr ?? false);
        setAdrClass(parsed.adrClass ?? '');
        setTrailerType(parsed.trailerType);
        setFreightMode(parsed.freightMode ?? 'FTL');
        setTrucksCount(parsed.trucksCount ?? '1');
        setTemperature(parsed.temperature ?? '');
        setPickupDate(parsed.pickupDate);
        setPrice(parsed.price);
        setCurrency(parsed.currency ?? 'USD');
        setPaymentMethod(parsed.paymentMethod ?? 'escrow');
        setPaymentTerms(parsed.paymentTerms ?? 'delivery');
        setCreateStep(Math.min(1, parsed.createStep));
        setPriceNegotiable(parsed.priceNegotiable);
      })
      .catch((error: unknown) => {
        console.error('Could not restore freight draft:', error);
        Alert.alert('Qoralama ochilmadi', 'Qurilma xotirasidan yuk qoralamasini o‘qib bo‘lmadi.');
      })
      .finally(() => {
        if (active) setDraftLoadedForRole(role ?? 'unknown');
      });
    return () => { active = false; };
  }, [role, phoneKey]);

  useEffect(() => {
    const roleKey = role ?? 'unknown';
    if (draftLoadedForRole !== roleKey) return;
    const draft: LoadDraft = {
      origin,
      destination,
      originPoint,
      destinationPoint,
      cargo,
      weight,
      volume,
      packaging,
      isAdr,
      adrClass,
      trailerType,
      freightMode,
      trucksCount: trucksCount || "1",
      temperature,
      pickupDate,
      price,
      currency,
      paymentMethod,
      paymentTerms,
      createStep,
      priceNegotiable,
      dimensions: dims,
      loadingMethods,
    };
    AsyncStorage.setItem(`kovex.loadDraft.${roleKey}.${phoneKey}`, JSON.stringify(draft)).catch((error: unknown) => {
      console.error('Could not save freight draft:', error);
      Alert.alert('Qoralama saqlanmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
    });
  }, [
    cargo,
    currency,
    createStep,
    dims,
    loadingMethods,
    destination,
    destinationPoint,
    draftLoadedForRole,
    freightMode,
    adrClass,
    isAdr,
    origin,
    originPoint,
    packaging,
    paymentMethod,
    paymentTerms,
    pickupDate,
    price,
    priceNegotiable,
    phoneKey,
    role,
    temperature,
    trailerType,
    trucksCount,
    weight,
    volume,
  ]);

  useEffect(() => {
    AsyncStorage.getItem('kovex.loads')
      .then((saved) => {
        if (saved) {
          const parsed: unknown = JSON.parse(saved);
          if (Array.isArray(parsed)) setPostedLoads(parsed.filter(isStoredPostedLoad).map(normalizePostedLoad));
        }
      })
      .catch((error: unknown) => {
        console.error('Could not load saved freight posts:', error);
        Alert.alert('Saqlangan yuklarni ochib bo‘lmadi', 'Ilovani qayta ochib ko‘ring.');
      })
      .finally(() => setLoadsReady(true));
  }, [role]);

  useEffect(() => {
    let active = true;
    const applySavedRequests = (saved: string | null) => {
      if (!active) return;
      if (!saved) {
        setBookingRequests([]);
        return;
      }
      try {
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) {
          Alert.alert('Bron so‘rovlari ochilmadi', 'Saqlangan ma’lumot formati noto‘g‘ri.');
          return;
        }
        const validRequests = parsed.filter(isBookingRequest);
        const deduplicatedRequests = deduplicateBookingRequests(validRequests);
        setBookingRequests(deduplicatedRequests);
        if (deduplicatedRequests.length !== validRequests.length) {
          AsyncStorage.setItem('kovex.bookingRequests', JSON.stringify(deduplicatedRequests))
            .catch((error: unknown) => {
              console.error('Could not save deduplicated booking requests:', error);
              Alert.alert('Takroriy bronlar tozalanmadi', 'Saqlangan so‘rovlarni yangilashda xatolik yuz berdi.');
            });
        }
      } catch (error) {
        console.error('Could not parse saved booking requests:', error);
        Alert.alert('Bron so‘rovlari ochilmadi', 'Saqlangan ma’lumotni o‘qib bo‘lmadi.');
      }
    };
    const refreshRequests = () => {
      AsyncStorage.getItem('kovex.bookingRequests')
        .then(applySavedRequests)
        .catch((error: unknown) => {
          console.error('Could not load saved booking requests:', error);
          Alert.alert('Bron so‘rovlarini ochib bo‘lmadi', 'Ilovani qayta ochib ko‘ring.');
        });
    };
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === 'kovex.bookingRequests') applySavedRequests(event.newValue);
    };
    const handleWindowFocus = () => refreshRequests();

    refreshRequests();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorageChange);
      window.addEventListener('focus', handleWindowFocus);
    }
    return () => {
      active = false;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorageChange);
        window.removeEventListener('focus', handleWindowFocus);
      }
    };
  }, [activeTab, fullName]);

  useEffect(() => {
    let active = true;
    const applySavedOffers = (saved: string | null) => {
      if (!active) return;
      if (!saved) {
        setBidOffers([]);
        return;
      }
      try {
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) {
          Alert.alert('Narx takliflari ochilmadi', 'Saqlangan ma’lumot formati noto‘g‘ri.');
          return;
        }
        setBidOffers(parsed.filter(isBidOffer).map(normalizeBidOffer));
      } catch (error) {
        console.error('Could not parse saved bid offers:', error);
        Alert.alert('Narx takliflari ochilmadi', 'Saqlangan ma’lumotni o‘qib bo‘lmadi.');
      }
    };
    const refreshOffers = () => {
      AsyncStorage.getItem('kovex.bidOffers')
        .then(applySavedOffers)
        .catch((error: unknown) => {
          console.error('Could not load saved bid offers:', error);
          Alert.alert('Takliflarni ochib bo‘lmadi', 'Ilovani qayta ochib ko‘ring.');
        });
    };
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === 'kovex.bidOffers') applySavedOffers(event.newValue);
    };
    const handleWindowFocus = () => refreshOffers();

    refreshOffers();
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('storage', handleStorageChange);
      window.addEventListener('focus', handleWindowFocus);
    }
    return () => {
      active = false;
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorageChange);
        window.removeEventListener('focus', handleWindowFocus);
      }
    };
  }, [activeTab, fullName]);

  const labels = ru
    ? {
        welcome: 'Добро пожаловать',
        verify: 'Профиль проверяется',
        verifyText: 'Документы проверяются. Большинство функций будут доступны после подтверждения.',
        market: 'Поиск грузов',
        newLoad: 'Создать груз',
        active: 'Активные рейсы',
        none: 'Пока нет активных рейсов',
        home: 'Главная',
        loads: 'Грузы',
        chat: 'Чаты',
        profile: 'Профиль',
      }
    : tajik
      ? {
          welcome: 'Хуш омадед',
          verify: 'Профил тафтиш карда мешавад',
          verifyText: 'Ҳуҷҷатҳо тафтиш карда мешаванд. Пас аз тасдиқ ҳамаи имкониятҳо дастрас мешавад.',
          market: 'Ҷустуҷӯи бор',
          newLoad: 'Бори нав',
          active: 'Рейсҳои фаъол',
          none: 'Ҳоло рейси фаъол нест',
          home: 'Асосӣ',
          loads: 'Борҳо',
          chat: 'Чат',
          profile: 'Профил',
        }
      : {
          welcome: 'Xush kelibsiz',
          verify: 'Profil tekshiruvda',
          verifyText: 'Hujjatlar tekshiruvda. Tasdiqlangach barcha imkoniyatlar ochiladi.',
          market: 'Yuklarni qidirish',
          newLoad: 'Yangi yuk',
          active: 'Faol reyslar',
          none: 'Hozircha faol reys yo‘q',
          home: 'Asosiy',
          loads: 'Yuklar',
          chat: 'Chat',
          profile: 'Profil',
        };
  const languageSettingsTitle = language === 'ru'
    ? 'Язык приложения'
    : language === 'en'
        ? 'App language'
        : tajik
          ? 'Забони барнома'
          : language === 'uz-Cyrl'
            ? 'Илова тили'
            : 'Ilova tili';
  const settingsCopy = language === 'ru'
    ? {
        title: 'Настройки',
        language: 'Язык приложения',
        languageDescription: 'Выберите язык интерфейса',
        account: 'Профиль и аккаунт',
        accountDescription: 'Личные и контактные данные',
        requests: 'Заявки и предложения',
        requestsDescription: 'Статусы бронирований и ценовых предложений',
        requestsEmpty: 'Заявок пока нет',
        back: 'Назад',
        backToHome: 'На главную',
        logout: 'Выйти из аккаунта',
        logoutMessage: 'Вы уверены, что хотите выйти?',
        cancel: 'Отмена',
      }
    : language === 'en'
      ? {
          title: 'Settings',
          language: 'App language',
          languageDescription: 'Choose the interface language',
          account: 'Profile and account',
          accountDescription: 'Personal and contact information',
          requests: 'Requests and offers',
          requestsDescription: 'Booking and price offer status',
          requestsEmpty: 'No requests yet',
          back: 'Back',
          backToHome: 'Home',
          logout: 'Sign out',
          logoutMessage: 'Are you sure you want to sign out?',
          cancel: 'Cancel',
        }
      : tajik
        ? {
            title: 'Танзимот',
            language: 'Забони барнома',
            languageDescription: 'Забони интерфейсро интихоб кунед',
            account: 'Профил ва ҳисоб',
            accountDescription: 'Маълумоти шахсӣ ва тамос',
            requests: 'Дархостҳо ва пешниҳодҳо',
            requestsDescription: 'Ҳолати брон ва пешниҳодҳои нарх',
            requestsEmpty: 'Ҳоло дархост нест',
            back: 'Бозгашт',
            backToHome: 'Ба саҳифаи асосӣ',
            logout: 'Баромадан аз ҳисоб',
            logoutMessage: 'Аз ҳисоб баромадан мехоҳед?',
            cancel: 'Бекор кардан',
          }
        : language === 'uz-Cyrl'
          ? {
              title: 'Созламалар',
              language: 'Илова тили',
              languageDescription: 'Интерфейс тилини танланг',
              account: 'Профил ва ҳисоб',
              accountDescription: 'Шахсий ва алоқа маълумотлари',
              requests: 'Сўровлар ва таклифлар',
              requestsDescription: 'Брон ва нарх таклифлари ҳолати',
              requestsEmpty: 'Ҳозирча сўровлар йўқ',
              back: 'Орқага',
              backToHome: 'Бош саҳифа',
              logout: 'Аккаунтдан чиқиш',
              logoutMessage: 'Аккаунтдан чиқишни тасдиқлайсизми?',
              cancel: 'Бекор қилиш',
            }
          : {
              title: 'Sozlamalar',
              language: 'Ilova tili',
              languageDescription: 'Interfeys tilini tanlang',
              account: 'Profil va hisob',
              accountDescription: 'Shaxsiy va aloqa ma’lumotlari',
              requests: 'So‘rovlar va takliflar',
              requestsDescription: 'Bron va narx takliflari holati',
              requestsEmpty: 'Hozircha so‘rovlar yo‘q',
              back: 'Orqaga',
              backToHome: 'Bosh sahifa',
              logout: 'Akkauntdan chiqish',
              logoutMessage: 'Akkauntdan chiqishni tasdiqlaysizmi?',
              cancel: 'Bekor qilish',
            };
  const tripTabLabel = language === 'ru'
    ? 'Рейсы'
    : language === 'en'
      ? 'Trips'
      : tajik
        ? 'Рейсҳо'
        : language === 'uz-Cyrl'
            ? 'Рейслар'
            : 'Reyslar';
  const companyTabLabel = language === 'ru' ? 'Компания' : language === 'en' ? 'Company' : 'Kompaniya';
  const fleetTabLabel = language === 'ru' ? 'Водители' : language === 'en' ? 'Drivers' : 'Haydovchilar';
  const brokerTabLabel = language === 'ru' ? 'Брокер' : language === 'en' ? 'Broker' : 'Broker';
  const brokerLoadsLabel = language === 'ru' ? 'Подбор грузов' : language === 'en' ? 'Load matching' : 'Yuklarni moslash';

  const roleName = role === 'driver'
    ? (ru ? 'Водитель' : language === 'en' ? 'Driver' : tajik ? 'Ронанда' : language === 'uz-Cyrl' ? 'Ҳайдовчи' : 'Haydovchi')
    : role === 'carrier'
      ? (ru ? 'Транспортная компания' : language === 'en' ? 'Transport company' : tajik ? 'Ширкати нақлиёт' : language === 'uz-Cyrl' ? 'Ташувчи компания' : 'Tashuvchi kompaniya')
      : role === 'forwarder'
        ? (ru ? 'Экспедитор / брокер' : language === 'en' ? 'Freight broker' : tajik ? 'Экспедитор / брокер' : language === 'uz-Cyrl' ? 'Экспедитор / брокер' : 'Ekspeditor / broker')
      : (ru ? 'Владелец груза' : language === 'en' ? 'Cargo owner' : tajik ? 'Соҳиби бор' : language === 'uz-Cyrl' ? 'Юк эгаси' : 'Yuk egasi');

  // Each account sees only its own records: loads by owner phone, requests and offers by carrier phone.
  const myPostedLoads = postedLoads.filter((item) => item.ownerPhone === phoneKey);
  const myLoadIds = new Set(myPostedLoads.map((item) => item.id));
  const driverTripRequests = deduplicateBookingRequests(
    bookingRequests.filter(isMine),
  );
  const driverTripOffersByLoad = new Map<string, BidOffer>();
  bidOffers
    .filter(isMine)
    .forEach((offer) => {
      const existing = driverTripOffersByLoad.get(offer.loadId);
      if (!existing || (Date.parse(offer.createdAt) || 0) >= (Date.parse(existing.createdAt) || 0)) {
        driverTripOffersByLoad.set(offer.loadId, offer);
      }
    });
  const driverTripOffers = [...driverTripOffersByLoad.values()];
  const driverTripLoadIds = [...new Set([
    ...driverTripRequests.map((request) => request.loadId),
    ...driverTripOffers.map((offer) => offer.loadId),
  ])];
  const visibleBookingRequests = role === 'shipper'
    ? bookingRequests.filter((request) => myLoadIds.has(request.loadId))
    : driverTripRequests;
  const visibleBidOffers = role === 'shipper'
    ? bidOffers.filter((offer) => myLoadIds.has(offer.loadId))
    : bidOffers.filter(isMine);
  const profileActivityCount = role === 'carrier'
    ? companyDrivers.length
    : role === 'forwarder'
      ? brokerLeadIds.length
      : role === 'shipper'
        ? myPostedLoads.length
        : driverTripLoadIds.length;
  const activityLabels: Record<BaseLanguage, Record<KoveXRole, string>> = {
    'uz-Latn': { carrier: 'Kompaniya haydovchilari', forwarder: 'Saralangan broker yuklari', shipper: 'Joylangan yuklar', driver: 'Safarlar va narx takliflari' },
    'uz-Cyrl': { carrier: 'Компания ҳайдовчилари', forwarder: 'Сараланган брокер юклари', shipper: 'Жойланган юклар', driver: 'Сафарлар ва нарх таклифлари' },
    ru: { carrier: 'Водители компании', forwarder: 'Отобранные грузы брокера', shipper: 'Размещённые грузы', driver: 'Рейсы и ценовые предложения' },
    tj: { carrier: 'Ронандагони ширкат', forwarder: 'Борҳои интихобшудаи брокер', shipper: 'Борҳои ҷойгиршуда', driver: 'Сафарҳо ва пешниҳодҳои нарх' },
    en: { carrier: 'Company drivers', forwarder: 'Shortlisted broker loads', shipper: 'Posted loads', driver: 'Trips and price offers' },
  };
  const profileActivityLabel = activityLabels[baseLanguage(language)][role ?? 'driver'];
  const uploadedDocuments = documents.filter((item) => item.files.length > 0);
  const expiredDocuments = uploadedDocuments.filter((item) => expiryState(item) === 'expired');
  const profileItems: ChecklistItem[] = [
    { key: 'phone', done: Boolean(phone), label: { uz: 'Telefon SMS orqali tasdiqlangan', ru: 'Телефон подтверждён по SMS', en: 'Phone verified by SMS' } },
    { key: 'name', done: fullName.trim().length >= 3, label: { uz: 'Ism va familiya', ru: 'Имя и фамилия', en: 'Full name' } },
    { key: 'address', done: Boolean(homeLocation), label: { uz: 'Manzil (xaritada)', ru: 'Адрес (на карте)', en: 'Address (on the map)' } },
    { key: 'photo', done: Boolean(profilePhoto), label: { uz: 'Profil rasmi', ru: 'Фото профиля', en: 'Profile photo' } },
    { key: 'documents', done: uploadedDocuments.length > 0, label: { uz: 'Hujjatlar yuklangan', ru: 'Документы загружены', en: 'Documents uploaded' } },
  ];
  const profileDone = profileItems.filter((item) => item.done).length;
  const profileComplete = profileDone === profileItems.length;
  const openProfileFix = () => {
    const firstMissing = profileItems.find((item) => !item.done);
    onTabChange('profile');
    setProfileSection(firstMissing?.key === 'documents' ? 'documents' : 'account');
  };
  // Bulk cargo (grain, sand…) has no places to measure.
  const isBulkCargo = packaging === 'Navalom';
  const autoVolume = !isBulkCargo && Number(dims.length) > 0 && Number(dims.width) > 0 && Number(dims.height) > 0 && Number(dims.places) >= 1
    ? Number(dims.length) * Number(dims.width) * Number(dims.height) * Number(dims.places)
    : 0;
  const oversize = !isBulkCargo && (Number(dims.length) > 13.6 || Number(dims.width) > 2.45 || Number(dims.height) > 2.7);
  // What still blocks the current create step, in plain words; empty means "Continue" works.
  const num = (value: string) => Number(String(value).replace(',', '.'));
  const createMissing: string[] = createStep === 0
    ? [
      !(origin.trim() && originPoint) && 'Yuklash manzili (xaritadan tanlang)',
      !(destination.trim() && destinationPoint) && 'Tushirish manzili (xaritadan tanlang)',
      !isValidPickupDate(pickupDate) && 'Yuklash sanasi',
    ].filter(Boolean) as string[]
    : [
      !cargo.trim() && 'Yuk nomi',
      !(num(weight) > 0) && 'Og‘irligi (tonna)',
      !trailerType && 'Mashina turi',
      trailerType === 'Refrijerator' && !temperature.trim() && 'Harorat',
      !priceNegotiable && !(num(price.replace(/[^\d.,]/g, '')) > 0) && 'Narx (yoki «Narxni tashuvchilar taklif qilsin»)',
      Boolean(volume) && !(num(volume) > 0) && 'Hajm (to‘g‘ri son)',
      isAdr && !adrClass.trim() && 'ADR xavf sinfi',
      Boolean(trucksCount) && !(Number(trucksCount) >= 1 && Number(trucksCount) <= 50) && 'Mashinalar soni (1–50)',
    ].filter(Boolean) as string[];
  const canContinueCreate = createMissing.length === 0;
  const publishLoad = async () => {
    const next: PostedLoad[] = [{
      id: `${Date.now()}`,
      origin: origin.trim(),
      destination: destination.trim(),
      cargo: cargo.trim(),
      weight: weight.trim(),
      volume: ((volumeTouched && volume) || !autoVolume ? volume : String(Math.round(autoVolume * 10) / 10)).trim().replace(',', '.'),
      packaging: packaging.trim(),
      dimensions: isBulkCargo ? undefined : dims,
      loadingMethods,
      isAdr,
      adrClass: adrClass.trim(),
      trailerType,
      freightMode,
      trucksCount: trucksCount || "1",
      temperature: temperature.trim(),
      pickupDate,
      price: priceNegotiable ? '' : price.trim(),
      currency,
      paymentMethod,
      paymentTerms,
      createdAt: new Date().toISOString(),
      ownerPhone: phoneKey,
      ownerName: fullName,
      originPoint: originPoint ?? undefined,
      destinationPoint: destinationPoint ?? undefined,
      lang: language,
    }, ...postedLoads];
    try {
      await AsyncStorage.setItem('kovex.loads', JSON.stringify(next));
    } catch (error) {
      console.error('Could not save freight post:', error);
      Alert.alert('Yuk e’loni saqlanmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
      return;
    }
    setPostedLoads(next);
    resetLoadForm();
    setScreen('main');
    onTabChange('loads');
  };
  const resetLoadForm = () => {
    setOrigin('');
    setDestination('');
    setOriginPoint(null);
    setDestinationPoint(null);
    setCargo('');
    setWeight('');
    setVolume('');
    setPackaging('');
    setDims(EMPTY_DIMENSIONS);
    setVolumeTouched(false);
    setLoadingMethods([]);
    setIsAdr(false);
    setAdrClass('');
    setTrailerType('Tent');
    setFreightMode('FTL');
    setTrucksCount('1');
    setTemperature('');
    setPickupDate(tomorrowIso());
    setPrice('');
    setCurrency('USD');
    setPaymentMethod('escrow');
    setPaymentTerms('delivery');
    setCreateStep(0);
    setPriceNegotiable(false);
  };
  const getDriverBooking = (loadId: string) =>
    bookingRequests.find((request) => request.loadId === loadId && isMine(request));
  const getDriverActiveOffer = (loadId: string) =>
    bidOffers.find((offer) => offer.loadId === loadId && isMine(offer) && offer.status === 'active');
  const openMarketplaceLoad = (load: MarketplaceLoad) => {
    const activeOffer = getDriverActiveOffer(load.id);
    setSelectedLoad(load);
    setOfferPrice(activeOffer?.amount ?? '');
    setOfferCurrency(activeOffer?.currency ?? load.currency ?? 'USD');
    const capacity = capacityOf(load);
    setRequestTonnes(activeOffer?.tonnes ? formatTonnes(activeOffer.tonnes) : capacity.known ? formatTonnes(capacity.remaining) : '');
    setOfferSent(false);
  };
  // How many tonnes the driver asks for. Shows a message and returns null when the amount is not allowed.
  const pickClaimTonnes = (load: MarketplaceLoad): number | undefined | null => {
    const capacity = capacityOf(load);
    if (capacity.full) {
      Alert.alert('Yuk to‘liq olingan', 'Bu yukning hamma qismi boshqa haydovchilar tomonidan olingan.');
      return null;
    }
    if (!capacity.known) return undefined;
    const asked = selectedLoad?.id === load.id ? parseTonnes(requestTonnes) : capacity.remaining;
    if (!asked) {
      Alert.alert('Tonnani kiriting', 'Yukning qancha qismini olishingizni tonnada kiriting.');
      return null;
    }
    if (asked > capacity.remaining + 1e-9) {
      Alert.alert('Bu miqdor qolmagan', `Bu yukdan faqat ${formatTonnes(capacity.remaining)} t qoldi.`);
      return null;
    }
    return asked;
  };
  const selectedLoadBooking = selectedLoad ? getDriverBooking(selectedLoad.id) : undefined;
  const selectedLoadOffer = selectedLoad ? getDriverActiveOffer(selectedLoad.id) : undefined;
  const selectedLoadHasBooking = isLiveBooking(selectedLoadBooking);
  const hasDriverPendingRequest = (loadId: string) => {
    const booking = getDriverBooking(loadId);
    return isLiveBooking(booking) || Boolean(getDriverActiveOffer(loadId));
  };
  // Book at the posted price: confirmed at once, like taking an order in a ride app.
  // A load without a price ("offers wanted") still goes through a price offer.
  const requestBooking = async (load: MarketplaceLoad) => {
    if (bookingSubmissionIds.current.has(load.id)) return;
    const existingBooking = getDriverBooking(load.id);
    if (existingBooking?.status === 'delivered') {
      Alert.alert('Reys yakunlangan', 'Bu yuk allaqachon yetkazilgan. Uni qayta bron qilib bo‘lmaydi.');
      return;
    }
    if (existingBooking?.status === 'accepted') {
      setSelectedLoad(null);
      setOfferSent(false);
      setMarketMapVisible(false);
      if (role === 'driver') openNavigatorFor(existingBooking);
      else { setSelectedBooking(existingBooking); onTabChange('home'); }
      return;
    }
    if (!/\d/.test(load.price)) {
      Alert.alert('Narx kelishiladi', 'Bu yukning narxi ko‘rsatilmagan. Narxingizni yozib, taklif yuboring.');
      return;
    }
    if (getDriverActiveOffer(load.id)) {
      Alert.alert('Taklif yuborilgan', 'Bu yuk uchun faol narx taklifingiz bor. Bitta so‘rov turini tanlang.');
      return;
    }
    if (role === 'driver' && activeTrip && activeTrip.stage < 3 && activeTrip.bookingId !== existingBooking?.id) {
      Alert.alert('Faol reys bor', 'Avval joriy reysni yakunlang, keyin yangi yuk oling.');
      return;
    }
    // After a cancel the driver books afresh: new id, tonnes picked against what is left now.
    const reused = existingBooking?.status === 'cancelled' ? undefined : existingBooking;
    const tonnes = reused?.tonnes ?? pickClaimTonnes(load);
    if (tonnes === null) return;
    const now = new Date().toISOString();
    const booked: BookingRequest = {
      id: reused?.id ?? `${Date.now()}-${load.id}`,
      loadId: load.id,
      route: `${load.from} → ${load.to}`,
      from: load.from,
      to: load.to,
      cargo: load.cargo,
      price: load.price,
      details: load.details,
      carrierName: fullName,
      carrierPhone: phoneKey,
      carrierRole: role ?? undefined,
      ownerPhone: load.ownerPhone,
      ownerName: load.ownerName,
      originPoint: load.originPoint,
      destinationPoint: load.destinationPoint,
      lang: load.lang,
      status: 'accepted',
      tonnes,
      createdAt: reused?.createdAt ?? now,
      updatedAt: now,
    };
    const next = deduplicateBookingRequests(existingBooking
      ? bookingRequests.map((request) => request.id === existingBooking.id ? booked : request)
      : [booked, ...bookingRequests]);
    bookingSubmissionIds.current.add(load.id);
    setSubmittingBookingLoadId(load.id);
    try {
      await AsyncStorage.setItem('kovex.bookingRequests', JSON.stringify(next));
    } catch (error) {
      console.error('Could not save booking:', error);
      Alert.alert('Bron saqlanmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
      return;
    } finally {
      bookingSubmissionIds.current.delete(load.id);
      setSubmittingBookingLoadId((current) => current === load.id ? null : current);
    }
    setBookingRequests(next);
    setSelectedBooking(null);
    setSelectedLoad(null);
    setOfferSent(false);
    setMarketMapVisible(false);
    onTabChange('home');
    if (role === 'driver') {
      saveActiveTrip({ bookingId: booked.id, stage: 0 });
      setNavigatorOpen(true);
    }
  };
  const resolveBooking = async (requestId: string, status: 'accepted' | 'rejected') => {
    const selected = bookingRequests.find((request) => request.id === requestId);
    if (role !== 'shipper' || !selected || selected.status !== 'requested' || !myLoadIds.has(selected.loadId)) return;
    const capacity = capacityForLoadId(selected.loadId);
    if (status === 'accepted' && !claimFits(selected, capacity)) {
      Alert.alert(
        capacity.full ? 'Yuk to‘liq olingan' : 'Qolgan yukka sig‘maydi',
        capacity.full
          ? 'Bu yukning hamma qismi allaqachon tasdiqlangan.'
          : `So‘rov ${formatTonnes(claimTonnes(selected, capacity.total))} t, lekin faqat ${formatTonnes(capacity.remaining)} t qolgan.`,
      );
      return;
    }
    // After accepting, whatever no longer fits into the rest of the load is declined.
    const left = status === 'accepted' && capacity.known ? capacity.remaining - claimTonnes(selected, capacity.total) : 0;
    const stillFits = (claim: { tonnes?: number }) => capacity.known && claimTonnes({ loadId: selected.loadId, ...claim }, capacity.total) <= left + 1e-9;
    const updatedAt = new Date().toISOString();
    const next = deduplicateBookingRequests(bookingRequests.map((request) => {
      if (request.loadId !== selected.loadId) return request;
      if (request.id === requestId) return { ...request, status, updatedAt };
      if (
        request.status === 'requested' &&
        ((status === 'accepted' && !stillFits(request)) || request.carrierName === selected.carrierName)
      ) {
        return { ...request, status: 'rejected' as const, updatedAt };
      }
      return request;
    }));
    const nextOffers = status === 'accepted'
      ? bidOffers.map((offer) =>
        offer.loadId === selected.loadId && offer.status === 'active' && !stillFits(offer)
          ? { ...offer, status: 'rejected' as const }
          : offer,
      )
      : bidOffers;
    try {
      await AsyncStorage.setItem('kovex.bookingRequests', JSON.stringify(next));
      if (status === 'accepted') {
        await AsyncStorage.setItem('kovex.bidOffers', JSON.stringify(nextOffers));
      }
    } catch (error) {
      console.error('Could not update booking request:', error);
      Alert.alert('Bron holati yangilanmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
      return;
    }
    setBookingRequests(next);
    if (status === 'accepted') setBidOffers(nextOffers);
  };
  const sendBidOffer = async (load: MarketplaceLoad) => {
    const amount = normalizeNumericInput(offerPrice);
    if (!amount || Number(amount) <= 0 || !Number.isFinite(Number(amount))) return;
    const existingBooking = getDriverBooking(load.id);
    if (isLiveBooking(existingBooking)) {
      Alert.alert('Bron so‘rovi yuborilgan', 'Bu yuk uchun bron so‘rovingiz bor. Bitta so‘rov turini tanlang.');
      return;
    }
    const tonnes = pickClaimTonnes(load);
    if (tonnes === null) return;
    const existingOffer = bidOffers.find((offer) =>
      offer.loadId === load.id && isMine(offer),
    );
    const next: BidOffer[] = existingOffer
      ? bidOffers.map((offer) => offer.id === existingOffer.id
        ? { ...offer, amount, currency: offerCurrency, tonnes, status: 'active', createdAt: new Date().toISOString() }
        : offer)
      : [{
        id: `${Date.now()}`,
        loadId: load.id,
        carrierName: fullName,
        carrierPhone: phoneKey,
        carrierRole: role ?? undefined,
        ownerName: load.ownerName,
        ownerPhone: load.ownerPhone,
        route: `${load.from} → ${load.to}`,
        cargo: load.cargo,
        amount,
        currency: offerCurrency,
        tonnes,
        createdAt: new Date().toISOString(),
        status: 'active',
      }, ...bidOffers];
    try {
      await AsyncStorage.setItem('kovex.bidOffers', JSON.stringify(next));
    } catch (error) {
      console.error('Could not save bid offer:', error);
      Alert.alert('Narx taklifi yuborilmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
      return;
    }
    setBidOffers(next);
    setOfferSent(true);
  };
  const resolveBidOffer = async (offerId: string, status: 'accepted' | 'rejected') => {
    const selected = bidOffers.find((offer) => offer.id === offerId);
    if (role !== 'shipper' || !selected || selected.status !== 'active' || !myLoadIds.has(selected.loadId)) return;
    const capacity = capacityForLoadId(selected.loadId);
    if (status === 'accepted' && !claimFits(selected, capacity)) {
      Alert.alert(
        capacity.full ? 'Yuk to‘liq olingan' : 'Qolgan yukka sig‘maydi',
        capacity.full
          ? 'Bu yukning hamma qismi allaqachon tasdiqlangan.'
          : `Taklif ${formatTonnes(claimTonnes(selected, capacity.total))} t, lekin faqat ${formatTonnes(capacity.remaining)} t qolgan.`,
      );
      return;
    }
    const left = status === 'accepted' && capacity.known ? capacity.remaining - claimTonnes(selected, capacity.total) : 0;
    const stillFits = (claim: { tonnes?: number }) => capacity.known && claimTonnes({ loadId: selected.loadId, ...claim }, capacity.total) <= left + 1e-9;
    const next = bidOffers.map((offer) => {
      if (offer.id === offerId) return { ...offer, status };
      if (status === 'accepted' && offer.loadId === selected.loadId && offer.status === 'active' && !stillFits(offer)) {
        return { ...offer, status: 'rejected' as const };
      }
      return offer;
    });
    const nextBookings = status === 'accepted'
      ? bookingRequests.map((request) =>
        request.loadId === selected.loadId && request.status === 'requested' && !stillFits(request)
          ? { ...request, status: 'rejected' as const, updatedAt: new Date().toISOString() }
          : request,
      )
      : bookingRequests;
    try {
      await AsyncStorage.setItem('kovex.bidOffers', JSON.stringify(next));
      if (nextBookings !== bookingRequests) await AsyncStorage.setItem('kovex.bookingRequests', JSON.stringify(nextBookings));
    } catch (error) {
      console.error('Could not resolve freight offer:', error);
      Alert.alert('Taklif holati saqlanmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
      return;
    }
    setBidOffers(next);
    if (nextBookings !== bookingRequests) setBookingRequests(nextBookings);
  };
  const allMarketplaceLoads: MarketplaceLoad[] = [
    ...SAMPLE_LOADS,
    ...postedLoads.map((item) => ({
      id: item.id,
      from: cityOf(item.origin),
      to: cityOf(item.destination),
      cargo: `${item.cargo} · ${item.weight} t${item.volume ? ` · ${item.volume} m³` : ''}`,
      price: item.price ? `${formatNumberWithSpaces(item.price)} ${item.currency}` : 'Takliflar kutiladi',
      currency: item.currency,
      details: [
        `${item.trailerType} · ${item.freightMode} · ${item.trucksCount} ta mashina`,
        `Yuklash sanasi: ${item.pickupDate}`,
        item.packaging ? `Qadoq: ${item.packaging}` : '',
        item.dimensions ? `O‘lcham: ${item.dimensions.length}×${item.dimensions.width}×${item.dimensions.height} m · ${item.dimensions.places} joy` : '',
        item.loadingMethods?.length ? `Yuklash: ${item.loadingMethods.join(', ').toLowerCase()}` : '',
        item.temperature ? `Harorat: ${item.temperature}` : '',
        item.isAdr ? `Xavfli yuk: ADR ${item.adrClass}` : 'Xavfli yuk: yo‘q',
        `To‘lov: ${item.paymentMethod === 'escrow' ? 'Eskrou' : item.paymentMethod === 'cash' ? 'Naqd' : 'Bank'} · ${item.paymentTerms === 'pickup' ? 'yuklashda' : item.paymentTerms === 'days' ? '7 kun ichida' : 'yetkazishda'}`,
      ].filter(Boolean).join(' · '),
      ownerPhone: item.ownerPhone,
      ownerName: item.ownerName,
      originPoint: item.originPoint,
      destinationPoint: item.destinationPoint,
      totalTonnes: parseTonnes(item.weight),
      lang: item.lang,
    })),
  ];
  const capacityClaims = [...bookingRequests, ...bidOffers];
  const capacityOf = (load: MarketplaceLoad): Capacity => computeCapacity(load.totalTonnes, load.id, capacityClaims);
  const capacityForLoadId = (loadId: string): Capacity => {
    const load = allMarketplaceLoads.find((item) => item.id === loadId);
    return computeCapacity(load?.totalTonnes, loadId, capacityClaims);
  };
  // A load stays on the market until every tonne of it is taken.
  const marketplaceLoads = allMarketplaceLoads.filter((item) =>
    !capacityOf(item).full &&
    `${item.from} ${item.to} ${item.cargo} ${item.price}`.toLowerCase().includes(loadSearch.trim().toLowerCase()),
  );
  const forwarderLoads: ForwarderLoad[] = marketplaceLoads.map(({ id, from, to, cargo, price }) => ({
    id,
    from,
    to,
    cargo,
    price,
  }));
  const requestActivityLoadIds = [...new Set([
    ...visibleBookingRequests.map((request) => request.loadId),
    ...visibleBidOffers.map((offer) => offer.loadId),
  ])];
  const saveCompanyDrivers = async (next: CompanyDriver[]) => {
    try {
      await AsyncStorage.setItem(companyDriversKey, JSON.stringify(next));
      setCompanyDrivers(next);
      return true;
    } catch (error) {
      console.error('Could not save company drivers:', error);
      Alert.alert('Haydovchi saqlanmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
      return false;
    }
  };
  const addCompanyDriver = async (driver: Omit<CompanyDriver, 'id'>) => {
    if (companyDrivers.some((existing) => existing.plate.toUpperCase() === driver.plate.toUpperCase())) {
      Alert.alert('Davlat raqami band', 'Bu mashina raqami kompaniya ro‘yxatida bor.');
      return false;
    }
    return saveCompanyDrivers([{ ...driver, id: `${Date.now()}` }, ...companyDrivers]);
  };
  const removeCompanyDriver = async (driverId: string) =>
    saveCompanyDrivers(companyDrivers.filter((driver) => driver.id !== driverId));
  const saveForwarderLoad = async (load: ForwarderLoad) => {
    if (brokerLeadIds.includes(load.id)) return;
    const next = [load.id, ...brokerLeadIds];
    try {
      await AsyncStorage.setItem(brokerLeadsKey, JSON.stringify(next));
      setBrokerLeadIds(next);
    } catch (error) {
      console.error('Could not save broker shortlist:', error);
      Alert.alert('Yuk ro‘yxatga qo‘shilmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
    }
  };
  // ---- Driver online mode: incoming orders, slide to accept, navigator ----
  const activeTripKey = `kovex.activeTrip.${phoneKey}`;
  const [online, setOnline] = useState(false);
  const [skippedOrders, setSkippedOrders] = useState<string[]>([]);
  const [orderReady, setOrderReady] = useState(false);
  // SOS beats new orders: no order card may appear while the driver holds SOS or
  // the SOS sheet is open, and the card's own SOS button pauses orders for a
  // minute so the big SOS button on home is free to hold.
  const [sosBusy, setSosBusy] = useState(false);
  const [sosPaused, setSosPaused] = useState(false);
  useEffect(() => {
    if (!sosPaused || sosBusy) return undefined;
    const timer = setTimeout(() => setSosPaused(false), 60000);
    return () => clearTimeout(timer);
  }, [sosPaused, sosBusy]);
  const [activeTrip, setActiveTrip] = useState<{ bookingId: string; stage: number } | null>(null);
  const [navigatorOpen, setNavigatorOpen] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(activeTripKey)
      .then((saved) => {
        const parsed: unknown = saved ? JSON.parse(saved) : null;
        if (parsed && typeof parsed === 'object' && typeof (parsed as { bookingId?: unknown }).bookingId === 'string') {
          setActiveTrip(parsed as { bookingId: string; stage: number });
        } else setActiveTrip(null);
      })
      .catch(() => setActiveTrip(null));
  }, [activeTripKey]);
  // ---- Driver wallet: one entry per delivered trip ----
  const [walletEntries, setWalletEntries] = useState<WalletEntry[]>([]);
  const driverWalletKey = walletKey(phoneKey);
  useEffect(() => {
    AsyncStorage.getItem(driverWalletKey)
      .then((saved) => {
        const parsed: unknown = saved ? JSON.parse(saved) : [];
        setWalletEntries(Array.isArray(parsed) ? parsed.filter(isWalletEntry) : []);
      })
      .catch(() => setWalletEntries([]));
  }, [driverWalletKey]);
  const saveWallet = (update: (current: WalletEntry[]) => WalletEntry[]) => {
    setWalletEntries((current) => {
      const next = update(current);
      AsyncStorage.setItem(driverWalletKey, JSON.stringify(next))
        .catch((error: unknown) => console.error('Could not save wallet:', error));
      return next;
    });
  };
  const recordTripEarning = (booking: BookingRequest) => {
    const money = parsePrice(booking.price);
    if (!money) return;
    saveWallet((current) => current.some((entry) => entry.bookingId === booking.id) ? current : [{
      id: `w-${booking.id}`,
      bookingId: booking.id,
      route: booking.route,
      cargo: booking.cargo,
      amount: money.amount,
      currency: money.currency,
      completedAt: new Date().toISOString(),
      paid: false,
      verified: true,
    }, ...current]);
  };
  /** Marking paid needs nothing; taking it back needs a reason, which is kept with the trip. */
  const toggleWalletPaid = (id: string, undo?: { reason: PaymentUndoReason; note?: string }) => {
    const now = new Date().toISOString();
    saveWallet((current) => current.map((entry) => {
      if (entry.id !== id) return entry;
      if (!entry.paid) return { ...entry, paid: true, paidAt: now };
      const note = undo?.note?.trim();
      if (!undo || (undoNeedsNote(undo.reason) && !note)) return entry;
      const record: PaymentUndo = { at: now, reason: undo.reason, ...(note ? { note } : {}), ...(entry.paidAt ? { paidAt: entry.paidAt } : {}) };
      return { ...entry, paid: false, paidAt: undefined, paymentUndos: [...(entry.paymentUndos ?? []), record] };
    }));
  };

  // A delivered booking is final: it leaves the active trips and cannot be restarted.
  const markBookingDelivered = (bookingId: string) => {
    const now = new Date().toISOString();
    setBookingRequests((current) => {
      const next = current.map((request) =>
        request.id === bookingId && request.status === 'accepted'
          ? { ...request, status: 'delivered' as const, deliveredAt: now, updatedAt: now }
          : request,
      );
      AsyncStorage.setItem('kovex.bookingRequests', JSON.stringify(next))
        .catch((error: unknown) => console.error('Could not save delivered trip:', error));
      return next;
    });
  };
  // Stamped once the cargo is on the truck, so no other screen can offer "cancel" afterwards.
  const markBookingLoaded = (bookingId: string) => {
    const now = new Date().toISOString();
    setBookingRequests((current) => {
      if (!current.some((request) => request.id === bookingId && request.status === 'accepted' && !request.loadedAt)) return current;
      const next = current.map((request) =>
        request.id === bookingId && request.status === 'accepted' && !request.loadedAt
          ? { ...request, loadedAt: now, updatedAt: now }
          : request,
      );
      AsyncStorage.setItem('kovex.bookingRequests', JSON.stringify(next))
        .catch((error: unknown) => console.error('Could not save loaded trip:', error));
      return next;
    });
  };
  const saveActiveTrip = (next: { bookingId: string; stage: number } | null) => {
    if (next && next.stage === 2) markBookingLoaded(next.bookingId);
    if (next && next.stage >= 3) {
      const finished = bookingRequests.find((request) => request.id === next.bookingId);
      if (finished) recordTripEarning(finished);
      markBookingDelivered(next.bookingId);
    }
    setActiveTrip(next);
    (next ? AsyncStorage.setItem(activeTripKey, JSON.stringify(next)) : AsyncStorage.removeItem(activeTripKey))
      .catch((error: unknown) => console.error('Could not save active trip:', error));
  };
  const activeTripBooking = activeTrip ? bookingRequests.find((request) => request.id === activeTrip.bookingId) : undefined;
  // A trip left pointing at a cancelled booking (app killed between the two writes) would block new loads.
  useEffect(() => {
    if (!isStaleTrip(activeTrip, bookingRequests)) return;
    setNavigatorOpen(false);
    setActiveTrip(null);
    AsyncStorage.removeItem(activeTripKey).catch((error: unknown) => console.error('Could not clear stale trip:', error));
  }, [activeTrip, bookingRequests, activeTripKey]);
  const incomingOrder = role === 'driver' && online && orderReady && !sosBusy && !sosPaused && screen === 'main' && !navigatorOpen && !activeTrip
    ? marketplaceLoads.find((load) => !skippedOrders.includes(load.id) && !getDriverBooking(load.id) && !getDriverActiveOffer(load.id))
    : undefined;
  // A new order card shows a couple of seconds after going online or skipping one.
  useEffect(() => {
    if (!online) { setOrderReady(false); return undefined; }
    setOrderReady(false);
    const timer = setTimeout(() => setOrderReady(true), 2500);
    return () => clearTimeout(timer);
  }, [online, skippedOrders.length]);
  const skipOrder = useCallback((id: string) => setSkippedOrders((list) => list.includes(id) ? list : [...list, id]), []);
  const acceptOrder = async (id: string) => {
    const load = marketplaceLoads.find((item) => item.id === id);
    if (!load) return;
    const capacity = capacityOf(load);
    if (capacity.known && capacity.remaining <= 0) {
      Alert.alert('Yuk olib bo‘lingan', 'Bu yukni boshqa tashuvchi olib bo‘ldi.');
      skipOrder(id);
      return;
    }
    const now = new Date().toISOString();
    const booking: BookingRequest = {
      id: `${Date.now()}-${load.id}`,
      loadId: load.id,
      route: `${load.from} → ${load.to}`,
      from: load.from,
      to: load.to,
      cargo: load.cargo,
      price: load.price,
      details: load.details,
      carrierName: fullName,
      carrierPhone: phoneKey,
      carrierRole: role ?? undefined,
      ownerPhone: load.ownerPhone,
      ownerName: load.ownerName,
      originPoint: load.originPoint,
      destinationPoint: load.destinationPoint,
      lang: load.lang,
      // Taken straight from the order card: the driver takes what is left of the load.
      status: 'accepted',
      tonnes: capacity.known ? capacity.remaining : undefined,
      createdAt: now,
      updatedAt: now,
    };
    const next = deduplicateBookingRequests([booking, ...bookingRequests]);
    try {
      await AsyncStorage.setItem('kovex.bookingRequests', JSON.stringify(next));
    } catch (error) {
      console.error('Could not save accepted order:', error);
      Alert.alert('Buyurtma saqlanmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
      return;
    }
    setBookingRequests(next);
    saveActiveTrip({ bookingId: booking.id, stage: 0 });
    setNavigatorOpen(true);
  };
  // Driver takes a booking back: a waiting request is withdrawn, an accepted one is
  // cancelled with a reason until the cargo is loaded (stage 2). Frees the load and the trip.
  const cancelBooking = async (bookingId: string, input: { reason?: CancelReason; note?: string }) => {
    const booking = bookingRequests.find((request) => request.id === bookingId);
    if (!booking || !isMine(booking)) return;
    const tripStage = activeTrip?.bookingId === bookingId ? activeTrip.stage : null;
    const kind = canCancel(booking.status, tripStage, booking.loadedAt);
    if (kind === 'loaded') {
      Alert.alert('Yuk mashinada', 'Yuk mashinada. Bekor qilish uchun yuk egasi bilan bog‘laning.');
      return;
    }
    if (!kind || (kind === 'cancel' && !input.reason)) return;
    const cancelled = applyCancel(booking, { ...input, at: new Date().toISOString() });
    const next = bookingRequests.map((request) => request.id === bookingId ? cancelled : request);
    try {
      await AsyncStorage.setItem('kovex.bookingRequests', JSON.stringify(next));
    } catch (error) {
      console.error('Could not cancel booking:', error);
      Alert.alert('Bron bekor qilinmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
      return;
    }
    setBookingRequests(next);
    if (selectedBooking?.id === bookingId) setSelectedBooking(cancelled);
    if (activeTrip?.bookingId === bookingId) {
      setNavigatorOpen(false);
      saveActiveTrip(null);
    }
  };
  const openNavigatorFor = (booking: BookingRequest) => {
    if (booking.status !== 'accepted') return;
    if (!activeTrip || activeTrip.bookingId !== booking.id) saveActiveTrip({ bookingId: booking.id, stage: 0 });
    setNavigatorOpen(true);
  };

  const confirmLogout = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(peekTranslation(settingsCopy.logoutMessage))) void onLogout();
      return;
    }
    Alert.alert(settingsCopy.logout, settingsCopy.logoutMessage, [
      { text: settingsCopy.cancel, style: 'cancel' },
      { text: settingsCopy.logout, style: 'destructive', onPress: () => { void onLogout(); } },
    ]);
  };

  // Carrier company: hand a load the company took to one of its drivers.
  const assignDriver = async (bookingId: string, driver: CompanyDriver | null) => {
    const next = bookingRequests.map((request) => request.id === bookingId && isMine(request)
      ? { ...request, assignedDriver: driver ? { id: driver.id, name: driver.fullName, plate: driver.plate } : undefined, updatedAt: new Date().toISOString() }
      : request);
    try {
      await AsyncStorage.setItem('kovex.bookingRequests', JSON.stringify(next));
      setBookingRequests(next);
    } catch (error) {
      console.error('Could not assign driver:', error);
      Alert.alert('Haydovchi biriktirilmadi', 'Qurilma xotirasiga saqlashda xatolik yuz berdi.');
    }
  };
  // One "Back" for every inner screen: it does exactly what the phone's back button does.
  const canGoBack = screen !== 'main' || activeTab !== 'home' || Boolean(selectedLoad) || Boolean(selectedBooking) || marketMapVisible;
  const goBack = () => { backHandlerRef.current(); };

  return {
    assignDriver,
    canGoBack,
    goBack,
    role,
    language,
    fullName,
    city,
    companyName,
    companyTin,
    phone,
    homeLocation,
    profilePhoto,
    activeTab,
    onTabChange,
    onLogout,
    onSelectLanguage,
    onSaveProfile,
    onSaveProfilePhoto,
    backHandlerRef,
    ru,
    tajik,
    screen,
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
    origin,
    setOrigin,
    destination,
    setDestination,
    originPoint,
    setOriginPoint,
    destinationPoint,
    setDestinationPoint,
    cargo,
    setCargo,
    weight,
    setWeight,
    volume,
    setVolume,
    packaging,
    setPackaging,
    dims,
    setDims,
    volumeTouched,
    setVolumeTouched,
    loadingMethods,
    setLoadingMethods,
    isAdr,
    setIsAdr,
    adrClass,
    setAdrClass,
    trailerType,
    setTrailerType,
    freightMode,
    setFreightMode,
    trucksCount,
    setTrucksCount,
    temperature,
    setTemperature,
    pickupDate,
    setPickupDate,
    price,
    setPrice,
    currency,
    setCurrency,
    paymentMethod,
    setPaymentMethod,
    paymentTerms,
    setPaymentTerms,
    createStep,
    setCreateStep,
    priceNegotiable,
    setPriceNegotiable,
    postedLoads,
    setPostedLoads,
    phoneKey,
    isMine,
    loadsReady,
    setLoadsReady,
    draftLoadedForRole,
    setDraftLoadedForRole,
    bookingRequests,
    setBookingRequests,
    submittingBookingLoadId,
    setSubmittingBookingLoadId,
    bookingSubmissionIds,
    selectedBooking,
    setSelectedBooking,
    bidOffers,
    setBidOffers,
    loadSearch,
    setLoadSearch,
    marketMapVisible,
    setMarketMapVisible,
    selectedLoad,
    setSelectedLoad,
    expandedTripId,
    setExpandedTripId,
    offerPrice,
    setOfferPrice,
    requestTonnes,
    setRequestTonnes,
    offerCurrency,
    setOfferCurrency,
    offerSent,
    setOfferSent,
    companyDrivers,
    setCompanyDrivers,
    companyDriversKey,
    brokerLeadsKey,
    driverExpensesKey,
    brokerLeadIds,
    setBrokerLeadIds,
    chooseProfilePhoto,
    labels,
    languageSettingsTitle,
    settingsCopy,
    tripTabLabel,
    companyTabLabel,
    fleetTabLabel,
    brokerTabLabel,
    brokerLoadsLabel,
    roleName,
    myPostedLoads,
    myLoadIds,
    driverTripRequests,
    driverTripOffersByLoad,
    driverTripOffers,
    driverTripLoadIds,
    visibleBookingRequests,
    visibleBidOffers,
    profileActivityCount,
    activityLabels,
    profileActivityLabel,
    uploadedDocuments,
    expiredDocuments,
    profileItems,
    profileDone,
    profileComplete,
    openProfileFix,
    isBulkCargo,
    autoVolume,
    oversize,
    canContinueCreate,
    createMissing,
    publishLoad,
    resetLoadForm,
    getDriverBooking,
    getDriverActiveOffer,
    openMarketplaceLoad,
    pickClaimTonnes,
    selectedLoadBooking,
    selectedLoadOffer,
    selectedLoadHasBooking,
    hasDriverPendingRequest,
    requestBooking,
    resolveBooking,
    sendBidOffer,
    resolveBidOffer,
    allMarketplaceLoads,
    capacityClaims,
    capacityOf,
    capacityForLoadId,
    marketplaceLoads,
    forwarderLoads,
    requestActivityLoadIds,
    saveCompanyDrivers,
    addCompanyDriver,
    removeCompanyDriver,
    saveForwarderLoad,
    activeTripKey,
    online,
    setOnline,
    skippedOrders,
    setSkippedOrders,
    orderReady,
    setOrderReady,
    activeTrip,
    setActiveTrip,
    navigatorOpen,
    setNavigatorOpen,
    saveActiveTrip,
    activeTripBooking,
    cancelBooking,
    incomingOrder,
    skipOrder,
    sosBusy,
    setSosBusy,
    sosPaused,
    setSosPaused,
    acceptOrder,
    openNavigatorFor,
    walletEntries,
    toggleWalletPaid,
    confirmLogout,
  };
}

export type RoleHomeApi = ReturnType<typeof useRoleHome>;
