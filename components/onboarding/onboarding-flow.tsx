'use client';

import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useOnboardingStore, OnboardingStep } from '@/lib/onboarding-store';
import { TrigentLogo } from '@/components/ui/trigent-logo';
import { 
  User, 
  Building2, 
  MapPin, 
  Target, 
  CreditCard,
  Check,
  Link2,
  ClipboardList,
  Sparkles,
  SkipForward
} from 'lucide-react';

// Import all step components
import { WelcomeStep } from './steps/welcome-step';
import { ProfileStep } from './steps/profile-step';
import { WorkspaceStep } from './steps/workspace-step';
import { LocationStep } from './steps/location-step';
import { GoalsStep } from './steps/goals-step';
import { PlanStep } from './steps/plan-step';
import { IntegrationsStep } from './steps/integrations-step';
import { SummaryStep } from './steps/summary-step';
import { SetupAnimation } from './steps/setup-animation';

// Step configuration with icons for sidebar
const STEP_CONFIG: Record<string, { label: string; icon: React.ElementType }> = {
  welcome: { label: 'Welcome', icon: Sparkles },
  profile: { label: 'Profile', icon: User },
  workspace: { label: 'Workspace', icon: Building2 },
  location: { label: 'Location & Market', icon: MapPin },
  goals: { label: 'Business Goals', icon: Target },
  plan: { label: 'Select Plan', icon: CreditCard },
  integrations: { label: 'Integrations', icon: Link2 },
  summary: { label: 'Review', icon: ClipboardList },
  'setup-animation': { label: 'Setup', icon: Sparkles },
};

// Steps that show in sidebar (exclude welcome and setup-animation)
const SIDEBAR_STEPS: OnboardingStep[] = [
  'profile',
  'workspace',
  'location',
  'goals',
  'plan',
  'integrations',
  'summary',
];

export function OnboardingFlow() {
  const { currentStep, stepsCompleted, getProgress, setStep } = useOnboardingStore();

  // If onboarding is complete, redirect to dashboard
  useEffect(() => {
    if (currentStep === 'completed') {
      window.location.href = '/';
    }
  }, [currentStep]);

  // Show welcome step full screen without sidebar
  if (currentStep === 'welcome') {
    return (
      <div className="min-h-screen bg-[#060703] flex items-center justify-center p-8">
        <WelcomeStep />
      </div>
    );
  }

  // Show setup animation full screen without sidebar
  if (currentStep === 'setup-animation') {
    return (
      <div className="min-h-screen bg-[#060703] flex items-center justify-center p-8">
        <SetupAnimation />
      </div>
    );
  }

  // Get current step index for progress calculation
  const currentStepIndex = SIDEBAR_STEPS.indexOf(currentStep);
  const progress = getProgress();

  // Render the appropriate step component
  const renderStepContent = () => {
    switch (currentStep) {
      case 'profile':
        return <ProfileStep />;
      case 'workspace':
        return <WorkspaceStep />;
      case 'location':
        return <LocationStep />;
      case 'goals':
        return <GoalsStep />;
      case 'plan':
        return <PlanStep />;
      case 'integrations':
        return <IntegrationsStep />;
      case 'summary':
        return <SummaryStep />;
      default:
        return null;
    }
  };

  return (
    <div className="h-screen bg-[#060703] flex overflow-hidden">
      {/* Left Sidebar — minimal, frosted */}
      <div className="w-72 h-screen bg-white/[0.02] border-r border-white/[0.06] p-6 flex flex-col flex-shrink-0 overflow-hidden backdrop-blur-sm">
        {/* Logo */}
        <div className="mb-10 flex items-center gap-3">
          <TrigentLogo size="md" />
          <span className="text-white font-semibold text-lg tracking-tight">TrigentAI</span>
        </div>
        
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-neutral-500 text-xs">Setup Progress</span>
            <span className="text-white font-medium text-xs">{progress}%</span>
          </div>
          <div className="h-1 bg-white/[0.06] rounded-full overflow-hidden">
            <motion.div 
              className="h-full bg-gradient-to-r from-[#E93841] to-[#c72d35] rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>
        
        {/* Steps Navigation */}
        <nav className="flex-1 space-y-0.5">
          {SIDEBAR_STEPS.map((stepId, index) => {
            const config = STEP_CONFIG[stepId];
            const Icon = config.icon;
            const isActive = stepId === currentStep;
            const isCompleted = stepsCompleted.includes(stepId);
            const isAccessible = index <= currentStepIndex || isCompleted;
            
            return (
              <button
                key={stepId}
                onClick={() => isAccessible && setStep(stepId)}
                disabled={!isAccessible}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all ${
                  isActive
                    ? 'bg-white/[0.06] border border-white/[0.08]'
                    : isCompleted
                    ? 'hover:bg-white/[0.03] border border-transparent'
                    : 'opacity-40 cursor-not-allowed border border-transparent'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                  isActive
                    ? 'bg-[#E93841] text-white'
                    : isCompleted
                    ? 'bg-[#E93841]/15 text-[#E93841]'
                    : 'bg-white/[0.04] text-neutral-600'
                }`}>
                  {isCompleted && !isActive ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Icon className="w-3.5 h-3.5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <span className={`text-[13px] font-medium block truncate ${
                    isActive
                      ? 'text-white'
                      : isCompleted
                      ? 'text-neutral-300'
                      : 'text-neutral-600'
                  }`}>
                    {config.label}
                  </span>
                  {isCompleted && !isActive && (
                    <span className="text-[10px] text-[#E93841]/70">Completed</span>
                  )}
                </div>
                {isActive && (
                  <motion.div
                    layoutId="activeIndicator"
                    className="w-1 h-1 rounded-full bg-[#E93841]"
                  />
                )}
              </button>
            );
          })}
        </nav>
        
        {/* Free Trial Badge */}
        <div className="mt-auto pt-6 border-t border-white/[0.06]">
          <div className="p-3.5 rounded-xl bg-white/[0.02] border border-white/[0.06]">
            <div className="flex items-center gap-2 mb-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#E93841]" />
              <span className="text-xs font-medium text-white">14-Day Free Trial</span>
            </div>
            <p className="text-[11px] text-neutral-500 leading-relaxed">
              Start with all Pro features. No credit card required.
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 h-screen overflow-y-auto custom-scrollbar">
        {/* Skip to Dashboard Button - Top Right */}
        <div className="sticky top-0 z-10 flex justify-end p-4 lg:p-6">
          <button
            onClick={() => {
              useOnboardingStore.getState().setStep('completed');
              window.location.href = '/';
            }}
            className="flex items-center gap-2 px-4 py-2 text-xs text-neutral-500 hover:text-white bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] hover:border-white/[0.1] rounded-lg transition-all group"
          >
            <span>Skip to Dashboard</span>
            <SkipForward className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        <div className="min-h-full flex items-start justify-center px-8 lg:px-12 pb-24 -mt-8">
          <div className="w-full max-w-3xl pt-4">
            {/* Step indicator - Mobile */}
            <div className="lg:hidden mb-8 text-center">
              <span className="text-xs text-neutral-500">
                Step {currentStepIndex + 1} of {SIDEBAR_STEPS.length}
              </span>
            </div>

            {/* Step Content with Animation */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentStep}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3, ease: 'easeOut' }}
              >
                {renderStepContent()}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
