export type VehicleOption = {
  make: string;
  model: string;
};

export const vehicleBodyTypes = [
  'Tent',
  'Furgon',
  'Refrijerator',
  'Izoterm',
  'Bortli platforma',
  'Samosval',
  'Sisterna',
  'Konteyner tashuvchi',
  'Avtovoz',
] as const;

export type VehicleBodyType = typeof vehicleBodyTypes[number];

export function isVehicleBodyType(value: unknown): value is VehicleBodyType {
  return typeof value === 'string' && vehicleBodyTypes.some((bodyType) => bodyType === value);
}

const makes: Record<string, string[]> = {
  'DAF': ['CF', 'LF', 'XF', 'XG', 'XG+'],
  'Dongfeng': ['KX', 'KL', 'KC', 'KR'],
  'FAW': ['J6', 'JH6', 'Tiger V'],
  'Ford Trucks': ['F-MAX', 'F-Line'],
  'Hino': ['500 Series', '700 Series'],
  'Howo / Sinotruk': ['TX', 'T5G', 'T7H', 'NX'],
  'Hyundai': ['XCIENT', 'EX Series'],
  'Isuzu': ['N-Series', 'F-Series', 'GIGA'],
  'IVECO': ['Daily', 'Eurocargo', 'S-Way', 'T-Way', 'X-Way'],
  'KAMAZ': ['54901', '65115', '6520', '43118'],
  'MAN': ['TGL', 'TGM', 'TGS', 'TGX'],
  'Mercedes-Benz': ['Atego', 'Actros', 'Arocs', 'Econic'],
  'Renault Trucks': ['D', 'C', 'K', 'T', 'T High'],
  'Scania': ['P-Series', 'G-Series', 'R-Series', 'S-Series'],
  'Shacman': ['L3000', 'F3000', 'X3000', 'X5000'],
  'Tata': ['Prima', 'Signa'],
  'Volvo': ['FL', 'FE', 'FM', 'FMX', 'FH', 'FH Aero'],
};

export const vehicleCatalog: VehicleOption[] = Object.entries(makes)
  .flatMap(([make, models]) => models.map((model) => ({ make, model })))
  .sort((a, b) => a.make.localeCompare(b.make) || a.model.localeCompare(b.model));

function normalize(value: string) {
  return value.trim().toLocaleLowerCase().replace(/[\s-]+/g, ' ');
}

export function getVehicleSuggestions(query: string): VehicleOption[] {
  const search = normalize(query);
  if (!search) return [];

  return vehicleCatalog
    .filter(({ make, model }) => {
      const normalizedMake = normalize(make);
      const normalizedModel = normalize(model);
      return normalizedMake.startsWith(search) ||
        normalizedModel.startsWith(search) ||
        normalize(`${make} ${model}`).includes(search);
    })
    .sort((a, b) => {
      const priority = (vehicle: VehicleOption) => {
        const make = normalize(vehicle.make);
        const model = normalize(vehicle.model);
        const combined = normalize(`${vehicle.make} ${vehicle.model}`);
        if (make === search) return 0;
        if (combined.startsWith(search)) return 1;
        if (make.startsWith(search)) return 2;
        if (model.startsWith(search)) return 3;
        return 4;
      };
      return priority(a) - priority(b) ||
        a.make.localeCompare(b.make) ||
        a.model.localeCompare(b.model);
    });
}

export function getSuggestedBodyType(make: string, model: string): VehicleBodyType {
  const vehicle = normalize(`${make} ${model}`);
  if (
    vehicle.includes('arocs') ||
    vehicle.includes('fmx') ||
    vehicle.includes('t way') ||
    vehicle.includes('renault trucks k') ||
    vehicle.includes('man tgs') ||
    vehicle.includes('kamaz 65115') ||
    vehicle.includes('kamaz 6520') ||
    vehicle.includes('shacman f3000')
  ) {
    return 'Samosval';
  }
  if (
    vehicle.includes('daily') ||
    vehicle.includes('eurocargo') ||
    vehicle.includes('atego') ||
    vehicle.includes('man tgl') ||
    vehicle.includes('man tgm') ||
    vehicle.includes('n-series') ||
    vehicle.includes('f-series') ||
    vehicle.includes('daf lf')
  ) {
    return 'Furgon';
  }
  return 'Tent';
}
