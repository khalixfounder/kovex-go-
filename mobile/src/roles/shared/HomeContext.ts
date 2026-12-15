import { createContext, useContext } from 'react';
import type { RoleHomeApi } from './useRoleHome';

export const HomeContext = createContext<RoleHomeApi | null>(null);

/** Everything a role screen needs: state, derived data and actions. */
export function useHome(): RoleHomeApi {
  const value = useContext(HomeContext);
  if (!value) throw new Error('useHome() must be used inside <RoleHome>');
  return value;
}
