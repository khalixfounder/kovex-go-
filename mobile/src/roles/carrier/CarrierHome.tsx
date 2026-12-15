import CarrierDashboard from '../../components/CarrierDashboard';
import { useHome } from '../shared/HomeContext';
import { CarrierTrips } from './CarrierTrips';

// Carrier company home: dashboard plus the company's trips and driver assignment.
export function CarrierHome() {
  const {
    companyName,
    onTabChange,
    companyDrivers,
  } = useHome();
  return (
    <>
      <CarrierDashboard
        companyName={companyName}
        driverCount={companyDrivers.length}
        onManageDrivers={() => onTabChange('fleet')}
      />
      <CarrierTrips />
    </>
  );
}
