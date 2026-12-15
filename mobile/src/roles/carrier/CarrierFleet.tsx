import CarrierFleetManager from '../../components/CarrierFleetManager';
import { useHome } from '../shared/HomeContext';

// Carrier company: its drivers and trucks.
export function CarrierFleet() {
  const {
    companyDrivers,
    addCompanyDriver,
    removeCompanyDriver,
  } = useHome();
  return (
    <>
      <CarrierFleetManager
        drivers={companyDrivers}
        onAdd={addCompanyDriver}
        onRemove={removeCompanyDriver}
      />
    </>
  );
}
