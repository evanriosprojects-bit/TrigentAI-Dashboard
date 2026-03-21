'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button, Input } from '@heroui/react';
import { ArrowRight, ArrowLeft, Link2, Search, Check, Sparkles } from 'lucide-react';
import { useOnboardingStore } from '@/lib/onboarding-store';
import Image from 'next/image';

// Tool categories for simple selection (no OAuth)
interface Tool {
  id: string;
  name: string;
  icon: string;
  description: string;
  category: string;
}

const TOOLS: Tool[] = [
  // Communication
  { id: 'gmail', name: 'Gmail', icon: '/svg/gmail.svg', description: 'Email', category: 'Communication' },
  { id: 'outlook', name: 'Outlook', icon: '/svg/outlook.svg', description: 'Email & Calendar', category: 'Communication' },
  { id: 'slack', name: 'Slack', icon: '/svg/slack.svg', description: 'Team chat', category: 'Communication' },
  
  // Productivity
  { id: 'gdrive', name: 'Google Drive', icon: '/svg/gdrive.svg', description: 'Cloud storage', category: 'Productivity' },
  { id: 'gcalendar', name: 'Google Calendar', icon: '/svg/gcalender.svg', description: 'Scheduling', category: 'Productivity' },
  { id: 'notion', name: 'Notion', icon: '/svg/notion.svg', description: 'Notes & docs', category: 'Productivity' },
  { id: 'trello', name: 'Trello', icon: '/svg/trello.svg', description: 'Project boards', category: 'Productivity' },
  
  // Analytics & Data
  { id: 'ga4', name: 'Google Analytics', icon: '/svg/google-analytics.svg', description: 'Web analytics', category: 'Analytics' },
  { id: 'meta_ads', name: 'Meta Ads', icon: '/svg/meta.svg', description: 'Advertising', category: 'Analytics' },
  { id: 'google_ads', name: 'Google Ads', icon: '/svg/google-ads.svg', description: 'Advertising', category: 'Analytics' },
  
  // CRM & Sales
  { id: 'hubspot', name: 'HubSpot', icon: '/svg/HubSpot.svg', description: 'Marketing & CRM', category: 'CRM' },
  { id: 'salesforce', name: 'Salesforce', icon: '/svg/salesforce.svg', description: 'CRM platform', category: 'CRM' },
  
  // E-commerce
  { id: 'shopify', name: 'Shopify', icon: '/svg/Shopify.svg', description: 'E-commerce', category: 'E-commerce' },
  { id: 'stripe', name: 'Stripe', icon: '/svg/stripe.svg', description: 'Payments', category: 'E-commerce' },
  
  // Social
  { id: 'instagram', name: 'Instagram', icon: '/svg/instagram.svg', description: 'Social media', category: 'Social' },
  { id: 'linkedin', name: 'LinkedIn', icon: '/svg/linkedin.svg', description: 'Professional', category: 'Social' },
  { id: 'twitter', name: 'X (Twitter)', icon: '/svg/x.svg', description: 'Social media', category: 'Social' },
];

export function IntegrationsStep() {
  const { data, setIntegrations, nextStep, prevStep } = useOnboardingStore();
  const [search, setSearch] = useState('');
  const [selectedTools, setSelectedTools] = useState<string[]>(
    data.integrations?.selected || []
  );

  // Group tools by category
  const categories = TOOLS.reduce((acc, tool) => {
    if (!acc[tool.category]) acc[tool.category] = [];
    acc[tool.category].push(tool);
    return acc;
  }, {} as Record<string, Tool[]>);

  // Filter by search
  const filteredCategories = search
    ? Object.entries(categories).reduce((acc, [cat, tools]) => {
        const filtered = tools.filter(tool =>
          tool.name.toLowerCase().includes(search.toLowerCase()) ||
          tool.description.toLowerCase().includes(search.toLowerCase())
        );
        if (filtered.length > 0) acc[cat] = filtered;
        return acc;
      }, {} as Record<string, Tool[]>)
    : categories;

  const toggleTool = (toolId: string) => {
    setSelectedTools(prev => 
      prev.includes(toolId)
        ? prev.filter(id => id !== toolId)
        : [...prev, toolId]
    );
  };

  const handleContinue = () => {
    setIntegrations({ 
      selected: selectedTools, 
      skipped: selectedTools.length === 0 
    });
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
          <h2 className="text-3xl font-bold text-white">What tools do you use?</h2>
          <p className="text-neutral-400">
            Select the tools you work with. We'll personalize your experience and show relevant integrations.
          </p>
        </div>

        {/* Search */}
        <div className="relative">
          <Input
            placeholder="Search tools..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            startContent={<Search className="w-4 h-4 text-neutral-400" />}
            classNames={{
              input: 'bg-transparent text-white placeholder:text-neutral-500',
              inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-gray-700 focus-within:border-[#A855F7] transition-colors shadow-none'
            }}
            size="lg"
          />
        </div>

        {/* Selected count */}
        <AnimatePresence>
          {selectedTools.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex items-center gap-2 text-[#E93841] text-sm font-medium"
            >
              <Check className="w-4 h-4" />
              <span>{selectedTools.length} tool{selectedTools.length > 1 ? 's' : ''} selected</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Tools Grid by Category */}
        <div className="space-y-6 max-h-[50vh] overflow-y-auto custom-scrollbar pr-2">
          {Object.entries(filteredCategories).map(([category, tools]) => (
            <div key={category} className="space-y-3">
              <h3 className="text-xs font-medium text-neutral-500 uppercase tracking-wider">
                {category}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {tools.map((tool) => {
                  const isSelected = selectedTools.includes(tool.id);
                  
                  return (
                    <motion.button
                      key={tool.id}
                      onClick={() => toggleTool(tool.id)}
                      className={`relative p-4 rounded-xl border transition-all text-left ${
                        isSelected
                          ? 'bg-[#A855F7]/10 border-[#A855F7]/40'
                          : 'bg-white/[0.03] border-white/[0.06] hover:border-gray-700'
                      }`}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      {/* Selected indicator */}
                      <AnimatePresence>
                        {isSelected && (
                          <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            exit={{ scale: 0 }}
                            className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#A855F7] flex items-center justify-center"
                          >
                            <Check className="w-3 h-3 text-white" />
                          </motion.div>
                        )}
                      </AnimatePresence>

                      {/* Icon */}
                      <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center mb-3 overflow-hidden">
                        <Image
                          src={tool.icon}
                          alt={tool.name}
                          width={24}
                          height={24}
                          className="object-contain"
                          onError={(e) => {
                            // Fallback for missing icons
                            (e.target as HTMLImageElement).style.display = 'none';
                          }}
                        />
                      </div>

                      {/* Name */}
                      <h4 className={`font-medium text-sm ${isSelected ? 'text-white' : 'text-neutral-300'}`}>
                        {tool.name}
                      </h4>
                      <p className="text-xs text-neutral-500 mt-0.5">{tool.description}</p>
                    </motion.button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Tip */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="flex items-start gap-3 p-4 bg-[#A855F7]/5 border border-[#A855F7]/20 rounded-xl"
        >
          <Sparkles className="w-5 h-5 text-[#A855F7] flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-neutral-300">
              <span className="font-medium text-white">Pro tip:</span> You can connect these tools later from the Connections page to sync data and enable automations.
            </p>
          </div>
        </motion.div>
      </motion.div>

      {/* Navigation - Fixed at bottom */}
      <div className="fixed bottom-6 left-[304px] right-6 flex items-center justify-between z-40">
        <Button
          variant="light"
          onClick={prevStep}
          startContent={<ArrowLeft className="w-4 h-4" />}
          className="text-neutral-400 hover:text-white"
        >
          Back
        </Button>
        
        <div className="flex items-center gap-3">
          <Button
            variant="light"
            onClick={handleContinue}
            className="text-neutral-400 hover:text-white"
          >
            Skip for now
          </Button>
          <Button
            onClick={handleContinue}
            endContent={<ArrowRight className="w-4 h-4" />}
            className="font-semibold px-8 bg-gradient-to-r from-[#A855F7] to-[#9333EA] text-white"
          >
            Continue
          </Button>
        </div>
      </div>
    </>
  );
}
