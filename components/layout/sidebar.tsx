'use client';

import { useState, useEffect } from 'react';
import { Button, Tooltip, Divider, Progress } from '@heroui/react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Home, 
  BarChart3, 
  Bot, 
  TrendingUp, 
  Settings, 
  ChevronLeft, 
  ChevronRight,
  Link as LinkIcon,
  Target,
  Building2,
  Newspaper,
  Sparkles,
  Briefcase,
  LayoutDashboard,
  BrainCircuit,
  Zap,
  Crosshair,
  Swords,
  Rss,
  AlertTriangle,
  X,
  MessageSquare,
  HelpCircle,
  ChevronDown,
  ArrowRight,
  ChartNoAxesCombined,
} from 'lucide-react';
import { ForgeIcon } from '@/components/builder/forge-icon';
import { useAppStore, useAuthStore } from '@/lib/store';
import { cn } from '@/lib/utils';
import { TrigentLogo } from '@/components/ui/trigent-logo';

// Small Trigent icon for sidebar
const TrigentIcon = ({ className = '' }: { className?: string }) => (
  <div className={cn('relative overflow-hidden rounded flex items-center justify-center', className)}>
    <img 
      src="/Trigent AI Logo.svg" 
      alt="Trigent"
      className="w-full h-full object-contain"
      onError={(e) => {
        e.currentTarget.style.display = 'none';
      }}
    />
  </div>
);

const sidebarSections = [
  {
    title: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }
    ]
  },
  {
    title: 'Trigent AI Agents',
    items: [
      { id: 'trigent', label: 'Trigent', icon: TrigentIcon },
      { id: 'bi-agent', label: 'BI Agent', icon: ChartNoAxesCombined },
      { id: 'ai-agent', label: 'AI Agent', icon: BrainCircuit },
      { id: 'gx-agent', label: 'GX Agent', icon: Zap }
    ]
  },
  {
    title: 'Forge Studio',
    items: [
      { id: 'forge', label: 'Forge Builder', icon: ForgeIcon }
    ]
  },
  {
    title: 'Business Intelligence',
    items: [
      { id: 'swot', label: 'SWOT Analysis', icon: Crosshair },
      { id: 'competitive', label: 'Competitive Analysis', icon: Swords },
      { id: 'news', label: 'News Feed', icon: Rss }
    ]
  },
  {
    title: 'Configuration',
    items: [
      { id: 'connections', label: 'Connections', icon: LinkIcon },
      { id: 'settings', label: 'Settings', icon: Settings }
    ]
  }
];

export function Sidebar() {
  const { activeAgent, setActiveAgent, sidebarCollapsed, setSidebarCollapsed } = useAppStore();
  const { user, getTrialDaysLeft, isTrialExpired } = useAuthStore();
  const [showTrialCard, setShowTrialCard] = useState(true);
  const [isTrialExpanded, setIsTrialExpanded] = useState(true);

  const trialDaysLeft = getTrialDaysLeft();
  const isExpired = isTrialExpired();
  const isTrialUser = user?.subscription?.type === 'trial';
  const trialProgress = Math.max(0, Math.min(100, ((14 - trialDaysLeft) / 14) * 100));

  // Auto-collapse trial card after 2 seconds
  useEffect(() => {
    if (isTrialUser && !isExpired && showTrialCard) {
      const timer = setTimeout(() => {
        setIsTrialExpanded(false);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [isTrialUser, isExpired, showTrialCard]);

  const handleMenuItemClick = (itemId: string) => {
    setActiveAgent(itemId);
    // Auto-close sidebar on mobile after selecting an item
    if (window.innerWidth < 768) {
      setSidebarCollapsed(true);
    }
  };

  return (
    <div
      className={cn(
        'bg-white dark:bg-[#060703] border-r border-gray-200 dark:border-gray-700/50 transition-all duration-300 flex flex-col h-full',
        sidebarCollapsed ? 'w-16' : 'w-64'
      )}
    >
      {/* Header */}
      <div className="px-4 py-3 md:py-4 border-b border-gray-200 dark:border-gray-700/50 flex items-center flex-shrink-0 h-[60px] md:h-[68px] relative">
        {!sidebarCollapsed ? (
          <>
            <div className="flex items-center space-x-3 flex-1">
              <TrigentLogo size="sm" />
              <div className="flex flex-col">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white leading-tight">TrigentAI</h2>
                <p className="text-[10px] text-neutral-500 dark:text-neutral-400">AI Dashboard</p>
              </div>
            </div>
            <Button
              isIconOnly
              variant="ghost"
              size="sm"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="text-neutral-500 hover:text-gray-700 dark:text-neutral-400 dark:hover:text-gray-200 flex-shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
          </>
        ) : (
          <>
            <div className="flex items-center justify-center w-full">
              <TrigentLogo size="sm" />
            </div>
            <Button
              isIconOnly
              variant="light"
              size="sm"
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              className="absolute -right-3 top-1/2 -translate-y-1/2 bg-white dark:bg-white/[0.04] border border-gray-200 dark:border-gray-700 shadow-md hover:shadow-lg text-gray-700 dark:text-gray-300 hover:text-[#E93841] dark:hover:text-[#E93841] z-50 rounded-full w-6 h-6 min-w-6 p-0"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </Button>
          </>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 py-4 overflow-y-auto overflow-x-hidden">
        <div className="space-y-6 px-2">
          {sidebarSections.map((section, sectionIndex) => (
            <div key={section.title}>
              {/* Section Header */}
              {!sidebarCollapsed && (
                <h3 className="px-3 mb-2 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wider">
                  {section.title}
                </h3>
              )}
              {sidebarCollapsed && sectionIndex > 0 && (
                <Divider className="my-2" />
              )}
              
              {/* Section Items */}
              <ul className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeAgent === item.id;
                  
                  const buttonContent = (
                    <Button
                      key={item.id}
                      isIconOnly={sidebarCollapsed}
                      className={cn(
                        'w-full h-11 font-medium transition-all duration-200',
                        sidebarCollapsed ? 'min-w-[44px]' : 'justify-start',
                        isActive
                          ? sidebarCollapsed 
                            ? 'bg-[#E93841]/10 text-[#E93841]'
                            : 'bg-[#E93841]/10 text-[#E93841] border-r-2 border-[#E93841]'
                          : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/[0.06]'
                      )}
                      variant="light"
                      startContent={!sidebarCollapsed ? <Icon className="w-5 h-5" /> : undefined}
                      onClick={() => handleMenuItemClick(item.id)}
                    >
                      {sidebarCollapsed ? <Icon className="w-5 h-5" /> : item.label}
                    </Button>
                  );

                  if (sidebarCollapsed) {
                    return (
                      <li key={item.id}>
                        <Tooltip content={item.label} placement="right">
                          {buttonContent}
                        </Tooltip>
                      </li>
                    );
                  }

                  return <li key={item.id}>{buttonContent}</li>;
                })}
              </ul>
            </div>
          ))}
        </div>
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-gray-200 dark:border-gray-700/50 flex-shrink-0">
        {!sidebarCollapsed && (
          <div className="space-y-3">
            {/* Trial Status Card - Animated Expand/Collapse */}
            {isTrialUser && showTrialCard && (
              <AnimatePresence mode="wait">
                {isTrialExpanded ? (
                  // Expanded Trial Card
                  <motion.div 
                    key="expanded"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className={cn(
                      "relative p-4 rounded-xl border overflow-hidden",
                      isExpired 
                        ? "bg-red-500/5 border-red-500/20" 
                        : "bg-orange-500/5 border-orange-500/20"
                    )}
                  >
                    {/* Close button */}
                    <button
                      onClick={() => setShowTrialCard(false)}
                      className="absolute top-2 right-2 p-1 rounded-lg hover:bg-white/[0.06]/50 text-neutral-500 hover:text-gray-300 transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                    
                    {/* Header with icon */}
                    <div className="flex items-center gap-2 mb-3">
                      <div className={cn(
                        "w-8 h-8 rounded-lg flex items-center justify-center",
                        isExpired ? "bg-red-500/20" : "bg-orange-500/20"
                      )}>
                        <AlertTriangle className={cn(
                          "w-4 h-4",
                          isExpired ? "text-red-400" : "text-orange-400"
                        )} />
                      </div>
                      <span className={cn(
                        "text-sm font-semibold",
                        isExpired ? "text-red-400" : "text-orange-400"
                      )}>
                        {isExpired ? 'Trial Expired!' : `${trialDaysLeft} Days Left!`}
                      </span>
                    </div>
                    
                    {/* Progress bar */}
                    <div className="mb-3">
                      <Progress 
                        size="sm"
                        value={trialProgress}
                        className="h-1.5"
                        classNames={{
                          indicator: isExpired 
                            ? "bg-red-500" 
                            : trialDaysLeft <= 3 
                              ? "bg-orange-500" 
                              : "bg-[#E93841]",
                          track: "bg-gray-700"
                        }}
                      />
                    </div>
                    
                    {/* Description */}
                    <p className="text-xs text-neutral-400 mb-3 leading-relaxed">
                      {isExpired 
                        ? "Upgrade now to continue using all premium features."
                        : "Select a plan and unlock unlimited premium features."
                      }
                    </p>
                    
                    {/* CTA Button */}
                    <Button
                      size="sm"
                      className="w-full h-8 bg-[#E93841] text-gray-900 font-medium text-xs hover:bg-[#8ae34a]"
                      endContent={<ArrowRight className="w-3.5 h-3.5" />}
                      onClick={() => setActiveAgent('settings')}
                    >
                      Select plan
                    </Button>
                  </motion.div>
                ) : (
                  // Collapsed Trial Card - Compact version
                  <motion.button
                    key="collapsed"
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    onClick={() => setIsTrialExpanded(true)}
                    className={cn(
                      "w-full flex items-center justify-between px-3 py-2.5 rounded-xl border transition-all hover:scale-[1.02]",
                      isExpired 
                        ? "bg-red-500/10 border-red-500/30 hover:border-red-500/50" 
                        : "bg-orange-500/10 border-orange-500/30 hover:border-orange-500/50"
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <div className={cn(
                        "w-6 h-6 rounded-md flex items-center justify-center",
                        isExpired ? "bg-red-500/20" : "bg-orange-500/20"
                      )}>
                        <Zap className={cn(
                          "w-3.5 h-3.5",
                          isExpired ? "text-red-400" : "text-orange-400"
                        )} />
                      </div>
                      <span className={cn(
                        "text-sm font-semibold",
                        isExpired ? "text-red-400" : "text-orange-400"
                      )}>
                        {isExpired ? 'Expired' : `${trialDaysLeft} days`}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      className="h-6 px-2 bg-[#E93841] text-gray-900 font-medium text-xs hover:bg-[#8ae34a] min-w-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveAgent('settings');
                      }}
                    >
                      Activate
                    </Button>
                  </motion.button>
                )}
              </AnimatePresence>
            )}

            {user?.subscription?.type === 'pro' && (
              <div className="p-3 bg-[#E93841]/10 border border-[#E93841]/20 rounded-xl text-center">
                <p className="text-xs font-medium text-[#E93841]">
                  ✨ Pro Plan Active
                </p>
              </div>
            )}

            {/* Bottom Links */}
            <div className="space-y-1">
              <button
                onClick={() => {}}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06]/50 transition-colors text-sm"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Feedback</span>
              </button>
              <button
                onClick={() => setActiveAgent('settings')}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06]/50 transition-colors text-sm"
              >
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </button>
              <button
                onClick={() => {}}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06]/50 transition-colors text-sm"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Help Center</span>
              </button>
            </div>
          </div>
        )}

        {/* Collapsed state - show icon only */}
        {sidebarCollapsed && isTrialUser && !isExpired && (
          <Tooltip content={`${trialDaysLeft} days left in trial`} placement="right">
            <div className="w-full flex justify-center">
              <div className="w-10 h-10 rounded-lg bg-orange-500/10 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-orange-400" />
              </div>
            </div>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
