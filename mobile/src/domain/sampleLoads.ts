import { type MarketplaceLoad, type PriceCurrency } from '../shared/core';

/**
 * Demo loads shown on the market until a real server feeds it.
 * Coordinates are city centres or real freight districts, so the map,
 * route estimate and arrival check work with them.
 */
type Sample = {
  id: string;
  from: [city: string, label: string, lat: number, lon: number];
  to: [city: string, label: string, lat: number, lon: number];
  cargo: string;
  tonnes: number;
  price: string;
  currency: PriceCurrency;
  details: string;
};

const samples: Sample[] = [
  {
    id: 'sample-1',
    from: ['Toshkent', 'Toshkent, Yunusobod tumani, Qashg‘ar mahallasi', 41.364, 69.289],
    to: ['Almati', 'Olmaota, Turksib tumani, Rixard Zorge ko‘chasi, Qozog‘iston', 43.336, 76.953],
    cargo: 'Meva-sabzavot', tonnes: 18, price: '$1 400', currency: 'USD',
    details: 'Refrijerator · FTL · 1 ta mashina · Harorat: +4 °C · To‘lov: Bank · yetkazishda',
  },
  {
    id: 'sample-2',
    from: ['Samarqand', 'Samarqand viloyati, Pastdarg‘om tumani, Juma shahri', 39.71, 66.664],
    to: ['Moskva', 'Moskva, Lyublino tumani, Rossiya', 55.676, 37.762],
    cargo: 'To‘qimachilik', tonnes: 20, price: '$3 200', currency: 'USD',
    details: 'Tent · FTL · 1 ta mashina · Qadoq: Rulon · To‘lov: Bank · 7 kun ichida',
  },
  {
    id: 'sample-3',
    from: ['Farg‘ona', 'Farg‘ona, Qirguli mavzesi', 40.354, 71.745],
    to: ['Dushanbe', 'Dushanbe, Sino tumani, Tojikiston', 38.57, 68.725],
    cargo: 'Qurilish mollari', tonnes: 12, price: '$850', currency: 'USD',
    details: 'Bortli · FTL · 1 ta mashina · Qadoq: Palleta · To‘lov: Naqd · yuklashda',
  },
  {
    id: 'sample-4',
    from: ['Toshkent', 'Toshkent, Sergeli tumani, ulgurji bozor', 41.226, 69.22],
    to: ['Samarqand', 'Samarqand, Siyob bozori yonidagi omborlar', 39.664, 66.985],
    cargo: 'Oziq-ovqat', tonnes: 10, price: '6 500 000 UZS', currency: 'UZS',
    details: 'Tent · FTL · 1 ta mashina · Qadoq: Quti · To‘lov: Naqd · yetkazishda',
  },
  {
    id: 'sample-5',
    from: ['Andijon', 'Andijon, Xo‘jaobod tumani, sovutish ombori', 40.668, 72.553],
    to: ['Moskva', 'Moskva, Food City savdo markazi, Rossiya', 55.588, 37.55],
    cargo: 'Meva-sabzavot (o‘rik)', tonnes: 20, price: '$3 600', currency: 'USD',
    details: 'Refrijerator · FTL · 1 ta mashina · Harorat: +2 °C · To‘lov: Eskrou · yetkazishda',
  },
  {
    id: 'sample-6',
    from: ['Buxoro', 'Buxoro, Kogon tumani, paxta tozalash zavodi', 39.722, 64.551],
    to: ['Toshkent', 'Toshkent, Bektemir tumani, sanoat zonasi', 41.209, 69.334],
    cargo: 'Tekstil (paxta tolasi)', tonnes: 22, price: '9 800 000 UZS', currency: 'UZS',
    details: 'Tent · FTL · 1 ta mashina · Qadoq: Qop · To‘lov: Bank · 7 kun ichida',
  },
  {
    id: 'sample-7',
    from: ['Namangan', 'Namangan, Uychi tumani, meva saqlash ombori', 41.08, 71.92],
    to: ['Yekaterinburg', 'Yekaterinburg, Shartash ulgurji bozori, Rossiya', 56.857, 60.682],
    cargo: 'Meva-sabzavot', tonnes: 18, price: '$3 100', currency: 'USD',
    details: 'Refrijerator · FTL · 1 ta mashina · Harorat: +4 °C · To‘lov: Bank · yetkazishda',
  },
  {
    id: 'sample-8',
    from: ['Navoiy', 'Navoiy, Qizilqum sement zavodi', 40.139, 65.362],
    to: ['Shymkent', 'Shymkent, Qoratov tumani, Qozog‘iston', 42.341, 69.645],
    cargo: 'Qurilish mollari (sement)', tonnes: 25, price: '$900', currency: 'USD',
    details: 'Bortli · FTL · 1 ta mashina · Qadoq: Qop · To‘lov: Naqd · yuklashda',
  },
  {
    id: 'sample-9',
    from: ['Toshkent', 'Toshkent, Chilonzor tumani, Malika bozori omborlari', 41.285, 69.204],
    to: ['Bishkek', 'Bishkek, Dordoy bozori, Qirg‘iziston', 42.94, 74.62],
    cargo: 'Maishiy texnika', tonnes: 8, price: '$700', currency: 'USD',
    details: 'Tent · LTL · 1 ta mashina · Qadoq: Quti · To‘lov: Bank · yetkazishda',
  },
  {
    id: 'sample-10',
    from: ['Qarshi', 'Qarshi, sanoat zonasi', 38.86, 65.79],
    to: ['Termiz', 'Termiz, xalqaro savdo markazi', 37.224, 67.278],
    cargo: 'Qurilish mollari', tonnes: 15, price: '5 200 000 UZS', currency: 'UZS',
    details: 'Bortli · FTL · 1 ta mashina · Qadoq: Palleta · To‘lov: Naqd · yetkazishda',
  },
  {
    id: 'sample-11',
    from: ['Toshkent', 'Toshkent, Yangihayot tumani, mebel fabrikasi', 41.205, 69.199],
    to: ['Qozon', 'Qozon, Sovet tumani, Rossiya', 55.77, 49.215],
    cargo: 'Mebel', tonnes: 12, price: '285 000 RUB', currency: 'RUB',
    details: 'Tent · FTL · 1 ta mashina · O‘lcham: 2×1×1 m · To‘lov: Bank · 7 kun ichida',
  },
  {
    id: 'sample-12',
    from: ['Samarqand', 'Samarqand, Ulug‘bek ko‘chasi, oziq-ovqat ombori', 39.654, 66.959],
    to: ['Nukus', 'Nukus, Qoraqalpog‘iston, markaziy bozor', 42.46, 59.61],
    cargo: 'Oziq-ovqat', tonnes: 14, price: '8 400 000 UZS', currency: 'UZS',
    details: 'Tent · FTL · 1 ta mashina · Qadoq: Quti · To‘lov: Naqd · yetkazishda',
  },
  {
    id: 'sample-13',
    from: ['Farg‘ona', 'Farg‘ona, Quvasoy metall zavodi', 40.297, 71.98],
    to: ['Urumchi', 'Urumchi, Shinjon, Xitoy', 43.825, 87.617],
    cargo: 'Metall', tonnes: 20, price: '$2 400', currency: 'USD',
    details: 'Bortli · FTL · 1 ta mashina · Qadoq: Rulon · To‘lov: Eskrou · yetkazishda',
  },
  {
    id: 'sample-14',
    from: ['Jizzax', 'Jizzax, Zarbdor tumani, sovutish ombori', 40.115, 67.842],
    to: ['Astana', 'Astana, Baiterek ulgurji bozori, Qozog‘iston', 51.13, 71.43],
    cargo: 'Meva-sabzavot', tonnes: 20, price: '1 450 000 KZT', currency: 'KZT',
    details: 'Refrijerator · FTL · 1 ta mashina · Harorat: +4 °C · To‘lov: Bank · yetkazishda',
  },
  {
    id: 'sample-15',
    from: ['Urganch', 'Urganch, Xorazm, guruch ombori', 41.55, 60.63],
    to: ['Toshkent', 'Toshkent, Olmazor tumani, Chorsu omborlari', 41.326, 69.235],
    cargo: 'Oziq-ovqat (guruch)', tonnes: 20, price: '11 000 000 UZS', currency: 'UZS',
    details: 'Tent · FTL · 1 ta mashina · Qadoq: Qop · To‘lov: Naqd · yuklashda',
  },
  {
    id: 'sample-16',
    from: ['Toshkent', 'Toshkent, Mirzo Ulug‘bek tumani, tekstil fabrikasi', 41.34, 69.334],
    to: ['Istanbul', 'Istanbul, Esenyurt tumani, Turkiya', 41.033, 28.677],
    cargo: 'Tekstil', tonnes: 16, price: '$4 800', currency: 'USD',
    details: 'Tent · FTL · 1 ta mashina · Qadoq: Quti · TIR · To‘lov: Bank · 7 kun ichida',
  },
  {
    id: 'sample-17',
    from: ['Guliston', 'Guliston, Sirdaryo viloyati, qovun ombori', 40.49, 68.78],
    to: ['Novosibirsk', 'Novosibirsk, Leninskiy tumani, Rossiya', 54.985, 82.85],
    cargo: 'Meva-sabzavot (qovun)', tonnes: 20, price: '$3 900', currency: 'USD',
    details: 'Tent · FTL · 1 ta mashina · Qadoq: Navalom · To‘lov: Bank · yetkazishda',
  },
  {
    id: 'sample-18',
    from: ['Andijon', 'Andijon, Asaka tumani, avtomobil zavodi yonida', 40.641, 72.239],
    to: ['O‘sh', 'O‘sh, Qora-suv yo‘li, Qirg‘iziston', 40.513, 72.816],
    cargo: 'Maishiy texnika', tonnes: 5, price: '$350', currency: 'USD',
    details: 'Tent · LTL · 1 ta mashina · Qadoq: Quti · To‘lov: Naqd · yetkazishda',
  },
];

export const SAMPLE_LOADS: MarketplaceLoad[] = samples.map((item) => ({
  id: item.id,
  from: item.from[0],
  to: item.to[0],
  cargo: `${item.cargo} · ${item.tonnes} t`,
  price: item.price,
  currency: item.currency,
  details: item.details,
  totalTonnes: item.tonnes,
  originPoint: { label: item.from[1], latitude: item.from[2], longitude: item.from[3] },
  destinationPoint: { label: item.to[1], latitude: item.to[2], longitude: item.to[3] },
}));
