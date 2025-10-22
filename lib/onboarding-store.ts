import { create } from 'zustand';
import { persist } from 'zustand/middleware';

// ================================
// TYPES & INTERFACES
// ================================

export type WorkspaceType = 'personal' | 'startup' | 'agency' | 'enterprise';
export type PrimaryMarket = 'local' | 'national' | 'global';
export type BusinessStage = 'idea' | 'early' | 'scaling' | 'established';
export type PrimaryGoal = 'understand-data' | 'automate-workflows' | 'grow-revenue' | 'create-content';
export type PlanType = 'free' | 'pro' | 'business';
export type BillingCycle = 'monthly' | 'annual';
export type UserRole = 'founder' | 'manager' | 'analyst' | 'student' | 'other';

export interface OnboardingProfile {
  // Step 1: Profile Creation
  fullName: string;
  preferredName?: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
}

export interface OnboardingWorkspace {
  // Step 2: Workspace Creation
  workspaceName: string;
  businessName?: string;
  siteUrl?: string;
  workspaceType: WorkspaceType;
  industry: string;
  brandColor?: string;
  secondaryColor?: string;
  extractedPalette?: string[];
  logoUrl?: string;
}

export interface OnboardingLocation {
  // Step 3: Location & Market Context
  country: string;
  countryCode: string;
  state?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
  primaryMarket: PrimaryMarket;
  autoDetected: boolean;
}

export interface OnboardingGoals {
  // Step 4: Business Goals & Intent
  primaryGoals: PrimaryGoal[];
  businessStage: BusinessStage;
  additionalContext?: string;
}

export interface OnboardingPlan {
  // Step 5: Plan Selection
  selectedPlan: PlanType;
  billingCycle: BillingCycle;
  trialStartDate?: string;
  trialEndDate?: string;
}

export interface OnboardingIntegrations {
  // Step 6: Integrations (optional)
  selected: string[];
  skipped: boolean;
}

export interface OnboardingData {
  profile: OnboardingProfile;
  workspace: OnboardingWorkspace;
  location: OnboardingLocation;
  goals: OnboardingGoals;
  plan: OnboardingPlan;
  integrations: OnboardingIntegrations;
  completedAt?: string;
  version: number;
}

export type OnboardingStep = 
  | 'welcome'
  | 'profile'
  | 'workspace'
  | 'location'
  | 'goals'
  | 'plan'
  | 'integrations'
  | 'summary'
  | 'setup-animation'
  | 'completed';

export interface OnboardingState {
  // Current step
  currentStep: OnboardingStep;
  
  // All onboarding data
  data: Partial<OnboardingData>;
  
  // Progress tracking
  stepsCompleted: OnboardingStep[];
  isOnboardingComplete: boolean;
  
  // Actions
  setStep: (step: OnboardingStep) => void;
  nextStep: () => void;
  prevStep: () => void;
  
  // Data setters
  setProfile: (profile: Partial<OnboardingProfile>) => void;
  setWorkspace: (workspace: Partial<OnboardingWorkspace>) => void;
  setLocation: (location: Partial<OnboardingLocation>) => void;
  setGoals: (goals: Partial<OnboardingGoals>) => void;
  setPlan: (plan: Partial<OnboardingPlan>) => void;
  setIntegrations: (integrations: Partial<OnboardingIntegrations>) => void;
  
  // Completion
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  
  // Utilities
  getProgress: () => number;
  canProceed: () => boolean;
}

// ================================
// STEP ORDER
// ================================

const STEP_ORDER: OnboardingStep[] = [
  'welcome',
  'profile',
  'workspace',
  'location',
  'goals',
  'plan',
  'integrations',
  'summary',
  'setup-animation',
  'completed'
];

// ================================
// DEFAULT VALUES
// ================================

const defaultProfile: OnboardingProfile = {
  fullName: '',
  email: '',
  role: 'founder',
};

const defaultWorkspace: OnboardingWorkspace = {
  workspaceName: '',
  workspaceType: 'personal',
  industry: '',
};

const defaultLocation: OnboardingLocation = {
  country: '',
  countryCode: '',
  primaryMarket: 'local',
  autoDetected: false,
};

const defaultGoals: OnboardingGoals = {
  primaryGoals: [],
  businessStage: 'idea',
};

const defaultPlan: OnboardingPlan = {
  selectedPlan: 'free',
  billingCycle: 'monthly',
};

const defaultIntegrations: OnboardingIntegrations = {
  selected: [],
  skipped: false,
};

// ================================
// STORE
// ================================

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set, get) => ({
      currentStep: 'welcome',
      data: {
        profile: defaultProfile,
        workspace: defaultWorkspace,
        location: defaultLocation,
        goals: defaultGoals,
        plan: defaultPlan,
        integrations: defaultIntegrations,
        version: 1,
      },
      stepsCompleted: [],
      isOnboardingComplete: false,

      setStep: (step) => set({ currentStep: step }),

      nextStep: () => {
        const { currentStep, stepsCompleted } = get();
        const currentIndex = STEP_ORDER.indexOf(currentStep);
        
        if (currentIndex < STEP_ORDER.length - 1) {
          const nextStep = STEP_ORDER[currentIndex + 1];
          
          // Mark current step as completed
          if (!stepsCompleted.includes(currentStep)) {
            set({ 
              currentStep: nextStep,
              stepsCompleted: [...stepsCompleted, currentStep]
            });
          } else {
            set({ currentStep: nextStep });
          }
        }
      },

      prevStep: () => {
        const { currentStep } = get();
        const currentIndex = STEP_ORDER.indexOf(currentStep);
        
        if (currentIndex > 0) {
          set({ currentStep: STEP_ORDER[currentIndex - 1] });
        }
      },

      setProfile: (profile) => {
        const { data } = get();
        set({
          data: {
            ...data,
            profile: { ...defaultProfile, ...data.profile, ...profile },
          },
        });
      },

      setWorkspace: (workspace) => {
        const { data } = get();
        set({
          data: {
            ...data,
            workspace: { ...defaultWorkspace, ...data.workspace, ...workspace },
          },
        });
      },

      setLocation: (location) => {
        const { data } = get();
        set({
          data: {
            ...data,
            location: { ...defaultLocation, ...data.location, ...location },
          },
        });
      },

      setGoals: (goals) => {
        const { data } = get();
        set({
          data: {
            ...data,
            goals: { ...defaultGoals, ...data.goals, ...goals },
          },
        });
      },

      setPlan: (plan) => {
        const { data } = get();
        
        // Auto-set trial dates if selecting pro/business
        if (plan.selectedPlan && plan.selectedPlan !== 'free') {
          const trialStart = new Date();
          const trialEnd = new Date();
          trialEnd.setDate(trialStart.getDate() + 14);
          
          plan.trialStartDate = trialStart.toISOString();
          plan.trialEndDate = trialEnd.toISOString();
        }
        
        set({
          data: {
            ...data,
            plan: { ...defaultPlan, ...data.plan, ...plan },
          },
        });
      },

      setIntegrations: (integrations) => {
        const { data } = get();
        set({
          data: {
            ...data,
            integrations: { ...defaultIntegrations, ...data.integrations, ...integrations },
          },
        });
      },

      completeOnboarding: () => {
        const { data, stepsCompleted } = get();
        set({
          isOnboardingComplete: true,
          stepsCompleted: [...stepsCompleted, 'completed'],
          data: {
            ...data,
            completedAt: new Date().toISOString(),
          },
        });
      },

      resetOnboarding: () => {
        set({
          currentStep: 'welcome',
          data: {
            profile: defaultProfile,
            workspace: defaultWorkspace,
            location: defaultLocation,
            goals: defaultGoals,
            plan: defaultPlan,
            integrations: defaultIntegrations,
            version: 1,
          },
          stepsCompleted: [],
          isOnboardingComplete: false,
        });
      },

      getProgress: () => {
        const { currentStep } = get();
        const currentIndex = STEP_ORDER.indexOf(currentStep);
        // Exclude welcome and completed from progress calculation
        const progressSteps = STEP_ORDER.length - 2;
        return Math.round(((currentIndex) / progressSteps) * 100);
      },

      canProceed: () => {
        const { currentStep, data } = get();
        
        switch (currentStep) {
          case 'welcome':
            return true;
            
          case 'profile':
            return !!(data.profile?.fullName && data.profile?.email && data.profile?.role);
            
          case 'workspace':
            return !!(data.workspace?.workspaceName && data.workspace?.workspaceType && data.workspace?.industry);
            
          case 'location':
            return !!(data.location?.country && data.location?.primaryMarket);
            
          case 'goals':
            return !!(data.goals?.primaryGoals?.length && data.goals?.businessStage);
            
          case 'plan':
            return !!data.plan?.selectedPlan;
            
          case 'summary':
            return true;
            
          default:
            return true;
        }
      },
    }),
    {
      name: 'trigent-onboarding',
      version: 1,
    }
  )
);

// ================================
// INDUSTRY OPTIONS
// ================================

export const INDUSTRIES = [
  { id: 'technology', label: 'Technology & Software', icon: '💻' },
  { id: 'ecommerce', label: 'E-commerce & Retail', icon: '🛒' },
  { id: 'finance', label: 'Finance & Banking', icon: '💰' },
  { id: 'healthcare', label: 'Healthcare & Medical', icon: '🏥' },
  { id: 'education', label: 'Education & EdTech', icon: '📚' },
  { id: 'marketing', label: 'Marketing & Advertising', icon: '📢' },
  { id: 'real-estate', label: 'Real Estate', icon: '🏠' },
  { id: 'manufacturing', label: 'Manufacturing', icon: '🏭' },
  { id: 'food-beverage', label: 'Food & Beverage', icon: '🍔' },
  { id: 'travel', label: 'Travel & Hospitality', icon: '✈️' },
  { id: 'media', label: 'Media & Entertainment', icon: '🎬' },
  { id: 'consulting', label: 'Consulting & Services', icon: '💼' },
  { id: 'nonprofit', label: 'Non-profit', icon: '🤝' },
  { id: 'other', label: 'Other', icon: '🔮' },
];

// ================================
// GOAL OPTIONS
// ================================

export const GOAL_OPTIONS: Array<{ id: PrimaryGoal; label: string; description: string; icon: string }> = [
  { 
    id: 'understand-data', 
    label: 'Understand Business Data', 
    description: 'Get insights from your data with AI-powered analytics',
    icon: '📊' 
  },
  { 
    id: 'automate-workflows', 
    label: 'Automate Workflows', 
    description: 'Save time with intelligent automation',
    icon: '⚡' 
  },
  { 
    id: 'grow-revenue', 
    label: 'Grow Revenue & Users', 
    description: 'Scale your business with growth strategies',
    icon: '📈' 
  },
  { 
    id: 'create-content', 
    label: 'Create Content', 
    description: 'Generate marketing and social media content',
    icon: '✨' 
  },
];

// ================================
// STAGE OPTIONS
// ================================

export const STAGE_OPTIONS: Array<{ id: BusinessStage; label: string; description: string }> = [
  { id: 'idea', label: 'Idea Stage', description: 'Just getting started with an idea' },
  { id: 'early', label: 'Early Stage', description: 'Building MVP or initial product' },
  { id: 'scaling', label: 'Scaling', description: 'Growing and expanding operations' },
  { id: 'established', label: 'Established', description: 'Mature business optimizing processes' },
];

// ================================
// PLAN OPTIONS  
// ================================

export const PLAN_OPTIONS: Array<{
  id: PlanType;
  name: string;
  price: { monthly: number; annual: number };
  features: string[];
  highlighted?: boolean;
  badge?: string;
}> = [
  {
    id: 'free',
    name: 'Free',
    price: { monthly: 0, annual: 0 },
    features: [
      '1 Workspace',
      'Basic BI Analytics',
      '10 AI queries/day',
      'Standard reports',
      'Community support',
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    price: { monthly: 29, annual: 290 },
    features: [
      '5 Workspaces',
      'Advanced BI Analytics',
      'Unlimited AI queries',
      'Competitive Analysis',
      'Custom reports',
      'Priority support',
      '14-day free trial',
    ],
    highlighted: true,
    badge: 'Most Popular',
  },
  {
    id: 'business',
    name: 'Business',
    price: { monthly: 99, annual: 990 },
    features: [
      'Unlimited Workspaces',
      'Full BI Suite',
      'API Access',
      'Team collaboration',
      'White-label reports',
      'Dedicated support',
      'Custom integrations',
      '14-day free trial',
    ],
    badge: 'Best Value',
  },
];
