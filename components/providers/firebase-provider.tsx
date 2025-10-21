'use client';

import { useEffect, useState } from 'react';

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [isInitialized, setIsInitialized] = useState(true); // Start as true to match server render

  useEffect(() => {
    // Firebase is automatically initialized when imported on client-side
    // This component ensures it happens early in the app lifecycle
    if (typeof window !== 'undefined') {
      console.log('🔥 Firebase Provider: Client-side initialization...');
      
      // Dynamically import Firebase to ensure it only runs on client
      import('@/lib/firebase').then(({ auth, analytics }) => {
        if (auth) {
          console.log('✅ Firebase Auth is ready');
        }
        
        if (analytics) {
          console.log('✅ Firebase Analytics is ready');
        }
        
        setIsInitialized(true);
      }).catch((error) => {
        console.error('❌ Firebase initialization error:', error);
        setIsInitialized(true); // Still set to true to avoid blocking the app
      });
    }
  }, []);

  // Always render children to avoid hydration mismatch
  return <>{children}</>;
}
