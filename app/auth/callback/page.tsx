'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { motion } from 'framer-motion';
import { TrigentLogo } from '@/components/ui/trigent-logo';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Completing sign in...');

  useEffect(() => {
    const handleCallback = async () => {
      try {
        const url = new URL(window.location.href);
        const searchParams = url.searchParams;
        const hashParams = new URLSearchParams(url.hash.substring(1));
        
        const code = searchParams.get('code');
        
        // Get redirect destination
        let next = searchParams.get('next') ?? '/';
        if (!next.startsWith('/')) {
          next = '/';
        }

        // Check for error in URL (both query params and hash)
        const error = searchParams.get('error') || hashParams.get('error');
        const errorDescription = searchParams.get('error_description') || hashParams.get('error_description');
        
        // Only treat as error if there's actually an error message
        if (error && error.trim() !== '') {
          console.error('Auth error:', { error, errorDescription });
          setStatus('error');
          setMessage(decodeURIComponent(errorDescription || error || 'Authentication failed'));
          return;
        }

        if (code) {
          console.log('🔐 Exchanging code for session...');
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          
          if (exchangeError) {
            console.error('Code exchange error:', exchangeError);
            setStatus('error');
            setMessage(exchangeError.message);
            return;
          }

          console.log('✅ Session established successfully');
          setStatus('success');
          setMessage('Welcome to TrigentAI!');
          
          // Redirect after brief animation
          setTimeout(() => {
            router.push(next);
            router.refresh();
          }, 1500);
        } else {
          // Check if already logged in (might be hash-based OAuth)
          const { data: { session } } = await supabase.auth.getSession();
          
          if (session) {
            console.log('✅ Session already exists');
            setStatus('success');
            setMessage('Welcome to TrigentAI!');
            
            setTimeout(() => {
              router.push(next);
              router.refresh();
            }, 1500);
          } else {
            // Try one more time after a brief delay (OAuth might still be processing)
            await new Promise(resolve => setTimeout(resolve, 500));
            const { data: { session: retrySession } } = await supabase.auth.getSession();
            
            if (retrySession) {
              console.log('✅ Session found on retry');
              setStatus('success');
              setMessage('Welcome to TrigentAI!');
              
              setTimeout(() => {
                router.push(next);
                router.refresh();
              }, 1500);
            } else {
              console.error('No code and no session after retry');
              setStatus('error');
              setMessage('Authentication failed. Please try again.');
            }
          }
        }
      } catch (error) {
        console.error('Callback error:', error);
        setStatus('error');
        setMessage('Something went wrong. Please try again.');
      }
    };

    handleCallback();
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#060703]">
      <motion.div 
        className="text-center"
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5 }}
      >
        <motion.div 
          className="flex justify-center mb-8"
          animate={status === 'loading' ? { 
            scale: [1, 1.1, 1],
          } : {}}
          transition={{ 
            duration: 1.5, 
            repeat: status === 'loading' ? Infinity : 0,
            ease: 'easeInOut' 
          }}
        >
          <TrigentLogo size="xl" />
        </motion.div>

        {status === 'loading' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-4"
          >
            <div className="flex justify-center">
              <motion.div 
                className="w-12 h-1 bg-gradient-to-r from-[#9CF35B] to-[#7dc959] rounded-full"
                animate={{ scaleX: [0, 1, 0] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              />
            </div>
            <p className="text-gray-400 text-lg">{message}</p>
          </motion.div>
        )}

        {status === 'success' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 10 }}
              className="w-16 h-16 mx-auto bg-[#9CF35B] rounded-full flex items-center justify-center"
            >
              <svg className="w-8 h-8 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </motion.div>
            <p className="text-[#9CF35B] text-xl font-semibold">{message}</p>
            <p className="text-gray-500 text-sm">Redirecting to dashboard...</p>
          </motion.div>
        )}

        {status === 'error' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-16 h-16 mx-auto bg-red-500 rounded-full flex items-center justify-center"
            >
              <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </motion.div>
            <p className="text-red-400 text-lg">{message}</p>
            <button
              onClick={() => router.push('/')}
              className="mt-4 px-6 py-2 bg-[#9CF35B] text-black rounded-lg font-medium hover:bg-[#8ae34b] transition-colors"
            >
              Try Again
            </button>
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
