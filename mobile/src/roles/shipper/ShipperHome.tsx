import GoHome from '../../components/GoHome';
import { cityOf } from '../../shared/ui';
import { formatPriceText } from '../../utils/numberFormatting';
import { useHome } from '../shared/HomeContext';

// Shipper home: map, route, vehicle class and "Post a load".
export function ShipperHome() {
  const {
    language,
    fullName,
    homeLocation,
    profilePhoto,
    onTabChange,
    setScreen,
    setProfileSection,
    setOrigin,
    setDestination,
    setOriginPoint,
    setDestinationPoint,
    setWeight,
    setTrailerType,
    setCreateStep,
    resetLoadForm,
    marketplaceLoads,
  } = useHome();
  return (
    <>
      <GoHome
        role="shipper"
        language={language}
        name={fullName}
        photo={profilePhoto}
        home={homeLocation}
        loads={marketplaceLoads.map((item) => ({
          id: item.id,
          from: cityOf(item.from),
          to: cityOf(item.to),
          price: formatPriceText(item.price),
          cargo: item.cargo,
          point: item.originPoint,
        }))}
        onOpenProfile={() => { setProfileSection('overview'); onTabChange('profile'); }}
        onPost={(vehicle, target) => {
          resetLoadForm();
          if (homeLocation) { setOriginPoint(homeLocation); setOrigin(homeLocation.label); }
          if (target) { setDestinationPoint(target); setDestination(target.label); }
          setTrailerType(vehicle.trailerType);
          setWeight(vehicle.weight);
          setCreateStep(0);
          setScreen('create');
        }}
        onOpenLoads={() => onTabChange('loads')}
        onSelectLoad={() => onTabChange('loads')}
      />
    </>
  );
}
