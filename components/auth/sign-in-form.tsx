'use client';

import { useState, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button, Input, Divider, Dropdown, DropdownTrigger, DropdownMenu, DropdownItem } from '@heroui/react';
import { 
  Mail, 
  ArrowRight, 
  Lock, 
  Eye, 
  EyeOff,
  AlertCircle,
  Loader2,
  Smartphone,
  ChevronDown,
} from 'lucide-react';
import { TrigentLogo } from '@/components/ui/trigent-logo';
import { useSupabaseAuth } from '@/lib/hooks/use-supabase-auth';
import { useOnboardingStore } from '@/lib/onboarding-store';

type AuthMode = 'signin' | 'signup' | 'forgot-password' | 'check-email' | 'phone' | 'phone-verify';

// Country codes for phone login
const COUNTRY_CODES = [
  { code: '+1', country: 'US', flag: '🇺🇸', name: 'United States' },
  { code: '+1', country: 'CA', flag: '🇨🇦', name: 'Canada' },
  { code: '+44', country: 'GB', flag: '🇬🇧', name: 'United Kingdom' },
  { code: '+91', country: 'IN', flag: '🇮🇳', name: 'India' },
  { code: '+61', country: 'AU', flag: '🇦🇺', name: 'Australia' },
  { code: '+49', country: 'DE', flag: '🇩🇪', name: 'Germany' },
  { code: '+33', country: 'FR', flag: '🇫🇷', name: 'France' },
  { code: '+81', country: 'JP', flag: '🇯🇵', name: 'Japan' },
  { code: '+86', country: 'CN', flag: '🇨🇳', name: 'China' },
  { code: '+82', country: 'KR', flag: '🇰🇷', name: 'South Korea' },
  { code: '+55', country: 'BR', flag: '🇧🇷', name: 'Brazil' },
  { code: '+52', country: 'MX', flag: '🇲🇽', name: 'Mexico' },
  { code: '+34', country: 'ES', flag: '🇪🇸', name: 'Spain' },
  { code: '+39', country: 'IT', flag: '🇮🇹', name: 'Italy' },
  { code: '+31', country: 'NL', flag: '🇳🇱', name: 'Netherlands' },
  { code: '+7', country: 'RU', flag: '🇷🇺', name: 'Russia' },
  { code: '+90', country: 'TR', flag: '🇹🇷', name: 'Turkey' },
  { code: '+966', country: 'SA', flag: '🇸🇦', name: 'Saudi Arabia' },
  { code: '+971', country: 'AE', flag: '🇦🇪', name: 'UAE' },
  { code: '+27', country: 'ZA', flag: '🇿🇦', name: 'South Africa' },
  { code: '+234', country: 'NG', flag: '🇳🇬', name: 'Nigeria' },
  { code: '+20', country: 'EG', flag: '🇪🇬', name: 'Egypt' },
  { code: '+65', country: 'SG', flag: '🇸🇬', name: 'Singapore' },
  { code: '+60', country: 'MY', flag: '🇲🇾', name: 'Malaysia' },
  { code: '+62', country: 'ID', flag: '🇮🇩', name: 'Indonesia' },
  { code: '+66', country: 'TH', flag: '🇹🇭', name: 'Thailand' },
  { code: '+63', country: 'PH', flag: '🇵🇭', name: 'Philippines' },
  { code: '+84', country: 'VN', flag: '🇻🇳', name: 'Vietnam' },
  { code: '+48', country: 'PL', flag: '🇵🇱', name: 'Poland' },
  { code: '+46', country: 'SE', flag: '🇸🇪', name: 'Sweden' },
  { code: '+47', country: 'NO', flag: '🇳🇴', name: 'Norway' },
  { code: '+45', country: 'DK', flag: '🇩🇰', name: 'Denmark' },
  { code: '+358', country: 'FI', flag: '🇫🇮', name: 'Finland' },
  { code: '+41', country: 'CH', flag: '🇨🇭', name: 'Switzerland' },
  { code: '+43', country: 'AT', flag: '🇦🇹', name: 'Austria' },
  { code: '+32', country: 'BE', flag: '🇧🇪', name: 'Belgium' },
  { code: '+353', country: 'IE', flag: '🇮🇪', name: 'Ireland' },
  { code: '+351', country: 'PT', flag: '🇵🇹', name: 'Portugal' },
  { code: '+64', country: 'NZ', flag: '🇳🇿', name: 'New Zealand' },
  { code: '+852', country: 'HK', flag: '🇭🇰', name: 'Hong Kong' },
  { code: '+886', country: 'TW', flag: '🇹🇼', name: 'Taiwan' },
  { code: '+54', country: 'AR', flag: '🇦🇷', name: 'Argentina' },
  { code: '+56', country: 'CL', flag: '🇨🇱', name: 'Chile' },
  { code: '+57', country: 'CO', flag: '🇨🇴', name: 'Colombia' },
  { code: '+972', country: 'IL', flag: '🇮🇱', name: 'Israel' },
  { code: '+254', country: 'KE', flag: '🇰🇪', name: 'Kenya' },
  { code: '+380', country: 'UA', flag: '🇺🇦', name: 'Ukraine' },
  { code: '+420', country: 'CZ', flag: '🇨🇿', name: 'Czech Republic' },
];

// Google icon component
const GoogleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
  </svg>
);

// Apple icon component
const AppleIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
    <path d="M17.05 20.28c-.98.95-2.05.88-3.08.4-1.07-.5-2.04-.48-3.18 0-1.41.63-2.15.52-3-.4C3.55 16.12 4.15 9.5 9 9.25c1.16.06 1.97.6 2.65.6.68 0 1.94-.74 3.28-.63.56.02 2.13.22 3.14 1.69-2.72 1.62-2.28 5.17.47 6.16-.56 1.45-1.3 2.86-2.49 4.21zM12.06 9.19c-.13-2.45 1.88-4.45 4.19-4.69.3 2.69-2.41 4.78-4.19 4.69z"/>
  </svg>
);

// Microsoft icon component
const MicrosoftIcon = () => (
  <svg className="w-5 h-5" viewBox="0 0 24 24">
    <path fill="#F25022" d="M1 1h10v10H1z"/>
    <path fill="#00A4EF" d="M13 1h10v10H13z"/>
    <path fill="#7FBA00" d="M1 13h10v10H1z"/>
    <path fill="#FFB900" d="M13 13h10v10H13z"/>
  </svg>
);

export function SignInForm() {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [selectedCountryCode, setSelectedCountryCode] = useState(COUNTRY_CODES[0]); // Default to US
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState('');
  
  const { signInWithGoogle, signInWithApple, signInWithMicrosoft, signInWithPassword, signUpWithPassword, resetPassword, signInWithPhone, verifyPhoneOtp } = useSupabaseAuth();
  const { setStep, resetOnboarding } = useOnboardingStore();

  // Get full phone number with country code
  const fullPhoneNumber = useMemo(() => {
    const cleanNumber = phoneNumber.replace(/\D/g, '');
    return `${selectedCountryCode.code}${cleanNumber}`;
  }, [selectedCountryCode.code, phoneNumber]);

  // Handle OAuth sign in
  const handleGoogleSignIn = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      setError(err.message || 'Failed to sign in with Google');
    } finally {
      setIsLoading(false);
    }
  }, [signInWithGoogle]);

  const handleAppleSignIn = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signInWithApple();
    } catch (err: any) {
      setError(err.message || 'Failed to sign in with Apple');
    } finally {
      setIsLoading(false);
    }
  }, [signInWithApple]);

  const handleMicrosoftSignIn = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await signInWithMicrosoft();
    } catch (err: any) {
      setError(err.message || 'Failed to sign in with Microsoft');
    } finally {
      setIsLoading(false);
    }
  }, [signInWithMicrosoft]);

  // Handle phone sign in
  const handlePhoneSignIn = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    
    // Validate phone number
    const cleanNumber = phoneNumber.replace(/\D/g, '');
    if (!cleanNumber || cleanNumber.length < 6) {
      setError('Please enter a valid phone number');
      setIsLoading(false);
      return;
    }
    
    try {
      await signInWithPhone(fullPhoneNumber);
      setMode('phone-verify');
    } catch (err: any) {
      setError(err.message || 'Failed to send OTP');
    } finally {
      setIsLoading(false);
    }
  }, [phoneNumber, fullPhoneNumber, signInWithPhone]);

  // Verify OTP
  const handleVerifyOtp = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    try {
      await verifyPhoneOtp(fullPhoneNumber, otp);
    } catch (err: any) {
      setError(err.message || 'Invalid OTP');
    } finally {
      setIsLoading(false);
    }
  }, [fullPhoneNumber, otp, verifyPhoneOtp]);

  // Handle email/password authentication
  const handleEmailAuth = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    
    try {
      if (mode === 'signin') {
        await signInWithPassword(email, password);
      } else if (mode === 'signup') {
        await signUpWithPassword(email, password);
        setSentEmail(email);
        setMode('check-email');
      } else if (mode === 'forgot-password') {
        await resetPassword(email);
        setSentEmail(email);
        setMode('check-email');
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  }, [mode, email, password, signInWithPassword, signUpWithPassword, resetPassword]);

  // Handle start fresh (onboarding)
  const handleStartFresh = () => {
    resetOnboarding();
    setStep('welcome');
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-[#060703] flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        {/* Logo */}
        <motion.div 
          className="flex justify-center mb-8"
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 0.1, duration: 0.4 }}
        >
          <TrigentLogo size="lg" />
        </motion.div>

        {/* Welcome Text */}
        <motion.div 
          className="text-center mb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
        >
          <h1 className="text-3xl font-bold text-white mb-2">
            Welcome to <span className="text-[#9CF35B]">TrigentAI</span>
          </h1>
          <p className="text-gray-400">
            {mode === 'signup' 
              ? 'Create your account to get started.' 
              : mode === 'forgot-password'
              ? 'Enter your email to reset password.'
              : mode === 'check-email'
              ? 'Check your inbox for the confirmation link.'
              : 'Sign in to access your AI-powered dashboard.'}
          </p>
        </motion.div>

        <AnimatePresence mode="wait">
          {mode === 'check-email' ? (
            <motion.div
              key="check-email"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="bg-[#0d0e0a] border border-gray-800 rounded-2xl p-8 text-center">
                <div className="w-16 h-16 mx-auto mb-4 bg-[#9CF35B]/20 rounded-full flex items-center justify-center">
                  <Mail className="w-8 h-8 text-[#9CF35B]" />
                </div>
                <h2 className="text-xl font-semibold text-white mb-2">Check your email</h2>
                <p className="text-gray-400 mb-4">
                  We've sent a confirmation link to<br />
                  <span className="text-white font-medium">{sentEmail}</span>
                </p>
                <Button
                  variant="light"
                  className="text-[#9CF35B]"
                  onPress={() => setMode('signin')}
                >
                  Back to sign in
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="auth-form"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              {/* OAuth Buttons */}
              {(mode === 'signin' || mode === 'signup') && (
                <div className="space-y-3">
                  <Button
                    fullWidth
                    size="lg"
                    variant="bordered"
                    className="h-12 border-gray-700 hover:border-gray-600 bg-[#0d0e0a] hover:bg-[#151612] text-white"
                    startContent={<GoogleIcon />}
                    onPress={handleGoogleSignIn}
                    isDisabled={isLoading}
                  >
                    Continue with Google
                  </Button>
                  
                  <Button
                    fullWidth
                    size="lg"
                    variant="bordered"
                    className="h-12 border-gray-700 hover:border-gray-600 bg-[#0d0e0a] hover:bg-[#151612] text-white"
                    startContent={<MicrosoftIcon />}
                    onPress={handleMicrosoftSignIn}
                    isDisabled={isLoading}
                  >
                    Continue with Microsoft
                  </Button>
                  
                  <Button
                    fullWidth
                    size="lg"
                    variant="bordered"
                    className="h-12 border-gray-700 hover:border-gray-600 bg-[#0d0e0a] hover:bg-[#151612] text-white"
                    startContent={<AppleIcon />}
                    onPress={handleAppleSignIn}
                    isDisabled={isLoading}
                  >
                    Continue with Apple ID
                  </Button>
                  
                  <Button
                    fullWidth
                    size="lg"
                    variant="bordered"
                    className="h-12 border-gray-700 hover:border-gray-600 bg-[#0d0e0a] hover:bg-[#151612] text-white"
                    startContent={<Smartphone className="w-5 h-5" />}
                    onPress={() => setMode('phone')}
                    isDisabled={isLoading}
                  >
                    Continue with Phone
                  </Button>
                </div>
              )}

              {/* Divider */}
              {(mode === 'signin' || mode === 'signup') && (
                <div className="relative flex items-center">
                  <div className="flex-grow border-t border-gray-800"></div>
                  <span className="px-4 text-sm text-gray-500">or</span>
                  <div className="flex-grow border-t border-gray-800"></div>
                </div>
              )}

              {/* Error Message */}
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                  <p className="text-red-400 text-sm">{error}</p>
                </motion.div>
              )}

              {/* Email/Password Form */}
              <form onSubmit={handleEmailAuth} className="space-y-4">
                <Input
                  type="email"
                  placeholder="Enter email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  variant="bordered"
                  size="lg"
                  classNames={{
                    input: 'bg-transparent text-white placeholder:text-gray-500',
                    innerWrapper: 'bg-transparent',
                    inputWrapper: 'bg-[#0d0e0a] border-gray-700 hover:border-gray-600 data-[focus=true]:border-[#9CF35B] h-12',
                  }}
                  required
                />

                {mode !== 'forgot-password' && (
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    variant="bordered"
                    size="lg"
                    endContent={
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="text-gray-400 hover:text-white transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                      </button>
                    }
                    classNames={{
                      input: 'bg-transparent text-white placeholder:text-gray-500',
                      innerWrapper: 'bg-transparent',
                      inputWrapper: 'bg-[#0d0e0a] border-gray-700 hover:border-gray-600 data-[focus=true]:border-[#9CF35B] h-12',
                    }}
                    required
                  />
                )}

                <Button
                  type="submit"
                  fullWidth
                  size="lg"
                  className="h-12 bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-black font-semibold hover:opacity-90 transition-opacity"
                  isDisabled={isLoading}
                  endContent={isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
                >
                  {mode === 'signin' 
                    ? 'Continue with Email' 
                    : mode === 'signup' 
                    ? 'Create Account'
                    : 'Send Reset Link'}
                </Button>
              </form>

              {/* Footer Links */}
              <div className="space-y-4 text-center">
                {mode === 'signin' && (
                  <>
                    <button
                      type="button"
                      onClick={() => setMode('forgot-password')}
                      className="text-sm text-gray-400 hover:text-[#9CF35B] transition-colors"
                    >
                      Forgot your password?
                    </button>
                    
                    <p className="text-gray-500 text-sm">
                      By continuing, you agree to our{' '}
                      <a href="/terms" className="text-[#9CF35B] hover:underline">Terms of Service</a>
                      {' & '}
                      <a href="/privacy" className="text-[#9CF35B] hover:underline">Privacy Policy</a>
                    </p>
                    
                    <p className="text-gray-400 text-sm">
                      Don't have an account?{' '}
                      <button
                        type="button"
                        onClick={() => setMode('signup')}
                        className="text-[#9CF35B] hover:underline font-medium"
                      >
                        Sign up now
                      </button>
                    </p>
                  </>
                )}

                {mode === 'signup' && (
                  <>
                    <p className="text-gray-500 text-sm">
                      By continuing, you agree to our{' '}
                      <a href="/terms" className="text-[#9CF35B] hover:underline">Terms of Service</a>
                      {' & '}
                      <a href="/privacy" className="text-[#9CF35B] hover:underline">Privacy Policy</a>
                    </p>
                    
                    <p className="text-gray-400 text-sm">
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => setMode('signin')}
                        className="text-[#9CF35B] hover:underline font-medium"
                      >
                        Sign in
                      </button>
                    </p>
                  </>
                )}

                {mode === 'forgot-password' && (
                  <button
                    type="button"
                    onClick={() => setMode('signin')}
                    className="text-gray-400 hover:text-white transition-colors text-sm"
                  >
                    ← Back to sign in
                  </button>
                )}
              </div>
            </motion.div>
          )}
          
          {/* Phone Login Mode */}
          {mode === 'phone' && (
            <motion.div
              key="phone-form"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="text-center mb-4">
                <p className="text-gray-400">
                  Enter your phone number to receive an OTP
                </p>
              </div>
              
              <form onSubmit={handlePhoneSignIn} className="space-y-4">
                {/* Phone Number Input with Country Code Selector */}
                <div className="flex gap-2">
                  {/* Country Code Dropdown */}
                  <Dropdown>
                    <DropdownTrigger>
                      <Button
                        variant="bordered"
                        className="h-12 min-w-[110px] border-gray-700 hover:border-gray-600 bg-[#0d0e0a] text-white px-3"
                      >
                        <span className="text-lg mr-1">{selectedCountryCode.flag}</span>
                        <span className="text-sm">{selectedCountryCode.code}</span>
                        <ChevronDown className="w-4 h-4 ml-1 text-gray-400" />
                      </Button>
                    </DropdownTrigger>
                    <DropdownMenu
                      aria-label="Select country code"
                      className="max-h-[300px] overflow-y-auto bg-[#0d0e0a] border border-gray-800"
                      onAction={(key) => {
                        const country = COUNTRY_CODES.find(c => c.country === key);
                        if (country) setSelectedCountryCode(country);
                      }}
                    >
                      {COUNTRY_CODES.map((country) => (
                        <DropdownItem
                          key={country.country}
                          className="text-white hover:bg-gray-800"
                          startContent={<span className="text-lg">{country.flag}</span>}
                          description={country.name}
                        >
                          {country.code}
                        </DropdownItem>
                      ))}
                    </DropdownMenu>
                  </Dropdown>
                  
                  {/* Phone Number Input */}
                  <Input
                    type="tel"
                    placeholder="Phone number"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value.replace(/\D/g, ''))}
                    variant="bordered"
                    size="lg"
                    startContent={<Smartphone className="w-5 h-5 text-gray-400" />}
                    classNames={{
                      base: 'flex-1',
                      input: 'bg-transparent text-white placeholder:text-gray-500',
                      innerWrapper: 'bg-transparent',
                      inputWrapper: 'bg-[#0d0e0a] border-gray-700 hover:border-gray-600 data-[focus=true]:border-[#9CF35B] h-12',
                    }}
                    required
                  />
                </div>
                
                {/* Display full number preview */}
                {phoneNumber && (
                  <p className="text-sm text-gray-500 text-center">
                    OTP will be sent to: <span className="text-[#9CF35B]">{fullPhoneNumber}</span>
                  </p>
                )}
                
                {error && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                    <p className="text-red-400 text-sm">{error}</p>
                  </div>
                )}
                
                <Button
                  type="submit"
                  fullWidth
                  size="lg"
                  className="h-12 bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-black font-semibold"
                  isDisabled={isLoading || !phoneNumber || phoneNumber.length < 6}
                  endContent={isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
                >
                  Send OTP
                </Button>
              </form>
              
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setPhoneNumber('');
                  setError(null);
                }}
                className="w-full text-center text-gray-400 hover:text-white transition-colors text-sm"
              >
                ← Back to sign in
              </button>
            </motion.div>
          )}
          
          {/* Phone Verify Mode */}
          {mode === 'phone-verify' && (
            <motion.div
              key="verify-form"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="space-y-6"
            >
              <div className="text-center mb-4">
                <p className="text-gray-400">
                  Enter the 6-digit code sent to
                </p>
                <p className="text-white font-medium mt-1">{fullPhoneNumber}</p>
              </div>
              
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <Input
                  type="text"
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  variant="bordered"
                  size="lg"
                  classNames={{
                    input: 'bg-transparent text-white text-center text-2xl tracking-widest placeholder:text-gray-500 placeholder:text-base placeholder:tracking-normal',
                    innerWrapper: 'bg-transparent',
                    inputWrapper: 'bg-[#0d0e0a] border-gray-700 hover:border-gray-600 data-[focus=true]:border-[#9CF35B] h-14',
                  }}
                  required
                />
                
                {error && (
                  <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                    <p className="text-red-400 text-sm">{error}</p>
                  </div>
                )}
                
                <Button
                  type="submit"
                  fullWidth
                  size="lg"
                  className="h-12 bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-black font-semibold"
                  isDisabled={isLoading || otp.length !== 6}
                  endContent={isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <ArrowRight className="w-5 h-5" />}
                >
                  Verify OTP
                </Button>
              </form>
              
              <div className="flex flex-col items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setMode('phone');
                    setOtp('');
                    setError(null);
                  }}
                  className="text-gray-400 hover:text-white transition-colors text-sm"
                >
                  ← Change phone number
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setError(null);
                    setIsLoading(true);
                    try {
                      await signInWithPhone(fullPhoneNumber);
                      setError(null);
                    } catch (err: any) {
                      setError(err.message || 'Failed to resend OTP');
                    } finally {
                      setIsLoading(false);
                    }
                  }}
                  className="text-[#9CF35B] hover:underline transition-colors text-sm"
                  disabled={isLoading}
                >
                  Resend OTP
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>


      </motion.div>
    </div>
  );
}
