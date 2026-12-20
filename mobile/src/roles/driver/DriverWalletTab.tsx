import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import DriverWallet from '../../components/DriverWallet';
import type { ExpenseLike } from '../../domain/wallet';
import { useHome } from '../shared/HomeContext';

// Driver: wallet tab. Expenses are read fresh each time the tab opens.
export function DriverWalletTab() {
  const { language, walletEntries, toggleWalletPaid, driverExpensesKey, setScreen, onTabChange } = useHome();
  const [expenses, setExpenses] = useState<ExpenseLike[]>([]);
  useEffect(() => {
    AsyncStorage.getItem(driverExpensesKey)
      .then((saved) => {
        const parsed: unknown = saved ? JSON.parse(saved) : [];
        setExpenses(Array.isArray(parsed)
          ? parsed.filter((x): x is ExpenseLike => typeof x === 'object' && x !== null &&
            typeof (x as ExpenseLike).amount === 'number' && typeof (x as ExpenseLike).currency === 'string' &&
            typeof (x as ExpenseLike).createdAt === 'string')
          : []);
      })
      .catch(() => setExpenses([]));
  }, [driverExpensesKey]);
  return (
    <DriverWallet
      language={language}
      entries={walletEntries}
      expenses={expenses}
      onTogglePaid={toggleWalletPaid}
      onOpenExpenses={() => setScreen('expenses')}
      onFindLoads={() => onTabChange('loads')}
    />
  );
}
