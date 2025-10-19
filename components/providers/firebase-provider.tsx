'use client';

import { useEffect, useState } from 'react';
import { auth, analytics } from '@/lib/firebase';

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [isInitialized, setIsInitialized] = useState(true); // Start as true to match server render

  useEffect(() => {
    // Firebase is automatically initialized when imported
    // This component ensures it happens early in the app lifecycle
    console.log('🔥 Firebase Provider: Checking initialization...');
    
    // Check if auth is available
    if (auth) {
      console.log('✅ Firebase Auth is ready');
    }
    
    // Check if analytics is available
    if (analytics) {
      console.log('✅ Firebase Analytics is ready');
    }
    
    setIsInitialized(true);
  }, []);

  // Always render children to avoid hydration mismatch
  // Firebase is initialized synchronously, so we don't need a loading state
  return <>{children}</>;
}
