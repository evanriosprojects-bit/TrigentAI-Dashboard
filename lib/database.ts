import { supabase } from './supabase';
import type { UserRow, WorkspaceRow, AutomationRow, ReportRow } from './supabase';

// Type-safe wrapper for database operations (bypasses strict typing from generated types)
const db = supabase as any;

// Type exports for compatibility
export type User = UserRow;
export type Workspace = WorkspaceRow;
export type Automation = AutomationRow;
export type Report = ReportRow;

// Helper to check if error is a "relation does not exist" error
const isTableMissingError = (error: any): boolean => {
  return error?.code === '42P01' || 
         error?.message?.includes('relation') || 
         error?.message?.includes('does not exist');
};

// Database Service Class for Supabase
export class DatabaseService {
  // ========================================
  // USER OPERATIONS
  // ========================================
  
  static async createUser(userId: string, userData: Partial<UserRow>) {
    try {
      // First check if user already exists (created by database trigger)
      const existingUser = await this.getUser(userId);
      if (existingUser) {
        console.log('User profile already exists (created by database trigger)');
        return existingUser;
      }
      
      // Only insert basic user data - Supabase auth trigger should handle this
      // This is a fallback in case the trigger doesn't fire
      // Note: id directly references auth.users(id) per 002_fixed_schema.sql
      const insertData: Record<string, any> = {
        id: userId, // This is the Supabase auth user ID which matches auth.uid()
        email: userData.email,
      };
      
      // Only add optional fields if they have values
      if (userData.avatar_url) insertData.avatar_url = userData.avatar_url;
      if (userData.display_name) insertData.display_name = userData.display_name;
      if (userData.full_name) insertData.full_name = userData.full_name;
      
      const { data, error } = await db
        .from('users')
        .insert(insertData)
        .select()
        .single();
      
      if (error) {
        if (isTableMissingError(error)) {
          console.warn('Users table does not exist yet. Using local storage fallback.');
          return null;
        }
        // If user already exists (duplicate key), just fetch and return
        if (error.code === '23505') {
          console.log('User already exists, fetching profile...');
          return await this.getUser(userId);
        }
        // RLS error - user might be created by trigger, just try to fetch
        // This is expected behavior when the database trigger creates the user first
        if (error.message?.includes('row-level security')) {
          console.log('ℹ️ RLS policy blocked insert - checking if user was created by trigger...');
          const user = await this.getUser(userId);
          if (user) {
            console.log('✅ User profile found (created by database trigger)');
            return user;
          }
          // If user still not found, the trigger may not be set up - log but don't throw
          console.warn('User not found after RLS error. Ensure the handle_new_user trigger is set up.');
          return null;
        }
        throw error;
      }
      return data;
    } catch (error: any) {
      // Only log non-empty errors
      if (error && Object.keys(error).length > 0) {
        console.error('Error creating user:', error?.message || error);
      }
      return null;
    }
  }
  
  static async getUser(userId: string): Promise<UserRow | null> {
    try {
      const { data, error } = await db
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();
      
      if (error) {
        if (error.code === 'PGRST116' || isTableMissingError(error)) {
          return null;
        }
        throw error;
      }
      return data as UserRow | null;
    } catch (error) {
      console.error('Error getting user:', error);
      return null;
    }
  }
  
  static async updateUser(userId: string, updateData: Partial<UserRow>) {
    try {
      // First try to update the existing user
      const { data: updateResult, error: updateError } = await db
        .from('users')
        .update({
          ...updateData,
          updated_at: new Date().toISOString(),
        } as any)
        .eq('id', userId)
        .select()
        .single();
      
      // If update succeeded, return
      if (updateResult) {
        console.log('✅ User profile updated in Supabase');
        return updateResult;
      }
      
      // If no rows were updated (user doesn't exist), create them using upsert
      if (updateError?.code === 'PGRST116' || !updateResult) {
        console.log('ℹ️ User not found, creating new profile...');
        return await this.upsertUser(userId, updateData);
      }
      
      if (updateError && !isTableMissingError(updateError)) {
        throw updateError;
      }
      
      return null;
    } catch (error: any) {
      console.error('Error updating user:', error?.message || error);
      // Fallback: try upsert
      return await this.upsertUser(userId, updateData);
    }
  }

  // Upsert user (insert or update) - handles case when user doesn't exist
  static async upsertUser(userId: string, userData: Partial<UserRow>) {
    try {
      const upsertData: Record<string, any> = {
        id: userId,
        email: userData.email || '',
        display_name: userData.display_name || userData.email?.split('@')[0] || 'User',
        avatar_url: userData.avatar_url,
        full_name: userData.full_name,
        role: userData.role,
        provider: userData.provider || 'email',
        subscription: userData.subscription || {
          plan: 'free',
          status: 'active',
          start_date: new Date().toISOString(),
          end_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        },
        preferences: userData.preferences || {
          theme: 'dark',
          notifications: true,
        },
        updated_at: new Date().toISOString(),
      };

      // Only include onboarding_completed if explicitly provided — prevents
      // background syncs from accidentally resetting a completed state to false.
      if (userData.onboarding_completed !== undefined) {
        upsertData.onboarding_completed = userData.onboarding_completed;
      }

      const { data, error } = await db
        .from('users')
        .upsert(upsertData, {
          onConflict: 'id',
        })
        .select()
        .single();
      
      if (error) {
        if (isTableMissingError(error)) {
          console.warn('Users table does not exist yet.');
          return null;
        }
        throw error;
      }
      
      console.log('✅ User profile upserted in Supabase');
      return data;
    } catch (error: any) {
      console.error('Error upserting user:', error?.message || error);
      return null;
    }
  }
  
  static async updateLastLogin(userId: string) {
    try {
      const { error } = await db
        .from('users')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', userId);
      
      if (error && !isTableMissingError(error)) throw error;
    } catch (error) {
      console.error('Error updating last login:', error);
    }
  }

  static async completeOnboarding(userId: string) {
    try {
      const { error } = await db
        .from('users')
        .update({ 
          onboarding_completed: true,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);
      
      if (error && !isTableMissingError(error)) throw error;
    } catch (error) {
      console.error('Error completing onboarding:', error);
    }
  }
  
  // ========================================
  // WORKSPACE OPERATIONS
  // ========================================
  
  static async createWorkspace(userId: string, workspaceData: Partial<WorkspaceRow>) {
    try {
      const { data, error } = await db
        .from('workspaces')
        .insert({
          owner_id: userId,
          name: workspaceData.name || 'My Workspace',
          type: workspaceData.type || 'personal',
          location: workspaceData.location || { market: 'local' },
          goals: workspaceData.goals || [],
          stage: workspaceData.stage || 'idea',
          settings: workspaceData.settings || { visibility: 'private' },
          ...workspaceData,
        })
        .select()
        .single();
      
      if (error) {
        if (isTableMissingError(error)) {
          console.warn('Workspaces table does not exist yet.');
          return null;
        }
        throw error;
      }
      return data;
    } catch (error) {
      console.error('Error creating workspace:', error);
      return null;
    }
  }
  
  static async getUserWorkspaces(userId: string): Promise<WorkspaceRow[]> {
    try {
      const { data, error } = await db
        .from('workspaces')
        .select('*')
        .eq('owner_id', userId)
        .order('created_at', { ascending: false });
      
      if (error) {
        if (isTableMissingError(error)) {
          return [];
        }
        throw error;
      }
      return data || [];
    } catch (error) {
      console.error('Error getting workspaces:', error);
      return [];
    }
  }
  
  static async getWorkspace(workspaceId: string): Promise<WorkspaceRow | null> {
    try {
      const { data, error } = await db
        .from('workspaces')
        .select('*')
        .eq('id', workspaceId)
        .single();
      
      if (error) {
        if (error.code === 'PGRST116' || isTableMissingError(error)) {
          return null;
        }
        throw error;
      }
      return data;
    } catch (error) {
      console.error('Error getting workspace:', error);
      return null;
    }
  }
  
  static async updateWorkspace(workspaceId: string, data: Partial<WorkspaceRow>) {
    try {
      const { error } = await db
        .from('workspaces')
        .update({
          ...data,
          updated_at: new Date().toISOString(),
        })
        .eq('id', workspaceId);
      
      if (error && !isTableMissingError(error)) throw error;
    } catch (error) {
      console.error('Error updating workspace:', error);
    }
  }
  
  static async deleteWorkspace(workspaceId: string) {
    try {
      const { error } = await db
        .from('workspaces')
        .delete()
        .eq('id', workspaceId);
      
      if (error && !isTableMissingError(error)) throw error;
    } catch (error) {
      console.error('Error deleting workspace:', error);
    }
  }
  
  // ========================================
  // AUTOMATION OPERATIONS
  // ========================================
  
  static async createAutomation(userId: string, automationData: Partial<AutomationRow>) {
    try {
      const { data, error } = await db
        .from('automations')
        .insert({
          user_id: userId,
          name: automationData.name || 'New Automation',
          type: automationData.type || 'custom',
          status: automationData.status || 'active',
          stats: automationData.stats || {
            total_runs: 0,
            successful_runs: 0,
            failed_runs: 0,
          },
          ...automationData,
        })
        .select()
        .single();
      
      if (error) {
        if (isTableMissingError(error)) {
          console.warn('Automations table does not exist yet.');
          return null;
        }
        throw error;
      }
      return data;
    } catch (error) {
      console.error('Error creating automation:', error);
      return null;
    }
  }
  
  static async getUserAutomations(userId: string, status?: string): Promise<AutomationRow[]> {
    try {
      let query = supabase
        .from('automations')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      
      if (status) {
        query = query.eq('status', status);
      }
      
      const { data, error } = await query;
      
      if (error) {
        if (isTableMissingError(error)) {
          return [];
        }
        throw error;
      }
      return data || [];
    } catch (error) {
      console.error('Error getting automations:', error);
      return [];
    }
  }
  
  static async updateAutomation(automationId: string, data: Partial<AutomationRow>) {
    try {
      const { error } = await db
        .from('automations')
        .update({
          ...data,
          updated_at: new Date().toISOString(),
        })
        .eq('id', automationId);
      
      if (error && !isTableMissingError(error)) throw error;
    } catch (error) {
      console.error('Error updating automation:', error);
    }
  }
  
  static async deleteAutomation(automationId: string) {
    try {
      const { error } = await db
        .from('automations')
        .delete()
        .eq('id', automationId);
      
      if (error && !isTableMissingError(error)) throw error;
    } catch (error) {
      console.error('Error deleting automation:', error);
    }
  }
  
  // ========================================
  // REPORT OPERATIONS
  // ========================================
  
  static async createReport(userId: string, reportData: Partial<ReportRow>) {
    try {
      const { data, error } = await db
        .from('reports')
        .insert({
          user_id: userId,
          name: reportData.name || 'New Report',
          type: reportData.type || 'custom',
          status: 'generating',
          date_range: reportData.date_range || {
            start: new Date().toISOString(),
            end: new Date().toISOString(),
          },
          data: reportData.data || { metrics: {}, insights: [] },
          ...reportData,
        })
        .select()
        .single();
      
      if (error) {
        if (isTableMissingError(error)) {
          console.warn('Reports table does not exist yet.');
          return null;
        }
        throw error;
      }
      return data;
    } catch (error) {
      console.error('Error creating report:', error);
      return null;
    }
  }
  
  static async getUserReports(userId: string, reportType?: string): Promise<ReportRow[]> {
    try {
      let query = supabase
        .from('reports')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20);
      
      if (reportType) {
        query = query.eq('type', reportType);
      }
      
      const { data, error } = await query;
      
      if (error) {
        if (isTableMissingError(error)) {
          return [];
        }
        throw error;
      }
      return data || [];
    } catch (error) {
      console.error('Error getting reports:', error);
      return [];
    }
  }
  
  static async updateReport(reportId: string, data: Partial<ReportRow>) {
    try {
      const { error } = await db
        .from('reports')
        .update(data)
        .eq('id', reportId);
      
      if (error && !isTableMissingError(error)) throw error;
    } catch (error) {
      console.error('Error updating report:', error);
    }
  }
  
  static async deleteReport(reportId: string) {
    try {
      const { error } = await db
        .from('reports')
        .delete()
        .eq('id', reportId);
      
      if (error && !isTableMissingError(error)) throw error;
    } catch (error) {
      console.error('Error deleting report:', error);
    }
  }

  // ========================================
  // INITIALIZE NEW USER
  // ========================================
  
  static async initializeNewUser(userId: string, userData: {
    email: string;
    displayName: string;
    photoURL?: string;
    provider: 'google' | 'microsoft' | 'email' | 'apple';
  }) {
    // Create user profile
    const user = await this.createUser(userId, {
      email: userData.email,
      display_name: userData.displayName,
      avatar_url: userData.photoURL,
      provider: userData.provider,
    });

    // Create default workspace
    const workspace = await this.createWorkspace(userId, {
      name: 'My Workspace',
      description: 'Your default workspace',
      type: 'personal',
    });

    return { user, workspace };
  }
}

export default DatabaseService;
