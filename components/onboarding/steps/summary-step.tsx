'use client';

import { motion } from 'framer-motion';
import { Button } from '@heroui/react';
import { 
  ArrowLeft, 
  Rocket, 
  User, 
  Building2, 
  MapPin, 
  Target, 
  CreditCard,
  Check,
  Edit2,
  Link2
} from 'lucide-react';
import { 
  useOnboardingStore, 
  INDUSTRIES, 
  GOAL_OPTIONS, 
  STAGE_OPTIONS, 
  PLAN_OPTIONS 
} from '@/lib/onboarding-store';

export function SummaryStep() {
  const { data, nextStep, prevStep, setStep } = useOnboardingStore();
  const { profile, workspace, location, goals, plan, integrations } = data;

  const selectedIndustry = INDUSTRIES.find(i => i.id === workspace?.industry);
  const selectedGoals = GOAL_OPTIONS.filter(g => goals?.primaryGoals?.includes(g.id));
  const selectedStage = STAGE_OPTIONS.find(s => s.id === goals?.businessStage);
  const selectedPlan = PLAN_OPTIONS.find(p => p.id === plan?.selectedPlan);

  const sections = [
    {
      icon: User,
      title: 'Profile',
      step: 'profile' as const,
      color: 'from-[#9CF35B] to-[#7dc959]',
      items: [
        { label: 'Name', value: profile?.fullName },
        { label: 'Email', value: profile?.email },
        { label: 'Role', value: profile?.role?.charAt(0).toUpperCase() + (profile?.role?.slice(1) || '') },
      ],
    },
    {
      icon: Building2,
      title: 'Workspace',
      step: 'workspace' as const,
      color: 'from-[#25C6F7] to-[#1ab4e0]',
      items: [
        { label: 'Name', value: workspace?.workspaceName },
        { label: 'Type', value: workspace?.workspaceType?.charAt(0).toUpperCase() + (workspace?.workspaceType?.slice(1) || '') },
        { label: 'Industry', value: selectedIndustry ? selectedIndustry.label : '' },
      ],
    },
    {
      icon: MapPin,
      title: 'Location',
      step: 'location' as const,
      color: 'from-[#E93841] to-[#d42834]',
      items: [
        { label: 'Country', value: location?.country },
        { label: 'Region', value: location?.state || '-' },
        { label: 'Market', value: location?.primaryMarket?.charAt(0).toUpperCase() + (location?.primaryMarket?.slice(1) || '') },
      ],
    },
    {
      icon: Target,
      title: 'Goals',
      step: 'goals' as const,
      color: 'from-[#9CF35B] to-[#7dc959]',
      items: [
        { label: 'Primary Goals', value: selectedGoals.map(g => g.label).join(', ') || '-' },
        { label: 'Stage', value: selectedStage?.label || '-' },
      ],
    },
    {
      icon: CreditCard,
      title: 'Plan',
      step: 'plan' as const,
      color: 'from-[#A855F7] to-[#7C3AED]',
      items: [
        { label: 'Selected', value: selectedPlan?.name || 'Free' },
        { label: 'Billing', value: plan?.billingCycle === 'annual' ? 'Annual' : 'Monthly' },
        ...(selectedPlan?.id !== 'free' ? [{ label: 'Trial', value: '14 days free' }] : []),
      ],
    },
    {
      icon: Link2,
      title: 'Integrations',
      step: 'integrations' as const,
      color: 'from-[#A855F7] to-[#9333EA]',
      items: [
        { 
          label: 'Connected Apps', 
          value: integrations?.skipped 
            ? 'Skipped (can add later)' 
            : `${integrations?.selected?.length || 0} app${(integrations?.selected?.length || 0) !== 1 ? 's' : ''} selected`
        },
      ],
    },
  ];

  return (
    <>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-3xl mx-auto space-y-8 pb-2"
    >
      {/* Header */}
      <div className="text-center space-y-3">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#9CF35B] to-[#7dc959] mb-4"
        >
          <Check className="w-8 h-8 text-black" />
        </motion.div>
        <h2 className="text-3xl font-bold text-white">Review Your Setup</h2>
        <p className="text-gray-400">
          Make sure everything looks good before we create your workspace.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="space-y-4">
        {sections.map((section, index) => (
          <motion.div
            key={section.title}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.1 }}
            className="p-5 bg-gray-900/50 border border-gray-800 rounded-xl hover:border-gray-700 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-4">
                {/* Icon */}
                <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${section.color} flex items-center justify-center flex-shrink-0`}>
                  <section.icon className="w-5 h-5 text-white" />
                </div>
                
                {/* Content */}
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-white mb-2">{section.title}</h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-x-6 gap-y-2">
                    {section.items.map((item) => (
                      <div key={item.label}>
                        <span className="text-xs text-gray-500 block">{item.label}</span>
                        <span className="text-sm text-gray-300 font-medium">{item.value || '-'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              
              {/* Edit Button */}
              <Button
                isIconOnly
                variant="light"
                size="sm"
                onClick={() => setStep(section.step)}
                className="text-gray-500 hover:text-white"
              >
                <Edit2 className="w-4 h-4" />
              </Button>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Brand Color Preview */}
      {workspace?.brandColor && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          className="flex items-center justify-center gap-4 p-4 bg-gray-900/50 rounded-xl border border-gray-800"
        >
          <span className="text-gray-400 text-sm">Brand Color:</span>
          <div 
            className="w-8 h-8 rounded-lg shadow-lg"
            style={{ backgroundColor: workspace.brandColor }}
          />
        </motion.div>
      )}
    </motion.div>

    {/* Navigation - Fixed at bottom, offset for sidebar */}
    <div className="fixed bottom-6 left-[304px] right-6 flex items-center justify-between z-40">
      <Button
        variant="light"
        onClick={prevStep}
        startContent={<ArrowLeft className="w-4 h-4" />}
        className="text-gray-400 hover:text-white"
      >
        Back
      </Button>
      
      <Button
        onClick={nextStep}
        size="lg"
        endContent={<Rocket className="w-5 h-5" />}
        className="bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-black font-bold px-10 shadow-lg shadow-[#9CF35B]/20"
      >
        Create Workspace
      </Button>
    </div>
    </>
  );
}
