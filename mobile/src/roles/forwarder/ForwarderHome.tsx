import ForwarderWorkspace from '../../components/ForwarderWorkspace';
import { baseLanguage } from '../../i18n/languages';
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
        language={baseLanguage(language)}
        mode="dashboard"
        loads={forwarderLoads}
        savedLoadIds={brokerLeadIds}
        onOpenLoads={() => onTabChange('loads')}
        onSaveLoad={(load) => { void saveForwarderLoad(load); }}
      />
    </>
  );
}
