import { useState } from 'react';
import { baseLanguage } from '../../i18n/languages';
import DateField from '../../components/DateField';
import LocationField from '../../components/LocationField';
import RouteEstimate from '../../components/RouteEstimate';
import { CARGO_TYPES, LOADING_METHODS, PACKAGING_TYPES } from '../../shared/core';
import { styles } from '../../shared/styles';
import { formatNumberWithSpaces, normalizeNumericInput } from '../../utils/numberFormatting';
import { useHome } from '../shared/HomeContext';
import { View } from 'react-native';
import { Pressable, Text, TextInput } from '../../i18n';

// Shipper: the quick 2-step "new load" form. Everything optional hides under "Qo‘shimcha".
const ADR_CLASSES: [string, string][] = [
  ['1', 'Portlovchi'], ['2', 'Gazlar'], ['3', 'Yonuvchi suyuqlik'], ['4', 'Yonuvchi qattiq'], ['5', 'Oksidlovchi'],
  ['6', 'Zaharli'], ['7', 'Radioaktiv'], ['8', 'Yemiruvchi (kislota)'], ['9', 'Boshqa'],
];

export function CreateLoad() {
  const [showMissing, setShowMissing] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const {
    language,
    setOrigin,
    setDestination,
    originPoint,
    setOriginPoint,
    destinationPoint,
    setDestinationPoint,
    cargo,
    setCargo,
    weight,
    setWeight,
    volume,
    setVolume,
    packaging,
    setPackaging,
    dims,
    setDims,
    volumeTouched,
    setVolumeTouched,
    loadingMethods,
    setLoadingMethods,
    isAdr,
    setIsAdr,
    adrClass,
    setAdrClass,
    trailerType,
    setTrailerType,
    freightMode,
    setFreightMode,
    trucksCount,
    setTrucksCount,
    temperature,
    setTemperature,
    pickupDate,
    setPickupDate,
    price,
    setPrice,
    currency,
    setCurrency,
    paymentMethod,
    setPaymentMethod,
    paymentTerms,
    setPaymentTerms,
    createStep,
    setCreateStep,
    priceNegotiable,
    setPriceNegotiable,
    isBulkCargo,
    autoVolume,
    oversize,
    canContinueCreate,
    createMissing,
    publishLoad,
  } = useHome();
  const trailers = ['Tent', 'Furgon', 'Refrijerator', 'Ochiq platforma', 'Istalgan'];
  const moreTrailers = ['Izoterm', 'Bortli', 'Konteyner', 'Sisterna', 'Samosval', 'Avtovoz'];
  const chip = (active: boolean) => [styles.pickChip, active && styles.pickChipActive];
  const chipText = (active: boolean) => [styles.pickChipText, active && styles.pickChipTextActive];
  return (
    <>
      <View style={styles.createPanel}>
        <Text style={styles.sectionTitle}>Yangi yuk e’loni · {createStep + 1}/2</Text>
        <View style={styles.progressTrack}>
          {[0, 1].map((step) => (
            <View key={step} style={[styles.progressSegment, step <= createStep && styles.progressSegmentActive]} />
          ))}
        </View>
        {createStep === 0 && (
          <>
            <Text style={styles.formStepTitle}>1. Qayerdan → qayerga</Text>
            <LocationField
              title="Qayerdan yuklanadi"
              value={originPoint}
              onChange={(point) => {
                setOriginPoint(point);
                setOrigin(point?.label ?? '');
              }}
            />
            <LocationField
              title="Qayerga yetkaziladi"
              value={destinationPoint}
              onChange={(point) => {
                setDestinationPoint(point);
                setDestination(point?.label ?? '');
              }}
            />
            <RouteEstimate
              origin={originPoint}
              destination={destinationPoint}
              language={baseLanguage(language)}
            />
            <Text style={styles.fieldLabel}>
              {language === 'ru' ? 'Дата загрузки' : language === 'en' ? 'Pickup date' : 'Yuklash sanasi'}
            </Text>
            <DateField
              value={pickupDate}
              onChange={setPickupDate}
              label={language === 'ru' ? 'Выберите дату' : language === 'en' ? 'Choose a date' : 'Sanani tanlang'}
              language={language}
              quickPicks
            />
          </>
        )}
        {createStep === 1 && (
          <>
            <Text style={styles.formStepTitle}>2. Yuk va narx</Text>
            <Text style={styles.fieldLabel}>Nima yuklanadi</Text>
            <View style={styles.pickRow}>
              {CARGO_TYPES.map((type) => (
                <Pressable key={type} onPress={() => setCargo(type)} style={chip(cargo === type)} accessibilityRole="button" accessibilityState={{ selected: cargo === type }}>
                  <Text style={chipText(cargo === type)}>{type}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput value={cargo} onChangeText={setCargo} placeholder="yoki o‘zingiz yozing: meva, sement…" style={[styles.formInput, styles.formInputTight]} accessibilityLabel="Yuk turi" />

            <Text style={styles.fieldLabel}>Og‘irligi (tonna)</Text>
            <View style={styles.pickRow}>
              {['1.5', '5', '10', '20', '22'].map((t) => (
                <Pressable key={t} onPress={() => setWeight(t)} style={chip(weight === t)} accessibilityRole="button" accessibilityLabel={`${t} tonna`}>
                  <Text style={chipText(weight === t)}>{t.replace('.', ',')} t</Text>
                </Pressable>
              ))}
            </View>
            <TextInput
              value={weight}
              onChangeText={(value) => setWeight(value.replace(',', '.').replace(/[^\d.]/g, ''))}
              placeholder="Masalan: 20"
              keyboardType="decimal-pad"
              style={[styles.formInput, styles.formInputTight]}
              accessibilityLabel="Og‘irlik (tonna)"
            />

            <Text style={styles.fieldLabel}>Mashina turi</Text>
            <View style={styles.pickRow}>
              {[...trailers, ...(moreOpen || moreTrailers.includes(trailerType) ? moreTrailers : [])].map((type) => (
                <Pressable key={type} onPress={() => setTrailerType(type)} style={chip(trailerType === type)} accessibilityRole="button" accessibilityState={{ selected: trailerType === type }}>
                  <Text style={chipText(trailerType === type)}>{type}</Text>
                </Pressable>
              ))}
            </View>
            {trailerType === 'Refrijerator' && (
              <TextInput
                value={temperature}
                onChangeText={setTemperature}
                placeholder="Harorat (masalan, +2…+6 °C)"
                style={[styles.formInput, styles.formInputTight]}
                accessibilityLabel="Harorat"
              />
            )}

            <Text style={styles.fieldLabel}>Narx</Text>
            <View style={styles.priceRow}>
              <TextInput
                value={priceNegotiable ? '' : formatNumberWithSpaces(price)}
                onChangeText={(value) => { setPriceNegotiable(false); setPrice(normalizeNumericInput(value)); }}
                placeholder={priceNegotiable ? 'Takliflar kutiladi' : 'Narx'}
                keyboardType="decimal-pad"
                style={[styles.formInput, styles.formInputTight, { flex: 1 }]}
                accessibilityLabel="Narx"
              />
              {(['USD', 'UZS'] as const).map((item) => (
                <Pressable key={item} onPress={() => setCurrency(item)} style={[styles.currencyChip, currency === item && styles.pickChipActive]} accessibilityRole="button">
                  <Text style={chipText(currency === item)}>{item}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable onPress={() => setPriceNegotiable((value) => !value)} style={styles.inlineCheck} accessibilityRole="checkbox" accessibilityState={{ checked: priceNegotiable }}>
              <View style={[styles.checkBox, priceNegotiable && styles.checkBoxOn]}>
                {priceNegotiable && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <Text style={styles.inlineCheckText}>Narxni tashuvchilar taklif qilsin</Text>
            </Pressable>

            <Pressable onPress={() => setMoreOpen((value) => !value)} style={styles.moreToggle} accessibilityRole="button" accessibilityState={{ expanded: moreOpen }}>
              <Text style={styles.moreToggleText}>{moreOpen ? '▲' : '▼'}  Qo‘shimcha (ixtiyoriy): o‘lcham, qadoq, ADR, to‘lov</Text>
            </Pressable>
            {moreOpen && (
              <View style={styles.moreBox}>
                <Text style={styles.fieldLabel}>Qadoq turi</Text>
                <View style={styles.pickRow}>
                  {PACKAGING_TYPES.map((type) => (
                    <Pressable key={type} onPress={() => setPackaging(type)} style={[styles.pickChip, packaging === type && styles.pickChipActive]} accessibilityRole="button" accessibilityState={{ selected: packaging === type }}>
                      <Text style={[styles.pickChipText, packaging === type && styles.pickChipTextActive]}>{type === 'Navalom' ? 'Navalom (sochma)' : type}</Text>
                    </Pressable>
                  ))}
                </View>

                {!isBulkCargo && (
                  <>
                    <Text style={styles.fieldLabel}>Bitta joyning o‘lchami (metr)</Text>
                    <View style={styles.dimsRow}>
                      {([['length', 'Uzunligi'], ['width', 'Eni'], ['height', 'Balandligi']] as const).map(([key, label]) => (
                        <View key={key} style={styles.dimsCell}>
                          <Text style={styles.dimsLabel}>{label}</Text>
                          <TextInput
                            value={dims[key]}
                            onChangeText={(value) => { setVolumeTouched(false); setDims((current) => ({ ...current, [key]: normalizeNumericInput(value.replace(',', '.')) })); }}
                            placeholder={key === 'length' ? '1.2' : key === 'width' ? '0.8' : '1.5'}
                            keyboardType="decimal-pad"
                            style={styles.dimsInput}
                            accessibilityLabel={label}
                          />
                        </View>
                      ))}
                      <View style={styles.dimsCell}>
                        <Text style={styles.dimsLabel}>Joylar soni</Text>
                        <TextInput
                          value={dims.places}
                          onChangeText={(value) => { setVolumeTouched(false); setDims((current) => ({ ...current, places: value.replace(/\D/g, '') })); }}
                          placeholder="24"
                          keyboardType="number-pad"
                          style={styles.dimsInput}
                          accessibilityLabel="Joylar soni"
                        />
                      </View>
                    </View>
                    {oversize && (
                      <Text style={styles.dimsWarning}>⚠️ Gabaritdan katta yuk (standart tent: 13,6 × 2,45 × 2,7 m). Maxsus transport kerak bo‘lishi mumkin.</Text>
                    )}
                  </>
                )}

                <Text style={styles.fieldLabel}>Hajm (m³)</Text>
                <TextInput
                  value={(volumeTouched && volume) || !autoVolume ? volume : String(Math.round(autoVolume * 10) / 10)}
                  onChangeText={(value) => { setVolumeTouched(true); setVolume(value.replace(/[^\d.]/g, '')); }}
                  placeholder={isBulkCargo ? 'Ixtiyoriy' : 'O‘lchamlardan avtomatik hisoblanadi'}
                  keyboardType="decimal-pad"
                  style={[styles.formInput, styles.formInputTight]}
                  accessibilityLabel="Hajm (m³)"
                />
                {!volumeTouched && autoVolume > 0 && (
                  <Text style={styles.dimsHint}>Avtomatik: {dims.length}×{dims.width}×{dims.height} m × {dims.places} joy = {Math.round(autoVolume * 10) / 10} m³</Text>
                )}

                <Text style={styles.fieldLabel}>Yuklash usuli</Text>
                <View style={[styles.pickRow, { marginBottom: 16 }]}>
                  {LOADING_METHODS.map((method) => {
                    const active = loadingMethods.includes(method);
                    return (
                      <Pressable
                        key={method}
                        onPress={() => setLoadingMethods((list) => active ? list.filter((item) => item !== method) : [...list, method])}
                        style={[styles.pickChip, active && styles.pickChipActive]}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked: active }}
                      >
                        <Text style={[styles.pickChipText, active && styles.pickChipTextActive]}>{active ? '✓ ' : ''}{method}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Pressable
                  style={[styles.adrCard, isAdr && styles.adrCardActive]}
                  onPress={() => {
                    setIsAdr((value) => !value);
                    if (isAdr) setAdrClass('');
                  }}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: isAdr }}
                  accessibilityLabel="Xavfli yuk (ADR)"
                >
                  <View style={[styles.adrIcon, isAdr && styles.adrIconActive]}>
                    <Text style={styles.adrIconText}>⚠︎</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.adrTitle}>Xavfli yuk (ADR)</Text>
                    <Text style={styles.adrSub}>Yoqilg‘i, gaz, kimyoviy modda, akkumulyator… Tashuvchida ADR ruxsatnomasi bo‘lishi shart.</Text>
                  </View>
                  <View style={[styles.switchTrack, isAdr && styles.switchTrackOn]}>
                    <View style={[styles.switchKnob, isAdr && styles.switchKnobOn]} />
                  </View>
                </Pressable>
                {isAdr && (
                  <>
                    <Text style={styles.fieldLabel}>Xavf sinfini tanlang</Text>
                    <View style={[styles.pickRow, { marginBottom: 8 }]}>
                      {ADR_CLASSES.map(([code, name]) => {
                        const active = adrClass === code;
                        return (
                          <Pressable
                            key={code}
                            onPress={() => setAdrClass(active ? '' : code)}
                            style={[styles.pickChip, active && styles.adrChipActive]}
                            accessibilityRole="radio"
                            accessibilityState={{ selected: active }}
                            accessibilityLabel={`ADR ${code} ${name}`}
                          >
                            <Text style={[styles.pickChipText, active && styles.pickChipTextActive]}>{code} · {name}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    {!adrClass && <Text style={styles.dimsHint}>Sinf yuk hujjatida (CMR / xavfsizlik varag‘ida) yozilgan bo‘ladi. Bilmasangiz — «9 · Boshqa».</Text>}
                  </>
                )}
                <Text style={styles.fieldLabel}>Mashinalar soni</Text>
                <TextInput
                  value={trucksCount}
                  onChangeText={(value) => setTrucksCount(value.replace(/\D/g, '').slice(0, 2))}
                  placeholder="1"
                  keyboardType="number-pad"
                  style={[styles.formInput, styles.formInputTight]}
                  accessibilityLabel="Mashinalar soni"
                />
                <Text style={styles.fieldLabel}>Yuk hajmi</Text>
                <View style={styles.pickRow}>
                  {(['FTL', 'LTL'] as const).map((mode) => (
                    <Pressable key={mode} onPress={() => setFreightMode(mode)} style={chip(freightMode === mode)} accessibilityRole="button">
                      <Text style={chipText(freightMode === mode)}>{mode === 'FTL' ? 'To‘liq mashina (FTL)' : 'Qisman (LTL)'}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.fieldLabel}>Boshqa valyuta</Text>
                <View style={styles.pickRow}>
                  {(['RUB', 'TJS', 'KZT'] as const).map((item) => (
                    <Pressable key={item} onPress={() => setCurrency(item)} style={chip(currency === item)} accessibilityRole="button">
                      <Text style={chipText(currency === item)}>{item}</Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.fieldLabel}>To‘lov</Text>
                <View style={styles.pickRow}>
                  {([['escrow', 'Eskrou'], ['cash', 'Naqd'], ['bank', 'Bank o‘tkazmasi']] as const).map(([method, label]) => (
                    <Pressable key={method} onPress={() => setPaymentMethod(method)} style={chip(paymentMethod === method)} accessibilityRole="button">
                      <Text style={chipText(paymentMethod === method)}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={styles.pickRow}>
                  {([['pickup', 'Yuklashda'], ['delivery', 'Yetkazishda'], ['days', '7 kun ichida']] as const).map(([term, label]) => (
                    <Pressable key={term} onPress={() => setPaymentTerms(term)} style={chip(paymentTerms === term)} accessibilityRole="button">
                      <Text style={chipText(paymentTerms === term)}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
          </>
        )}
        {showMissing && createMissing.length > 0 && (
          <View style={styles.missingBox} accessibilityLiveRegion="polite">
            <Text style={styles.missingTitle}>Davom etish uchun to‘ldiring:</Text>
            {createMissing.map((item) => <Text key={item} style={styles.missingItem}>• {item}</Text>)}
          </View>
        )}
        <View style={styles.formNavigation}>
          <Pressable
            style={[styles.bookButton, styles.formNextButton, !canContinueCreate && styles.formNextPending]}
            onPress={() => {
              if (!canContinueCreate) { setShowMissing(true); return; }
              setShowMissing(false);
              if (createStep < 1) setCreateStep((step) => step + 1);
              else void publishLoad();
            }}
            accessibilityRole="button"
          >
            <Text style={styles.bookButtonText}>{createStep < 1 ? 'Davom etish' : 'E’lon qilish'}</Text>
          </Pressable>
        </View>
      </View>
    </>
  );
}
