import ForwarderWorkspace from '../../components/ForwarderWorkspace';
import { useHome } from '../shared/HomeContext';

// Forwarder / broker: load matching and shortlist.
export function ForwarderLoads() {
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
        mode="loads"
        loads={forwarderLoads}
        savedLoadIds={brokerLeadIds}
        onOpenLoads={() => onTabChange('loads')}
        onSaveLoad={(load) => { void saveForwarderLoad(load); }}
      />
    </>
  );
}
