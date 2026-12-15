import type { LocationPoint } from '../components/locationTypes';

export type KoveXRole = 'shipper' | 'driver' | 'carrier' | 'forwarder';

export type RoleProfileData = {
  role: KoveXRole;
  fullName: string;
  city: string;
  companyName: string;
  companyTin: string;
  homeLocation: LocationPoint | null;
};

const hasPersonalDetails = (profile: RoleProfileData) =>
  profile.fullName.trim().length >= 2 &&
  profile.city.trim().length >= 2 &&
  Boolean(profile.homeLocation?.label.trim());

export const roleProfileSchemas: Record<KoveXRole, (profile: RoleProfileData) => boolean> = {
  shipper: (profile) => hasPersonalDetails(profile),
  driver: (profile) => hasPersonalDetails(profile),
  carrier: (profile) =>
    hasPersonalDetails(profile) &&
    profile.companyName.trim().length >= 2 &&
    /^\d{9,14}$/.test(profile.companyTin),
  forwarder: (profile) =>
    hasPersonalDetails(profile) &&
    profile.companyName.trim().length >= 2 &&
    /^\d{9,14}$/.test(profile.companyTin),
};

export function isKoveXRole(value: unknown): value is KoveXRole {
  return value === 'shipper' || value === 'driver' || value === 'carrier' || value === 'forwarder';
}

export function isRoleProfileComplete(profile: RoleProfileData): boolean {
  return roleProfileSchemas[profile.role](profile);
}
