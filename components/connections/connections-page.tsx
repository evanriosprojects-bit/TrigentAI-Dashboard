'use client';

import { useState, useEffect } from 'react';
import { Card, CardBody, CardHeader, Button, Switch, Badge, Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, useDisclosure, Input, Tabs, Tab, Chip } from '@heroui/react';
import { Link as LinkIcon, CheckCircle, AlertCircle, Settings, Plus, RefreshCw, Mail, Globe, ShoppingCart, Zap, Database, MessageCircle, Calendar, BarChart3, Users, Cloud } from 'lucide-react';

const availableConnections = [
  // Email & Communication
  {
    id: 'gmail',
    name: 'Gmail',
    description: 'Connect Gmail for email automation and analytics',
    icon: Mail,
    color: '#EA4335',
    category: 'Email',
    status: 'disconnected',
    setupInstructions: [
      'Go to Google Cloud Console',
      'Enable Gmail API',
      'Create OAuth 2.0 credentials',
      'Add your domain to authorized origins'
    ],
    requiredFields: [
      { key: 'client_id', label: 'Client ID', type: 'text' },
      { key: 'client_secret', label: 'Client Secret', type: 'password' }
    ]
  },
  {
    id: 'outlook',
    name: 'Outlook',
    description: 'Microsoft Outlook email integration',
    icon: Mail,
    color: '#0078D4',
    category: 'Email',
    status: 'disconnected',
    setupInstructions: [
      'Register app in Azure AD',
      'Configure API permissions',
      'Get application credentials',
      'Set up redirect URIs'
    ],
    requiredFields: [
      { key: 'client_id', label: 'Application ID', type: 'text' },
      { key: 'client_secret', label: 'Client Secret', type: 'password' }
    ]
  },
  // Productivity
  {
    id: 'notion',
    name: 'Notion',
    description: 'Sync with Notion for documentation and project management',
    icon: Database,
    color: '#000000',
    category: 'Productivity',
    status: 'disconnected',
    setupInstructions: [
      'Go to Notion Developers',
      'Create a new integration',
      'Get your integration token',
      'Share your Notion pages with the integration'
    ],
    requiredFields: [
      { key: 'api_key', label: 'Integration Token', type: 'password' }
    ]
  },
  {
    id: 'trello',
    name: 'Trello',
    description: 'Integrate with Trello for task and project management',
    icon: BarChart3,
    color: '#0079BF',
    category: 'Productivity',
    status: 'disconnected',
    setupInstructions: [
      'Visit Trello Developer Portal',
      'Get your API Key',
      'Generate a Token',
      'Note your board IDs for integration'
    ],
    requiredFields: [
      { key: 'api_key', label: 'API Key', type: 'text' },
      { key: 'token', label: 'Token', type: 'password' }
    ]
  },
  {
    id: 'slack',
    name: 'Slack',
    description: 'Send notifications and updates to Slack channels',
    icon: MessageCircle,
    color: '#4A154B',
    category: 'Communication',
    status: 'disconnected',
    setupInstructions: [
      'Create a Slack App',
      'Add OAuth permissions',
      'Install app to workspace',
      'Get OAuth access token'
    ],
    requiredFields: [
      { key: 'webhook_url', label: 'Webhook URL', type: 'text' }
    ]
  },
  {
    id: 'teams',
    name: 'Microsoft Teams',
    description: 'Collaborate and send notifications via Teams',
    icon: Users,
    color: '#6264A7',
    category: 'Communication',
    status: 'disconnected',
    setupInstructions: [
      'Register app in Azure AD',
      'Configure Teams permissions',
      'Create webhook connector',
      'Get webhook URL'
    ],
    requiredFields: [
      { key: 'webhook_url', label: 'Webhook URL', type: 'text' }
    ]
  },
  // CRM & Sales
  {
    id: 'salesforce',
    name: 'Salesforce',
    description: 'Connect to Salesforce CRM for customer data sync',
    icon: Database,
    color: '#00A1E0',
    category: 'CRM',
    status: 'disconnected',
    setupInstructions: [
      'Create Connected App in Salesforce',
      'Enable OAuth settings',
      'Get Consumer Key and Secret',
      'Set up appropriate permissions'
    ],
    requiredFields: [
      { key: 'consumer_key', label: 'Consumer Key', type: 'text' },
      { key: 'consumer_secret', label: 'Consumer Secret', type: 'password' },
      { key: 'username', label: 'Username', type: 'text' },
      { key: 'password', label: 'Password + Security Token', type: 'password' }
    ]
  },
  {
    id: 'hubspot',
    name: 'HubSpot',
    description: 'Connect HubSpot for marketing automation and CRM',
    icon: BarChart3,
    color: '#FF7A59',
    category: 'CRM',
    status: 'disconnected',
    setupInstructions: [
      'Go to HubSpot Developer Portal',
      'Create a private app',
      'Configure scopes and permissions',
      'Generate access token'
    ],
    requiredFields: [
      { key: 'access_token', label: 'Private App Access Token', type: 'password' }
    ]
  },
  // E-commerce
  {
    id: 'shopify',
    name: 'Shopify',
    description: 'Integrate with Shopify for e-commerce analytics',
    icon: ShoppingCart,
    color: '#96BF48',
    category: 'E-commerce',
    status: 'disconnected',
    setupInstructions: [
      'Go to Shopify Partners',
      'Create a new app',
      'Get API credentials',
      'Install app on your store'
    ],
    requiredFields: [
      { key: 'store_url', label: 'Store URL', type: 'text' },
      { key: 'access_token', label: 'Access Token', type: 'password' }
    ]
  },
  {
    id: 'woocommerce',
    name: 'WooCommerce',
    description: 'WordPress e-commerce platform integration',
    icon: ShoppingCart,
    color: '#96588A',
    category: 'E-commerce',
    status: 'disconnected',
    setupInstructions: [
      'Go to WooCommerce Settings',
      'Navigate to Advanced > REST API',
      'Add new API key',
      'Copy consumer key and secret'
    ],
    requiredFields: [
      { key: 'site_url', label: 'Site URL', type: 'text' },
      { key: 'consumer_key', label: 'Consumer Key', type: 'text' },
      { key: 'consumer_secret', label: 'Consumer Secret', type: 'password' }
    ]
  },
  // Payments
  {
    id: 'stripe',
    name: 'Stripe',
    description: 'Connect Stripe for payment and revenue analytics',
    icon: BarChart3,
    color: '#635BFF',
    category: 'Payments',
    status: 'disconnected',
    setupInstructions: [
      'Log in to Stripe Dashboard',
      'Go to Developers > API Keys',
      'Copy your publishable and secret keys',
      'Enable webhooks if needed'
    ],
    requiredFields: [
      { key: 'publishable_key', label: 'Publishable Key', type: 'text' },
      { key: 'secret_key', label: 'Secret Key', type: 'password' }
    ]
  },
  // Automation
  {
    id: 'zapier',
    name: 'Zapier',
    description: 'Connect with Zapier for advanced automation workflows',
    icon: Zap,
    color: '#FF4A00',
    category: 'Automation',
    status: 'disconnected',
    setupInstructions: [
      'Create a Zapier webhook',
      'Get the webhook URL',
      'Configure trigger conditions',
      'Test the connection'
    ],
    requiredFields: [
      { key: 'webhook_url', label: 'Webhook URL', type: 'text' }
    ]
  },
  // Cloud Storage
  {
    id: 'googledrive',
    name: 'Google Drive',
    description: 'Store and sync files with Google Drive',
    icon: Cloud,
    color: '#4285F4',
    category: 'Storage',
    status: 'disconnected',
    setupInstructions: [
      'Enable Google Drive API',
      'Create OAuth 2.0 credentials',
      'Configure consent screen',
      'Get client credentials'
    ],
    requiredFields: [
      { key: 'client_id', label: 'Client ID', type: 'text' },
      { key: 'client_secret', label: 'Client Secret', type: 'password' }
    ]
  },
  {
    id: 'dropbox',
    name: 'Dropbox',
    description: 'File storage and sharing with Dropbox',
    icon: Cloud,
    color: '#0061FF',
    category: 'Storage',
    status: 'disconnected',
    setupInstructions: [
      'Create Dropbox app',
      'Choose app permissions',
      'Generate access token',
      'Configure OAuth settings'
    ],
    requiredFields: [
      { key: 'access_token', label: 'Access Token', type: 'password' }
    ]
  },
  // Database
  {
    id: 'airtable',
    name: 'Airtable',
    description: 'Sync data with Airtable for flexible database management',
    icon: Database,
    color: '#18BFFF',
    category: 'Database',
    status: 'disconnected',
    setupInstructions: [
      'Go to Airtable account settings',
      'Generate API key',
      'Find your base ID',
      'Set up appropriate permissions'
    ],
    requiredFields: [
      { key: 'api_key', label: 'API Key', type: 'password' },
      { key: 'base_id', label: 'Base ID', type: 'text' }
    ]
  },
  // Social Media
  {
    id: 'instagram',
    name: 'Instagram',
    description: 'Post and analyze Instagram content',
    icon: Globe,
    color: '#E4405F',
    category: 'Social Media',
    status: 'disconnected',
    setupInstructions: [
      'Create Facebook Developer app',
      'Add Instagram Basic Display',
      'Generate access token',
      'Connect Instagram account'
    ],
    requiredFields: [
      { key: 'access_token', label: 'Access Token', type: 'password' }
    ]
  },
  {
    id: 'linkedin',
    name: 'LinkedIn',
    description: 'Professional networking and content sharing',
    icon: Users,
    color: '#0077B5',
    category: 'Social Media',
    status: 'disconnected',
    setupInstructions: [
      'Create LinkedIn App',
      'Request API access',
      'Configure OAuth 2.0',
      'Get access credentials'
    ],
    requiredFields: [
      { key: 'client_id', label: 'Client ID', type: 'text' },
      { key: 'client_secret', label: 'Client Secret', type: 'password' }
    ]
  },
  // Calendar
  {
    id: 'googlecalendar',
    name: 'Google Calendar',
    description: 'Sync events and manage schedules',
    icon: Calendar,
    color: '#4285F4',
    category: 'Calendar',
    status: 'disconnected',
    setupInstructions: [
      'Enable Google Calendar API',
      'Create OAuth credentials',
      'Configure scopes',
      'Get client credentials'
    ],
    requiredFields: [
      { key: 'client_id', label: 'Client ID', type: 'text' },
      { key: 'client_secret', label: 'Client Secret', type: 'password' }
    ]
  }
];

export function ConnectionsPage() {
  const [connections, setConnections] = useState(availableConnections);
  const [selectedConnection, setSelectedConnection] = useState<any>(null);
  const [connectionData, setConnectionData] = useState<any>({});
  const [isConnecting, setIsConnecting] = useState(false);
  const { isOpen, onOpen, onOpenChange } = useDisclosure();

  const categories = [...new Set(connections.map(conn => conn.category))];

  const handleConnect = (connection: any) => {
    setSelectedConnection(connection);
    setConnectionData({});
    onOpen();
  };

  const handleSaveConnection = async () => {
    if (!selectedConnection) return;
    
    setIsConnecting(true);
    
    // Simulate connection process
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Update connection status
    setConnections(prev => prev.map(conn => 
      conn.id === selectedConnection.id 
        ? { ...conn, status: 'connected', credentials: connectionData }
        : conn
    ));
    
    setIsConnecting(false);
    onOpenChange();
  };

  const handleDisconnect = (connectionId: string) => {
    if (confirm('Are you sure you want to disconnect this integration?')) {
      setConnections(prev => prev.map(conn => 
        conn.id === connectionId 
          ? { ...conn, status: 'disconnected', credentials: undefined }
          : conn
      ));
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'connected': return 'success';
      case 'error': return 'danger';
      default: return 'default';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'connected': return CheckCircle;
      case 'error': return AlertCircle;
      default: return LinkIcon;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Connections</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Connect TrigentAI with your favorite business tools and services
          </p>
        </div>
        <Button
          color="primary"
          startContent={<RefreshCw className="w-4 h-4" />}
          onClick={() => {
            // Refresh connections status
            console.log('Refreshing connections...');
          }}
        >
          Refresh Status
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="p-4">
          <CardBody className="p-0 text-center">
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {connections.filter(c => c.status === 'connected').length}
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">Connected</p>
          </CardBody>
        </Card>
        <Card className="p-4">
          <CardBody className="p-0 text-center">
            <div className="text-2xl font-bold text-gray-600 dark:text-gray-400">
              {connections.filter(c => c.status === 'disconnected').length}
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">Available</p>
          </CardBody>
        </Card>
        <Card className="p-4">
          <CardBody className="p-0 text-center">
            <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">
              {categories.length}
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">Categories</p>
          </CardBody>
        </Card>
        <Card className="p-4">
          <CardBody className="p-0 text-center">
            <div className="text-2xl font-bold text-purple-600 dark:text-purple-400">
              {connections.length}
            </div>
            <p className="text-sm text-gray-600 dark:text-gray-400">Total</p>
          </CardBody>
        </Card>
      </div>

      {/* Connections by Category */}
      {categories.map(category => (
        <div key={category} className="space-y-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
            {category}
          </h2>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {connections
              .filter(conn => conn.category === category)
              .map((connection) => {
                const StatusIcon = getStatusIcon(connection.status);
                const PlatformIcon = connection.icon;
                return (
                  <Card 
                    key={connection.id} 
                    className="group hover:shadow-xl transition-all duration-300 border border-gray-200 dark:border-gray-700"
                  >
                    <CardHeader className="flex gap-3 pb-3">
                      <div 
                        className="w-12 h-12 rounded-xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110"
                        style={{ backgroundColor: `${connection.color}15` }}
                      >
                        <PlatformIcon 
                          className="w-6 h-6" 
                          style={{ color: connection.color }}
                        />
                      </div>
                      <div className="flex flex-col flex-1">
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                          {connection.name}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <Chip
                            size="sm"
                            variant="flat"
                            color={getStatusColor(connection.status)}
                            startContent={<StatusIcon className="w-3 h-3" />}
                          >
                            {connection.status.charAt(0).toUpperCase() + connection.status.slice(1)}
                          </Chip>
                        </div>
                      </div>
                    </CardHeader>
                    <CardBody className="pt-0">
                      <p className="text-gray-600 dark:text-gray-400 text-sm mb-4 line-clamp-2">
                        {connection.description}
                      </p>
                      
                      <div className="flex gap-2 mt-auto">
                        {connection.status === 'connected' ? (
                          <>
                            <Button
                              size="sm"
                              variant="flat"
                              startContent={<Settings className="w-4 h-4" />}
                              onClick={() => handleConnect(connection)}
                              className="flex-1"
                            >
                              Settings
                            </Button>
                            <Button
                              size="sm"
                              color="danger"
                              variant="flat"
                              onClick={() => handleDisconnect(connection.id)}
                            >
                              Disconnect
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            style={{ backgroundColor: connection.color, color: 'white' }}
                            startContent={<Plus className="w-4 h-4" />}
                            onClick={() => handleConnect(connection)}
                            className="w-full hover:opacity-90"
                          >
                            Connect
                          </Button>
                        )}
                      </div>
                    </CardBody>
                  </Card>
                );
              })}
          </div>
        </div>
      ))}

      {/* Connection Setup Modal */}
      <Modal isOpen={isOpen} onOpenChange={onOpenChange} size="2xl" scrollBehavior="inside">
        <ModalContent>
          {(onClose) => {
            const ModalIcon = selectedConnection?.icon;
            return (
              <>
                <ModalHeader className="flex flex-col gap-1">
                  <div className="flex items-center space-x-3">
                    <div 
                      className="w-12 h-12 rounded-xl flex items-center justify-center shadow-lg"
                      style={{ backgroundColor: `${selectedConnection?.color}15` }}
                    >
                      {ModalIcon && (
                        <ModalIcon 
                          className="w-6 h-6" 
                          style={{ color: selectedConnection?.color }}
                        />
                      )}
                    </div>
                    <div>
                      <h3>Connect {selectedConnection?.name}</h3>
                      <p className="text-sm text-gray-500 dark:text-gray-400 font-normal">
                        {selectedConnection?.description}
                      </p>
                    </div>
                  </div>
                </ModalHeader>
              <ModalBody>
                <div className="space-y-6">
                  {/* Setup Instructions */}
                  <div>
                    <h4 className="font-medium text-gray-900 dark:text-white mb-3">
                      Setup Instructions
                    </h4>
                    <ol className="space-y-2">
                      {selectedConnection?.setupInstructions.map((step: string, index: number) => (
                        <li key={index} className="flex items-start space-x-3">
                          <div className="w-6 h-6 bg-blue-100 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-full flex items-center justify-center text-sm font-medium flex-shrink-0 mt-0.5">
                            {index + 1}
                          </div>
                          <span className="text-sm text-gray-600 dark:text-gray-400">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {/* Configuration Fields */}
                  <div>
                    <h4 className="font-medium text-gray-900 dark:text-white mb-3">
                      Configuration
                    </h4>
                    <div className="space-y-4">
                      {selectedConnection?.requiredFields.map((field: any) => (
                        <Input
                          key={field.key}
                          type={field.type}
                          label={field.label}
                          placeholder={`Enter your ${field.label.toLowerCase()}`}
                          value={connectionData[field.key] || ''}
                          onChange={(e) => setConnectionData({
                            ...connectionData,
                            [field.key]: e.target.value
                          })}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </ModalBody>
              <ModalFooter>
                <Button color="danger" variant="light" onPress={onClose}>
                  Cancel
                </Button>
                <Button
                  color="primary"
                  onPress={handleSaveConnection}
                  isLoading={isConnecting}
                  disabled={
                    isConnecting || 
                    !selectedConnection?.requiredFields.every((field: any) => 
                      connectionData[field.key]?.trim()
                    )
                  }
                >
                  {isConnecting ? 'Connecting...' : 'Connect'}
                </Button>
              </ModalFooter>
            </>
            );
          }}
        </ModalContent>
      </Modal>
    </div>
  );
}
