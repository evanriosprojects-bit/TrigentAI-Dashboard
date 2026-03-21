'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Button, Input, Spinner } from '@heroui/react';
import { ArrowRight, ArrowLeft, MapPin, Globe2, Search, Navigation, Crosshair, Check } from 'lucide-react';
import { useOnboardingStore, PrimaryMarket } from '@/lib/onboarding-store';

// Country list with codes
const COUNTRIES = [
  { code: 'US', name: 'United States', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'SE', name: 'Sweden', flag: '🇸🇪' },
  { code: 'NO', name: 'Norway', flag: '🇳🇴' },
  { code: 'DK', name: 'Denmark', flag: '🇩🇰' },
  { code: 'FI', name: 'Finland', flag: '🇫🇮' },
  { code: 'CH', name: 'Switzerland', flag: '🇨🇭' },
  { code: 'AT', name: 'Austria', flag: '🇦🇹' },
  { code: 'BE', name: 'Belgium', flag: '🇧🇪' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
  { code: 'PT', name: 'Portugal', flag: '🇵🇹' },
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬' },
  { code: 'HK', name: 'Hong Kong', flag: '🇭🇰' },
  { code: 'CN', name: 'China', flag: '🇨🇳' },
  { code: 'TW', name: 'Taiwan', flag: '🇹🇼' },
  { code: 'MY', name: 'Malaysia', flag: '🇲🇾' },
  { code: 'ID', name: 'Indonesia', flag: '🇮🇩' },
  { code: 'TH', name: 'Thailand', flag: '🇹🇭' },
  { code: 'PH', name: 'Philippines', flag: '🇵🇭' },
  { code: 'VN', name: 'Vietnam', flag: '🇻🇳' },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷' },
  { code: 'MX', name: 'Mexico', flag: '🇲🇽' },
  { code: 'AR', name: 'Argentina', flag: '🇦🇷' },
  { code: 'CL', name: 'Chile', flag: '🇨🇱' },
  { code: 'CO', name: 'Colombia', flag: '🇨🇴' },
  { code: 'AE', name: 'UAE', flag: '🇦🇪' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦' },
  { code: 'IL', name: 'Israel', flag: '🇮🇱' },
  { code: 'ZA', name: 'South Africa', flag: '🇿🇦' },
  { code: 'NG', name: 'Nigeria', flag: '🇳🇬' },
  { code: 'EG', name: 'Egypt', flag: '🇪🇬' },
  { code: 'KE', name: 'Kenya', flag: '🇰🇪' },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿' },
  { code: 'PL', name: 'Poland', flag: '🇵🇱' },
  { code: 'CZ', name: 'Czech Republic', flag: '🇨🇿' },
  { code: 'RU', name: 'Russia', flag: '🇷🇺' },
  { code: 'UA', name: 'Ukraine', flag: '🇺🇦' },
  { code: 'TR', name: 'Turkey', flag: '🇹🇷' },
];

const marketOptions: Array<{ id: PrimaryMarket; label: string; description: string; icon: string }> = [
  { id: 'local', label: 'Local', description: 'City or region focus', icon: '📍' },
  { id: 'national', label: 'National', description: 'Country-wide reach', icon: '🗺️' },
  { id: 'global', label: 'Global', description: 'International market', icon: '🌍' },
];

export function LocationStep() {
  const { data, setLocation, nextStep, prevStep, canProceed } = useOnboardingStore();
  const location = data.location;
  
  const [countrySearch, setCountrySearch] = useState('');
  const [isDetecting, setIsDetecting] = useState(false);
  const [isPreciseDetecting, setIsPreciseDetecting] = useState(false);
  const [showCountryList, setShowCountryList] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [hasAttemptedDetection, setHasAttemptedDetection] = useState(false);

  const filteredCountries = COUNTRIES.filter(c =>
    c.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
    c.code.toLowerCase().includes(countrySearch.toLowerCase())
  );

  const selectedCountry = COUNTRIES.find(c => c.code === location?.countryCode);

  // Auto-detect location via IP - with multiple fallback APIs
  const detectLocation = async () => {
    setIsDetecting(true);
    setLocationError(null);
    
    // Try multiple IP geolocation services
    const ipServices = [
      {
        url: 'https://ipapi.co/json/',
        parse: (data: any) => ({
          countryCode: data.country_code,
          country: data.country_name,
          state: data.region,
          city: data.city,
        })
      },
      {
        url: 'https://ip-api.com/json/?fields=status,country,countryCode,region,regionName,city',
        parse: (data: any) => ({
          countryCode: data.countryCode,
          country: data.country,
          state: data.regionName || data.region,
          city: data.city,
        })
      },
      {
        url: 'https://ipinfo.io/json',
        parse: (data: any) => ({
          countryCode: data.country,
          country: '', // Will be filled from COUNTRIES list
          state: data.region,
          city: data.city,
        })
      }
    ];
    
    for (const service of ipServices) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        
        const response = await fetch(service.url, {
          signal: controller.signal,
          headers: { 'Accept': 'application/json' }
        });
        
        clearTimeout(timeoutId);
        
        if (!response.ok) continue;
        
        const data = await response.json();
        const parsed = service.parse(data);
        
        if (parsed.countryCode) {
          const country = COUNTRIES.find(c => c.code === parsed.countryCode);
          if (country) {
            setLocation({
              country: country.name,
              countryCode: country.code,
              state: parsed.state || '',
              city: parsed.city || '',
              autoDetected: true,
            });
            setLocationError(null);
            setIsDetecting(false);
            return; // Success! Exit the loop
          }
        }
      } catch (error) {
        console.warn(`IP detection service ${service.url} failed:`, error);
        // Continue to next service
      }
    }
    
    // All services failed
    setLocationError('Could not auto-detect location. Please select your country manually.');
    setIsDetecting(false);
  };

  // Precise GPS location detection
  const detectPreciseLocation = async () => {
    setIsPreciseDetecting(true);
    setLocationError(null);
    
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser. Trying IP detection...');
      setIsPreciseDetecting(false);
      await detectLocation();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        
        try {
          // Reverse geocode using OpenStreetMap Nominatim API
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 8000);
          
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
            {
              signal: controller.signal,
              headers: {
                'Accept-Language': 'en',
                'User-Agent': 'TrigentAI-Dashboard/1.0'
              }
            }
          );
          
          clearTimeout(timeoutId);
          
          if (!response.ok) {
            throw new Error('Nominatim API response not OK');
          }
          
          const data = await response.json();
          
          if (data.address) {
            const countryCode = data.address.country_code?.toUpperCase();
            const country = COUNTRIES.find(c => c.code === countryCode);
            
            setLocation({
              country: country?.name || data.address.country || '',
              countryCode: countryCode || '',
              state: data.address.state || data.address.region || data.address.county || '',
              city: data.address.city || data.address.town || data.address.village || data.address.municipality || '',
              latitude,
              longitude,
              autoDetected: true,
            });
            setLocationError(null);
          } else {
            throw new Error('No address in response');
          }
        } catch (error) {
          console.error('Reverse geocoding failed:', error);
          setLocationError('Could not get address from GPS. Trying IP detection...');
          // Fallback to IP detection
          await detectLocation();
        } finally {
          setIsPreciseDetecting(false);
        }
      },
      async (error: GeolocationPositionError) => {
        // Log proper error details (GeolocationPositionError doesn't serialize well)
        console.error('Geolocation error:', {
          code: error.code,
          message: error.message,
          PERMISSION_DENIED: error.PERMISSION_DENIED,
          POSITION_UNAVAILABLE: error.POSITION_UNAVAILABLE,
          TIMEOUT: error.TIMEOUT
        });
        setIsPreciseDetecting(false);
        
        let errorMessage = 'Could not get location.';
        if (error.code === 1) { // PERMISSION_DENIED
          errorMessage = 'Location access denied by user.';
        } else if (error.code === 2) { // POSITION_UNAVAILABLE
          errorMessage = 'GPS signal unavailable.';
        } else if (error.code === 3) { // TIMEOUT
          errorMessage = 'Location detection timed out.';
        }
        
        setLocationError(`${errorMessage} Detecting via IP...`);
        // Fallback to IP detection
        await detectLocation();
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  };

  // Try to auto-detect on mount
  useEffect(() => {
    // Only run once and if no location is set
    if (!hasAttemptedDetection && !location?.country) {
      setHasAttemptedDetection(true);
      // Start with GPS, fallback to IP automatically
      detectPreciseLocation();
    }
  }, [hasAttemptedDetection, location?.country]);

  const handleCountrySelect = (country: typeof COUNTRIES[0]) => {
    setLocation({
      country: country.name,
      countryCode: country.code,
      autoDetected: false,
    });
    setShowCountryList(false);
    setCountrySearch('');
  };

  return (
    <>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-xl mx-auto space-y-8 pb-2"
    >
      {/* Header */}
      <div className="text-center space-y-3">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#E93841] to-[#d42834] mb-4"
        >
          <MapPin className="w-8 h-8 text-white" />
        </motion.div>
        <h2 className="text-3xl font-bold text-white">Location & Market</h2>
        <p className="text-neutral-400">
          This helps us provide accurate competitive analysis and market insights.
        </p>
      </div>

      {/* Location Detection - Only GPS Button */}
      <motion.button
        onClick={detectPreciseLocation}
        disabled={isPreciseDetecting}
        className="w-full p-4 rounded-xl border border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.05] hover:border-[#E93841]/50 transition-all flex items-center justify-center gap-3"
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
      >
        {isPreciseDetecting ? (
          <>
            <Spinner size="sm" />
            <span className="text-neutral-300">Detecting your location...</span>
          </>
        ) : (
          <>
            <Crosshair className="w-5 h-5 text-[#E93841]" />
            <span className="text-neutral-300 font-medium">Detect my precise location</span>
          </>
        )}
      </motion.button>

      {/* Error Message */}
      {locationError && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-sm text-red-400 text-center bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2"
        >
          {locationError}
        </motion.div>
      )}

      {/* Location Detected Badge */}
      {location?.autoDetected && location?.country && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 rounded-lg bg-[#E93841]/10 border border-[#E93841]/20"
        >
          <div className="flex items-center gap-3">
            <span className="text-lg">{selectedCountry?.flag}</span>
            <div className="flex-1">
              <p className="text-[#E93841] text-sm font-medium">
                {location.city ? `${location.city}, ` : ''}{location.state ? `${location.state}, ` : ''}{location.country}
              </p>
              {location.latitude && location.longitude && (
                <p className="text-neutral-500 text-xs">
                  GPS: {location.latitude.toFixed(4)}°, {location.longitude.toFixed(4)}°
                </p>
              )}
            </div>
            <Check className="w-4 h-4 text-[#E93841]" />
          </div>
        </motion.div>
      )}

      {/* Form */}
      <div className="space-y-6">
        {/* Country Selection */}
        <div className="space-y-2 relative">
          <label className="text-sm font-medium text-neutral-300">Country *</label>
          <div 
            className="relative"
            onClick={() => setShowCountryList(true)}
          >
            <Input
              placeholder="Search country..."
              value={showCountryList ? countrySearch : (selectedCountry ? `${selectedCountry.flag} ${selectedCountry.name}` : '')}
              onChange={(e) => setCountrySearch(e.target.value)}
              onFocus={() => setShowCountryList(true)}
              startContent={<Search className="w-4 h-4 text-neutral-400" />}
              classNames={{
                input: 'bg-transparent text-white placeholder:text-neutral-500',
                inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-[#E93841]/50 focus-within:border-[#E93841] transition-colors cursor-pointer'
              }}
              size="lg"
            />
          </div>
          
          {/* Country Dropdown */}
          {showCountryList && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="absolute z-50 w-full mt-1 bg-gray-900 border border-white/[0.06] rounded-xl shadow-2xl max-h-64 overflow-y-auto custom-scrollbar"
            >
              {filteredCountries.map((country) => (
                <button
                  key={country.code}
                  type="button"
                  onClick={() => handleCountrySelect(country)}
                  className={`w-full px-4 py-3 text-left hover:bg-gray-800 transition-colors flex items-center gap-3 ${
                    location?.countryCode === country.code ? 'bg-[#E93841]/10 text-white' : 'text-neutral-400'
                  }`}
                >
                  <span className="text-xl">{country.flag}</span>
                  <span>{country.name}</span>
                </button>
              ))}
              {filteredCountries.length === 0 && (
                <div className="px-4 py-3 text-neutral-500 text-center">No countries found</div>
              )}
            </motion.div>
          )}
        </div>

        {/* State/Region */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-neutral-300">
            State / Region <span className="text-neutral-500">(optional)</span>
          </label>
          <Input
            placeholder="Enter state or region"
            value={location?.state || ''}
            onChange={(e) => setLocation({ state: e.target.value })}
            classNames={{
              input: 'bg-transparent text-white placeholder:text-neutral-500',
              inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-[#E93841]/50 focus-within:border-[#E93841] transition-colors'
            }}
            size="lg"
          />
        </div>

        {/* City */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-neutral-300">
            City <span className="text-neutral-500">(optional)</span>
          </label>
          <Input
            placeholder="Enter city"
            value={location?.city || ''}
            onChange={(e) => setLocation({ city: e.target.value })}
            classNames={{
              input: 'bg-transparent text-white placeholder:text-neutral-500',
              inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-[#E93841]/50 focus-within:border-[#E93841] transition-colors'
            }}
            size="lg"
          />
        </div>

        {/* Primary Market */}
        <div className="space-y-3">
          <label className="text-sm font-medium text-neutral-300 flex items-center gap-2">
            <Globe2 className="w-4 h-4" />
            Primary Market *
          </label>
          <div className="grid grid-cols-3 gap-3">
            {marketOptions.map((market) => (
              <motion.button
                key={market.id}
                type="button"
                onClick={() => setLocation({ primaryMarket: market.id })}
                className={`p-4 rounded-xl border text-center transition-all ${
                  location?.primaryMarket === market.id
                    ? 'bg-[#E93841]/10 border-[#E93841] text-white'
                    : 'bg-white/[0.03] border-white/[0.06] text-neutral-400 hover:border-gray-700'
                }`}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <span className="text-2xl mb-2 block">{market.icon}</span>
                <span className="font-medium block">{market.label}</span>
                <span className="text-xs text-neutral-500">{market.description}</span>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

      {/* Click outside to close country dropdown */}
      {showCountryList && (
        <div 
          className="fixed inset-0 z-30" 
          onClick={() => setShowCountryList(false)}
        />
      )}
    </motion.div>

    {/* Navigation - Fixed at bottom, offset for sidebar */}
    <div className="fixed bottom-6 left-[304px] right-6 flex items-center justify-between z-40">
      <Button
        variant="light"
        onClick={prevStep}
        startContent={<ArrowLeft className="w-4 h-4" />}
        className="text-neutral-400 hover:text-white"
      >
        Back
      </Button>
      
      <Button
        onClick={nextStep}
        isDisabled={!canProceed()}
        endContent={<ArrowRight className="w-4 h-4" />}
        className={`font-semibold px-8 ${
          canProceed()
            ? 'bg-gradient-to-r from-[#E93841] to-[#d42834] text-white'
            : 'bg-gray-800 text-neutral-500'
        }`}
      >
        Continue
      </Button>
    </div>
    </>
  );
}
