// Example: Updated Onboarding Store with Supabase
// This shows how to replace localStorage with Supabase in your Zustand store

import { create } from 'zustand';
import { onboardingService, workspaceService, workspaceSettingsService } from '@/lib/supabase-db';

export interface OnboardingData {
  profile: {
    firstName: string;
    lastName: string;
    email: string;
    role: string;
  };
  workspace: {
    name: string;
    slug: string;
    businessName: string;
    businessType: string;
    industry: string;
    brandColor: string;
    logoUrl?: string;
    siteUrl?: string;
    siteTheme?: string;
  };
  location: {
    country: string;
    city?: string;
    region?: string;
    marketFocus: string;
  };
  goals: {
    businessGoals: string[];
    keyMetrics: string[];
    timeframe: string;
  };
  plan: {
    selectedPlan: 'free' | 'pro' | 'business';
    billingCycle: 'monthly' | 'annual';
  };
  integrations: {
    connectedServices: string[];
    automationPreferences: any;
  };
  summary: {
    completedAt?: string;
    confirmationTimestamp?: string;
  };
}

interface OnboardingState {
  // State
  currentStep: string;
  stepsCompleted: string[];
  data: OnboardingData;
  isLoading: boolean;
  error: string | null;
  userId: string | null;
  workspaceId: string | null;

  // Actions
  setUserId: (userId: string) => void;
  setWorkspaceId: (workspaceId: string) => void;
  nextStep: (stepName: string) => Promise<void>;
  prevStep: (stepName: string) => void;
  updateProfileData: (data: Partial<OnboardingData['profile']>) => Promise<void>;
  updateWorkspaceData: (data: Partial<OnboardingData['workspace']>) => Promise<void>;
  updateLocationData: (data: Partial<OnboardingData['location']>) => Promise<void>;
  updateGoalsData: (data: Partial<OnboardingData['goals']>) => Promise<void>;
  updatePlanData: (data: Partial<OnboardingData['plan']>) => Promise<void>;
  updateIntegrationsData: (data: Partial<OnboardingData['integrations']>) => Promise<void>;
  updateSummaryData: (data: Partial<OnboardingData['summary']>) => Promise<void>;
  completeOnboarding: () => Promise<void>;
  loadOnboardingProgress: () => Promise<void>;
  saveProgress: () => Promise<void>;
  resetOnboarding: () => void;
}

const initialData: OnboardingData = {
  profile: {
    firstName: '',
    lastName: '',
    email: '',
    role: '',
  },
  workspace: {
    name: '',
    slug: '',
    businessName: '',
    businessType: '',
    industry: '',
    brandColor: '#9CF35B',
    logoUrl: undefined,
    siteUrl: undefined,
    siteTheme: undefined,
  },
  location: {
    country: '',
    city: '',
    region: '',
    marketFocus: '',
  },
  goals: {
    businessGoals: [],
    keyMetrics: [],
    timeframe: '',
  },
  plan: {
    selectedPlan: 'free',
    billingCycle: 'monthly',
  },
  integrations: {
    connectedServices: [],
    automationPreferences: {},
  },
  summary: {
    completedAt: undefined,
    confirmationTimestamp: undefined,
  },
};

export const useOnboardingStore = create<OnboardingState>((set, get) => ({
  // Initial state
  currentStep: 'welcome',
  stepsCompleted: [],
  data: { ...initialData },
  isLoading: false,
  error: null,
  userId: null,
  workspaceId: null,

  // Set user and workspace IDs from auth
  setUserId: (userId: string) => set({ userId }),
  setWorkspaceId: (workspaceId: string) => set({ workspaceId }),

  // Navigate to next step and save progress
  nextStep: async (stepName: string) => {
    set({ isLoading: true, error: null });
    try {
      const state = get();
      
      // Update local state
      const newCompleted = Array.from(new Set([...state.stepsCompleted, state.currentStep]));
      set({
        currentStep: stepName,
        stepsCompleted: newCompleted,
      });

      // Save to Supabase
      if (state.userId && state.workspaceId) {
        await onboardingService.saveOnboardingProgress(
          state.userId,
          state.workspaceId,
          {
            current_step: stepName,
            steps_completed: newCompleted,
            step_data: state.data,
          }
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save progress';
      set({ error: message, isLoading: false });
      throw error;
    }
    set({ isLoading: false });
  },

  // Navigate to previous step (local only, no save)
  prevStep: (stepName: string) => {
    set({ currentStep: stepName });
  },

  // Update profile section
  updateProfileData: async (profileData: Partial<OnboardingData['profile']>) => {
    set((state) => ({
      data: {
        ...state.data,
        profile: {
          ...state.data.profile,
          ...profileData,
        },
      },
    }));
    
    // Auto-save to Supabase
    await get().saveProgress();
  },

  // Update workspace section
  updateWorkspaceData: async (workspaceData: Partial<OnboardingData['workspace']>) => {
    set((state) => ({
      data: {
        ...state.data,
        workspace: {
          ...state.data.workspace,
          ...workspaceData,
        },
      },
    }));
    
    // Auto-save to Supabase
    await get().saveProgress();
  },

  // Update location section
  updateLocationData: async (locationData: Partial<OnboardingData['location']>) => {
    set((state) => ({
      data: {
        ...state.data,
        location: {
          ...state.data.location,
          ...locationData,
        },
      },
    }));
    
    // Auto-save to Supabase
    await get().saveProgress();
  },

  // Update goals section
  updateGoalsData: async (goalsData: Partial<OnboardingData['goals']>) => {
    set((state) => ({
      data: {
        ...state.data,
        goals: {
          ...state.data.goals,
          ...goalsData,
        },
      },
    }));
    
    // Auto-save to Supabase
    await get().saveProgress();
  },

  // Update plan section
  updatePlanData: async (planData: Partial<OnboardingData['plan']>) => {
    set((state) => ({
      data: {
        ...state.data,
        plan: {
          ...state.data.plan,
          ...planData,
        },
      },
    }));
    
    // Auto-save to Supabase
    await get().saveProgress();
  },

  // Update integrations section
  updateIntegrationsData: async (integrationsData: Partial<OnboardingData['integrations']>) => {
    set((state) => ({
      data: {
        ...state.data,
        integrations: {
          ...state.data.integrations,
          ...integrationsData,
        },
      },
    }));
    
    // Auto-save to Supabase
    await get().saveProgress();
  },

  // Update summary section
  updateSummaryData: async (summaryData: Partial<OnboardingData['summary']>) => {
    set((state) => ({
      data: {
        ...state.data,
        summary: {
          ...state.data.summary,
          ...summaryData,
        },
      },
    }));
    
    // Auto-save to Supabase
    await get().saveProgress();
  },

  // Complete onboarding flow
  completeOnboarding: async () => {
    set({ isLoading: true, error: null });
    try {
      const state = get();
      
      if (!state.userId || !state.workspaceId) {
        throw new Error('User or workspace not set');
      }

      // 1. Create workspace with final data
      const workspaceData = state.data.workspace;
      await workspaceService.updateWorkspace(state.workspaceId, {
        name: workspaceData.name,
        slug: workspaceData.slug,
        business_name: workspaceData.businessName,
        workspace_type: workspaceData.businessType,
        industry: workspaceData.industry,
        brand_color: workspaceData.brandColor,
        logo_url: workspaceData.logoUrl,
        site_url: workspaceData.siteUrl,
      });

      // 2. Save workspace settings
      const locationData = state.data.location;
      const goalsData = state.data.goals;
      await workspaceSettingsService.saveSettings(state.workspaceId, {
        country: locationData.country,
        city: locationData.city,
        region: locationData.region,
        market_focus: locationData.marketFocus,
        business_goals: goalsData.businessGoals,
        key_metrics: goalsData.keyMetrics,
        timeframe: goalsData.timeframe,
        theme: workspaceData.siteTheme,
      });

      // 3. Update workspace plan
      const planData = state.data.plan;
      await workspaceService.updatePlan(state.workspaceId, {
        plan: planData.selectedPlan,
        billing_cycle: planData.billingCycle,
        trial_started_at: new Date().toISOString(),
        trial_ends_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(), // 14 days
      });

      // 4. Mark onboarding as complete
      await onboardingService.completeOnboarding(state.userId, state.workspaceId);

      // 5. Reset store
      set({
        currentStep: 'completed',
        isLoading: false,
        error: null,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to complete onboarding';
      set({ error: message, isLoading: false });
      throw error;
    }
  },

  // Load onboarding progress from Supabase
  loadOnboardingProgress: async () => {
    set({ isLoading: true, error: null });
    try {
      const state = get();
      
      if (!state.userId || !state.workspaceId) {
        throw new Error('User or workspace not set');
      }

      const progress = await onboardingService.getOnboardingProgress(
        state.userId,
        state.workspaceId
      );

      if (progress) {
        set({
          currentStep: progress.current_step || 'welcome',
          stepsCompleted: progress.steps_completed || [],
          data: progress.step_data || { ...initialData },
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load progress';
      set({ error: message });
      // Don't throw - allow offline use
    }
    set({ isLoading: false });
  },

  // Save current progress to Supabase
  saveProgress: async () => {
    try {
      const state = get();
      
      if (!state.userId || !state.workspaceId) {
        return; // No connection yet, skip
      }

      await onboardingService.saveOnboardingProgress(
        state.userId,
        state.workspaceId,
        {
          current_step: state.currentStep,
          steps_completed: state.stepsCompleted,
          step_data: state.data,
        }
      );
    } catch (error) {
      console.error('Failed to save progress:', error);
      // Don't update state - allow offline use
    }
  },

  // Reset onboarding to initial state
  resetOnboarding: () => {
    set({
      currentStep: 'welcome',
      stepsCompleted: [],
      data: { ...initialData },
      error: null,
      isLoading: false,
    });
  },
}));

export default useOnboardingStore;
