// Supabase Database Service Layer
// Replaces localStorage with Supabase for all data persistence

import { createBrowserClient } from '@supabase/ssr';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey);

// ============================================
// USER SERVICE
// ============================================

export const userService = {
  async createOrUpdateUser(authId: string, data: {
    email: string;
    full_name: string;
    preferred_name?: string;
    avatar_url?: string;
    auth_provider?: string;
    role?: string;
  }) {
    try {
      const { data: user, error } = await supabase
        .from('users')
        .upsert(
          {
            auth_id: authId,
            ...data,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'auth_id' }
        )
        .select()
        .single();

      if (error) throw error;
      return user;
    } catch (error) {
      console.error('Failed to create/update user:', error);
      throw error;
    }
  },

  async getUserById(userId: string) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to fetch user:', error);
      throw error;
    }
  },

  async getUserByEmail(email: string) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('email', email)
        .single();

      if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows found
      return data || null;
    } catch (error) {
      console.error('Failed to fetch user by email:', error);
      throw error;
    }
  },

  async updateUser(userId: string, updates: any) {
    try {
      const { data, error } = await supabase
        .from('users')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', userId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to update user:', error);
      throw error;
    }
  },
};

// ============================================
// WORKSPACE SERVICE
// ============================================

export const workspaceService = {
  async createWorkspace(ownerId: string, data: {
    name: string;
    slug: string;
    business_name?: string;
    workspace_type: 'personal' | 'startup' | 'agency' | 'enterprise';
    industry?: string;
    brand_color?: string;
    logo_url?: string;
    site_url?: string;
  }) {
    try {
      const { data: workspace, error } = await supabase
        .from('workspaces')
        .insert({
          owner_id: ownerId,
          ...data,
        })
        .select()
        .single();

      if (error) throw error;
      return workspace;
    } catch (error) {
      console.error('Failed to create workspace:', error);
      throw error;
    }
  },

  async getWorkspaceById(workspaceId: string) {
    try {
      const { data, error } = await supabase
        .from('workspaces')
        .select('*')
        .eq('id', workspaceId)
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to fetch workspace:', error);
      throw error;
    }
  },

  async getUserWorkspaces(userId: string) {
    try {
      const { data, error } = await supabase
        .from('workspaces')
        .select('*')
        .eq('owner_id', userId);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Failed to fetch user workspaces:', error);
      throw error;
    }
  },

  async updateWorkspace(workspaceId: string, updates: any) {
    try {
      const { data, error } = await supabase
        .from('workspaces')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', workspaceId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to update workspace:', error);
      throw error;
    }
  },

  async updatePlan(workspaceId: string, planData: {
    plan: 'free' | 'pro' | 'business';
    billing_cycle: 'monthly' | 'annual';
    trial_started_at?: string;
    trial_ends_at?: string;
  }) {
    try {
      const { data, error } = await supabase
        .from('workspaces')
        .update({
          ...planData,
          plan_activated_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', workspaceId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to update workspace plan:', error);
      throw error;
    }
  },
};

// ============================================
// ONBOARDING SERVICE
// ============================================

export const onboardingService = {
  async saveOnboardingProgress(userId: string, workspaceId: string, data: {
    current_step: string;
    steps_completed: string[];
    step_data: any;
    is_complete?: boolean;
  }) {
    try {
      const { data: progress, error } = await supabase
        .from('onboarding_progress')
        .upsert(
          {
            user_id: userId,
            workspace_id: workspaceId,
            ...data,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,workspace_id' }
        )
        .select()
        .single();

      if (error) throw error;
      return progress;
    } catch (error) {
      console.error('Failed to save onboarding progress:', error);
      throw error;
    }
  },

  async getOnboardingProgress(userId: string, workspaceId: string) {
    try {
      const { data, error } = await supabase
        .from('onboarding_progress')
        .select('*')
        .eq('user_id', userId)
        .eq('workspace_id', workspaceId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      return data || null;
    } catch (error) {
      console.error('Failed to fetch onboarding progress:', error);
      throw error;
    }
  },

  async completeOnboarding(userId: string, workspaceId: string) {
    try {
      const { data, error } = await supabase
        .from('onboarding_progress')
        .update({
          is_complete: true,
          completed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', userId)
        .eq('workspace_id', workspaceId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to complete onboarding:', error);
      throw error;
    }
  },
};

// ============================================
// WORKSPACE SETTINGS SERVICE
// ============================================

export const workspaceSettingsService = {
  async saveSettings(workspaceId: string, settings: any) {
    try {
      const { data, error } = await supabase
        .from('workspace_settings')
        .upsert(
          {
            workspace_id: workspaceId,
            ...settings,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'workspace_id' }
        )
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to save workspace settings:', error);
      throw error;
    }
  },

  async getSettings(workspaceId: string) {
    try {
      const { data, error } = await supabase
        .from('workspace_settings')
        .select('*')
        .eq('workspace_id', workspaceId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      return data || null;
    } catch (error) {
      console.error('Failed to fetch workspace settings:', error);
      throw error;
    }
  },
};

// ============================================
// AUTOMATION SERVICE
// ============================================

export const automationService = {
  async createAutomation(workspaceId: string, userId: string, automation: any) {
    try {
      const { data, error } = await supabase
        .from('automations')
        .insert({
          workspace_id: workspaceId,
          user_id: userId,
          ...automation,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to create automation:', error);
      throw error;
    }
  },

  async getAutomations(workspaceId: string, userId: string) {
    try {
      const { data, error } = await supabase
        .from('automations')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Failed to fetch automations:', error);
      throw error;
    }
  },

  async updateAutomation(automationId: string, updates: any) {
    try {
      const { data, error } = await supabase
        .from('automations')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', automationId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to update automation:', error);
      throw error;
    }
  },

  async deleteAutomation(automationId: string) {
    try {
      const { error } = await supabase
        .from('automations')
        .delete()
        .eq('id', automationId);

      if (error) throw error;
    } catch (error) {
      console.error('Failed to delete automation:', error);
      throw error;
    }
  },
};

// ============================================
// SOCIAL POSTS SERVICE
// ============================================

export const socialPostsService = {
  async createPost(workspaceId: string, userId: string, post: any) {
    try {
      const { data, error } = await supabase
        .from('social_posts')
        .insert({
          workspace_id: workspaceId,
          user_id: userId,
          ...post,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to create social post:', error);
      throw error;
    }
  },

  async getPosts(workspaceId: string, userId: string) {
    try {
      const { data, error } = await supabase
        .from('social_posts')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Failed to fetch social posts:', error);
      throw error;
    }
  },

  async updatePost(postId: string, updates: any) {
    try {
      const { data, error } = await supabase
        .from('social_posts')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', postId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to update social post:', error);
      throw error;
    }
  },

  async deletePost(postId: string) {
    try {
      const { error } = await supabase
        .from('social_posts')
        .delete()
        .eq('id', postId);

      if (error) throw error;
    } catch (error) {
      console.error('Failed to delete social post:', error);
      throw error;
    }
  },
};

// ============================================
// REPORTS SERVICE
// ============================================

export const reportsService = {
  async createReport(workspaceId: string, userId: string, report: any) {
    try {
      const { data, error } = await supabase
        .from('reports')
        .insert({
          workspace_id: workspaceId,
          user_id: userId,
          ...report,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to create report:', error);
      throw error;
    }
  },

  async getReports(workspaceId: string, userId: string) {
    try {
      const { data, error } = await supabase
        .from('reports')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Failed to fetch reports:', error);
      throw error;
    }
  },
};

// ============================================
// GROWTH DATA SERVICE
// ============================================

export const growthDataService = {
  async getGrowthData(workspaceId: string, userId: string) {
    try {
      const { data, error } = await supabase
        .from('growth_data')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .single();

      if (error && error.code !== 'PGRST116') throw error;
      return data || null;
    } catch (error) {
      console.error('Failed to fetch growth data:', error);
      throw error;
    }
  },

  async updateGrowthData(workspaceId: string, userId: string, data: any) {
    try {
      const { data: result, error } = await supabase
        .from('growth_data')
        .upsert(
          {
            workspace_id: workspaceId,
            user_id: userId,
            ...data,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'workspace_id,user_id' }
        )
        .select()
        .single();

      if (error) throw error;
      return result;
    } catch (error) {
      console.error('Failed to update growth data:', error);
      throw error;
    }
  },
};

// ============================================
// INTEGRATIONS SERVICE
// ============================================

export const integrationsService = {
  async getIntegrations(workspaceId: string) {
    try {
      const { data, error } = await supabase
        .from('integrations')
        .select('*')
        .eq('workspace_id', workspaceId);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Failed to fetch integrations:', error);
      throw error;
    }
  },

  async updateIntegrationStatus(integrationId: string, status: string, isActive: boolean) {
    try {
      const { data, error } = await supabase
        .from('integrations')
        .update({
          status,
          is_active: isActive,
          updated_at: new Date().toISOString(),
        })
        .eq('id', integrationId)
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to update integration status:', error);
      throw error;
    }
  },
};

// ============================================
// UPLOADS SERVICE
// ============================================

export const uploadsService = {
  async createUpload(workspaceId: string, userId: string, upload: any) {
    try {
      const { data, error } = await supabase
        .from('uploads')
        .insert({
          workspace_id: workspaceId,
          user_id: userId,
          ...upload,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error('Failed to create upload:', error);
      throw error;
    }
  },

  async getUploads(workspaceId: string, userId: string) {
    try {
      const { data, error } = await supabase
        .from('uploads')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .order('uploaded_at', { ascending: false });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error('Failed to fetch uploads:', error);
      throw error;
    }
  },
};

export default supabase;
