'use client';

import { useEffect, useState, useRef } from 'react';
import { useAuthStore } from '@/lib/store';
import { useOnboardingStore } from '@/lib/onboarding-store';
import { SignInForm } from '@/components/auth/sign-in-form';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { OnboardingFlow } from '@/components/onboarding';
import { useSupabaseAuth } from '@/lib/hooks/use-supabase-auth';
import { motion } from 'framer-motion';
import { TrigentLogo } from '@/components/ui/trigent-logo';
import { DatabaseService } from '@/lib/database';

// Maximum time to show loading spinner (in milliseconds)
const MAX_LOADING_TIME = 1500; // 1.5 seconds max

export default function Home() {
  const { isAuthenticated } = useAuthStore();
  const { isOnboardingComplete, currentStep, completeOnboarding, setStep } = useOnboardingStore();
  const { loading: authLoading, user } = useSupabaseAuth();
  const [isReady, setIsReady] = useState(false);
  const initRef = useRef(false);

  // Single initialization effect with timeout safety
  useEffect(() => {
    // Prevent double initialization
    if (initRef.current) return;
    initRef.current = true;

    let isMounted = true;

    // Force ready state after timeout (prevents infinite loading)
    const forceReadyTimeout = setTimeout(() => {
      if (isMounted && !isReady) {
        console.log('⚡ Force ready after timeout');
        setIsReady(true);
      }
    }, MAX_LOADING_TIME);

    const initialize = async () => {
      // Wait for auth to finish loading (but not forever)
      if (authLoading) {
        // Auth still loading, timeout will handle it
        return;
      }

      // If user is authenticated, check onboarding status from Supabase
      if (user && isAuthenticated) {
        try {
          // If local store already says onboarding is complete, trust it
          // This prevents race conditions where Supabase hasn't updated yet
          if (isOnboardingComplete || currentStep === 'completed') {
            console.log('✅ User has completed onboarding (from local store)');
            // Still verify with Supabase in background to stay in sync
            DatabaseService.getUser(user.id).then(profile => {
              if (profile && !profile.onboarding_completed) {
                // Local says complete but Supabase doesn't - fix Supabase
                console.log('ℹ️ Syncing onboarding status to Supabase...');
                DatabaseService.completeOnboarding(user.id);
              }
            }).catch(() => {});

            if (isMounted) {
              completeOnboarding();
              setStep('completed');
            }
          } else {
            // Local store doesn't think onboarding is complete - check Supabase
            const userProfile = await DatabaseService.getUser(user.id);

            if (isMounted) {
              if (userProfile?.onboarding_completed === true) {
                console.log('✅ User has completed onboarding (from Supabase)');
                completeOnboarding();
                setStep('completed');
              } else {
                console.log('ℹ️ User has NOT completed onboarding');
                // Only reset if user hasn't started onboarding at all
                // Don't reset mid-flow steps (e.g., profile, workspace, etc.)
              }
            }
          }
        } catch (error) {
          console.error('Error checking onboarding status:', error);
          // On error, trust local store state - don't reset
        }
      }

      if (isMounted) {
        setIsReady(true);
      }
    };

    initialize();

    return () => {
      isMounted = false;
      clearTimeout(forceReadyTimeout);
    };
  }, [authLoading, user?.id, isAuthenticated]);

  // Re-run initialization if auth loading state changes while init is pending
  useEffect(() => {
    if (!authLoading && !isReady && initRef.current) {
      // Auth just finished — re-trigger initialization logic inline
      const run = async () => {
        if (user && isAuthenticated) {
          try {
            if (isOnboardingComplete) {
              DatabaseService.completeOnboarding(user.id).catch(() => {});
            } else {
              const userProfile = await DatabaseService.getUser(user.id);
              if (userProfile?.onboarding_completed === true) {
                completeOnboarding();
                setStep('completed');
              }
            }
          } catch (_) { /* ignore */ }
        }
        setIsReady(true);
      };
      run();
    }
  }, [authLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Loading state - show for maximum 1.5 seconds
  if (!isReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#060703]">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="text-center"
        >
          <motion.div 
            className="flex justify-center mb-6"
            animate={{ scale: [1, 1.05, 1] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          >
            <TrigentLogo size="xl" />
          </motion.div>
          <motion.div 
            className="flex justify-center mb-4"
            initial={{ width: 0 }}
            animate={{ width: '100%' }}
          >
            <div className="w-48 h-1 bg-gray-800 rounded-full overflow-hidden">
              <motion.div 
                className="h-full bg-gradient-to-r from-[#9CF35B] to-[#7dc959] rounded-full"
                animate={{ x: ['-100%', '100%'] }}
                transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                style={{ width: '50%' }}
              />
            </div>
          </motion.div>
          <p className="text-gray-400 text-sm">Loading TrigentAI...</p>
        </motion.div>
      </div>
    );
  }

  // Check if user is authenticated but hasn't completed onboarding
  // ALWAYS check Supabase first for onboarding status (source of truth)
  
  // User is authenticated but hasn't completed onboarding in Supabase
  if (isAuthenticated && !isOnboardingComplete && currentStep !== 'completed') {
    return <OnboardingFlow />;
  }

  // Not authenticated - check if they started onboarding without auth
  if (!isAuthenticated) {
    // If they're mid-onboarding (past welcome), let them continue
    if (currentStep !== 'welcome' && currentStep !== 'completed') {
      return <OnboardingFlow />;
    }
    // Otherwise show sign-in
    return <SignInForm />;
  }

  // Fully authenticated and onboarded
  return <DashboardLayout />;
}