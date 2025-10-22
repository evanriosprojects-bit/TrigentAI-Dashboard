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
const STEP_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  welcome: { label: 'Welcome', icon: Sparkles, color: '#9CF35B' },
  profile: { label: 'Profile', icon: User, color: '#9CF35B' },
  workspace: { label: 'Workspace', icon: Building2, color: '#25C6F7' },
  location: { label: 'Location & Market', icon: MapPin, color: '#E93841' },
  goals: { label: 'Business Goals', icon: Target, color: '#9CF35B' },
  plan: { label: 'Select Plan', icon: CreditCard, color: '#A855F7' },
  integrations: { label: 'Integrations', icon: Link2, color: '#A855F7' },
  summary: { label: 'Review', icon: ClipboardList, color: '#9CF35B' },
  'setup-animation': { label: 'Setup', icon: Sparkles, color: '#9CF35B' },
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
      {/* Left Sidebar - Dark branded theme - Fixed, no scroll */}
      <div className="w-72 h-screen bg-[#0a0b08] border-r border-gray-800 p-6 flex flex-col flex-shrink-0 overflow-hidden">
        {/* Logo */}
        <div className="mb-10 flex items-center gap-3">
          <TrigentLogo size="md" />
          <span className="text-white font-semibold text-lg">TrigentAI</span>
        </div>
        
        {/* Progress Bar */}
        <div className="mb-8">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-gray-400">Setup Progress</span>
            <span className="text-[#9CF35B] font-medium">{getProgress()}%</span>
          </div>
          <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
            <motion.div 
              className="h-full bg-gradient-to-r from-[#9CF35B] to-[#7dc959] rounded-full"
              initial={{ width: 0 }}
              animate={{ width: `${getProgress()}%` }}
              transition={{ duration: 0.3 }}
            />
          </div>
        </div>
        
        {/* Steps Navigation */}
        <nav className="flex-1 space-y-1">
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
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all ${
                  isActive
                    ? 'bg-[#9CF35B]/10 border border-[#9CF35B]/30'
                    : isCompleted
                    ? 'hover:bg-gray-900/50 border border-transparent'
                    : 'opacity-50 cursor-not-allowed border border-transparent'
                }`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                  isActive
                    ? 'bg-[#9CF35B] text-black'
                    : isCompleted
                    ? 'bg-[#9CF35B]/20 text-[#9CF35B]'
                    : 'bg-gray-800 text-gray-500'
                }`}>
                  {isCompleted && !isActive ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Icon className="w-4 h-4" />
                  )}
                </div>
                <div className="flex-1">
                  <span className={`text-sm font-medium block ${
                    isActive
                      ? 'text-white'
                      : isCompleted
                      ? 'text-gray-300'
                      : 'text-gray-500'
                  }`}>
                    {config.label}
                  </span>
                  {isCompleted && !isActive && (
                    <span className="text-xs text-[#9CF35B]">Completed</span>
                  )}
                </div>
                {isActive && (
                  <motion.div
                    layoutId="activeIndicator"
                    className="w-1.5 h-1.5 rounded-full bg-[#9CF35B]"
                  />
                )}
              </button>
            );
          })}
        </nav>
        
        {/* Free Trial Badge */}
        <div className="mt-auto pt-6 border-t border-gray-800">
          <div className="p-4 rounded-xl bg-gradient-to-br from-[#9CF35B]/10 to-[#25C6F7]/5 border border-[#9CF35B]/20">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-[#9CF35B]" />
              <span className="text-sm font-medium text-white">14-Day Free Trial</span>
            </div>
            <p className="text-xs text-gray-400">
              Start with all Pro features. No credit card required.
            </p>
          </div>
        </div>
      </div>

      {/* Main Content - Dark theme - Scrollable */}
      <div className="flex-1 h-screen overflow-y-auto custom-scrollbar">
        {/* Skip to Dashboard Button - Top Right */}
        <div className="sticky top-0 z-10 flex justify-end p-4 lg:p-6">
          <button
            onClick={() => {
              // Mark onboarding as complete and redirect to dashboard
              useOnboardingStore.getState().setStep('completed');
              window.location.href = '/';
            }}
            className="flex items-center gap-2 px-4 py-2 text-sm text-gray-400 hover:text-white bg-gray-900/50 hover:bg-gray-800 border border-gray-700 hover:border-gray-600 rounded-lg transition-all group"
          >
            <span>Skip to Dashboard</span>
            <SkipForward className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        <div className="min-h-full flex items-start justify-center px-8 lg:px-12 pb-24 -mt-8">
          <div className="w-full max-w-3xl pt-4">
            {/* Step indicator - Mobile */}
            <div className="lg:hidden mb-8 text-center">
              <span className="text-sm text-gray-400">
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
