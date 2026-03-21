import { createClient } from '@supabase/supabase-js';
import { createBrowserClient } from '@supabase/ssr';

// Database types for Supabase
export interface Database {
  public: {
    Tables: {
      users: {
        Row: UserRow;
        Insert: Omit<UserRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<UserRow, 'id'>>;
      };
      workspaces: {
        Row: WorkspaceRow;
        Insert: Omit<WorkspaceRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<WorkspaceRow, 'id'>>;
      };
      automations: {
        Row: AutomationRow;
        Insert: Omit<AutomationRow, 'id' | 'created_at' | 'updated_at'>;
        Update: Partial<Omit<AutomationRow, 'id'>>;
      };
      reports: {
        Row: ReportRow;
        Insert: Omit<ReportRow, 'id' | 'created_at'>;
        Update: Partial<Omit<ReportRow, 'id'>>;
      };
    };
  };
}

export interface UserRow {
  id: string;
  email: string;
  display_name: string;
  avatar_url?: string;
  provider: 'google' | 'microsoft' | 'email' | 'apple';
  full_name?: string;
  role?: string;
  subscription: {
    plan: 'trial' | 'free' | 'pro' | 'business' | 'enterprise';
    status: 'active' | 'cancelled' | 'expired';
    start_date: string;
    end_date: string;
    trial_ends_at?: string;
  };
  preferences: {
    theme: 'light' | 'dark' | 'system';
    default_workspace?: string;
    notifications: boolean;
  };
  onboarding_completed: boolean;
  created_at: string;
  updated_at: string;
  last_login_at: string;
}

export interface WorkspaceRow {
  id: string;
  name: string;
  description?: string;
  owner_id: string;
  type: 'personal' | 'startup' | 'agency' | 'enterprise';
  business_name?: string;
  business_url?: string;
  industry?: string;
  icon?: string;
  color?: string;
  ai_instructions?: string;
  location: {
    country?: string;
    country_code?: string;
    state?: string;
    city?: string;
    market: 'local' | 'national' | 'global';
    latitude?: number;
    longitude?: number;
    auto_detected?: boolean;
  };
  goals: string[];
  stage: 'idea' | 'early' | 'scaling' | 'established';
  settings: {
    visibility: 'private' | 'team' | 'public';
    default_agent_mode?: 'BI' | 'AI' | 'GX';
  };
  created_at: string;
  updated_at: string;
}

export interface AutomationRow {
  id: string;
  user_id: string;
  workspace_id?: string;
  name: string;
  description?: string;
  type: 'social_media' | 'email' | 'report' | 'data_sync' | 'custom';
  status: 'active' | 'paused' | 'completed' | 'failed';
  stats: {
    total_runs: number;
    successful_runs: number;
    failed_runs: number;
    last_run?: string;
    next_run?: string;
  };
  created_at: string;
  updated_at: string;
}

export interface ReportRow {
  id: string;
  user_id: string;
  workspace_id?: string;
  name: string;
  type: 'sales' | 'revenue' | 'performance' | 'custom';
  date_range: {
    start: string;
    end: string;
  };
  data: {
    metrics: Record<string, number>;
    insights: string[];
  };
  status: 'generating' | 'completed' | 'failed';
  created_at: string;
}

// Supabase URL and Anon Key from environment variables
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseCustomDomain = process.env.NEXT_PUBLIC_SUPABASE_CUSTOM_DOMAIN;

// Create a Supabase client for browser usage (use standard URL for auth, custom domain for API)
export function createSupabaseBrowserClient() {
  return createBrowserClient<Database>(
    // Always use standard Supabase URL for OAuth to work properly
    supabaseUrl,
    supabaseAnonKey
  );
}

// Create singleton client for general usage
let supabaseClient: ReturnType<typeof createClient<Database>> | null = null;

export function getSupabaseClient() {
  if (!supabaseClient) {
    supabaseClient = createClient<Database>(
      // Always use standard Supabase URL for OAuth to work properly
      supabaseUrl,
      supabaseAnonKey,
      {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
        },
      }
    );
  }
  return supabaseClient;
}

// Export the default client
export const supabase = getSupabaseClient();

// Helper function to get the correct redirect URL for OAuth
function getRedirectUrl(): string {
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/auth/callback`;
  }
  // Server-side fallback — use the app URL, not the Supabase URL
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://trigentai.com';
  return `${appUrl}/auth/callback`;
}

// Auth helper functions
export const authHelpers = {
  async signInWithGoogle() {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: getRedirectUrl(),
        queryParams: {
          access_type: 'offline',
          prompt: 'consent',
        },
      },
    });
    return { data, error };
  },

  async signInWithMicrosoft() {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'azure',
      options: {
        redirectTo: getRedirectUrl(),
        scopes: 'email',
      },
    });
    return { data, error };
  },

  async signInWithApple() {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'apple',
      options: {
        redirectTo: getRedirectUrl(),
      },
    });
    return { data, error };
  },

  // Sign in with email (Magic Link / OTP)
  async signInWithEmail(email: string) {
    const { data, error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    return { data, error };
  },

  // Sign in with phone (OTP)
  async signInWithPhone(phone: string) {
    const { data, error } = await supabase.auth.signInWithOtp({
      phone,
    });
    return { data, error };
  },

  // Verify phone OTP
  async verifyPhoneOtp(phone: string, token: string) {
    const { data, error } = await supabase.auth.verifyOtp({
      phone,
      token,
      type: 'sms',
    });
    return { data, error };
  },

  // Sign in with email and password
  async signInWithPassword(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { data, error };
  },

  // Sign up with email and password
  async signUpWithPassword(email: string, password: string, metadata?: {
    full_name?: string;
    display_name?: string;
  }) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: metadata,
      },
    });
    return { data, error };
  },

  // Request password reset
  async resetPassword(email: string) {
    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
    return { data, error };
  },

  // Sign out
  async signOut() {
    const { error } = await supabase.auth.signOut();
    return { error };
  },

  // Get current session
  async getSession() {
    const { data, error } = await supabase.auth.getSession();
    return { session: data.session, error };
  },

  // Get current user
  async getUser() {
    const { data, error } = await supabase.auth.getUser();
    return { user: data.user, error };
  },
};

export default supabase;
