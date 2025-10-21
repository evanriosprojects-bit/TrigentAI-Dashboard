'use client';

import { useState } from 'react';
import { Button, Card, CardBody, Divider, Switch } from '@heroui/react';
import { Chrome, User, Settings, Shield, Zap } from 'lucide-react';
import { useAuthStore } from '@/lib/store';
import { localDB } from '@/lib/local-db';
import { TrigentLogo } from '@/components/ui/trigent-logo';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  OAuthProvider,
  signInAnonymously 
} from 'firebase/auth';
import DatabaseService from '@/lib/database';

export function SignInForm() {
  const [isLoading, setIsLoading] = useState(false);
  const { setUser, mode, setMode } = useAuthStore();

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    try {
      if (mode === 'local') {
        // Guest login for local mode
        const guestUser = {
          id: 'guest-' + Date.now(),
          email: 'guest@trigentai.local',
          name: 'Guest User',
          provider: 'guest' as const,
          created_at: new Date().toISOString(),
        };
        await localDB.createUser(guestUser);
        setUser(guestUser);
      } else {
        // Dynamically import Firebase auth
        const { auth } = await import('@/lib/firebase');
        if (!auth) {
          throw new Error('Firebase auth not available');
        }

        // Firebase Google Auth
        const provider = new GoogleAuthProvider();
        provider.addScope('email');
        provider.addScope('profile');
        
        const result = await signInWithPopup(auth, provider);
        const firebaseUser = result.user;
        
        // Check if user exists in Firestore
        let dbUser = await DatabaseService.getUser(firebaseUser.uid);
        
        if (!dbUser) {
          // Create new user in Firestore
          const workspaceId = await DatabaseService.initializeNewUser(firebaseUser.uid, {
            email: firebaseUser.email!,
            displayName: firebaseUser.displayName || 'User',
            photoURL: firebaseUser.photoURL || undefined,
            provider: 'google',
          });
          
          console.log('New user created with workspace:', workspaceId);
          dbUser = await DatabaseService.getUser(firebaseUser.uid);
        } else {
          // Update last login
          await DatabaseService.updateLastLogin(firebaseUser.uid);
        }
        
        // Set user in auth store
        setUser({
          id: firebaseUser.uid,
          email: firebaseUser.email!,
          name: firebaseUser.displayName || 'User',
          provider: 'google',
          created_at: firebaseUser.metadata.creationTime || new Date().toISOString(),
        });
      }
    } catch (error: any) {
      console.error('Sign-in error:', error);
      alert(error.message || 'Failed to sign in with Google');
    } finally {
      setIsLoading(false);
    }
  };

  const handleMicrosoftSignIn = async () => {
    setIsLoading(true);
    try {
      if (mode === 'local') {
        // Microsoft login simulation for local mode
        const microsoftUser = {
          id: 'microsoft-' + Date.now(),
          email: 'user@outlook.com',
          name: 'Microsoft User',
          provider: 'microsoft' as const,
          created_at: new Date().toISOString(),
        };
        await localDB.createUser(microsoftUser);
        setUser(microsoftUser);
      } else {
        // Dynamically import Firebase auth
        const { auth } = await import('@/lib/firebase');
        if (!auth) {
          throw new Error('Firebase auth not available');
        }

        // Firebase Microsoft Auth
        const provider = new OAuthProvider('microsoft.com');
        provider.addScope('email');
        provider.addScope('profile');
        
        const result = await signInWithPopup(auth, provider);
        const firebaseUser = result.user;
        
        // Check if user exists in Firestore
        let dbUser = await DatabaseService.getUser(firebaseUser.uid);
        
        if (!dbUser) {
          // Create new user in Firestore
          const workspaceId = await DatabaseService.initializeNewUser(firebaseUser.uid, {
            email: firebaseUser.email!,
            displayName: firebaseUser.displayName || 'User',
            photoURL: firebaseUser.photoURL || undefined,
            provider: 'microsoft',
          });
          
          console.log('New user created with workspace:', workspaceId);
          dbUser = await DatabaseService.getUser(firebaseUser.uid);
        } else {
          // Update last login
          await DatabaseService.updateLastLogin(firebaseUser.uid);
        }
        
        // Set user in auth store
        setUser({
          id: firebaseUser.uid,
          email: firebaseUser.email!,
          name: firebaseUser.displayName || 'User',
          provider: 'microsoft',
          created_at: firebaseUser.metadata.creationTime || new Date().toISOString(),
        });
      }
    } catch (error: any) {
      console.error('Sign-in error:', error);
      alert(error.message || 'Failed to sign in with Microsoft');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    setIsLoading(true);
    try {
      if (mode === 'local') {
        const guestUser = {
          id: 'guest-' + Date.now(),
          email: 'guest@trigentai.local',
          name: 'Guest User',
          provider: 'guest' as const,
          created_at: new Date().toISOString(),
        };
        await localDB.createUser(guestUser);
        setUser(guestUser);
      } else {
        // Dynamically import Firebase auth
        const { auth } = await import('@/lib/firebase');
        if (!auth) {
          throw new Error('Firebase auth not available');
        }

        // Firebase Anonymous Auth
        const result = await signInAnonymously(auth);
        const firebaseUser = result.user;
        
        // Create guest user in Firestore
        let dbUser = await DatabaseService.getUser(firebaseUser.uid);
        
        if (!dbUser) {
          const workspaceId = await DatabaseService.initializeNewUser(firebaseUser.uid, {
            email: 'guest@trigentai.app',
            displayName: 'Guest User',
            provider: 'guest',
          });
          
          console.log('Guest user created with workspace:', workspaceId);
        }
        
        setUser({
          id: firebaseUser.uid,
          email: 'guest@trigentai.app',
          name: 'Guest User',
          provider: 'guest',
          created_at: firebaseUser.metadata.creationTime || new Date().toISOString(),
        });
      }
    } catch (error: any) {
      console.error('Guest login error:', error);
      alert(error.message || 'Failed to sign in as guest');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#060703] p-4">
      <div className="w-full max-w-md">
        {/* Logo and Branding */}
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <TrigentLogo size="xl" />
          </div>
          <h1 className="text-3xl font-bold bg-gradient-to-r from-[#9CF35B] to-[#7dc959] bg-clip-text text-transparent mb-2">
            TrigentAI
          </h1>
          <p className="text-gray-600 dark:text-gray-300">
            AI-Powered Business Intelligence Platform
          </p>
        </div>

        <Card className="p-6 shadow-2xl border border-gray-200 dark:border-gray-700/50 bg-white dark:bg-[#0a0b08] backdrop-blur-xl">
          <CardBody className="p-0">
            {/* Mode Toggle */}
            <div className="flex items-center justify-between mb-6 p-4 bg-gray-50 dark:bg-[#060703]/50 rounded-lg border border-gray-200 dark:border-gray-700/30">
              <div className="flex items-center space-x-2">
                <Settings className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                <span className="text-sm font-medium text-gray-900 dark:text-white">Mode</span>
              </div>
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-600 dark:text-gray-400">Local</span>
                <Switch
                  isSelected={mode === 'cloud'}
                  onValueChange={(checked) => setMode(checked ? 'cloud' : 'local')}
                  classNames={{
                    wrapper: "group-data-[selected=true]:bg-[#9CF35B]"
                  }}
                  size="sm"
                />
                <span className="text-sm text-gray-600 dark:text-gray-400">Cloud</span>
              </div>
            </div>

            <div className="space-y-4">
              {mode === 'local' ? (
                <>
                  <Button
                    className="w-full h-12 bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-black font-semibold hover:shadow-lg hover:shadow-[#9CF35B]/20 transition-all"
                    onClick={handleGuestLogin}
                    isLoading={isLoading}
                    startContent={<User className="w-5 h-5" />}
                  >
                    Continue as Guest
                  </Button>
                  
                  <Divider className="my-4 bg-gray-300 dark:bg-gray-700" />
                  
                  <div className="flex items-center justify-center space-x-2 text-xs text-gray-500 dark:text-gray-400">
                    <Shield className="w-4 h-4 text-[#9CF35B]" />
                    <span>Local mode - Data stored securely on your device</span>
                  </div>
                </>
              ) : (
                <>
                  <Button
                    className="w-full h-12 bg-white dark:bg-[#0a0b08] border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 font-medium hover:bg-gray-50 dark:hover:bg-[#060703] transition-colors"
                    onClick={handleGoogleSignIn}
                    isLoading={isLoading}
                    startContent={<Chrome className="w-5 h-5" />}
                  >
                    Continue with Google
                  </Button>

                  <Button
                    className="w-full h-12 bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-black font-semibold hover:shadow-lg hover:shadow-[#9CF35B]/20 transition-all"
                    onClick={handleMicrosoftSignIn}
                    isLoading={isLoading}
                    startContent={
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M11.4 24H0V12.6h11.4V24zM24 24H12.6V12.6H24V24zM11.4 11.4H0V0h11.4v11.4zM24 11.4H12.6V0H24v11.4z"/>
                      </svg>
                    }
                  >
                    Continue with Microsoft
                  </Button>
                  
                  <Divider className="my-4 bg-gray-300 dark:bg-gray-700" />
                  
                                    <div className="flex items-center justify-center space-x-2 text-xs text-gray-500 dark:text-gray-400">
                    <Zap className="w-4 h-4 text-[#9CF35B]" />
                    <span>Cloud mode - Sync across devices with enterprise security</span>
                  </div>
                </>
              )}
            </div>
          </CardBody>
        </Card>

        <p className="text-center text-xs text-gray-500 dark:text-gray-400 mt-6">
          By continuing, you agree to our Terms of Service and Privacy Policy
        </p>
      </div>
    </div>
  );
}
