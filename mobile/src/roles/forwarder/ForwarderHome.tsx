import ForwarderWorkspace from '../../components/ForwarderWorkspace';
import { useHome } from '../shared/HomeContext';

// Forwarder / broker home: matching dashboard.
export function ForwarderHome() {
  const {
    language,
    onTabChange,
    brokerLeadIds,
    forwarderLoads,
    saveForwarderLoad,
  } = useHome();
  return (
    <>
      <ForwarderWorkspace
        language={language}
        mode="dashboard"
        loads={forwarderLoads}
        savedLoadIds={brokerLeadIds}
        onOpenLoads={() => onTabChange('loads')}
        onSaveLoad={(load) => { void saveForwarderLoad(load); }}
      />
    </>
  );
}
