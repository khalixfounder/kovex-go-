import DriverExpenseTracker from '../../components/DriverExpenseTracker';
import { useHome } from '../shared/HomeContext';
import { isLiveBooking } from '../../domain/bookingCancel';
import { View } from 'react-native';

// Driver: trip expenses.
export function DriverExpenses() {
  const {
    selectedBooking,
    driverExpensesKey,
    driverTripRequests,
  } = useHome();
  return (
    <>
      <View>
        <DriverExpenseTracker
          storageKey={driverExpensesKey}
          trips={driverTripRequests
            .filter(isLiveBooking)
            .map((request) => ({
              id: request.id,
              route: request.route,
              cargo: request.cargo,
              status: request.status === 'requested' ? 'requested' as const : 'accepted' as const,
            }))}
          defaultTripId={selectedBooking?.id}
        />
      </View>
    </>
  );
}
