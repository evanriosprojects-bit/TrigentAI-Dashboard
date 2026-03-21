'use client';

/**
 * Connector Dropdown Component
 * 
 * Shows available connectors with connection status in agent page headers.
 * Allows users to connect/disconnect services directly from agent pages.
 */

import { useState, useEffect, useCallback } from 'react';
import { 
  Button, 
  Dropdown, 
  DropdownTrigger, 
  DropdownMenu, 
  DropdownItem, 
  DropdownSection,
  Chip,
  Spinner
} from '@heroui/react';
import {
  Plug,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ExternalLink,
  RefreshCw
} from 'lucide-react';
import Image from 'next/image';
import { useAuthStore } from '@/lib/store';
import { getSupabaseClient } from '@/lib/supabase-client';

// Connector definitions
export interface Connector {
  id: string;
  name: string;
  icon: React.ReactNode;
  service: string;
  description: string;
  scopes: string[];
}

// Available Google Workspace connectors with brand logos
export const GOOGLE_CONNECTORS: Connector[] = [
  {
    id: 'google_gmail',
    name: 'Gmail',
    icon: <Image src="/svg/gmail.svg" alt="Gmail" width={18} height={18} className="w-[18px] h-[18px]" />,
    service: 'gmail',
    description: 'Access and analyze emails',
    scopes: [
      'https://www.googleapis.com/auth/gmail.readonly',
      'https://www.googleapis.com/auth/gmail.send',
    ],
  },
  {
    id: 'google_drive',
    name: 'Google Drive',
    icon: <Image src="/svg/gdrive.svg" alt="Google Drive" width={18} height={18} className="w-[18px] h-[18px]" />,
    service: 'drive',
    description: 'Access files and documents',
    scopes: [
      'https://www.googleapis.com/auth/drive.readonly',
      'https://www.googleapis.com/auth/drive.file',
    ],
  },
  {
    id: 'google_sheets',
    name: 'Google Sheets',
    icon: <Image src="/svg/gsheets.svg" alt="Google Sheets" width={18} height={18} className="w-[18px] h-[18px]" />,
    service: 'sheets',
    description: 'Access spreadsheet data',
    scopes: [
      'https://www.googleapis.com/auth/spreadsheets.readonly',
    ],
  },
  {
    id: 'google_docs',
    name: 'Google Docs',
    icon: <Image src="/svg/gdocs.svg" alt="Google Docs" width={18} height={18} className="w-[18px] h-[18px]" />,
    service: 'docs',
    description: 'Access document content',
    scopes: [
      'https://www.googleapis.com/auth/documents.readonly',
    ],
  },
  {
    id: 'google_calendar',
    name: 'Google Calendar',
    icon: <Image src="/svg/gcalender.svg" alt="Google Calendar" width={18} height={18} className="w-[18px] h-[18px]" />,
    service: 'calendar',
    description: 'Access calendar events',
    scopes: [
      'https://www.googleapis.com/auth/calendar.readonly',
      'https://www.googleapis.com/auth/calendar.events',
    ],
  },
];

interface ConnectionStatus {
  [key: string]: {
    connected: boolean;
    lastSync?: string;
    error?: string;
  };
}

interface ConnectorDropdownProps {
  agentType?: 'bi' | 'ai' | 'gx';
  onConnectionChange?: (connectedServices: string[]) => void;
}

export function ConnectorDropdown({ agentType = 'bi', onConnectionChange }: ConnectorDropdownProps) {
  const { user } = useAuthStore();
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isConnecting, setIsConnecting] = useState<string | null>(null);

  // Fetch connection status from Supabase (using authenticated client)
  const fetchConnectionStatus = useCallback(async () => {
    if (!user?.id) {
      setIsLoading(false);
      return;
    }

    try {
      const supabase = getSupabaseClient() as any;
      const { data, error } = await supabase
        .from('user_integrations')
        .select('integration_type, status, updated_at, token_expiry')
        .eq('user_id', user.id)
        .in('integration_type', GOOGLE_CONNECTORS.map(c => c.id));

      if (error) {
        console.error('Error fetching integrations:', error);
        setIsLoading(false);
        return;
      }

      const rows = (data || []) as Array<{ integration_type: string; status: string; updated_at: string; token_expiry?: string }>;
      const now = new Date();
      const status: ConnectionStatus = {};

      GOOGLE_CONNECTORS.forEach(connector => {
        const integration = rows.find(d => d.integration_type === connector.id);

        // Check if token has expired
        let isExpired = false;
        if (integration?.token_expiry) {
          const expiryDate = new Date(integration.token_expiry);
          isExpired = expiryDate <= now;
        }

        status[connector.id] = {
          connected: integration?.status === 'connected' && !isExpired,
          lastSync: integration?.updated_at,
          ...(isExpired ? { error: 'Token expired — reconnect to refresh' } : {}),
        };
      });

      setConnectionStatus(status);
      
      // Notify parent of connected services
      if (onConnectionChange) {
        const connected = Object.entries(status)
          .filter(([_, s]) => s.connected)
          .map(([id, _]) => id);
        onConnectionChange(connected);
      }
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [user?.id, onConnectionChange]);

  useEffect(() => {
    fetchConnectionStatus();

    // Refresh connector status periodically (every 30 seconds)
    const interval = setInterval(fetchConnectionStatus, 30000);
    return () => clearInterval(interval);
  }, [fetchConnectionStatus]);

  // Listen for OAuth callback completion (both storage events and focus)
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'oauth_completed') {
        fetchConnectionStatus();
        localStorage.removeItem('oauth_completed');
      }
    };

    // Also refresh when window regains focus (user returns from OAuth flow)
    const handleFocus = () => {
      fetchConnectionStatus();
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('focus', handleFocus);
    };
  }, [fetchConnectionStatus]);

  // Initiate OAuth connection
  const handleConnect = async (connector: Connector) => {
    if (!user?.id) {
      // Redirect to login
      window.location.href = '/';
      return;
    }

    setIsConnecting(connector.id);

    try {
      // Build OAuth URL
      const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
      
      // Validate client_id exists
      if (!clientId) {
        console.error('OAuth error: NEXT_PUBLIC_GOOGLE_CLIENT_ID is not configured');
        alert('Google OAuth is not configured. Please set NEXT_PUBLIC_GOOGLE_CLIENT_ID in your environment variables.');
        setIsConnecting(null);
        return;
      }
      
      const redirectUri = `${window.location.origin}/api/auth/google/callback`;
      
      // State includes user ID and return URL
      const state = btoa(JSON.stringify({
        userId: user.id,
        service: connector.service,
        returnUrl: window.location.pathname,
        integrationType: connector.id,
      }));

      const scopes = [
        'openid',
        'email',
        'profile',
        ...connector.scopes,
      ].join(' ');

      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: scopes,
        access_type: 'offline',
        prompt: 'consent',
        state,
      });

      // Redirect to Google OAuth
      window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    } catch (err) {
      console.error('OAuth error:', err);
      setIsConnecting(null);
    }
  };

  // Disconnect a service
  const handleDisconnect = async (connectorId: string) => {
    if (!user?.id) return;

    try {
      const supabase = getSupabaseClient() as any;
      const { error } = await supabase
        .from('user_integrations')
        .update({ status: 'disconnected', access_token: null, refresh_token: null })
        .eq('user_id', user.id)
        .eq('integration_type', connectorId);

      if (error) {
        console.error('Disconnect error:', error);
        return;
      }

      // Update local state
      setConnectionStatus(prev => ({
        ...prev,
        [connectorId]: { connected: false },
      }));

      // Notify parent
      if (onConnectionChange) {
        const connected = Object.entries(connectionStatus)
          .filter(([id, s]) => id !== connectorId && s.connected)
          .map(([id, _]) => id);
        onConnectionChange(connected);
      }
    } catch (err) {
      console.error('Error:', err);
    }
  };

  // Count connected services
  const connectedCount = Object.values(connectionStatus).filter(s => s.connected).length;
  const totalCount = GOOGLE_CONNECTORS.length;

  // Get status color
  const getStatusColor = () => {
    if (connectedCount === 0) return 'default';
    if (connectedCount === totalCount) return 'success';
    return 'warning';
  };

  return (
    <Dropdown>
      <DropdownTrigger>
        <Button
          variant="flat"
          size="sm"
          className="bg-gray-800 border border-gray-700 hover:bg-gray-700 gap-2"
          startContent={<Plug className="w-4 h-4" />}
          endContent={<ChevronDown className="w-3 h-3" />}
        >
          <span className="hidden sm:inline">Connectors</span>
          <Chip
            size="sm"
            variant="flat"
            color={getStatusColor()}
            className="h-5 min-w-5 px-1"
          >
            {connectedCount}/{totalCount}
          </Chip>
        </Button>
      </DropdownTrigger>
      
      <DropdownMenu 
        aria-label="Connectors" 
        className="w-72"
        closeOnSelect={false}
      >
        <DropdownSection title="Google Workspace" showDivider>
          {GOOGLE_CONNECTORS.map((connector) => {
            const status = connectionStatus[connector.id];
            const isConnected = status?.connected;
            const isCurrentlyConnecting = isConnecting === connector.id;

            return (
              <DropdownItem
                key={connector.id}
                className="py-2"
                startContent={
                  <div className={`p-1.5 rounded-lg ${isConnected ? 'bg-green-500/20' : 'bg-gray-700'}`}>
                    {connector.icon}
                  </div>
                }
                endContent={
                  isCurrentlyConnecting ? (
                    <Spinner size="sm" color="primary" />
                  ) : isConnected ? (
                    <Button
                      size="sm"
                      variant="light"
                      className="text-red-400 hover:text-red-300 min-w-0 px-2"
                      onPress={() => handleDisconnect(connector.id)}
                    >
                      <XCircle className="w-4 h-4" />
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="flat"
                      className="bg-blue-600 hover:bg-blue-500 text-white min-w-0 px-3"
                      onPress={() => handleConnect(connector)}
                    >
                      Connect
                    </Button>
                  )
                }
              >
                <div className="flex flex-col">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-white">{connector.name}</span>
                    {isConnected && (
                      <CheckCircle2 className="w-3 h-3 text-green-500" />
                    )}
                  </div>
                  <span className="text-xs text-gray-400">{connector.description}</span>
                </div>
              </DropdownItem>
            );
          })}
        </DropdownSection>

        <DropdownSection>
          <DropdownItem
            key="refresh"
            className="text-gray-400"
            startContent={<RefreshCw className="w-4 h-4" />}
            onPress={() => fetchConnectionStatus()}
          >
            Refresh Status
          </DropdownItem>
          <DropdownItem
            key="manage"
            className="text-gray-400"
            startContent={<ExternalLink className="w-4 h-4" />}
            onPress={() => window.location.href = '/connections'}
          >
            Manage All Connections
          </DropdownItem>
        </DropdownSection>
      </DropdownMenu>
    </Dropdown>
  );
}

// Hook to get connection status
export function useConnectorStatus() {
  const { user } = useAuthStore();
  const [connections, setConnections] = useState<ConnectionStatus>({});
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchStatus() {
      if (!user?.id) {
        setIsLoading(false);
        return;
      }

      try {
        const supabase = getSupabaseClient() as any;
        const { data, error } = await supabase
          .from('user_integrations')
          .select('integration_type, status')
          .eq('user_id', user.id);

        if (!error && data) {
          const rows = (data || []) as Array<{ integration_type: string; status: string }>;
          const status: ConnectionStatus = {};
          rows.forEach(d => {
            status[d.integration_type] = {
              connected: d.status === 'connected',
            };
          });
          setConnections(status);
        }
      } catch (err) {
        console.error('Error fetching status:', err);
      } finally {
        setIsLoading(false);
      }
    }

    fetchStatus();
  }, [user?.id]);

  const isConnected = (connectorId: string) => connections[connectorId]?.connected ?? false;
  const getConnectedServices = () => Object.entries(connections)
    .filter(([_, s]) => s.connected)
    .map(([id, _]) => id);

  return { connections, isLoading, isConnected, getConnectedServices };
}
