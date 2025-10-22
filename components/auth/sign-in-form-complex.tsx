'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button, Card, CardBody, Divider, Input, Popover, PopoverTrigger, PopoverContent } from '@heroui/react';
import { 
  Chrome, 
  Mail, 
  ArrowRight, 
  Sparkles, 
  Lock, 
  Eye, 
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Phone,
  Shield,
  Timer,
  ChevronDown,
  Search,
  Rocket
} from 'lucide-react';
import { TrigentLogo } from '@/components/ui/trigent-logo';
import { useSupabaseAuth } from '@/lib/hooks/use-supabase-auth';
import { useOnboardingStore } from '@/lib/onboarding-store';
import dynamic from 'next/dynamic';

// Dynamically import Three.js scene to avoid SSR issues
const ThreeScene = dynamic(() => import('./three-scene').then(mod => ({ default: mod.ThreeScene })), { 
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center">
      <div className="w-32 h-32 rounded-full border-4 border-[#9CF35B]/20 border-t-[#9CF35B] animate-spin" />
    </div>
  )
});

type AuthMode = 'signin' | 'signup' | 'forgot-password' | 'check-email' | 'phone-signin' | 'verify-otp';

// OTP cooldown storage key
const OTP_COOLDOWN_KEY = 'otp_cooldown_state';

interface OtpCooldownState {
  lastSentAt: number;
  attemptCount: number;
  phone: string;
}

// Microsoft icon component
const MicrosoftIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
    <path d="M11.4 24H0V12.6h11.4V24zM24 24H12.6V12.6H24V24zM11.4 11.4H0V0h11.4v11.4zM24 11.4H12.6V0H24v11.4z"/>
  </svg>
);

// Apple icon component
const AppleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
    <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.07-.5-2.04-.48-3.18 0-1.41.63-2.15.52-3-.4C3.55 16.12 4.15 9.5 9 9.25c1.16.06 1.97.6 2.65.6.68 0 1.94-.74 3.28-.63.56.02 2.13.22 3.14 1.69-2.72 1.62-2.28 5.17.47 6.16-.56 1.45-1.3 2.86-2.49 4.21zM12.06 9.19c-.13-2.45 1.88-4.45 4.19-4.69.3 2.69-2.41 4.78-4.19 4.69z"/>
  </svg>
);

// Country codes with flags
interface Country {
  code: string;
  name: string;
  dialCode: string;
  flag: string;
}

const countries: Country[] = [
  { code: 'US', name: 'United States', dialCode: '+1', flag: '🇺🇸' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', flag: '🇬🇧' },
  { code: 'CA', name: 'Canada', dialCode: '+1', flag: '🇨🇦' },
  { code: 'AU', name: 'Australia', dialCode: '+61', flag: '🇦🇺' },
  { code: 'DE', name: 'Germany', dialCode: '+49', flag: '🇩🇪' },
  { code: 'FR', name: 'France', dialCode: '+33', flag: '🇫🇷' },
  { code: 'IT', name: 'Italy', dialCode: '+39', flag: '🇮🇹' },
  { code: 'ES', name: 'Spain', dialCode: '+34', flag: '🇪🇸' },
  { code: 'NL', name: 'Netherlands', dialCode: '+31', flag: '🇳🇱' },
  { code: 'BE', name: 'Belgium', dialCode: '+32', flag: '🇧🇪' },
  { code: 'CH', name: 'Switzerland', dialCode: '+41', flag: '🇨🇭' },
  { code: 'AT', name: 'Austria', dialCode: '+43', flag: '🇦🇹' },
  { code: 'SE', name: 'Sweden', dialCode: '+46', flag: '🇸🇪' },
  { code: 'NO', name: 'Norway', dialCode: '+47', flag: '🇳🇴' },
  { code: 'DK', name: 'Denmark', dialCode: '+45', flag: '🇩🇰' },
  { code: 'FI', name: 'Finland', dialCode: '+358', flag: '🇫🇮' },
  { code: 'IE', name: 'Ireland', dialCode: '+353', flag: '🇮🇪' },
  { code: 'PT', name: 'Portugal', dialCode: '+351', flag: '🇵🇹' },
  { code: 'PL', name: 'Poland', dialCode: '+48', flag: '🇵🇱' },
  { code: 'CZ', name: 'Czech Republic', dialCode: '+420', flag: '🇨🇿' },
  { code: 'IN', name: 'India', dialCode: '+91', flag: '🇮🇳' },
  { code: 'CN', name: 'China', dialCode: '+86', flag: '🇨🇳' },
  { code: 'JP', name: 'Japan', dialCode: '+81', flag: '🇯🇵' },
  { code: 'KR', name: 'South Korea', dialCode: '+82', flag: '🇰🇷' },
  { code: 'SG', name: 'Singapore', dialCode: '+65', flag: '🇸🇬' },
  { code: 'HK', name: 'Hong Kong', dialCode: '+852', flag: '🇭🇰' },
  { code: 'TW', name: 'Taiwan', dialCode: '+886', flag: '🇹🇼' },
  { code: 'TH', name: 'Thailand', dialCode: '+66', flag: '🇹🇭' },
  { code: 'MY', name: 'Malaysia', dialCode: '+60', flag: '🇲🇾' },
  { code: 'ID', name: 'Indonesia', dialCode: '+62', flag: '🇮🇩' },
  { code: 'PH', name: 'Philippines', dialCode: '+63', flag: '🇵🇭' },
  { code: 'VN', name: 'Vietnam', dialCode: '+84', flag: '🇻🇳' },
  { code: 'AE', name: 'UAE', dialCode: '+971', flag: '🇦🇪' },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', flag: '🇸🇦' },
  { code: 'IL', name: 'Israel', dialCode: '+972', flag: '🇮🇱' },
  { code: 'TR', name: 'Turkey', dialCode: '+90', flag: '🇹🇷' },
  { code: 'RU', name: 'Russia', dialCode: '+7', flag: '🇷🇺' },
  { code: 'UA', name: 'Ukraine', dialCode: '+380', flag: '🇺🇦' },
  { code: 'BR', name: 'Brazil', dialCode: '+55', flag: '🇧🇷' },
  { code: 'MX', name: 'Mexico', dialCode: '+52', flag: '🇲🇽' },
  { code: 'AR', name: 'Argentina', dialCode: '+54', flag: '🇦🇷' },
  { code: 'CL', name: 'Chile', dialCode: '+56', flag: '🇨🇱' },
  { code: 'CO', name: 'Colombia', dialCode: '+57', flag: '🇨🇴' },
  { code: 'PE', name: 'Peru', dialCode: '+51', flag: '🇵🇪' },
  { code: 'ZA', name: 'South Africa', dialCode: '+27', flag: '🇿🇦' },
  { code: 'NG', name: 'Nigeria', dialCode: '+234', flag: '🇳🇬' },
  { code: 'EG', name: 'Egypt', dialCode: '+20', flag: '🇪🇬' },
  { code: 'KE', name: 'Kenya', dialCode: '+254', flag: '🇰🇪' },
  { code: 'NZ', name: 'New Zealand', dialCode: '+64', flag: '🇳🇿' },
];

// Get cooldown duration based on attempt count (doubles each time: 60, 120, 240, 480...)
const getCooldownDuration = (attemptCount: number): number => {
  const baseCooldown = 60; // 60 seconds
  return baseCooldown * Math.pow(2, Math.max(0, attemptCount - 1));
};

// Start Fresh Button Component - Triggers Onboarding Flow
function StartFreshButton() {
  const { setStep, resetOnboarding } = useOnboardingStore();
  
  const handleStartFresh = () => {
    // Reset any previous onboarding state and start fresh
    resetOnboarding();
    setStep('welcome');
    // Trigger page re-render to show onboarding
    window.location.reload();
  };
  
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.3 }}
      className="text-center"
    >
      <p className="text-gray-500 text-sm mb-3">Want a guided setup experience?</p>
      <Button
        variant="bordered"
        className="w-full h-11 border-dashed border-gray-700 text-gray-400 hover:border-[#9CF35B]/50 hover:text-[#9CF35B] hover:bg-[#9CF35B]/5 transition-all"
        onPress={handleStartFresh}
        startContent={<Rocket className="w-4 h-4" />}
      >
        Start Fresh with Guided Setup
      </Button>
    </motion.div>
  );
}

export function SignInForm() {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  
  // OTP rate limiting state
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [attemptCount, setAttemptCount] = useState(0);
  
  // Country selector state
  const [selectedCountry, setSelectedCountry] = useState<Country>(countries[0]);
  const [countrySearch, setCountrySearch] = useState('');
  const [isCountryOpen, setIsCountryOpen] = useState(false);
  
  // Filter countries based on search
  const filteredCountries = countries.filter(country =>
    country.name.toLowerCase().includes(countrySearch.toLowerCase()) ||
    country.dialCode.includes(countrySearch) ||
    country.code.toLowerCase().includes(countrySearch.toLowerCase())
  );
  
  const {
    signInWithGoogle,
    signInWithMicrosoft,
    signInWithApple,
    signInWithEmail,
    signInWithPhone,
    verifyPhoneOtp,
    signInWithPassword,
    signUpWithPassword,
    resetPassword,
  } = useSupabaseAuth();

  // Load OTP cooldown state from localStorage
  useEffect(() => {
    const loadCooldownState = () => {
      try {
        const stored = localStorage.getItem(OTP_COOLDOWN_KEY);
        if (stored) {
          const state: OtpCooldownState = JSON.parse(stored);
          const cooldownDuration = getCooldownDuration(state.attemptCount);
          const elapsed = (Date.now() - state.lastSentAt) / 1000;
          const remaining = cooldownDuration - elapsed;
          
          if (remaining > 0) {
            setOtpCooldown(Math.ceil(remaining));
            setAttemptCount(state.attemptCount);
          } else {
            // Cooldown expired, reset attempt count after 1 hour
            if (Date.now() - state.lastSentAt > 3600000) {
              localStorage.removeItem(OTP_COOLDOWN_KEY);
              setAttemptCount(0);
            } else {
              setAttemptCount(state.attemptCount);
            }
          }
        }
      } catch (e) {
        console.error('Failed to load OTP cooldown state:', e);
      }
    };
    
    loadCooldownState();
  }, []);

  // Countdown timer for OTP cooldown
  useEffect(() => {
    if (otpCooldown <= 0) return;
    
    const timer = setInterval(() => {
      setOtpCooldown(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    
    return () => clearInterval(timer);
  }, [otpCooldown]);

  // Clear messages when mode changes
  useEffect(() => {
    setError(null);
    setSuccess(null);
  }, [mode]);

  // Save OTP cooldown state
  const saveOtpCooldownState = useCallback((newAttemptCount: number, phoneNumber: string) => {
    const state: OtpCooldownState = {
      lastSentAt: Date.now(),
      attemptCount: newAttemptCount,
      phone: phoneNumber,
    };
    localStorage.setItem(OTP_COOLDOWN_KEY, JSON.stringify(state));
    
    const cooldownDuration = getCooldownDuration(newAttemptCount);
    setOtpCooldown(cooldownDuration);
    setAttemptCount(newAttemptCount);
  }, []);

  // Format seconds to MM:SS
  const formatCooldown = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleOAuthSignIn = async (provider: 'google' | 'microsoft' | 'apple') => {
    setIsLoading(true);
    setError(null);
    
    try {
      console.log(`🔐 Starting OAuth sign-in with: ${provider}`);
      console.log(`📍 Current origin: ${window.location.origin}`);
      
      switch (provider) {
        case 'google':
          await signInWithGoogle();
          break;
        case 'microsoft':
          console.log('Starting Microsoft Azure OAuth...');
          await signInWithMicrosoft();
          break;
        case 'apple':
          await signInWithApple();
          break;
      }
      // OAuth will redirect, so we don't need to handle success here
    } catch (error: any) {
      console.error('❌ OAuth sign-in error:', error);
      const errorMsg = error?.message || error?.error_description || `Failed to sign in with ${provider}`;
      setError(errorMsg);
      setIsLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setSuccess(null);

    try {
      if (mode === 'forgot-password') {
        await resetPassword(email);
        setMode('check-email');
        setSuccess('Check your email for a password reset link');
      } else if (mode === 'signup') {
        await signUpWithPassword(email, password, { full_name: fullName });
        setMode('check-email');
        setSuccess('Check your email to confirm your account');
      } else {
        await signInWithPassword(email, password);
        // Redirect will happen automatically via auth state change
      }
    } catch (error: any) {
      console.error('Email auth error:', error);
      setError(error.message || 'Authentication failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMagicLinkSignIn = async () => {
    if (!email) {
      setError('Please enter your email address');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      await signInWithEmail(email);
      setMode('check-email');
      setSuccess('Check your email for a magic link to sign in');
    } catch (error: any) {
      console.error('Magic link error:', error);
      setError(error.message || 'Failed to send magic link');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePhoneSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!phone) {
      setError('Please enter your phone number');
      return;
    }
    
    // Check cooldown
    if (otpCooldown > 0) {
      setError(`Please wait ${formatCooldown(otpCooldown)} before requesting another OTP`);
      return;
    }
    
    // Combine country code with phone number
    const formattedPhone = `${selectedCountry.dialCode}${phone.replace(/^0+/, '')}`;
    
    setIsLoading(true);
    setError(null);
    
    try {
      await signInWithPhone(formattedPhone);
      
      // Increment attempt count and start cooldown
      const newAttemptCount = attemptCount + 1;
      saveOtpCooldownState(newAttemptCount, formattedPhone);
      
      setPhone(formattedPhone);
      setMode('verify-otp');
      
      const cooldownDuration = getCooldownDuration(newAttemptCount);
      setSuccess(`OTP sent! Check your phone. Next OTP available in ${formatCooldown(cooldownDuration)}.`);
    } catch (error: any) {
      console.error('Phone sign-in error:', error);
      setError(error.message || 'Failed to send OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!otp || otp.length < 6) {
      setError('Please enter the 6-digit OTP');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      await verifyPhoneOtp(phone, otp);
      // Clear cooldown state on successful verification
      localStorage.removeItem(OTP_COOLDOWN_KEY);
      setAttemptCount(0);
      setOtpCooldown(0);
      setSuccess('Phone verified successfully!');
      // Redirect will happen automatically via auth state change
    } catch (error: any) {
      console.error('OTP verification error:', error);
      setError(error.message || 'Invalid OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOtp = async () => {
    // Check cooldown
    if (otpCooldown > 0) {
      setError(`Please wait ${formatCooldown(otpCooldown)} before requesting another OTP`);
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      await signInWithPhone(phone);
      
      // Increment attempt count and start cooldown
      const newAttemptCount = attemptCount + 1;
      saveOtpCooldownState(newAttemptCount, phone);
      
      const cooldownDuration = getCooldownDuration(newAttemptCount);
      setSuccess(`OTP resent! Next OTP available in ${formatCooldown(cooldownDuration)}.`);
    } catch (error: any) {
      setError(error.message || 'Failed to resend OTP');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-[#060703] overflow-hidden">
      {/* Left side - 3D Animation */}
      <div className="hidden lg:flex lg:w-1/2 xl:w-3/5 relative items-center justify-center">
        {/* Background gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#0a0b08] via-[#060703] to-[#0d0e0a]" />
        
        {/* Three.js Scene */}
        <div className="absolute inset-0">
          <ThreeScene />
        </div>
        
        {/* Overlay content */}
        <div className="relative z-10 text-center px-12 max-w-xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5, duration: 0.8 }}
          >
            <h2 className="text-4xl xl:text-5xl font-bold text-white mb-6">
              AI-Powered
              <span className="block bg-gradient-to-r from-[#9CF35B] via-[#a8f76c] to-[#7dc959] bg-clip-text text-transparent">
                Business Intelligence
              </span>
            </h2>
            <p className="text-gray-400 text-lg xl:text-xl">
              Transform your data into actionable insights with cutting-edge AI technology.
            </p>
          </motion.div>
          
          {/* Feature highlights */}
          <motion.div 
            className="mt-12 flex items-center justify-center gap-8"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8, duration: 0.8 }}
          >
            <div className="flex items-center gap-2 text-gray-400">
              <div className="w-2 h-2 rounded-full bg-[#9CF35B]"/>
              <span className="text-sm">AI Agents</span>
            </div>
            <div className="flex items-center gap-2 text-gray-400">
              <div className="w-2 h-2 rounded-full bg-[#25C6F7]"/>
              <span className="text-sm">Analytics</span>
            </div>
            <div className="flex items-center gap-2 text-gray-400">
              <div className="w-2 h-2 rounded-full bg-[#E93841]"/>
              <span className="text-sm">Automation</span>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right side - Clean Auth Form (No Card wrapper like LexiAI) */}
      <div className="w-full lg:w-1/2 xl:w-2/5 flex items-center justify-center p-8 lg:p-16 relative bg-[#0a0b08]">
        <div className="w-full max-w-sm relative z-10">
          {/* Logo and Branding */}
          <motion.div 
            className="text-center mb-10"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <motion.div 
              className="flex justify-center mb-4"
              whileHover={{ scale: 1.05 }}
              transition={{ type: 'spring', stiffness: 300 }}
            >
              <TrigentLogo size="lg" />
            </motion.div>
            <motion.h1 
              className="text-3xl font-bold text-white mb-2"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
            >
              TrigentAI
            </motion.h1>
            <motion.p 
              className="text-gray-400"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.3 }}
            >
              {mode === 'signin' && "Welcome back! Let's continue building."}
              {mode === 'signup' && "Create your account to get started."}
              {mode === 'forgot-password' && "We'll send you a reset link."}
              {mode === 'check-email' && "Check your inbox!"}
              {mode === 'phone-signin' && "Enter your phone number."}
              {mode === 'verify-otp' && "Verify your phone."}
            </motion.p>
          </motion.div>

          <AnimatePresence mode="wait">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ duration: 0.2 }}
            >
                  {/* Check Email State */}
                  {mode === 'check-email' ? (
                    <motion.div 
                      className="text-center py-8"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                    >
                      <motion.div
                        className="w-20 h-20 mx-auto mb-6 bg-[#9CF35B]/10 rounded-full flex items-center justify-center"
                        animate={{ scale: [1, 1.1, 1] }}
                        transition={{ duration: 2, repeat: Infinity }}
                      >
                        <Mail className="w-10 h-10 text-[#9CF35B]" />
                      </motion.div>
                      <h3 className="text-xl font-semibold text-white mb-2">Check your email</h3>
                      <p className="text-gray-400 mb-6">{success || 'We sent you a link to continue'}</p>
                      <p className="text-sm text-gray-500 mb-4">Sent to: <span className="text-[#9CF35B]">{email}</span></p>
                      <Button
                        variant="ghost"
                        className="text-[#9CF35B] relative z-10"
                        onPress={() => setMode('signin')}
                      >
                        Back to sign in
                      </Button>
                    </motion.div>
                  ) : mode === 'phone-signin' ? (
                    /* Phone Sign In */
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                    >
                      {/* Error/Success Messages */}
                      <AnimatePresence>
                        {error && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2"
                          >
                            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                            <p className="text-red-400 text-sm">{error}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Cooldown warning */}
                      {otpCooldown > 0 && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          className="mb-4 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-center gap-2"
                        >
                          <Timer className="w-4 h-4 text-amber-400 flex-shrink-0" />
                          <p className="text-amber-400 text-sm">
                            Next OTP available in <strong>{formatCooldown(otpCooldown)}</strong>
                          </p>
                        </motion.div>
                      )}

                      <form onSubmit={handlePhoneSignIn} className="space-y-4">
                        <div className="space-y-2">
                          <label className="text-sm text-gray-400">Phone Number</label>
                          <div className="flex gap-2">
                            {/* Country Selector */}
                            <Popover 
                              isOpen={isCountryOpen} 
                              onOpenChange={setIsCountryOpen}
                              placement="bottom-start"
                            >
                              <PopoverTrigger>
                                <button
                                  type="button"
                                  className="flex items-center gap-2 px-3 h-12 bg-[#0d0e0a] border border-gray-700 rounded-xl hover:border-[#9CF35B]/50 transition-colors min-w-[100px]"
                                >
                                  <span className="text-xl">{selectedCountry.flag}</span>
                                  <span className="text-white text-sm">{selectedCountry.dialCode}</span>
                                  <ChevronDown className="w-4 h-4 text-gray-500" />
                                </button>
                              </PopoverTrigger>
                              <PopoverContent className="w-72 p-0 bg-[#0d0e0a] border border-gray-700">
                                <div className="p-2 border-b border-gray-700">
                                  <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                                    <input
                                      type="text"
                                      placeholder="Search country..."
                                      value={countrySearch}
                                      onChange={(e) => setCountrySearch(e.target.value)}
                                      className="w-full pl-9 pr-3 py-2 bg-[#151612] border border-gray-700 rounded-lg text-white text-sm placeholder:text-gray-500 focus:outline-none focus:border-[#9CF35B]"
                                      autoFocus
                                    />
                                  </div>
                                </div>
                                <div className="max-h-64 overflow-y-auto">
                                  {filteredCountries.map((country) => (
                                    <button
                                      key={country.code}
                                      type="button"
                                      className={`w-full flex items-center gap-3 px-3 py-2.5 hover:bg-[#9CF35B]/10 transition-colors ${
                                        selectedCountry.code === country.code ? 'bg-[#9CF35B]/20' : ''
                                      }`}
                                      onClick={() => {
                                        setSelectedCountry(country);
                                        setIsCountryOpen(false);
                                        setCountrySearch('');
                                      }}
                                    >
                                      <span className="text-xl">{country.flag}</span>
                                      <span className="text-white text-sm flex-1 text-left">{country.name}</span>
                                      <span className="text-gray-400 text-sm">{country.dialCode}</span>
                                    </button>
                                  ))}
                                  {filteredCountries.length === 0 && (
                                    <p className="text-gray-500 text-sm text-center py-4">No countries found</p>
                                  )}
                                </div>
                              </PopoverContent>
                            </Popover>

                            {/* Phone Input */}
                            <Input
                              type="tel"
                              placeholder="1234567890"
                              value={phone}
                              onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                              variant="bordered"
                              classNames={{
                                base: 'flex-1',
                                input: 'bg-transparent text-white placeholder:text-gray-500',
                                innerWrapper: 'bg-transparent',
                                inputWrapper: 'bg-[#0d0e0a] border-gray-700 hover:border-[#9CF35B]/50 data-[focus=true]:border-[#9CF35B] data-[hover=true]:bg-[#0d0e0a] group-data-[focus=true]:bg-[#0d0e0a] !cursor-text h-12',
                              }}
                              required
                            />
                          </div>
                          <p className="text-xs text-gray-500">Select your country and enter phone number without leading zero</p>
                        </div>

                        <Button
                          type="submit"
                          className="w-full h-12 bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-black font-semibold transition-opacity relative z-10 hover:opacity-90"
                          isDisabled={isLoading || otpCooldown > 0}
                          endContent={isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
                        >
                          {otpCooldown > 0 ? `Wait ${formatCooldown(otpCooldown)}` : 'Send OTP'}
                        </Button>

                        <div className="text-center">
                          <button
                            type="button"
                            onClick={() => setMode('signin')}
                            className="text-sm text-[#9CF35B] hover:underline"
                          >
                            Back to sign in
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  ) : mode === 'verify-otp' ? (
                    /* Verify OTP */
                    <motion.div
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                    >
                      {/* Error/Success Messages */}
                      <AnimatePresence>
                        {error && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2"
                          >
                            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                            <p className="text-red-400 text-sm">{error}</p>
                          </motion.div>
                        )}
                        {success && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="mb-4 p-3 bg-[#9CF35B]/10 border border-[#9CF35B]/20 rounded-lg flex items-center gap-2"
                          >
                            <CheckCircle2 className="w-4 h-4 text-[#9CF35B] flex-shrink-0" />
                            <p className="text-[#9CF35B] text-sm">{success}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="text-center mb-6">
                        <motion.div
                          className="w-16 h-16 mx-auto mb-4 bg-[#9CF35B]/10 rounded-full flex items-center justify-center"
                          animate={{ scale: [1, 1.05, 1] }}
                          transition={{ duration: 2, repeat: Infinity }}
                        >
                          <Shield className="w-8 h-8 text-[#9CF35B]" />
                        </motion.div>
                        <p className="text-sm text-gray-400">
                          Code sent to: <span className="text-[#9CF35B]">{phone}</span>
                        </p>
                      </div>

                      <form onSubmit={handleVerifyOtp} className="space-y-4">
                        <Input
                          type="text"
                          label="Verification Code"
                          placeholder="123456"
                          value={otp}
                          onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          variant="bordered"
                          maxLength={6}
                          classNames={{
                            base: 'max-w-full',
                            label: 'text-gray-400',
                            input: 'bg-transparent text-white placeholder:text-gray-500 text-center text-2xl tracking-widest',
                            innerWrapper: 'bg-transparent',
                            inputWrapper: 'bg-[#0d0e0a] border-gray-700 hover:border-[#9CF35B]/50 data-[focus=true]:border-[#9CF35B] data-[hover=true]:bg-[#0d0e0a] group-data-[focus=true]:bg-[#0d0e0a] !cursor-text',
                          }}
                          required
                        />

                        <Button
                          type="submit"
                          className="w-full h-12 bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-black font-semibold transition-opacity relative z-10 hover:opacity-90"
                          isDisabled={isLoading || otp.length < 6}
                          endContent={isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <CheckCircle2 className="w-5 h-5" />}
                        >
                          Verify Code
                        </Button>

                        <div className="flex justify-between items-center text-sm">
                          <button
                            type="button"
                            onClick={() => {
                              setOtp('');
                              setMode('phone-signin');
                            }}
                            className="text-gray-400 hover:text-white"
                          >
                            Change number
                          </button>
                          <button
                            type="button"
                            onClick={handleResendOtp}
                            className={`${otpCooldown > 0 ? 'text-gray-500 cursor-not-allowed' : 'text-[#9CF35B] hover:underline'}`}
                            disabled={isLoading || otpCooldown > 0}
                          >
                            {otpCooldown > 0 ? `Resend in ${formatCooldown(otpCooldown)}` : 'Resend code'}
                          </button>
                        </div>
                      </form>
                    </motion.div>
                  ) : (
                    <>
                      {/* Error/Success Messages */}
                      <AnimatePresence>
                        {error && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2"
                          >
                            <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                            <p className="text-red-400 text-sm">{error}</p>
                          </motion.div>
                        )}
                        {success && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="mb-4 p-3 bg-[#9CF35B]/10 border border-[#9CF35B]/20 rounded-lg flex items-center gap-2"
                          >
                            <CheckCircle2 className="w-4 h-4 text-[#9CF35B] flex-shrink-0" />
                            <p className="text-[#9CF35B] text-sm">{success}</p>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* OAuth Buttons - Clean minimal style */}
                      {mode !== 'forgot-password' && (
                        <div className="space-y-3 mb-6">
                          <Button
                            className="w-full h-12 bg-[#151612] border border-gray-700 text-white font-medium hover:bg-[#1a1b17] hover:border-gray-600 transition-all"
                            onPress={() => handleOAuthSignIn('google')}
                            isDisabled={isLoading}
                            startContent={isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Chrome className="w-5 h-5" />}
                          >
                            Continue with Google
                          </Button>

                          <Button
                            className="w-full h-12 bg-[#151612] border border-gray-700 text-white font-medium hover:bg-[#1a1b17] hover:border-gray-600 transition-all"
                            onPress={() => handleOAuthSignIn('microsoft')}
                            isDisabled={isLoading}
                            startContent={isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <MicrosoftIcon />}
                          >
                            Continue with Microsoft
                          </Button>

                          <Button
                            className="w-full h-12 bg-[#151612] border border-gray-700 text-white font-medium hover:bg-[#1a1b17] hover:border-gray-600 transition-all"
                            onPress={() => setMode('phone-signin')}
                            isDisabled={isLoading}
                            startContent={<Phone className="w-5 h-5" />}
                          >
                            Continue with Phone
                          </Button>
                        </div>
                      )}

                      <div className="relative my-6">
                        <Divider className="bg-gray-800" />
                        <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#0a0b08] px-4 text-sm text-gray-500">
                          {mode === 'forgot-password' ? 'Enter your email' : 'or continue with email'}
                        </span>
                      </div>

                      {/* Email Form - Clean inputs */}
                      <form onSubmit={handleEmailAuth} className="space-y-4">
                        {mode === 'signup' && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                          >
                            <label className="block text-sm text-gray-400 mb-1.5">Full Name</label>
                            <Input
                              type="text"
                              placeholder="Enter your name"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              classNames={{
                                inputWrapper: 'bg-[#151612] border border-gray-700 hover:border-gray-600 data-[focus=true]:border-[#9CF35B] h-12',
                                input: 'text-white placeholder:text-gray-500',
                              }}
                            />
                          </motion.div>
                        )}

                        <div>
                          <label className="block text-sm text-gray-400 mb-1.5">Email</label>
                          <Input
                            type="email"
                            placeholder="you@example.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            classNames={{
                              inputWrapper: 'bg-[#151612] border border-gray-700 hover:border-gray-600 data-[focus=true]:border-[#9CF35B] h-12',
                              input: 'text-white placeholder:text-gray-500',
                            }}
                            startContent={<Mail className="w-4 h-4 text-gray-500" />}
                            required
                          />
                        </div>

                        {mode !== 'forgot-password' && (
                          <div>
                            <label className="block text-sm text-gray-400 mb-1.5">Password</label>
                            <Input
                              type={showPassword ? 'text' : 'password'}
                              placeholder="••••"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              classNames={{
                                inputWrapper: 'bg-[#151612] border border-gray-700 hover:border-gray-600 data-[focus=true]:border-[#9CF35B] h-12',
                                input: 'text-white placeholder:text-gray-500',
                              }}
                              startContent={<Lock className="w-4 h-4 text-gray-500" />}
                              endContent={
                                <button
                                  type="button"
                                  onClick={() => setShowPassword(!showPassword)}
                                  className="text-gray-500 hover:text-white transition-colors"
                                >
                                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                              }
                              required
                            />
                          </div>
                        )}

                        {mode === 'signin' && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => setMode('forgot-password')}
                              className="text-sm text-[#9CF35B] hover:underline"
                            >
                              Forgot password?
                            </button>
                          </div>
                        )}

                        <Button
                          type="submit"
                          className="w-full h-12 bg-[#9CF35B] text-gray-900 font-semibold hover:bg-[#8ae34a] transition-all"
                          isDisabled={isLoading}
                          endContent={isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
                        >
                          {mode === 'signin' && 'Sign In'}
                          {mode === 'signup' && 'Create Account'}
                          {mode === 'forgot-password' && 'Send Reset Link'}
                        </Button>

                        {mode === 'signin' && (
                          <Button
                            type="button"
                            variant="ghost"
                            className="w-full h-10 text-gray-400 hover:text-[#9CF35B] font-medium border border-gray-800 hover:border-gray-700"
                            onPress={handleMagicLinkSignIn}
                            isDisabled={isLoading || !email}
                          >
                            <Mail className="w-4 h-4 mr-2" />
                            Sign in with Magic Link
                          </Button>
                        )}
                      </form>

                      {/* Mode Toggle */}
                      <div className="mt-6 text-center">
                        {mode === 'signin' ? (
                          <p className="text-gray-400">
                            Don&apos;t have an account?{' '}
                            <button
                              onClick={() => setMode('signup')}
                              className="text-[#9CF35B] font-medium hover:underline"
                            >
                              Get Started
                            </button>
                          </p>
                        ) : (
                          <p className="text-gray-400">
                            Already have an account?{' '}
                            <button
                              onClick={() => setMode('signin')}
                              className="text-[#9CF35B] font-medium hover:underline"
                            >
                              Sign In
                            </button>
                          </p>
                        )}
                      </div>
                    </>
                  )}
            </motion.div>
          </AnimatePresence>

          {/* Footer */}
          <motion.p 
            className="text-center text-xs text-gray-500 mt-8"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            By continuing, you agree to our{' '}
            <a href="#" className="text-gray-400 hover:text-white">Terms of Service</a>
            {' '}and{' '}
            <a href="#" className="text-gray-400 hover:text-white">Privacy Policy</a>
          </motion.p>
        </div>
      </div>
    </div>
  );
}
