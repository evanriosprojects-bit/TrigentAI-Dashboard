'use client';

import { useState, useCallback, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button, Input, Spinner } from '@heroui/react';
import { ArrowRight, ArrowLeft, Link2, Search, Check, ExternalLink, Loader2 } from 'lucide-react';
import { useOnboardingStore } from '@/lib/onboarding-store';
import { supabase } from '@/lib/supabase';
import Image from 'next/image';

// Google OAuth scopes for different services
const GOOGLE_SCOPES = {
  gmail: 'https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/gmail.send',
  gdrive: 'https://www.googleapis.com/auth/drive.readonly',
  gcalendar: 'https://www.googleapis.com/auth/calendar.readonly',
  photos: 'https://www.googleapis.com/auth/photoslibrary.readonly',
};

// Integration item type
interface IntegrationItem {
  id: string;
  name: string;
  icon: string;
  description: string;
  oauthSupported: boolean;
  provider?: string;
  scopes?: string;
}

interface IntegrationCategory {
  label: string;
  items: IntegrationItem[];
}

// Integration categories with OAuth support info
const INTEGRATIONS: Record<string, IntegrationCategory> = {
  google: {
    label: 'Google Workspace',
    items: [
      { 
        id: 'gmail', 
        name: 'Gmail', 
        icon: '/svg/gmail.svg', 
        description: 'Read and send emails',
        oauthSupported: true,
        provider: 'google',
        scopes: GOOGLE_SCOPES.gmail,
      },
      { 
        id: 'gdrive', 
        name: 'Google Drive', 
        icon: '/svg/gdrive.svg', 
        description: 'Access files and folders',
        oauthSupported: true,
        provider: 'google',
        scopes: GOOGLE_SCOPES.gdrive,
      },
      { 
        id: 'gcalendar', 
        name: 'Calendar', 
        icon: '/svg/gcalender.svg', 
        description: 'View and manage events',
        oauthSupported: true,
        provider: 'google',
        scopes: GOOGLE_SCOPES.gcalendar,
      },
    ]
  },
  productivity: {
    label: 'Productivity',
    items: [
      { id: 'slack', name: 'Slack', icon: '/svg/slack.svg', description: 'Team communication', oauthSupported: false },
      { id: 'notion', name: 'Notion', icon: '/svg/notion.svg', description: 'Notes & docs', oauthSupported: false },
      { id: 'trello', name: 'Trello', icon: '/svg/trello.svg', description: 'Project boards', oauthSupported: false },
    ]
  },
  microsoft: {
    label: 'Microsoft',
    items: [
      { 
        id: 'outlook', 
        name: 'Outlook', 
        icon: '/svg/outlook.svg', 
        description: 'Email & calendar',
        oauthSupported: true,
        provider: 'azure',
      },
    ]
  },
  crm: {
    label: 'CRM & Sales',
    items: [
      { id: 'hubspot', name: 'HubSpot', icon: '/svg/HubSpot.svg', description: 'Marketing & CRM', oauthSupported: false },
    ]
  },
  ecommerce: {
    label: 'E-commerce',
    items: [
      { id: 'shopify', name: 'Shopify', icon: '/svg/Shopify.svg', description: 'Online store', oauthSupported: false },
      { id: 'stripe', name: 'Stripe', icon: '/svg/stripe.svg', description: 'Payments', oauthSupported: false },
    ]
  },
};

export function IntegrationsStep() {
  const { data, setIntegrations, nextStep, prevStep } = useOnboardingStore();
  const [search, setSearch] = useState('');
  const [connectedIntegrations, setConnectedIntegrations] = useState<string[]>(
    data.integrations?.selected || []
  );
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // Flatten all integrations for search  
  const filteredCategories = search
    ? Object.entries(INTEGRATIONS).reduce((acc, [key, cat]) => {
        const filtered = cat.items.filter(item =>
          item.name.toLowerCase().includes(search.toLowerCase()) ||
          item.description.toLowerCase().includes(search.toLowerCase())
        );
        if (filtered.length > 0) {
          acc[key] = { ...cat, items: filtered };
        }
        return acc;
      }, {} as Record<string, IntegrationCategory>)
    : INTEGRATIONS;

  // Handle OAuth connection for Google services
  const handleGoogleOAuth = useCallback(async (integration: IntegrationItem) => {
    setConnectingId(integration.id);
    setConnectionError(null);

    try {
      // Use Supabase OAuth for Google with additional scopes
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?integration=${integration.id}`,
          scopes: integration.scopes || 'email profile',
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        throw error;
      }

      // OAuth will redirect, mark as connecting
      // The callback will handle the actual connection
    } catch (error: any) {
      console.error('OAuth error:', error);
      setConnectionError(error.message || 'Failed to connect. Please try again.');
      setConnectingId(null);
    }
  }, []);

  // Handle Microsoft OAuth
  const handleMicrosoftOAuth = useCallback(async (integration: IntegrationItem) => {
    setConnectingId(integration.id);
    setConnectionError(null);

    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'azure',
        options: {
          redirectTo: `${window.location.origin}/auth/callback?integration=${integration.id}`,
          scopes: 'email offline_access Mail.Read Calendars.Read',
        },
      });

      if (error) {
        throw error;
      }
    } catch (error: any) {
      console.error('OAuth error:', error);
      setConnectionError(error.message || 'Failed to connect. Please try again.');
      setConnectingId(null);
    }
  }, []);

  // Handle connection based on provider
  const handleConnect = useCallback(async (integration: IntegrationItem) => {
    if (!integration.oauthSupported) {
      // For non-OAuth integrations, just toggle selection
      const newConnected = connectedIntegrations.includes(integration.id)
        ? connectedIntegrations.filter(i => i !== integration.id)
        : [...connectedIntegrations, integration.id];
      
      setConnectedIntegrations(newConnected);
      setIntegrations({ selected: newConnected });
      return;
    }

    // Handle OAuth-supported integrations
    switch (integration.provider) {
      case 'google':
        await handleGoogleOAuth(integration);
        break;
      case 'azure':
        await handleMicrosoftOAuth(integration);
        break;
      default:
        // Toggle for unsupported providers
        const updated = connectedIntegrations.includes(integration.id)
          ? connectedIntegrations.filter(i => i !== integration.id)
          : [...connectedIntegrations, integration.id];
        setConnectedIntegrations(updated);
        setIntegrations({ selected: updated });
    }
  }, [connectedIntegrations, handleGoogleOAuth, handleMicrosoftOAuth, setIntegrations]);

  // Check for OAuth callback result on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const integration = params.get('integration');
    
    if (integration && !connectedIntegrations.includes(integration)) {
      // Successfully connected via OAuth
      const newConnected = [...connectedIntegrations, integration];
      setConnectedIntegrations(newConnected);
      setIntegrations({ selected: newConnected });
      
      // Clean up URL
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [connectedIntegrations, setIntegrations]);

  const handleContinue = () => {
    setIntegrations({ selected: connectedIntegrations, skipped: connectedIntegrations.length === 0 });
    nextStep();
  };

  return (
    <>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-3xl mx-auto space-y-6 pb-24"
    >
      {/* Header */}
      <div className="text-center space-y-3">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#A855F7] to-[#9333EA] mb-4"
        >
          <Link2 className="w-8 h-8 text-white" />
        </motion.div>
        <h2 className="text-3xl font-bold text-white">Connect Your Tools</h2>
        <p className="text-gray-400">
          Integrate with your favorite apps to supercharge your workflow.
          <span className="text-gray-500 block text-sm mt-1">
            Click "Connect" to authorize access via secure OAuth.
          </span>
        </p>
      </div>

      {/* Error Message */}
      <AnimatePresence>
        {connectionError && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm"
          >
            {connectionError}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search */}
      <div className="relative">
        <Input
          placeholder="Search integrations..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          startContent={<Search className="w-4 h-4 text-gray-400" />}
          classNames={{
            input: 'bg-transparent text-white placeholder:text-gray-500',
            inputWrapper: 'bg-gray-900/50 border border-gray-800 hover:border-gray-700 focus-within:border-[#A855F7] transition-colors shadow-none'
          }}
          size="lg"
        />
      </div>

      {/* Connected count */}
      {connectedIntegrations.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-2 text-[#9CF35B] text-sm font-medium"
        >
          <Check className="w-4 h-4" />
          <span>{connectedIntegrations.length} integration{connectedIntegrations.length > 1 ? 's' : ''} connected</span>
        </motion.div>
      )}

      {/* Integrations Grid */}
      <div className="space-y-8 max-h-[50vh] overflow-y-auto custom-scrollbar pr-2">
        {Object.entries(filteredCategories).map(([key, category]) => (
          <div key={key} className="space-y-4">
            <h3 className="text-sm font-medium text-gray-400 uppercase tracking-wider flex items-center gap-2">
              {category.label}
              {key === 'google' && (
                <span className="px-2 py-0.5 bg-[#9CF35B]/10 text-[#9CF35B] text-xs rounded-full normal-case">
                  OAuth Ready
                </span>
              )}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {category.items.map((integration) => {
                const isConnected = connectedIntegrations.includes(integration.id);
                const isConnecting = connectingId === integration.id;
                
                return (
                  <motion.div
                    key={integration.id}
                    className={`relative p-5 rounded-2xl border transition-all ${
                      isConnected
                        ? 'bg-[#9CF35B]/5 border-[#9CF35B]/30'
                        : 'bg-gray-900/50 border-gray-800 hover:border-gray-700'
                    }`}
                    whileHover={{ scale: 1.01 }}
                  >
                    {/* Connected badge */}
                    <AnimatePresence>
                      {isConnected && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          exit={{ scale: 0 }}
                          className="absolute top-3 right-3 w-6 h-6 rounded-full bg-[#9CF35B] flex items-center justify-center"
                        >
                          <Check className="w-4 h-4 text-black" />
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Icon */}
                    <div className="w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center overflow-hidden mb-4">
                      <Image
                        src={integration.icon}
                        alt={integration.name}
                        width={32}
                        height={32}
                        className="object-contain"
                      />
                    </div>

                    {/* Info */}
                    <h4 className={`font-semibold mb-1 ${isConnected ? 'text-white' : 'text-gray-200'}`}>
                      {integration.name}
                    </h4>
                    <p className="text-sm text-gray-500 mb-4">
                      {integration.description}
                    </p>

                    {/* Connect Button */}
                    <Button
                      size="sm"
                      onPress={() => handleConnect(integration)}
                      isDisabled={isConnecting}
                      className={`w-full font-medium ${
                        isConnected
                          ? 'bg-[#9CF35B]/10 text-[#9CF35B] border border-[#9CF35B]/30'
                          : integration.oauthSupported
                          ? 'bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-black'
                          : 'bg-gray-800 text-gray-300 hover:bg-gray-700'
                      }`}
                      startContent={
                        isConnecting ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : isConnected ? (
                          <Check className="w-4 h-4" />
                        ) : integration.oauthSupported ? (
                          <ExternalLink className="w-4 h-4" />
                        ) : null
                      }
                    >
                      {isConnecting 
                        ? 'Connecting...' 
                        : isConnected 
                        ? 'Connected' 
                        : integration.oauthSupported 
                        ? 'Connect with OAuth' 
                        : 'Add to Queue'
                      }
                    </Button>

                    {/* OAuth badge */}
                    {integration.oauthSupported && !isConnected && (
                      <p className="text-xs text-gray-500 mt-2 text-center">
                        Secure OAuth 2.0
                      </p>
                    )}
                  </motion.div>
                );
              })}
            </div>
          </div>
        ))}
        
        {Object.keys(filteredCategories).length === 0 && (
          <div className="text-center py-8 text-gray-500">
            No integrations found matching "{search}"
          </div>
        )}
      </div>
    </motion.div>

    {/* Navigation - Fixed at bottom, offset for sidebar */}
    <div className="fixed bottom-6 left-[304px] right-6 flex items-center justify-between z-40">
      <Button
        variant="light"
        onPress={prevStep}
        startContent={<ArrowLeft className="w-4 h-4" />}
        className="text-gray-400 hover:text-white"
      >
        Back
      </Button>
      
      <div className="flex items-center gap-3">
        {connectedIntegrations.length === 0 && (
          <Button
            variant="light"
            onPress={handleContinue}
            className="text-gray-400 hover:text-white"
          >
            Skip for now
          </Button>
        )}
        
        <Button
          onPress={handleContinue}
          endContent={<ArrowRight className="w-4 h-4" />}
          className="font-semibold px-8 bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-black"
        >
          {connectedIntegrations.length > 0 ? 'Continue' : 'Next'}
        </Button>
      </div>
    </div>
    </>
  );
}
