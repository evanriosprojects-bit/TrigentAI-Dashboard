'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check } from 'lucide-react';
import { useOnboardingStore, INDUSTRIES, PLAN_OPTIONS } from '@/lib/onboarding-store';
import { useAuthStore } from '@/lib/store';
import { DatabaseService } from '@/lib/database';
import { createClient } from '@supabase/supabase-js';
import confetti from 'canvas-confetti';
import Loader from '@/components/ui/loader';

// Initialize Supabase client for auth state
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Number of loading steps for animation timing
const TOTAL_STEPS = 4;

export function SetupAnimation() {
  const { data, completeOnboarding, setStep } = useOnboardingStore();
  const { setUser, addWorkspace } = useAuthStore();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isComplete, setIsComplete] = useState(false);
  
  // Guards to prevent multiple executions
  const hasTriggeredConfetti = useRef(false);
  const hasFinishedSetup = useRef(false);
  const hasRedirected = useRef(false);

  // Celebration confetti effect - ONLY ONCE
  const triggerConfetti = useCallback(() => {
    // Guard: Only trigger confetti once
    if (hasTriggeredConfetti.current) {
      console.log('Confetti already triggered, skipping');
      return;
    }
    hasTriggeredConfetti.current = true;
    
    const duration = 3000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };

    const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

    const interval = setInterval(() => {
      const timeLeft = animationEnd - Date.now();

      if (timeLeft <= 0) {
        return clearInterval(interval);
      }

      const particleCount = 50 * (timeLeft / duration);

      // Fire from both sides
      confetti({
        ...defaults,
        particleCount,
        origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 },
        colors: ['#E93841', '#25C6F7', '#E93841', '#A855F7'],
      });
      confetti({
        ...defaults,
        particleCount,
        origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 },
        colors: ['#E93841', '#25C6F7', '#E93841', '#A855F7'],
      });
    }, 250);
  }, []);

  const finishSetup = useCallback(async () => {
    // Guard: Only run setup once
    if (hasFinishedSetup.current) {
      console.log('Setup already finished, skipping');
      return;
    }
    hasFinishedSetup.current = true;
    
    try {
      // Get current Supabase auth user (if logged in)
      const { data: { user: authUser } } = await supabase.auth.getUser();
      const userId = authUser?.id || `user_${Date.now()}`;
      
      // Create user from onboarding data
      const newUser = {
        id: userId,
        email: data.profile?.email || authUser?.email || '',
        name: data.profile?.fullName || '',
        avatar: data.profile?.avatarUrl,
        provider: 'email' as const,
        created_at: new Date().toISOString(),
        subscription: {
          type: (data.plan?.selectedPlan === 'free' ? 'free' : 'trial') as 'free' | 'trial' | 'pro',
          trial_start: data.plan?.trialStartDate,
          trial_end: data.plan?.trialEndDate,
        },
      };

      // Create workspace from onboarding data
      const industry = INDUSTRIES.find(i => i.id === data.workspace?.industry);
      const plan = PLAN_OPTIONS.find(p => p.id === data.plan?.selectedPlan);
      
      const workspaceId = `ws_${Date.now()}`;
      const newWorkspace = {
        id: workspaceId,
        name: data.workspace?.workspaceName || 'My Workspace',
        description: `${data.workspace?.workspaceType} workspace for ${industry?.label || 'business'}`,
        ownerId: userId,
        icon: industry?.icon,
        color: data.workspace?.brandColor || '#E93841',
        aiInstructions: data.goals?.additionalContext || '',
        settings: {
          visibility: 'private' as const,
          defaultAgentMode: 'BI' as const,
        },
        createdAt: new Date(),
        updatedAt: new Date(),
        // Extended metadata stored in local storage
        metadata: {
          businessName: data.workspace?.businessName,
          siteUrl: data.workspace?.siteUrl,
          industry: data.workspace?.industry,
          location: data.location,
          goals: data.goals,
          plan: data.plan,
        }
      };

      // Save to Zustand store (persisted to localStorage)
      setUser(newUser);
      addWorkspace(newWorkspace);

      // === Save to Supabase ===
      if (authUser) {
        console.log('📦 Saving onboarding data to Supabase...');
        
        // Get user email from auth
        const userEmail = authUser.email || data.profile?.email || '';
        
        try {
          // Use upsertUser to ensure user is created/updated in one operation
          const savedUser = await DatabaseService.upsertUser(userId, {
            email: userEmail,
            display_name: data.profile?.fullName || authUser.email?.split('@')[0] || 'User',
            full_name: data.profile?.fullName,
            avatar_url: data.profile?.avatarUrl || authUser.user_metadata?.avatar_url,
            role: data.profile?.role,
            provider: (authUser.app_metadata?.provider as any) || 'email',
            onboarding_completed: true,
            preferences: {
              theme: 'dark',
              notifications: true,
              default_workspace: workspaceId,
            },
            subscription: {
              plan: (data.plan?.selectedPlan as any) || 'free',
              status: 'active',
              start_date: new Date().toISOString(),
              end_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
              trial_ends_at: data.plan?.trialEndDate,
            },
          });
          
          if (savedUser) {
            console.log('✅ User profile saved to Supabase:', (savedUser as any).id || savedUser);
          } else {
            console.warn('⚠️ User profile save returned null - check Supabase tables');
          }
        } catch (userError) {
          console.error('❌ Error saving user profile:', userError);
        }
        
        // Save workspace to Supabase
        try {
          const savedWorkspace = await DatabaseService.createWorkspace(userId, {
            name: newWorkspace.name,
            description: newWorkspace.description,
            type: (data.workspace?.workspaceType as 'personal' | 'startup' | 'agency' | 'enterprise') || 'personal',
            business_name: data.workspace?.businessName,
            business_url: data.workspace?.siteUrl,
            industry: data.workspace?.industry,
            color: data.workspace?.brandColor,
            ai_instructions: data.goals?.additionalContext,
            location: {
              country: data.location?.country,
              country_code: data.location?.countryCode,
              state: data.location?.state,
              city: data.location?.city,
              market: data.location?.primaryMarket || 'local',
              latitude: data.location?.latitude,
              longitude: data.location?.longitude,
              auto_detected: data.location?.autoDetected || false,
            },
            goals: data.goals?.primaryGoals || [],
            stage: data.goals?.businessStage || 'early',
            settings: {
              visibility: 'private',
              default_agent_mode: 'BI',
            },
          });
          
          if (savedWorkspace) {
            console.log('✅ Workspace saved to Supabase:', (savedWorkspace as any).id || savedWorkspace);
          } else {
            console.warn('⚠️ Workspace save returned null - check Supabase tables');
          }
        } catch (workspaceError) {
          console.error('❌ Error creating workspace in Supabase:', workspaceError);
        }
        
        // EXPLICITLY mark onboarding as complete in Supabase (separate call to ensure it works)
        try {
          await DatabaseService.completeOnboarding(userId);
          console.log('✅ Onboarding marked as complete in Supabase');
        } catch (completeError) {
          console.error('❌ Error marking onboarding complete:', completeError);
        }
        
        console.log('📦 Supabase save complete!');
      } else {
        console.log('No authenticated user - data saved to localStorage only');
      }
      
      // Mark onboarding complete in local store
      completeOnboarding();
    } catch (error) {
      console.error('Error saving onboarding data:', error);
      // Still complete onboarding even if Supabase save fails
      completeOnboarding();
    }
  }, [data, setUser, addWorkspace, completeOnboarding]);

  useEffect(() => {
    // Prevent running if already completed
    if (hasRedirected.current) return;
    
    // Animate through steps
    const stepDuration = 1200; // ms per step (slower for better effect)
    
    const interval = setInterval(() => {
      setCurrentStepIndex((prev) => {
        if (prev < TOTAL_STEPS - 1) {
          return prev + 1;
        } else {
          clearInterval(interval);
          
          // Wait a bit then finish - but only once!
          if (!hasRedirected.current) {
            setTimeout(() => {
              setIsComplete(true);
              triggerConfetti(); // 🎉 Celebration confetti! (guarded to run once)
              finishSetup(); // (guarded to run once)
              
              // Redirect to dashboard after animation - NO reload needed
              setTimeout(() => {
                if (!hasRedirected.current) {
                  hasRedirected.current = true;
                  setStep('completed');
                  // Don't reload - React will re-render and show dashboard
                  // The page.tsx will detect isOnboardingComplete=true and show dashboard
                }
              }, 2500); // Give time to enjoy confetti
            }, 500);
          }
          
          return prev;
        }
      });
    }, stepDuration);

    return () => clearInterval(interval);
  }, [finishSetup, setStep, triggerConfetti]);

  const selectedPlan = PLAN_OPTIONS.find(p => p.id === data.plan?.selectedPlan);

  // Loading messages that cycle through
  const loadingMessages = [
    { title: 'Creating your workspace...', subtitle: 'Setting up your personalized environment' },
    { title: 'Configuring AI agents...', subtitle: 'Preparing Business Intelligence, AI, and Growth tools' },
    { title: 'Personalizing your experience...', subtitle: 'Applying your preferences and goals' },
    { title: 'Almost there...', subtitle: 'Final touches to make everything perfect' },
  ];

  const currentMessage = loadingMessages[Math.min(currentStepIndex, loadingMessages.length - 1)];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-lg mx-auto text-center space-y-8"
    >
      {/* Main Animation */}
      <AnimatePresence mode="wait">
        {!isComplete ? (
          <motion.div
            key="loading"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
          >
            <Loader 
              title={currentMessage.title}
              subtitle={currentMessage.subtitle}
              size="lg"
            />
          </motion.div>
        ) : (
          <motion.div
            key="complete"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-col items-center justify-center gap-8 p-8"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', bounce: 0.5 }}
              className="w-24 h-24 rounded-full bg-[#E93841] flex items-center justify-center shadow-2xl shadow-[#E93841]/30"
            >
              <Check className="w-12 h-12 text-black" />
            </motion.div>
            <div className="space-y-2">
              <h2 className="text-3xl font-bold text-white">
                Welcome to Trigent AI! 🎉
              </h2>
              <p className="text-neutral-400">
                Your workspace is ready. Redirecting to dashboard...
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Summary Card */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="p-6 bg-white/[0.03] border border-white/[0.06] rounded-2xl"
      >
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <span className="text-xs text-neutral-500 block mb-1">Workspace</span>
            <span className="text-white font-medium">{data.workspace?.workspaceName}</span>
          </div>
          <div>
            <span className="text-xs text-neutral-500 block mb-1">Location</span>
            <span className="text-white font-medium">{data.location?.country}</span>
          </div>
          <div>
            <span className="text-xs text-neutral-500 block mb-1">Plan</span>
            <span className="text-white font-medium">{selectedPlan?.name}</span>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
