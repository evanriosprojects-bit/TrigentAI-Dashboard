'use client';

import { useState, useEffect } from 'react';
import { Button, Input, Chip, Modal, ModalContent, ModalHeader, ModalBody, ModalFooter, useDisclosure } from '@heroui/react';
import { Search, Plus, Sparkles, CheckCircle2, ExternalLink } from 'lucide-react';
import Image from 'next/image';
import { googleOAuthService, GoogleService } from '@/lib/google-oauth';

// Integration data organized by category
const integrations = {
  Collaboration: [
    {
      id: 'slack',
      name: 'Slack',
      description: 'Includes features such as instant messaging, file sharing, and seamless integration.',
      icon: '/svg/slack.svg',
      isNew: false,
    },
    {
      id: 'notion',
      name: 'Notion',
      description: 'A collaboration tool that helps teams communicate and share files seamlessly.',
      icon: '/svg/notion.svg',
      isNew: true,
    },
    {
      id: 'trello',
      name: 'Trello',
      description: 'Organize your projects and tasks with boards, lists, and cards.',
      icon: '/svg/trello.svg',
      isNew: false,
    },
    {
      id: 'teams',
      name: 'Microsoft Teams',
      description: 'Collaborate and send notifications via Teams channels.',
      icon: '/svg/teams.svg',
      isNew: false,
    },
    {
      id: 'asana',
      name: 'Asana',
      description: 'Systematically organize and oversee projects, tasks, and team workflows using Asana.',
      icon: '/svg/asana.svg',
      isNew: true,
    },
    {
      id: 'confluence',
      name: 'Confluence',
      description: 'Investigate and produce content within your Confluence documents.',
      icon: '/svg/confluence.svg',
      isNew: false,
    },
  ],
  Development: [
    {
      id: 'jira',
      name: 'Jira',
      description: 'Efficiently organize and track projects, tasks, and team workflows with Jira.',
      icon: '/svg/jira.svg',
      isNew: true,
    },
    {
      id: 'zapier',
      name: 'Zapier',
      description: 'Zapier automates workflows by connecting your favorite apps seamlessly.',
      icon: '/svg/zapier.svg',
      isNew: false,
    },
    {
      id: 'airtable',
      name: 'Airtable',
      description: 'A flexible database tool for organizing and collaborating on data.',
      icon: '/svg/airtable.svg',
      isNew: false,
    },
  ],
  CRM: [
    {
      id: 'salesforce',
      name: 'Salesforce',
      description: 'Connect to Salesforce CRM for customer data sync and sales tracking.',
      icon: '/svg/salesforce.svg',
      isNew: false,
    },
    {
      id: 'hubspot',
      name: 'HubSpot',
      description: 'Connect HubSpot for marketing automation and CRM.',
      icon: '/svg/HubSpot.svg',
      isNew: true,
    },
  ],
  Emails: [
    {
      id: 'gmail',
      name: 'Gmail',
      description: 'Connect Gmail for email automation and analytics.',
      icon: '/svg/gmail.svg',
      isNew: false,
    },
    {
      id: 'outlook',
      name: 'Outlook',
      description: 'Microsoft Outlook email integration for business communication.',
      icon: '/svg/outlook.svg',
      isNew: false,
    },
    {
      id: 'onenote',
      name: 'MS OneNote',
      description: 'Explore and create content within your OneNote notes and documents.',
      icon: '/svg/onenote.svg',
      isNew: true,
    },
  ],
  Finance: [
    {
      id: 'stripe',
      name: 'Stripe',
      description: 'Connect Stripe for payment and revenue analytics.',
      icon: '/svg/stripe.svg',
      isNew: false,
    },
    {
      id: 'shopify',
      name: 'Shopify',
      description: 'Integrate with Shopify for e-commerce analytics and insights.',
      icon: '/svg/Shopify.svg',
      isNew: true,
    },
    {
      id: 'woocommerce',
      name: 'WooCommerce',
      description: 'WordPress e-commerce platform integration.',
      icon: '/svg/WooCommerce.svg',
      isNew: false,
    },
  ],
  Storage: [
    {
      id: 'googledrive',
      name: 'Google Drive',
      description: 'Store and sync files with Google Drive cloud storage.',
      icon: '/svg/gdrive.svg',
      isNew: false,
    },
    {
      id: 'googlesheets',
      name: 'Google Sheets',
      description: 'Connect to Google Sheets for spreadsheet data and analytics.',
      icon: '/svg/gsheets.svg',
      isNew: true,
    },
    {
      id: 'googledocs',
      name: 'Google Docs',
      description: 'Access and analyze documents from Google Docs.',
      icon: '/svg/gdocs.svg',
      isNew: true,
    },
    {
      id: 'dropbox',
      name: 'Dropbox',
      description: 'File storage and sharing with Dropbox cloud service.',
      icon: '/svg/dropbox.svg',
      isNew: false,
    },
    {
      id: 'photos',
      name: 'Google Photos',
      description: 'Sync and manage your photos with Google Photos.',
      icon: '/svg/photos.svg',
      isNew: false,
    },
  ],
  'Social Media': [
    {
      id: 'instagram',
      name: 'Instagram',
      description: 'Post and analyze Instagram content for your business.',
      icon: '/svg/insta.svg',
      isNew: false,
    },
    {
      id: 'linkedin',
      name: 'LinkedIn',
      description: 'Professional networking and content sharing.',
      icon: '/svg/linkedin.svg',
      isNew: true,
    },
  ],
  Calendar: [
    {
      id: 'googlecalendar',
      name: 'Google Calendar',
      description: 'Sync events and manage schedules seamlessly.',
      icon: '/svg/gcalender.svg',
      isNew: false,
    },
  ],
  AI: [
    {
      id: 'gemini',
      name: 'Gemini AI',
      description: 'Connect Google Gemini for advanced AI capabilities.',
      icon: '/svg/gemini.svg',
      isNew: true,
    },
  ],
};

const categories = ['All', 'Collaboration', 'Development', 'CRM', 'Emails', 'Finance', 'Storage', 'Social Media', 'Calendar', 'AI'];

// Connection fields for each integration
const connectionFields: Record<string, Array<{ key: string; label: string; type: string }>> = {
  gmail: [
    { key: 'client_id', label: 'Client ID', type: 'text' },
    { key: 'client_secret', label: 'Client Secret', type: 'password' },
  ],
  outlook: [
    { key: 'client_id', label: 'Application ID', type: 'text' },
    { key: 'client_secret', label: 'Client Secret', type: 'password' },
  ],
  slack: [{ key: 'webhook_url', label: 'Webhook URL', type: 'text' }],
  notion: [{ key: 'api_key', label: 'Integration Token', type: 'password' }],
  trello: [
    { key: 'api_key', label: 'API Key', type: 'text' },
    { key: 'token', label: 'Token', type: 'password' },
  ],
  salesforce: [
    { key: 'consumer_key', label: 'Consumer Key', type: 'text' },
    { key: 'consumer_secret', label: 'Consumer Secret', type: 'password' },
  ],
  hubspot: [{ key: 'access_token', label: 'Private App Access Token', type: 'password' }],
  stripe: [
    { key: 'publishable_key', label: 'Publishable Key', type: 'text' },
    { key: 'secret_key', label: 'Secret Key', type: 'password' },
  ],
  zapier: [{ key: 'webhook_url', label: 'Webhook URL', type: 'text' }],
  googledrive: [
    { key: 'client_id', label: 'Client ID', type: 'text' },
    { key: 'client_secret', label: 'Client Secret', type: 'password' },
  ],
  dropbox: [{ key: 'access_token', label: 'Access Token', type: 'password' }],
  airtable: [
    { key: 'api_key', label: 'API Key', type: 'password' },
    { key: 'base_id', label: 'Base ID', type: 'text' },
  ],
  teams: [{ key: 'webhook_url', label: 'Webhook URL', type: 'text' }],
  shopify: [
    { key: 'store_url', label: 'Store URL', type: 'text' },
    { key: 'access_token', label: 'Access Token', type: 'password' },
  ],
  woocommerce: [
    { key: 'site_url', label: 'Site URL', type: 'text' },
    { key: 'consumer_key', label: 'Consumer Key', type: 'text' },
    { key: 'consumer_secret', label: 'Consumer Secret', type: 'password' },
  ],
  instagram: [{ key: 'access_token', label: 'Access Token', type: 'password' }],
  linkedin: [
    { key: 'client_id', label: 'Client ID', type: 'text' },
    { key: 'client_secret', label: 'Client Secret', type: 'password' },
  ],
  googlecalendar: [
    { key: 'client_id', label: 'Client ID', type: 'text' },
    { key: 'client_secret', label: 'Client Secret', type: 'password' },
  ],
  photos: [
    { key: 'client_id', label: 'Client ID', type: 'text' },
    { key: 'client_secret', label: 'Client Secret', type: 'password' },
  ],
  gemini: [{ key: 'api_key', label: 'API Key', type: 'password' }],
};

// Google integrations that use OAuth
const googleOAuthIntegrations = ['gmail', 'googledrive', 'googlecalendar', 'photos', 'googlesheets', 'googledocs'];

interface Integration {
  id: string;
  name: string;
  description: string;
  icon: string;
  isNew: boolean;
}

export function ConnectionsPage() {
  const [activeCategory, setActiveCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [connectedIntegrations, setConnectedIntegrations] = useState<Set<string>>(new Set());
  const [selectedIntegration, setSelectedIntegration] = useState<Integration | null>(null);
  const [connectionData, setConnectionData] = useState<Record<string, string>>({});
  const [isConnecting, setIsConnecting] = useState(false);
  const { isOpen, onOpen, onOpenChange } = useDisclosure();

  // Load connected Google services on mount
  useEffect(() => {
    const loadConnectedServices = () => {
      const connected = new Set<string>();
      
      // Check cookies for connected Google services
      const cookies = document.cookie.split(';').reduce((acc, cookie) => {
        const [key, value] = cookie.trim().split('=');
        acc[key] = value;
        return acc;
      }, {} as Record<string, string>);
      
      // Check each Google service
      if (cookies['google_gmail_connected'] === 'true') connected.add('gmail');
      if (cookies['google_drive_connected'] === 'true') connected.add('googledrive');
      if (cookies['google_calendar_connected'] === 'true') connected.add('googlecalendar');
      if (cookies['google_photos_connected'] === 'true') connected.add('photos');
      if (cookies['google_sheets_connected'] === 'true') connected.add('googledrive'); // sheets uses drive
      if (cookies['google_docs_connected'] === 'true') connected.add('googledrive'); // docs uses drive
      
      // Also load from localStorage for connected services
      const googleServices = googleOAuthService.getConnectedServices();
      googleServices.forEach(service => {
        if (service === 'gmail') connected.add('gmail');
        if (service === 'drive') connected.add('googledrive');
        if (service === 'calendar') connected.add('googlecalendar');
        if (service === 'photos') connected.add('photos');
        if (service === 'sheets') connected.add('googledrive');
      });
      
      // Load non-Google services from localStorage
      const savedConnections = localStorage.getItem('connected_integrations');
      if (savedConnections) {
        JSON.parse(savedConnections).forEach((id: string) => connected.add(id));
      }
      
      setConnectedIntegrations(connected);
    };
    
    loadConnectedServices();
    
    // Check URL for newly connected service
    const urlParams = new URLSearchParams(window.location.search);
    const connectedService = urlParams.get('connected');
    if (connectedService) {
      // Map service back to integration ID
      let integrationId = connectedService;
      if (connectedService === 'drive') integrationId = 'googledrive';
      if (connectedService === 'calendar') integrationId = 'googlecalendar';
      
      setConnectedIntegrations(prev => {
        const next = new Set(prev);
        next.add(integrationId);
        return next;
      });
      
      // Clean URL
      window.history.replaceState({}, '', window.location.pathname);
      
      // Show success notification
      const serviceName = connectedService === 'drive' ? 'Google Drive' 
        : connectedService === 'calendar' ? 'Google Calendar'
        : connectedService.charAt(0).toUpperCase() + connectedService.slice(1);
      alert(`✅ Successfully connected to ${serviceName}!`);
    }
    
    // Check for errors
    const error = urlParams.get('error');
    if (error) {
      alert(`❌ Connection failed: ${error.replace(/_/g, ' ')}`);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Filter integrations based on search
  const getFilteredIntegrations = () => {
    if (!searchQuery.trim() && activeCategory !== 'All') {
      return integrations[activeCategory as keyof typeof integrations] || [];
    }

    // Search across all categories or show all for "All" category
    const allIntegrations: Integration[] = [];
    Object.values(integrations).forEach((categoryIntegrations) => {
      categoryIntegrations.forEach((integration) => {
        if (!searchQuery.trim() || 
          integration.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          integration.description.toLowerCase().includes(searchQuery.toLowerCase())
        ) {
          allIntegrations.push(integration);
        }
      });
    });
    return allIntegrations;
  };

  // Get all integrations grouped by category for "All" view
  const getAllIntegrationsGrouped = () => {
    const result: { category: string; items: Integration[] }[] = [];
    
    Object.entries(integrations).forEach(([category, items]) => {
      const filteredItems = searchQuery.trim() 
        ? items.filter(item => 
            item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            item.description.toLowerCase().includes(searchQuery.toLowerCase())
          )
        : items;
      
      if (filteredItems.length > 0) {
        result.push({ category, items: filteredItems });
      }
    });
    
    return result;
  };

  const handleConnect = (integration: Integration) => {
    // Check if this is a Google OAuth integration
    if (googleOAuthIntegrations.includes(integration.id)) {
      handleGoogleOAuth(integration.id);
      return;
    }
    
    setSelectedIntegration(integration);
    setConnectionData({});
    onOpen();
  };

  const handleGoogleOAuth = async (integrationId: string) => {
    setIsConnecting(true);
    
    try {
      // Map integration ID to Google service
      let service: string;
      switch (integrationId) {
        case 'gmail':
          service = 'gmail';
          break;
        case 'googledrive':
          service = 'drive';
          break;
        case 'googlecalendar':
          service = 'calendar';
          break;
        case 'photos':
          service = 'photos';
          break;
        case 'googlesheets':
          service = 'sheets';
          break;
        case 'googledocs':
          service = 'docs';
          break;
        default:
          throw new Error('Unknown Google service');
      }
      
      // Redirect to OAuth endpoint
      const returnUrl = encodeURIComponent(window.location.pathname);
      window.location.href = `/api/auth/google?service=${service}&returnUrl=${returnUrl}`;
      
    } catch (error) {
      console.error('OAuth error:', error);
      alert('Failed to connect. Please try again.');
      setIsConnecting(false);
    }
  };

  const handleSaveConnection = async () => {
    if (!selectedIntegration) return;

    setIsConnecting(true);

    // Simulate connection process
    await new Promise((resolve) => setTimeout(resolve, 1500));

    setConnectedIntegrations((prev) => new Set([...prev, selectedIntegration.id]));
    setIsConnecting(false);
    onOpenChange();
  };

  const handleDisconnect = (integrationId: string) => {
    setConnectedIntegrations((prev) => {
      const next = new Set(prev);
      next.delete(integrationId);
      return next;
    });
  };

  const filteredIntegrations = getFilteredIntegrations();

  return (
    <div className="min-h-screen bg-[#060703]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-8 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#E93841]/10 border border-[#E93841]/20 rounded-xl flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#E93841]" />
            </div>
            <h1 className="text-2xl font-semibold text-white">Integrations</h1>
          </div>
          <Button
            className="bg-gradient-to-r from-[#E93841] to-[#7dc959] text-gray-900 font-medium"
            startContent={<Sparkles className="w-4 h-4" />}
            radius="full"
          >
            Suggest new apps
          </Button>
        </div>

        {/* Category Tabs */}
        <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2 scrollbar-hide">
          {categories.map((category) => (
            <button
              key={category}
              onClick={() => {
                setActiveCategory(category);
                setSearchQuery('');
              }}
              className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all ${
                activeCategory === category
                  ? 'bg-[#E93841] text-gray-900'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="mb-8">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
            <Input
              type="text"
              placeholder="Search apps..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              classNames={{
                base: 'w-full',
                inputWrapper: 'bg-[#0a0b08] border border-gray-700 hover:border-[#E93841]/50 shadow-none pl-10',
                input: 'text-sm text-white placeholder:text-gray-500',
              }}
              radius="lg"
            />
          </div>
        </div>

        {/* Render based on view mode */}
        {activeCategory === 'All' ? (
          // All view with category sections
          <div className="space-y-10">
            {getAllIntegrationsGrouped().map(({ category, items }) => (
              <div key={category}>
                {/* Category Section Header */}
                <div className="flex items-center gap-3 mb-4">
                  <h2 className="text-sm font-semibold text-white">
                    {category}
                  </h2>
                  <div className="flex-1 h-px bg-gray-700" />
                  <span className="text-xs text-gray-500">
                    {items.length} apps
                  </span>
                </div>
                
                {/* Category Integration Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {items.map((integration) => {
                    const isConnected = connectedIntegrations.has(integration.id);
                    
                    return (
                      <div
                        key={integration.id}
                        className={`bg-[#0a0b08] rounded-2xl p-5 border transition-all duration-200 group ${
                          isConnected 
                            ? 'border-[#E93841]/50 bg-[#E93841]/5' 
                            : 'border-white/[0.06] hover:border-gray-700'
                        }`}
                      >
                        {/* Header Row */}
                        <div className="flex items-start justify-between mb-3">
                          {/* Icon */}
                          <div className="w-12 h-12 rounded-xl bg-gray-800 flex items-center justify-center overflow-hidden">
                            <Image
                              src={integration.icon}
                              alt={integration.name}
                              width={28}
                              height={28}
                              className="object-contain"
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          </div>
                          
                          {/* Connect Button */}
                          {isConnected ? (
                            <button
                              onClick={() => handleDisconnect(integration.id)}
                              className="px-4 py-1.5 rounded-full bg-[#E93841]/20 text-[#E93841] border border-[#E93841]/30 text-sm font-medium"
                            >
                              Connected
                            </button>
                          ) : (
                            <button
                              onClick={() => handleConnect(integration)}
                              className="px-4 py-1.5 rounded-full bg-[#E93841] text-gray-900 text-sm font-medium hover:opacity-90 transition-opacity"
                            >
                              Connect
                            </button>
                          )}
                        </div>

                        {/* Name */}
                        <h3 className="text-base font-semibold text-white mb-1">
                          {integration.name}
                        </h3>

                        {/* Description */}
                        <p className="text-sm text-gray-400 line-clamp-2">
                          {integration.description}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            
            {getAllIntegrationsGrouped().length === 0 && (
              <div className="text-center py-16">
                <div className="w-16 h-16 mx-auto mb-4 bg-gray-800 rounded-full flex items-center justify-center">
                  <Search className="w-8 h-8 text-gray-500" />
                </div>
                <h3 className="text-lg font-medium text-white mb-2">
                  No integrations found
                </h3>
                <p className="text-gray-400">
                  Try adjusting your search.
                </p>
              </div>
            )}
          </div>
        ) : (
          // Single category view
          <>
            {/* Category Title */}
            <div className="mb-6">
              <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                {searchQuery ? 'Search Results' : activeCategory}
              </h2>
            </div>

            {/* Integration Cards Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredIntegrations.map((integration) => {
                const isConnected = connectedIntegrations.has(integration.id);
                
                return (
                  <div
                    key={integration.id}
                    className={`bg-[#0a0b08] rounded-2xl p-5 border transition-all duration-200 group ${
                      isConnected 
                        ? 'border-[#E93841]/50 bg-[#E93841]/5' 
                        : 'border-white/[0.06] hover:border-gray-700'
                    }`}
                  >
                    {/* Header Row */}
                <div className="flex items-start justify-between mb-3">
                  {/* Icon */}
                  <div className="w-12 h-12 rounded-xl bg-gray-800 flex items-center justify-center overflow-hidden">
                    <Image
                      src={integration.icon}
                      alt={integration.name}
                      width={28}
                      height={28}
                      className="object-contain"
                      onError={(e) => {
                        // Fallback if SVG doesn't exist
                        (e.target as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                  
                  {/* Connect Button */}
                  {isConnected ? (
                    <button
                      onClick={() => handleDisconnect(integration.id)}
                      className="w-8 h-8 rounded-full bg-[#E93841]/20 flex items-center justify-center text-[#E93841] hover:bg-red-900/30 hover:text-red-400 transition-colors"
                      title="Disconnect"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </button>
                  ) : (
                    <button
                      onClick={() => handleConnect(integration)}
                      className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center text-gray-400 hover:bg-[#E93841]/20 hover:text-[#E93841] transition-colors"
                      title="Connect"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Name & Badge */}
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="text-base font-semibold text-white">
                    {integration.name}
                  </h3>
                  {integration.isNew && (
                    <Chip
                      size="sm"
                      className="bg-[#E93841]/20 text-[#E93841] text-[10px] h-5"
                    >
                      NEW
                    </Chip>
                  )}
                </div>

                {/* Description */}
                <p className="text-sm text-gray-400 line-clamp-2">
                  {integration.description}
                </p>
              </div>
            );
          })}
            </div>

            {/* Empty State */}
            {filteredIntegrations.length === 0 && (
              <div className="text-center py-16">
                <div className="w-16 h-16 mx-auto mb-4 bg-gray-800 rounded-full flex items-center justify-center">
                  <Search className="w-8 h-8 text-gray-500" />
                </div>
                <h3 className="text-lg font-medium text-white mb-2">
                  No integrations found
                </h3>
                <p className="text-gray-400">
                  Try adjusting your search or browse a different category.
                </p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Connection Modal */}
      <Modal isOpen={isOpen} onOpenChange={onOpenChange} size="lg">
        <ModalContent className="bg-[#0a0b08] border border-white/[0.06]">
          {(onClose) => (
            <>
              <ModalHeader className="flex flex-col gap-1 border-b border-white/[0.06]">
                <div className="flex items-center gap-3">
                  {selectedIntegration && (
                    <div className="w-12 h-12 rounded-xl bg-gray-800 flex items-center justify-center overflow-hidden">
                      <Image
                        src={selectedIntegration.icon}
                        alt={selectedIntegration.name}
                        width={28}
                        height={28}
                        className="object-contain"
                      />
                    </div>
                  )}
                  <div>
                    <h3 className="text-lg font-semibold text-white">
                      Connect {selectedIntegration?.name}
                    </h3>
                    <p className="text-sm text-gray-400 font-normal">
                      Enter your credentials to connect
                    </p>
                  </div>
                </div>
              </ModalHeader>
              <ModalBody className="py-6">
                <div className="space-y-4">
                  {selectedIntegration &&
                    connectionFields[selectedIntegration.id]?.map((field) => (
                      <div key={field.key}>
                        <label className="block text-sm font-medium text-gray-300 mb-1.5">
                          {field.label}
                        </label>
                        <Input
                          type={field.type}
                          placeholder={`Enter ${field.label.toLowerCase()}`}
                          value={connectionData[field.key] || ''}
                          onChange={(e) =>
                            setConnectionData({
                              ...connectionData,
                              [field.key]: e.target.value,
                            })
                          }
                          classNames={{
                            inputWrapper: 'bg-gray-800 border border-gray-700 hover:border-[#E93841]/50',
                            input: 'text-white placeholder:text-gray-500',
                          }}
                        />
                      </div>
                    ))}
                </div>
              </ModalBody>
              <ModalFooter className="border-t border-white/[0.06]">
                <Button variant="light" onPress={onClose} className="text-gray-400 hover:text-white">
                  Cancel
                </Button>
                <Button
                  className="bg-gradient-to-r from-[#E93841] to-[#7dc959] text-gray-900 font-medium"
                  onPress={handleSaveConnection}
                  isLoading={isConnecting}
                  isDisabled={
                    isConnecting ||
                    !selectedIntegration ||
                    !connectionFields[selectedIntegration.id]?.every(
                      (field) => connectionData[field.key]?.trim()
                    )
                  }
                >
                  {isConnecting ? 'Connecting...' : 'Connect'}
                </Button>
              </ModalFooter>
            </>
          )}
        </ModalContent>
      </Modal>
    </div>
  );
}
