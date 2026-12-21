import LocationField from './src/components/LocationField';
import { Alert, Pressable, Text, Text as I18nText, TextInput, TranslatorProvider } from './src/i18n';
import { baseLanguage } from './src/i18n/languages';
import { type LocationPoint } from './src/components/locationTypes';
import { type KoveXRole, isRoleProfileComplete } from './src/domain/roleProfiles';
import { RoleHome } from './src/roles/RoleHome';
import type { RoleTab } from './src/roles/shared/tabs';
import { deviceLanguage, isLanguage } from './src/i18n/languages';
import { type AuthStep, type CountryCode, type EditableProfile, type Language, type StoredSession, copy, countries, getProfilePhotoKey, isStoredSession, languageOptions } from './src/shared/core';
import { styles } from './src/shared/styles';
import { PrimaryButton } from './src/shared/ui';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Asset } from 'expo-asset';
import * as SecureStore from 'expo-secure-store';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Image, KeyboardAvoidingView, Platform, SafeAreaView, ScrollView, View } from 'react-native';

export default function App() {
  const [step, setStep] = useState<AuthStep>('language');
  const [language, setLanguage] = useState<Language>('uz-Latn');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [role, setRole] = useState<KoveXRole | null>(null);
  const [fullName, setFullName] = useState('');
  const [city, setCity] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [companyTin, setCompanyTin] = useState('');
  const [homeLocation, setHomeLocation] = useState<LocationPoint | null>(null);
  const [profilePhoto, setProfilePhoto] = useState<string | null>(null);
  const [country, setCountry] = useState<CountryCode>(countries[0]);
  const [showCountries, setShowCountries] = useState(false);
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<RoleTab>('home');
  const [loading, setLoading] = useState(true);
  const homeBackHandlerRef = useRef<() => boolean>(() => false);
  const backHandlerRef = useRef<() => boolean>(() => false);

  useEffect(() => {
    let mounted = true;
    const restoreSession = async () => {
      try {
        const savedLanguage = await AsyncStorage.getItem('kovex.language');
        if (isLanguage(savedLanguage)) {
          setLanguage(savedLanguage);
        } else {
          // First launch: follow the phone's language when KoveX supports it.
          const fromDevice = deviceLanguage();
          if (fromDevice) setLanguage(fromDevice);
        }
        const savedSession = Platform.OS === 'web'
          ? await AsyncStorage.getItem('kovex.session')
          : await SecureStore.getItemAsync('kovex.session');
        if (savedSession) {
          const parsed: unknown = JSON.parse(savedSession);
          if (isStoredSession(parsed)) {
            setRole(parsed.role);
            setFullName(parsed.fullName);
            setCity(parsed.city);
            setCompanyName(parsed.companyName);
            setCompanyTin(parsed.companyTin);
            setHomeLocation(parsed.homeLocation ?? null);
            setPhone(parsed.phone);
            setCountry(countries.find((item) => item.code === parsed.countryCode) ?? countries[0]);
            setLanguage(parsed.language);
            const photo = await AsyncStorage.getItem(getProfilePhotoKey(parsed.phone, parsed.countryCode));
            if (mounted) setProfilePhoto(photo);
            setStep('home');
          }
        }
      } catch (error) {
        console.error('Could not restore saved user session:', error);
        Alert.alert('Sessiyani tiklab bo‘lmadi', 'Qayta login qilib ko‘ring.');
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void restoreSession();
    return () => { mounted = false; };
  }, []);

  const completeProfile = async () => {
    if (!role) return;
    if (!isRoleProfileComplete({ role, fullName, city, companyName, companyTin, homeLocation })) {
      Alert.alert('Profil ma’lumotlari to‘liq emas', 'Ism, shahar, manzil va rolingiz uchun kerakli ma’lumotlarni tekshiring.');
      return;
    }
    const session: StoredSession = {
      role,
      fullName: fullName.trim(),
      city: city.trim(),
      companyName: companyName.trim(),
      companyTin,
      phone,
      countryCode: country.code,
      language,
      homeLocation: homeLocation ?? undefined,
    };
    try {
      if (Platform.OS === 'web') {
        await AsyncStorage.setItem('kovex.session', JSON.stringify(session));
      } else {
        await SecureStore.setItemAsync('kovex.session', JSON.stringify(session));
      }
    } catch (error) {
      console.error('Could not save user session:', error);
      Alert.alert('Profil saqlanmadi', 'Qayta urinib ko‘ring.');
      return;
    }
    setStep('home');
  };

  const saveProfile = async (updates: EditableProfile) => {
    if (!role) return false;
    const profileData = { role, ...updates, homeLocation: updates.homeLocation ?? null };
    if (!isRoleProfileComplete(profileData)) {
      Alert.alert('Profil ma’lumotlari to‘liq emas', 'Kiritilgan ma’lumotlarni tekshirib, qayta saqlang.');
      return false;
    }
    const session: StoredSession = {
      role,
      fullName: updates.fullName,
      city: updates.city,
      companyName: updates.companyName,
      companyTin: updates.companyTin,
      phone,
      countryCode: country.code,
      language,
      homeLocation: updates.homeLocation ?? undefined,
    };
    try {
      if (Platform.OS === 'web') {
        await AsyncStorage.setItem('kovex.session', JSON.stringify(session));
      } else {
        await SecureStore.setItemAsync('kovex.session', JSON.stringify(session));
      }
    } catch (error) {
      console.error('Could not update user profile:', error);
      Alert.alert('Profil saqlanmadi', 'O‘zgarishlarni saqlashda xatolik yuz berdi. Qayta urinib ko‘ring.');
      return false;
    }
    setFullName(session.fullName);
    setCity(session.city);
    setCompanyName(session.companyName);
    setCompanyTin(session.companyTin);
    setHomeLocation(session.homeLocation ?? null);
    return true;
  };

  const saveProfilePhoto = async (photo: string | null) => {
    if (!role) return false;
    const key = getProfilePhotoKey(phone, country.code);
    try {
      if (photo) await AsyncStorage.setItem(key, photo);
      else await AsyncStorage.removeItem(key);
      setProfilePhoto(photo);
      return true;
    } catch (error) {
      console.error('Could not save profile photo:', error);
      Alert.alert('Rasm saqlanmadi', 'Profil rasmini saqlashda xatolik yuz berdi. Qayta urinib ko‘ring.');
      return false;
    }
  };

  const logout = async () => {
    try {
      if (Platform.OS === 'web') {
        await AsyncStorage.removeItem('kovex.session');
      } else {
        await SecureStore.deleteItemAsync('kovex.session');
      }
    } catch (error) {
      console.error('Could not sign out:', error);
      Alert.alert('Chiqib bo‘lmadi', 'Hisobdan xavfsiz chiqish amalga oshmadi. Qaytadan urinib ko‘ring.');
      return;
    }
    try {
      await AsyncStorage.removeItem(getProfilePhotoKey(phone, country.code));
    } catch (error) {
      console.error('Could not remove profile photo on sign-out:', error);
      Alert.alert('Rasmni tozalab bo‘lmadi', 'Profil rasmi qurilma xotirasida qolishi mumkin.');
    }
    setRole(null);
    setFullName('');
    setCity('');
    setCompanyName('');
    setCompanyTin('');
    setHomeLocation(null);
    setProfilePhoto(null);
    setPhone('');
    setOtp('');
    setActiveTab('home');
    setStep('language');
  };

  const goBack = () => {
    setStep((current) => {
      if (current === 'phone') return 'language';
      if (current === 'otp') return 'phone';
      if (current === 'role') return 'otp';
      if (current === 'profile') return 'role';
      return current;
    });
  };

  backHandlerRef.current = () => {
    if (step === 'home') return homeBackHandlerRef.current();
    if (step === 'language') return false;
    goBack();
    return true;
  };

  useEffect(() => {
    if (Platform.OS === 'web') {
      const state = { kovexGo: true };
      window.history.replaceState(state, '', window.location.href);
      window.history.pushState(state, '', window.location.href);
      const handlePopState = () => {
        if (backHandlerRef.current()) {
          window.history.pushState(state, '', window.location.href);
        }
      };
      window.addEventListener('popstate', handlePopState);
      return () => window.removeEventListener('popstate', handlePopState);
    }

    const subscription = BackHandler.addEventListener('hardwareBackPress', () => backHandlerRef.current());
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const favicon = document.querySelector<HTMLLinkElement>('link[rel~="icon"]') ?? document.createElement('link');
    const logoAsset = Asset.fromModule(require('./assets/logo.webp'));
    const faviconUrl = new URL(logoAsset.uri, window.location.href);
    faviconUrl.searchParams.set('brand', 'kovex');
    favicon.rel = 'icon';
    favicon.type = 'image/webp';
    favicon.href = faviconUrl.href;
    document.head.appendChild(favicon);
  }, []);

  const selectLanguage = async (value: Language) => {
    setLanguage(value);
    try {
      await AsyncStorage.setItem('kovex.language', value);
      const storedSession = Platform.OS === 'web'
        ? await AsyncStorage.getItem('kovex.session')
        : await SecureStore.getItemAsync('kovex.session');
      if (storedSession) {
        const parsed: unknown = JSON.parse(storedSession);
        if (isStoredSession(parsed)) {
          const updatedSession = JSON.stringify({ ...parsed, language: value });
          if (Platform.OS === 'web') {
            await AsyncStorage.setItem('kovex.session', updatedSession);
          } else {
            await SecureStore.setItemAsync('kovex.session', updatedSession);
          }
        }
      }
    } catch (error) {
      console.error('Could not save app language:', error);
      Alert.alert('Til saqlanmadi', 'Tanlangan tilni saqlab bo‘lmadi. Qayta urinib ko‘ring.');
    }
  };

  if (loading) {
    return <SafeAreaView style={styles.container} />;
  }

  const t = copy[baseLanguage(language)];

  return (
    <TranslatorProvider language={language}>
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {step === 'home' ? (
          <RoleHome
            role={role}
            language={language}
            fullName={fullName}
            city={city}
            companyName={companyName}
            companyTin={companyTin}
            phone={`${country.dialCode} ${phone}`}
            homeLocation={homeLocation}
            profilePhoto={profilePhoto}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onLogout={logout}
            onSelectLanguage={selectLanguage}
            onSaveProfile={saveProfile}
            onSaveProfilePhoto={saveProfilePhoto}
            backHandlerRef={homeBackHandlerRef}
          />
        ) : (
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            <View style={styles.brand}>
              <View style={styles.logoWrap}>
                <Image source={require('./assets/logo.webp')} style={styles.logo} resizeMode="contain" />
              </View>
              <Text style={styles.brandName}>KoveX <Text style={styles.brandAccent}>Go</Text></Text>
            </View>

          {step === 'language' && (
            <View style={styles.card}>
              <I18nText style={styles.title}>{t.selectLanguage}</I18nText>
              {languageOptions.map(({ value, label }) => (
                <Pressable
                  key={value}
                  onPress={() => selectLanguage(value)}
                  style={[styles.option, language === value && styles.optionActive]}
                >
                  <Text style={[styles.optionText, language === value && styles.optionTextActive]}>
                    {label}
                  </Text>
                  <View style={[styles.radio, language === value && styles.radioActive]} />
                </Pressable>
              ))}
              <PrimaryButton label={t.continue} onPress={() => setStep('phone')} />
            </View>
          )}

          {step !== 'language' && (
            <View style={styles.authBackRow}>
              <Pressable onPress={goBack} style={styles.authBackButton} accessibilityRole="button" accessibilityLabel="Orqaga">
                <Text style={styles.authBackArrow}>‹</Text>
                <Text style={styles.authBackText}>Orqaga</Text>
              </Pressable>
            </View>
          )}

          {step === 'phone' && (
            <View style={styles.card}>
              <Text style={styles.title}>{t.phoneTitle}</Text>
              <Pressable
                onPress={() => setShowCountries((visible) => !visible)}
                style={styles.countryPicker}
              >
                <Text style={styles.countryFlag}>{country.flag}</Text>
                <Text style={styles.countryName}>{country.name}</Text>
                <Text style={styles.countryCode}>{country.dialCode}</Text>
              </Pressable>
              {showCountries && (
                <View style={styles.countryList}>
                  {countries.map((item) => (
                    <Pressable
                      key={item.code}
                      onPress={() => {
                        setCountry(item);
                        setLanguage(item.languages[0]);
                        AsyncStorage.setItem('kovex.language', item.languages[0]);
                        setShowCountries(false);
                        setPhone('');
                      }}
                      style={[styles.countryOption, item.code === country.code && styles.countryOptionActive]}
                    >
                      <Text style={styles.countryFlag}>{item.flag}</Text>
                      <Text style={styles.countryName}>{item.name}</Text>
                      <Text style={styles.countryCode}>{item.dialCode}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
              <View style={styles.phoneRow}>
                <TextInput
                  value={phone}
                  onChangeText={(value) => setPhone(value.replace(/[^\d]/g, '').slice(0, 12))}
                  keyboardType="phone-pad"
                  placeholder={country.dialCode === '+998' ? '90 123 45 67' : 'Phone number'}
                  placeholderTextColor="#97A39C"
                  style={styles.phoneInput}
                />
              </View>
              <PrimaryButton
                label={t.sendCode}
                disabled={phone.replace(/\D/g, '').length < 9}
                onPress={() => {
                  setOtp('');
                  setDemoCode('123456');
                  setStep('otp');
                }}
              />
              <Text style={styles.demoNote}>Demo: SMS provayder ulanmagan. Tekshiruv kodi 123456.</Text>
            </View>
          )}

          {step === 'otp' && (
            <View style={styles.card}>
              <Text style={styles.title}>{t.otpTitle}</Text>
              <Text style={styles.subtitle}>{country.dialCode} {phone}</Text>
              {demoCode && (
                <View style={styles.demoCodeBox}>
                  <Text style={styles.demoCodeLabel}>Demo tasdiqlash kodi</Text>
                  <Text style={styles.demoCodeValue}>{demoCode}</Text>
                </View>
              )}
              <TextInput
                value={otp}
                onChangeText={(value) => setOtp(value.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                style={[styles.input, styles.otpInput]}
                maxLength={6}
              />
              <PrimaryButton
                label={t.verify}
                disabled={otp !== demoCode}
                onPress={() => setStep('role')}
              />
              <Pressable onPress={() => {
                setOtp('');
                setDemoCode('123456');
              }} style={styles.linkButton}>
                <Text style={styles.linkText}>{t.resend}</Text>
              </Pressable>
            </View>
          )}

          {step === 'role' && (
            <View style={styles.card}>
              <Text style={styles.title}>{t.roleTitle}</Text>
              {([
                { id: 'shipper', title: t.shipper, subtitle: t.shipperSub, icon: 'package' },
                { id: 'driver', title: t.driver, subtitle: t.driverSub, icon: 'truck-fast' },
                { id: 'carrier', title: t.carrier, subtitle: t.carrierSub, icon: 'warehouse' },
                { id: 'forwarder', title: t.forwarder, subtitle: t.forwarderSub, icon: 'swap-horizontal' },
              ] as const).map((item) => (
                <Pressable
                  key={item.id}
                  onPress={() => setRole(item.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: role === item.id }}
                  accessibilityLabel={item.title}
                  style={[styles.roleCard, role === item.id && styles.roleCardActive]}
                >
                  <View style={styles.roleIcon}>
                    <MaterialCommunityIcons
                      name={item.icon}
                      size={25}
                      color={role === item.id ? '#0B7A48' : '#5D6A62'}
                    />
                  </View>
                  <View style={styles.roleTextWrap}>
                    <Text style={styles.roleTitle}>{item.title}</Text>
                    <Text style={styles.roleSubtitle}>{item.subtitle}</Text>
                  </View>
                </Pressable>
              ))}
              <PrimaryButton
                label={t.start}
                disabled={!role}
                onPress={() => setStep('profile')}
              />
            </View>
          )}

          {step === 'profile' && (
            <View style={styles.card}>
              <Text style={styles.title}>
                {language === 'ru' ? 'Данные профиля' : language === 'en' ? 'Profile details' : 'Profil ma’lumotlari'}
              </Text>
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder={language === 'ru' ? 'Имя и фамилия' : language === 'en' ? 'Full name' : 'Ism va familiya'}
                style={styles.formInput}
                autoCapitalize="words"
              />
              <TextInput
                value={city}
                onChangeText={setCity}
                placeholder={language === 'ru' ? 'Город' : language === 'en' ? 'City' : 'Shahar'}
                style={styles.formInput}
                autoCapitalize="words"
              />
              <LocationField
                title={language === 'ru' ? 'Домашний адрес' : language === 'en' ? 'Home location' : 'Uy manzili / yashash joyi'}
                value={homeLocation}
                onChange={setHomeLocation}
              />
              {(role === 'carrier' || role === 'forwarder') && (
                <>
                  <TextInput
                    value={companyName}
                    onChangeText={setCompanyName}
                    placeholder={language === 'ru' ? 'Название компании' : language === 'en' ? 'Company name' : 'Kompaniya nomi'}
                    style={styles.formInput}
                  />
                  <TextInput
                    value={companyTin}
                    onChangeText={(value) => setCompanyTin(value.replace(/\D/g, '').slice(0, 14))}
                    placeholder="STIR / INN"
                    keyboardType="number-pad"
                    style={styles.formInput}
                  />
                </>
              )}
              <Text style={styles.profileHint}>
                {language === 'ru'
                  ? 'Документы (паспорт, права, техпаспорт) можно загрузить позже: Профиль → Мои документы.'
                  : language === 'en'
                    ? 'You can upload documents (passport, licence, registration) later under Profile → My documents.'
                    : 'Hujjatlarni (pasport, guvohnoma, texpasport) keyin Profil → Hujjatlarim bo‘limida yuklaysiz.'}
              </Text>
              <PrimaryButton
                label={language === 'ru' ? 'Сохранить профиль' : language === 'en' ? 'Save profile' : 'Profilni saqlash'}
                disabled={!role || !isRoleProfileComplete({ role, fullName, city, companyName, companyTin, homeLocation })}
                onPress={completeProfile}
              />
            </View>
          )}

        </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
    </TranslatorProvider>
  );
}
