'use client';

import { motion } from 'framer-motion';
import { Button, Textarea } from '@heroui/react';
import { ArrowRight, ArrowLeft, Target, Rocket, BarChart3, Zap, TrendingUp, Sparkles, Lightbulb, Layers, Building2, Award } from 'lucide-react';
import { useOnboardingStore, PrimaryGoal, BusinessStage } from '@/lib/onboarding-store';

// Goal options with Lucide icons
const GOAL_OPTIONS: Array<{ id: PrimaryGoal; label: string; description: string; icon: React.ReactNode }> = [
  { 
    id: 'understand-data', 
    label: 'Understand Business Data', 
    description: 'Get insights from your data with AI-powered analytics',
    icon: <BarChart3 className="w-7 h-7" /> 
  },
  { 
    id: 'automate-workflows', 
    label: 'Automate Workflows', 
    description: 'Save time with intelligent automation',
    icon: <Zap className="w-7 h-7" /> 
  },
  { 
    id: 'grow-revenue', 
    label: 'Grow Revenue & Users', 
    description: 'Scale your business with growth strategies',
    icon: <TrendingUp className="w-7 h-7" /> 
  },
  { 
    id: 'create-content', 
    label: 'Create Content', 
    description: 'Generate marketing and social media content',
    icon: <Sparkles className="w-7 h-7" /> 
  },
];

// Stage options with icons
const STAGE_OPTIONS: Array<{ id: BusinessStage; label: string; description: string; icon: React.ReactNode }> = [
  { id: 'idea', label: 'Idea Stage', description: 'Just starting', icon: <Lightbulb className="w-5 h-5" /> },
  { id: 'early', label: 'Early Stage', description: 'Building MVP', icon: <Layers className="w-5 h-5" /> },
  { id: 'scaling', label: 'Scaling', description: 'Growing fast', icon: <Rocket className="w-5 h-5" /> },
  { id: 'established', label: 'Established', description: 'Optimizing', icon: <Award className="w-5 h-5" /> },
];

export function GoalsStep() {
  const { data, setGoals, nextStep, prevStep, canProceed } = useOnboardingStore();
  const goals = data.goals;

  const toggleGoal = (goalId: PrimaryGoal) => {
    const currentGoals = goals?.primaryGoals || [];
    const maxGoals = 3;
    
    if (currentGoals.includes(goalId)) {
      setGoals({ primaryGoals: currentGoals.filter(g => g !== goalId) });
    } else if (currentGoals.length < maxGoals) {
      setGoals({ primaryGoals: [...currentGoals, goalId] });
    }
  };

  const isGoalSelected = (goalId: PrimaryGoal) => {
    return goals?.primaryGoals?.includes(goalId) || false;
  };

  return (
    <>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-2xl mx-auto space-y-8 pb-2"
    >
      {/* Header */}
      <div className="text-center space-y-3">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#E93841] to-[#c72d35] mb-4"
        >
          <Target className="w-8 h-8 text-black" />
        </motion.div>
        <h2 className="text-3xl font-bold text-white">Business Goals</h2>
        <p className="text-neutral-400">
          Help us personalize your experience and AI recommendations.
        </p>
      </div>

      {/* Goals Selection */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-neutral-300">
            Primary Goals * <span className="text-neutral-500">(select up to 3)</span>
          </label>
          <span className="text-sm text-neutral-500">
            {goals?.primaryGoals?.length || 0}/3 selected
          </span>
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          {GOAL_OPTIONS.map((goal, index) => (
            <motion.button
              key={goal.id}
              type="button"
              onClick={() => toggleGoal(goal.id)}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              className={`p-5 rounded-xl border text-left transition-all relative overflow-hidden ${
                isGoalSelected(goal.id)
                  ? 'bg-[#E93841]/10 border-[#E93841]/40 text-white'
                  : 'bg-white/[0.03] border-white/[0.06] text-neutral-400 hover:border-gray-700 hover:bg-white/[0.05]'
              }`}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {/* Selection indicator */}
              {isGoalSelected(goal.id) && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute top-3 right-3 w-6 h-6 rounded-full bg-[#E93841] flex items-center justify-center"
                >
                  <svg className="w-4 h-4 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                </motion.div>
              )}
              
              <span className={`mb-3 block ${isGoalSelected(goal.id) ? 'text-[#E93841]' : 'text-neutral-500'}`}>
                {goal.icon}
              </span>
              <span className="font-semibold block text-lg mb-1">{goal.label}</span>
              <span className="text-sm text-neutral-500 block">{goal.description}</span>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Business Stage */}
      <div className="space-y-4">
        <label className="text-sm font-medium text-neutral-300 flex items-center gap-2">
          <Rocket className="w-4 h-4" />
          Current Stage *
        </label>
        <div className="grid grid-cols-4 gap-3">
          {STAGE_OPTIONS.map((stage) => (
            <motion.button
              key={stage.id}
              type="button"
              onClick={() => setGoals({ businessStage: stage.id })}
              className={`p-4 rounded-xl border text-center transition-all ${
                goals?.businessStage === stage.id
                  ? 'bg-[#E93841]/10 border-[#E93841]/40 text-white'
                  : 'bg-white/[0.03] border-white/[0.06] text-neutral-400 hover:border-gray-700 hover:bg-white/[0.05]'
              }`}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <span className={`mb-2 block ${goals?.businessStage === stage.id ? 'text-[#E93841]' : 'text-neutral-500'}`}>
                {stage.icon}
              </span>
              <span className="font-medium block mb-1 text-sm">{stage.label}</span>
              <span className="text-xs text-neutral-500 block">{stage.description}</span>
            </motion.button>
          ))}
        </div>
      </div>

      {/* Additional Context */}
      <div className="space-y-2">
        <label className="text-sm font-medium text-neutral-300">
          Tell us more <span className="text-neutral-500">(optional)</span>
        </label>
        <Textarea
          placeholder="Any specific challenges or goals you'd like AI help with?"
          value={goals?.additionalContext || ''}
          onChange={(e) => setGoals({ additionalContext: e.target.value })}
          minRows={3}
          classNames={{
            input: 'bg-transparent text-white placeholder:text-neutral-500',
            inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-[#E93841]/50 focus-within:border-[#E93841] transition-colors shadow-none'
          }}
        />
      </div>
    </motion.div>

    {/* Navigation - Fixed at bottom, offset for sidebar */}
    <div className="fixed bottom-6 left-[304px] right-6 flex items-center justify-between z-40">
      <Button
        variant="light"
        onClick={prevStep}
        startContent={<ArrowLeft className="w-4 h-4" />}
        className="text-neutral-400 hover:text-white"
      >
        Back
      </Button>
      
      <Button
        onClick={nextStep}
        isDisabled={!canProceed()}
        endContent={<ArrowRight className="w-4 h-4" />}
        className={`font-semibold px-8 ${
          canProceed()
            ? 'bg-white text-black'
            : 'bg-gray-800 text-neutral-500'
        }`}
      >
        Continue
      </Button>
    </div>
    </>
  );
}
