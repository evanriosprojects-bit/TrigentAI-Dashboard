'use client';

import { useEffect, useState, useCallback } from 'react';
import { Session, User as SupabaseUser } from '@supabase/supabase-js';
import { supabase, authHelpers } from '@/lib/supabase';
import { useAuthStore } from '@/lib/store';
import DatabaseService from '@/lib/database';

export interface AuthState {
  user: SupabaseUser | null;
  session: Session | null;
  loading: boolean;
  error: Error | null;
}

export function useSupabaseAuth() {
  const [authState, setAuthState] = useState<AuthState>({
    user: null,
    session: null,
    loading: true,
    error: null,
  });
  
  const { setUser, logout: storeLogout } = useAuthStore();

  // Initialize auth state
  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        const { session, error } = await authHelpers.getSession();
        
        if (error) throw error;
        
        if (mounted) {
          if (session?.user) {
            setAuthState({
              user: session.user,
              session,
              loading: false,
              error: null,
            });
            
            // Sync with Zustand store
            setUser({
              id: session.user.id,
              email: session.user.email!,
              name: session.user.user_metadata?.full_name || 
                    session.user.user_metadata?.name ||
                    session.user.email?.split('@')[0] || 'User',
              avatar: session.user.user_metadata?.avatar_url,
              provider: (session.user.app_metadata?.provider as any) || 'email',
              created_at: session.user.created_at,
            });
          } else {
            setAuthState({
              user: null,
              session: null,
              loading: false,
              error: null,
            });
          }
        }
      } catch (error) {
        if (mounted) {
          setAuthState({
            user: null,
            session: null,
            loading: false,
            error: error as Error,
          });
        }
      }
    };

    initializeAuth();

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!mounted) return;

        console.log('🔐 Auth state changed:', event);

        if (session?.user) {
          setAuthState({
            user: session.user,
            session,
            loading: false,
            error: null,
          });

          // Sync with Zustand store
          setUser({
            id: session.user.id,
            email: session.user.email!,
            name: session.user.user_metadata?.full_name || 
                  session.user.user_metadata?.name ||
                  session.user.email?.split('@')[0] || 'User',
            avatar: session.user.user_metadata?.avatar_url,
            provider: (session.user.app_metadata?.provider as any) || 'email',
            created_at: session.user.created_at,
          });

          // Handle specific events
          if (event === 'SIGNED_IN') {
            // User just signed in - check if new user
            await handleNewUser(session.user);
          }
        } else {
          setAuthState({
            user: null,
            session: null,
            loading: false,
            error: null,
          });
          storeLogout();
        }
      }
    );

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [setUser, storeLogout]);

  // Handle new user creation in database
  const handleNewUser = async (user: SupabaseUser) => {
    try {
      console.log('🔐 handleNewUser called for:', user.email);
      
      // Use upsertUser to ensure user profile exists (handles both create and update)
      const profile = await DatabaseService.upsertUser(user.id, {
        email: user.email!,
        display_name: user.user_metadata?.name || user.user_metadata?.full_name || user.email?.split('@')[0],
        avatar_url: user.user_metadata?.avatar_url,
        full_name: user.user_metadata?.full_name || user.user_metadata?.name,
        provider: (user.app_metadata?.provider as any) || 'email',
      });

      if (profile) {
        console.log('✅ User profile synced to Supabase:', profile.id);
        
        // Update last login time
        await DatabaseService.updateLastLogin(user.id);
      } else {
        console.warn('⚠️ Could not sync user profile to Supabase - check database tables');
      }
    } catch (error) {
      // Non-fatal error - just log it
      console.warn('❌ Error in handleNewUser:', error);
    }
  };

  // Sign in methods
  const signInWithGoogle = useCallback(async () => {
    const { data, error } = await authHelpers.signInWithGoogle();
    if (error) throw error;
    return data;
  }, []);

  const signInWithMicrosoft = useCallback(async () => {
    const { data, error } = await authHelpers.signInWithMicrosoft();
    if (error) throw error;
    return data;
  }, []);

  const signInWithApple = useCallback(async () => {
    const { data, error } = await authHelpers.signInWithApple();
    if (error) throw error;
    return data;
  }, []);

  const signInWithEmail = useCallback(async (email: string) => {
    const { data, error } = await authHelpers.signInWithEmail(email);
    if (error) throw error;
    return data;
  }, []);

  const signInWithPhone = useCallback(async (phone: string) => {
    const { data, error } = await authHelpers.signInWithPhone(phone);
    if (error) throw error;
    return data;
  }, []);

  const verifyPhoneOtp = useCallback(async (phone: string, token: string) => {
    const { data, error } = await authHelpers.verifyPhoneOtp(phone, token);
    if (error) throw error;
    return data;
  }, []);

  const signInWithPassword = useCallback(async (email: string, password: string) => {
    const { data, error } = await authHelpers.signInWithPassword(email, password);
    if (error) throw error;
    return data;
  }, []);

  const signUpWithPassword = useCallback(async (
    email: string, 
    password: string,
    metadata?: { full_name?: string; display_name?: string }
  ) => {
    const { data, error } = await authHelpers.signUpWithPassword(email, password, metadata);
    if (error) throw error;
    return data;
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const { data, error } = await authHelpers.resetPassword(email);
    if (error) throw error;
    return data;
  }, []);

  const signOut = useCallback(async () => {
    try {
      const { error } = await authHelpers.signOut();
      if (error) {
        console.error('Sign out error:', error);
        throw error;
      }
      // Clear local state
      storeLogout();
      // Clear auth state
      setAuthState({
        user: null,
        session: null,
        loading: false,
        error: null,
      });
      // Force redirect to home
      window.location.href = '/';
    } catch (error) {
      console.error('Sign out failed:', error);
      // Still try to clear state on error
      storeLogout();
      setAuthState({
        user: null,
        session: null,
        loading: false,
        error: null,
      });
      window.location.href = '/';
    }
  }, [storeLogout]);

  return {
    ...authState,
    signInWithGoogle,
    signInWithMicrosoft,
    signInWithApple,
    signInWithEmail,
    signInWithPhone,
    verifyPhoneOtp,
    signInWithPassword,
    signUpWithPassword,
    resetPassword,
    signOut,
    isAuthenticated: !!authState.session,
  };
}
