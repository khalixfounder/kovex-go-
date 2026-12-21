// Shared types, validators and constants used by every role.
import { type CompanyDriver } from '../components/CarrierFleetManager';
import { type LocationPoint } from '../components/locationTypes';
import { type KoveXRole, isKoveXRole } from '../domain/roleProfiles';
import { isVehicleBodyType } from '../domain/vehicleCatalog';
import { type CancelReason, isCancelReason } from '../domain/bookingCancel';
import { isLanguage } from '../i18n/languages';


export type Language = 'uz-Latn' | 'uz-Cyrl' | 'ru' | 'tj' | 'en' | 'kk' | 'ky' | 'tk' | 'tr' | 'az';
export type AuthStep = 'language' | 'phone' | 'otp' | 'role' | 'profile' | 'home';
export type PriceCurrency = 'UZS' | 'USD' | 'RUB' | 'TJS' | 'KZT';

export const languageOptions: { value: Language; label: string }[] = [
  { value: 'uz-Latn', label: 'O‘zbekcha' },
  { value: 'uz-Cyrl', label: 'Ўзбекча' },
  { value: 'ru', label: 'Русский' },
  { value: 'tj', label: 'Тоҷикӣ' },
  { value: 'en', label: 'English' },
  { value: 'kk', label: 'Қазақша' },
  { value: 'ky', label: 'Кыргызча' },
  { value: 'tk', label: 'Türkmençe' },
  { value: 'tr', label: 'Türkçe' },
  { value: 'az', label: 'Azərbaycan' },
];

export type CountryCode = {
  code: string;
  name: string;
  flag: string;
  dialCode: string;
  languages: Language[];
};

export type CargoDimensions = { length: string; width: string; height: string; places: string };
export const EMPTY_DIMENSIONS: CargoDimensions = { length: '', width: '', height: '', places: '' };
export const CARGO_TYPES = ['Meva-sabzavot', 'Oziq-ovqat', 'Qurilish mollari', 'Tekstil', 'Maishiy texnika', 'Mebel', 'Metall', 'Kimyoviy mahsulot'];
export const PACKAGING_TYPES = ['Palleta', 'Quti', 'Qop', 'Rulon', 'Bochka', 'Navalom'];
export const LOADING_METHODS = ['Orqadan', 'Yon tomondan', 'Tepadan'];

export function isCargoDimensions(value: unknown): value is CargoDimensions {
  if (typeof value !== 'object' || value === null) return false;
  const dims = value as Record<string, unknown>;
  return ['length', 'width', 'height', 'places'].every((key) => typeof dims[key] === 'string');
}

export type PostedLoad = {
  id: string;
  origin: string;
  destination: string;
  cargo: string;
  weight: string;
  volume: string;
  packaging: string;
  isAdr: boolean;
  adrClass: string;
  trailerType: string;
  freightMode: 'FTL' | 'LTL';
  trucksCount: string;
  temperature: string;
  pickupDate: string;
  price: string;
  currency: PriceCurrency;
  paymentMethod: 'escrow' | 'cash' | 'bank';
  paymentTerms: 'pickup' | 'delivery' | 'days';
  createdAt: string;
  contactPhone?: string;
  /** One place: length × width × height in metres, and how many places. */
  dimensions?: CargoDimensions;
  loadingMethods?: string[];
  /** Digits of the shipper's phone: whose load this is. */
  ownerPhone?: string;
  ownerName?: string;
  originPoint?: LocationPoint;
  destinationPoint?: LocationPoint;
  /** Language the shipper wrote the load in. */
  lang?: Language;
};

export type LoadDraft = {
  origin: string;
  destination: string;
  originPoint: LocationPoint | null;
  destinationPoint: LocationPoint | null;
  cargo: string;
  weight: string;
  volume?: string;
  packaging?: string;
  isAdr?: boolean;
  adrClass?: string;
  trailerType: string;
  freightMode?: 'FTL' | 'LTL';
  trucksCount?: string;
  temperature?: string;
  pickupDate: string;
  price: string;
  currency?: PriceCurrency;
  paymentMethod?: 'escrow' | 'cash' | 'bank';
  paymentTerms?: 'pickup' | 'delivery' | 'days';
  createStep: number;
  dimensions?: CargoDimensions;
  loadingMethods?: string[];
  priceNegotiable: boolean;
};

export type MarketplaceLoad = {
  id: string;
  from: string;
  to: string;
  cargo: string;
  price: string;
  currency?: PriceCurrency;
  details?: string;
  ownerPhone?: string;
  ownerName?: string;
  originPoint?: LocationPoint;
  destinationPoint?: LocationPoint;
  /** Total weight in tonnes; lets several trucks share the load. */
  totalTonnes?: number;
  /** Language the shipper wrote the load in. */
  lang?: Language;
};

export type BookingRequest = {
  id: string;
  loadId: string;
  route: string;
  from?: string;
  to?: string;
  cargo: string;
  price: string;
  details?: string;
  carrierName: string;
  carrierPhone?: string;
  carrierRole?: string;
  ownerPhone?: string;
  ownerName?: string;
  originPoint?: LocationPoint;
  destinationPoint?: LocationPoint;
  /** delivered: the driver finished the trip (pickup, loading, drop-off proofs). Final. */
  status: 'requested' | 'accepted' | 'rejected' | 'delivered' | 'cancelled';
  deliveredAt?: string;
  /** cancelled: the driver withdrew a request or cancelled before loading. */
  cancelledAt?: string;
  cancelReason?: CancelReason;
  cancelNote?: string;
  /** Set when the trip passes loading (stage 2): from then on the driver cannot cancel. */
  loadedAt?: string;
  /** Tonnes the driver takes; missing means the whole load. */
  tonnes?: number;
  createdAt: string;
  updatedAt?: string;
  /** Carrier company: which of its drivers runs this load. */
  assignedDriver?: { id: string; name: string; plate: string };
  /** Language of the load text copied into the booking (cargo, details). */
  lang?: Language;
};

export type BidOffer = {
  id: string;
  loadId: string;
  carrierName: string;
  route?: string;
  cargo?: string;
  carrierPhone?: string;
  carrierRole?: string;
  ownerName?: string;
  ownerPhone?: string;
  amount: string;
  currency?: PriceCurrency;
  createdAt: string;
  status?: 'active' | 'accepted' | 'rejected';
  /** Tonnes the driver offers to take; missing means the whole load. */
  tonnes?: number;
};

export type StoredSession = {
  role: KoveXRole;
  fullName: string;
  city: string;
  companyName: string;
  companyTin: string;
  phone: string;
  countryCode: string;
  language: Language;
  homeLocation?: LocationPoint;
};

export type EditableProfile = Pick<StoredSession, 'fullName' | 'city' | 'companyName' | 'companyTin'> & {
  homeLocation: LocationPoint | null;
};

export function getProfilePhotoKey(phone: string, countryCode: string) {
  return `kovex.profilePhoto.${`${countryCode}${phone}`.replace(/\D/g, '')}`;
}

export function isStoredSession(value: unknown): value is StoredSession {
  if (typeof value !== 'object' || value === null) return false;
  const session = value as Record<string, unknown>;
  return ['role', 'fullName', 'city', 'companyName', 'companyTin', 'phone', 'countryCode']
    .every((key) => typeof session[key] === 'string') &&
    isKoveXRole(session.role) &&
    isLanguage(session.language) &&
    (session.homeLocation === undefined || isLocationPoint(session.homeLocation));
}

export type StoredPostedLoad = Pick<PostedLoad, 'id' | 'origin' | 'destination' | 'cargo' | 'price' | 'createdAt'> & Record<string, unknown>;

export function isStoredPostedLoad(value: unknown): value is StoredPostedLoad {
  if (typeof value !== 'object' || value === null) return false;
  const load = value as Record<string, unknown>;
  return ['id', 'origin', 'destination', 'cargo', 'price', 'createdAt']
    .every((key) => typeof load[key] === 'string');
}

export function normalizePostedLoad(load: StoredPostedLoad): PostedLoad {
  return {
    id: load.id,
    origin: load.origin,
    destination: load.destination,
    cargo: load.cargo,
    weight: typeof load.weight === 'string' ? load.weight : '',
    volume: typeof load.volume === 'string' ? load.volume : '',
    packaging: typeof load.packaging === 'string' ? load.packaging : '',
    isAdr: load.isAdr === true,
    adrClass: typeof load.adrClass === 'string' ? load.adrClass : '',
    trailerType: typeof load.trailerType === 'string' ? load.trailerType : 'Tent',
    freightMode: load.freightMode === 'LTL' ? 'LTL' : 'FTL',
    trucksCount: typeof load.trucksCount === 'string' ? load.trucksCount : '1',
    temperature: typeof load.temperature === 'string' ? load.temperature : '',
    pickupDate: typeof load.pickupDate === 'string' ? load.pickupDate : '',
    price: load.price,
    currency: load.currency === 'UZS' || load.currency === 'RUB' || load.currency === 'TJS' || load.currency === 'KZT'
      ? load.currency
      : 'USD',
    paymentMethod: load.paymentMethod === 'cash' || load.paymentMethod === 'bank' ? load.paymentMethod : 'escrow',
    paymentTerms: load.paymentTerms === 'pickup' || load.paymentTerms === 'days' ? load.paymentTerms : 'delivery',
    createdAt: load.createdAt,
    ownerPhone: typeof load.ownerPhone === 'string' ? load.ownerPhone : undefined,
    dimensions: isCargoDimensions(load.dimensions) ? load.dimensions : undefined,
    loadingMethods: Array.isArray(load.loadingMethods) ? load.loadingMethods.filter((item): item is string => typeof item === 'string') : undefined,
    ownerName: typeof load.ownerName === 'string' ? load.ownerName : undefined,
    originPoint: isLocationPoint(load.originPoint) ? load.originPoint : undefined,
    destinationPoint: isLocationPoint(load.destinationPoint) ? load.destinationPoint : undefined,
    lang: isLanguage(load.lang) ? load.lang : undefined,
  };
}

export function isLocationPoint(value: unknown): value is LocationPoint {
  if (typeof value !== 'object' || value === null) return false;
  const point = value as Record<string, unknown>;
  return typeof point.label === 'string' &&
    typeof point.latitude === 'number' &&
    Number.isFinite(point.latitude) &&
    typeof point.longitude === 'number' &&
    Number.isFinite(point.longitude);
}

export function isLoadDraft(value: unknown): value is LoadDraft {
  if (typeof value !== 'object' || value === null) return false;
  const draft = value as Record<string, unknown>;
  return typeof draft.origin === 'string' &&
    typeof draft.destination === 'string' &&
    (draft.originPoint === null || isLocationPoint(draft.originPoint)) &&
    (draft.destinationPoint === null || isLocationPoint(draft.destinationPoint)) &&
    typeof draft.cargo === 'string' &&
    typeof draft.weight === 'string' &&
    (draft.volume === undefined || typeof draft.volume === 'string') &&
    (draft.packaging === undefined || typeof draft.packaging === 'string') &&
    (draft.isAdr === undefined || typeof draft.isAdr === 'boolean') &&
    (draft.adrClass === undefined || typeof draft.adrClass === 'string') &&
    typeof draft.trailerType === 'string' &&
    (draft.freightMode === undefined || draft.freightMode === 'FTL' || draft.freightMode === 'LTL') &&
    (draft.trucksCount === undefined || typeof draft.trucksCount === 'string') &&
    (draft.temperature === undefined || typeof draft.temperature === 'string') &&
    typeof draft.pickupDate === 'string' &&
    typeof draft.price === 'string' &&
    (draft.currency === undefined || draft.currency === 'UZS' || draft.currency === 'USD' || draft.currency === 'RUB' || draft.currency === 'TJS' || draft.currency === 'KZT') &&
    (draft.paymentMethod === undefined || draft.paymentMethod === 'escrow' || draft.paymentMethod === 'cash' || draft.paymentMethod === 'bank') &&
    (draft.paymentTerms === undefined || draft.paymentTerms === 'pickup' || draft.paymentTerms === 'delivery' || draft.paymentTerms === 'days') &&
    Number.isInteger(draft.createStep) &&
    Number(draft.createStep) >= 0 &&
    Number(draft.createStep) <= 3 &&
    typeof draft.priceNegotiable === 'boolean';
}

export function isBookingRequest(value: unknown): value is BookingRequest {
  if (typeof value !== 'object' || value === null) return false;
  const request = value as Record<string, unknown>;
  return ['id', 'loadId', 'route', 'cargo', 'price', 'carrierName', 'createdAt']
    .every((key) => typeof request[key] === 'string') &&
    (request.from === undefined || typeof request.from === 'string') &&
    (request.to === undefined || typeof request.to === 'string') &&
    (request.details === undefined || typeof request.details === 'string') &&
    (request.originPoint === undefined || isLocationPoint(request.originPoint)) &&
    (request.destinationPoint === undefined || isLocationPoint(request.destinationPoint)) &&
    (request.cancelReason === undefined || isCancelReason(request.cancelReason)) &&
    (request.cancelNote === undefined || typeof request.cancelNote === 'string') &&
    (request.lang === undefined || isLanguage(request.lang)) &&
    (request.status === 'requested' || request.status === 'accepted' || request.status === 'rejected' || request.status === 'delivered' || request.status === 'cancelled');
}

export function deduplicateBookingRequests(requests: BookingRequest[]) {
  const byDriverAndLoad = new Map<string, BookingRequest>();
  for (const request of requests) {
    const key = JSON.stringify([request.carrierName, request.loadId]);
    const existing = byDriverAndLoad.get(key);
    const requestTimestamp = Date.parse(request.updatedAt ?? request.createdAt) || 0;
    const existingTimestamp = existing ? Date.parse(existing.updatedAt ?? existing.createdAt) || 0 : -1;
    const statusRank = { delivered: 4, accepted: 3, requested: 2, cancelled: 1, rejected: 1 };
    if (
      !existing ||
      requestTimestamp > existingTimestamp ||
      (requestTimestamp === existingTimestamp && statusRank[request.status] > statusRank[existing.status])
    ) {
      byDriverAndLoad.set(key, request);
    }
  }
  return [...byDriverAndLoad.values()].sort((a, b) =>
    Date.parse(b.updatedAt ?? b.createdAt) - Date.parse(a.updatedAt ?? a.createdAt),
  );
}

export function isBidOffer(value: unknown): value is BidOffer {
  if (typeof value !== 'object' || value === null) return false;
  const offer = value as Record<string, unknown>;
  return ['id', 'loadId', 'carrierName', 'amount', 'createdAt']
    .every((key) => typeof offer[key] === 'string') &&
    (offer.route === undefined || typeof offer.route === 'string') &&
    (offer.cargo === undefined || typeof offer.cargo === 'string') &&
    (offer.currency === undefined || offer.currency === 'UZS' || offer.currency === 'USD' ||
      offer.currency === 'RUB' || offer.currency === 'TJS' || offer.currency === 'KZT') &&
    (offer.status === undefined || offer.status === 'active' || offer.status === 'accepted' || offer.status === 'rejected');
}

export function isCompanyDriver(value: unknown): value is CompanyDriver {
  if (typeof value !== 'object' || value === null) return false;
  const driver = value as Record<string, unknown>;
  return ['id', 'fullName', 'phone', 'vehicle', 'plate'].every((key) => typeof driver[key] === 'string') &&
    (driver.payloadTons === undefined || (typeof driver.payloadTons === 'string' &&
      Number.isFinite(Number(driver.payloadTons)) && Number(driver.payloadTons) > 0)) &&
    (driver.volumeM3 === undefined || driver.volumeM3 === '' ||
      (typeof driver.volumeM3 === 'string' && Number.isFinite(Number(driver.volumeM3)) && Number(driver.volumeM3) > 0)) &&
    (driver.bodyType === undefined || isVehicleBodyType(driver.bodyType));
}

export function normalizeBidOffer(value: unknown): BidOffer {
  if (!isBidOffer(value)) throw new Error('Invalid bid offer');
  return {
    id: value.id,
    loadId: value.loadId,
    carrierName: value.carrierName,
    carrierPhone: typeof value.carrierPhone === 'string' ? value.carrierPhone : undefined,
    carrierRole: typeof value.carrierRole === 'string' ? value.carrierRole : undefined,
    ownerName: typeof value.ownerName === 'string' ? value.ownerName : undefined,
    ownerPhone: typeof value.ownerPhone === 'string' ? value.ownerPhone : undefined,
    route: value.route,
    cargo: value.cargo,
    amount: value.amount,
    currency: value.currency,
    createdAt: value.createdAt,
    status: value.status ?? 'active',
    tonnes: typeof value.tonnes === 'number' && Number.isFinite(value.tonnes) && value.tonnes > 0 ? value.tonnes : undefined,
  };
}

export function isValidPickupDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value && value >= today;
}

export const countries: CountryCode[] = [
  { code: 'UZ', name: 'O‘zbekiston', flag: '🇺🇿', dialCode: '+998', languages: ['uz-Latn', 'uz-Cyrl', 'ru'] },
  { code: 'RU', name: 'Rossiya', flag: '🇷🇺', dialCode: '+7', languages: ['ru', 'en'] },
  { code: 'TJ', name: 'Tojikiston', flag: '🇹🇯', dialCode: '+992', languages: ['tj', 'ru', 'uz-Latn'] },
  { code: 'KZ', name: 'Qozog‘iston', flag: '🇰🇿', dialCode: '+7', languages: ['ru', 'uz-Latn', 'en'] },
];

export const copy = {
  'uz-Latn': {
    continue: 'Davom etish',
    selectLanguage: 'Tilni tanlang',
    phoneTitle: 'Telefon raqamingiz',
    phoneHint: '+998 90 123 45 67',
    sendCode: 'SMS kod yuborish',
    otpTitle: 'Kodni kiriting',
    otpHint: '6 xonali SMS kod',
    verify: 'Tasdiqlash',
    resend: 'Kodni qayta yuborish',
    roleTitle: 'Siz kim sifatida ishlaysiz?',
    shipper: 'Yuk egasi',
    shipperSub: 'Yuk joylash va tashuvchilarni tanlash',
    driver: 'Haydovchi',
    driverSub: 'Yuk topish va yetkazish',
    carrier: 'Tashuvchi kompaniya',
    carrierSub: 'Haydovchilar va reyslar',
    forwarder: 'Ekspeditor / broker',
    forwarderSub: 'Yuk egasi va tashuvchini bog‘lash',
    start: 'Boshlash',
  },
  'uz-Cyrl': {
    continue: 'Давом этиш',
    selectLanguage: 'Тилни танланг',
    phoneTitle: 'Телефон рақамингиз',
    phoneHint: '+998 90 123 45 67',
    sendCode: 'SMS код юбориш',
    otpTitle: 'Кодни киритинг',
    otpHint: '6 хонали SMS код',
    verify: 'Тасдиқлаш',
    resend: 'Кодни қайта юбориш',
    roleTitle: 'Сиз ким сифатида ишлайсиз?',
    shipper: 'Юк эгаси',
    shipperSub: 'Юк жойлаш ва ташувчини танлаш',
    driver: 'Ҳайдовчи',
    driverSub: 'Юк топиш ва етказиш',
    carrier: 'Ташувчи компания',
    carrierSub: 'Ҳайдовчилар ва рейслар',
    forwarder: 'Экспедитор / брокер',
    forwarderSub: 'Юк эгаси ва ташувчини боғлаш',
    start: 'Бошлаш',
  },
  ru: {
    continue: 'Продолжить',
    selectLanguage: 'Выберите язык',
    phoneTitle: 'Ваш номер телефона',
    phoneHint: '+998 90 123 45 67',
    sendCode: 'Отправить SMS-код',
    otpTitle: 'Введите код',
    otpHint: '6-значный SMS-код',
    verify: 'Подтвердить',
    resend: 'Отправить код повторно',
    roleTitle: 'Кем вы хотите работать?',
    shipper: 'Владелец груза',
    shipperSub: 'Размещение груза и выбор перевозчика',
    driver: 'Водитель',
    driverSub: 'Поиск и доставка грузов',
    carrier: 'Транспортная компания',
    carrierSub: 'Водители и рейсы',
    forwarder: 'Экспедитор / брокер',
    forwarderSub: 'Связь грузовладельца и перевозчика',
    start: 'Начать',
  },
  tj: {
    continue: 'Давом додан',
    selectLanguage: 'Забонро интихоб кунед',
    phoneTitle: 'Рақами телефон',
    phoneHint: '+992 90 123 45 67',
    sendCode: 'Фиристодани рамзи SMS',
    otpTitle: 'Рамзро ворид кунед',
    otpHint: 'Рамзи 6-рақамаи SMS',
    verify: 'Тасдиқ кардан',
    resend: 'Бори дигар фиристодан',
    roleTitle: 'Шумо ҳамчун кӣ кор мекунед?',
    shipper: 'Соҳиби бор',
    shipperSub: 'Ҷойгир кардани бор ва интихоби нақлиёт',
    driver: 'Ронанда',
    driverSub: 'Ёфтани бор ва расонидан',
    carrier: 'Ширкати нақлиёт',
    carrierSub: 'Ронандагон ва рейсҳо',
    forwarder: 'Экспедитор / брокер',
    forwarderSub: 'Пайвастани соҳиббор ва нақлиёт',
    start: 'Оғоз кардан',
  },
  en: {
    continue: 'Continue',
    selectLanguage: 'Choose your language',
    phoneTitle: 'Your phone number',
    phoneHint: '+998 90 123 45 67',
    sendCode: 'Send SMS code',
    otpTitle: 'Enter verification code',
    otpHint: '6-digit SMS code',
    verify: 'Verify',
    resend: 'Resend code',
    roleTitle: 'How will you use KoveX Go?',
    shipper: 'Cargo owner',
    shipperSub: 'Post cargo and choose a carrier',
    driver: 'I am a driver',
    driverSub: 'Find and deliver loads',
    carrier: 'Transport company',
    carrierSub: 'Drivers and trips',
    forwarder: 'Freight forwarder / broker',
    forwarderSub: 'Connect shippers and carriers',
    start: 'Get started',
  },
};
