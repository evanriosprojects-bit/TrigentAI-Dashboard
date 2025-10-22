'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Button, Switch } from '@heroui/react';
import { ArrowRight, ArrowLeft, CreditCard, Check, Sparkles, Zap, Crown } from 'lucide-react';
import { useOnboardingStore, PlanType, BillingCycle, PLAN_OPTIONS } from '@/lib/onboarding-store';

export function PlanStep() {
  const { data, setPlan, nextStep, prevStep, canProceed } = useOnboardingStore();
  const plan = data.plan;
  
  const [isAnnual, setIsAnnual] = useState(plan?.billingCycle === 'annual');

  const handlePlanSelect = (planId: PlanType) => {
    setPlan({ 
      selectedPlan: planId,
      billingCycle: isAnnual ? 'annual' : 'monthly'
    });
  };

  const handleBillingToggle = (value: boolean) => {
    setIsAnnual(value);
    setPlan({ billingCycle: value ? 'annual' : 'monthly' });
  };

  const getPrice = (planOption: typeof PLAN_OPTIONS[0]) => {
    if (planOption.id === 'free') return 'Free';
    const price = isAnnual ? planOption.price.annual : planOption.price.monthly;
    const period = isAnnual ? '/year' : '/mo';
    return `$${price}${period}`;
  };

  const getSavings = (planOption: typeof PLAN_OPTIONS[0]) => {
    if (planOption.id === 'free') return null;
    const monthlyCost = planOption.price.monthly * 12;
    const annualCost = planOption.price.annual;
    const savings = monthlyCost - annualCost;
    return savings;
  };

  const getPlanIcon = (planId: PlanType) => {
    switch (planId) {
      case 'free': return <Zap className="w-6 h-6" />;
      case 'pro': return <Sparkles className="w-6 h-6" />;
      case 'business': return <Crown className="w-6 h-6" />;
    }
  };

  return (
    <>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-4xl mx-auto space-y-8 pb-2"
    >
      {/* Header */}
      <div className="text-center space-y-3">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#A855F7] to-[#7C3AED] mb-4"
        >
          <CreditCard className="w-8 h-8 text-white" />
        </motion.div>
        <h2 className="text-3xl font-bold text-white">Choose Your Plan</h2>
        <p className="text-gray-400">
          Start free or unlock premium features with a 14-day trial.
        </p>
      </div>

      {/* Billing Toggle */}
      <div className="flex items-center justify-center gap-4">
        <span className={`text-sm font-medium ${!isAnnual ? 'text-white' : 'text-gray-500'}`}>
          Monthly
        </span>
        <Switch
          isSelected={isAnnual}
          onValueChange={handleBillingToggle}
          classNames={{
            wrapper: 'group-data-[selected=true]:bg-[#9CF35B]',
          }}
        />
        <span className={`text-sm font-medium ${isAnnual ? 'text-white' : 'text-gray-500'}`}>
          Annual
        </span>
        {isAnnual && (
          <motion.span
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            className="px-3 py-1 bg-[#9CF35B]/20 text-[#9CF35B] text-xs font-bold rounded-full"
          >
            Save up to 17%
          </motion.span>
        )}
      </div>

      {/* Plans Grid */}
      <div className="grid grid-cols-3 gap-6">
        {PLAN_OPTIONS.map((planOption, index) => {
          const isSelected = plan?.selectedPlan === planOption.id;
          const savings = getSavings(planOption);
          
          return (
            <motion.div
              key={planOption.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1 }}
              onClick={() => handlePlanSelect(planOption.id)}
              className={`relative p-6 rounded-2xl border cursor-pointer transition-all ${
                isSelected
                  ? 'bg-gradient-to-b from-[#9CF35B]/10 to-transparent border-[#9CF35B] shadow-lg shadow-[#9CF35B]/10'
                  : planOption.highlighted
                  ? 'bg-gray-900/80 border-gray-700 hover:border-gray-600'
                  : 'bg-gray-900/50 border-gray-800 hover:border-gray-700'
              }`}
            >
              {/* Badge */}
              {planOption.badge && (
                <div className={`absolute -top-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full text-xs font-bold ${
                  planOption.highlighted
                    ? 'bg-[#9CF35B] text-black'
                    : 'bg-gray-700 text-gray-300'
                }`}>
                  {planOption.badge}
                </div>
              )}

              {/* Selection indicator */}
              {isSelected && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="absolute top-4 right-4 w-6 h-6 rounded-full bg-[#9CF35B] flex items-center justify-center"
                >
                  <Check className="w-4 h-4 text-black" />
                </motion.div>
              )}

              {/* Plan Icon */}
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-4 ${
                isSelected 
                  ? 'bg-[#9CF35B]/20 text-[#9CF35B]' 
                  : 'bg-gray-800 text-gray-400'
              }`}>
                {getPlanIcon(planOption.id)}
              </div>

              {/* Plan Name */}
              <h3 className="text-xl font-bold text-white mb-2">{planOption.name}</h3>

              {/* Price */}
              <div className="mb-4">
                <span className="text-3xl font-bold text-white">{getPrice(planOption)}</span>
                {isAnnual && savings && savings > 0 && (
                  <div className="text-sm text-[#9CF35B] mt-1">
                    Save ${savings}/year
                  </div>
                )}
              </div>

              {/* Features */}
              <ul className="space-y-3">
                {planOption.features.map((feature, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <Check className={`w-4 h-4 mt-0.5 flex-shrink-0 ${
                      isSelected ? 'text-[#9CF35B]' : 'text-gray-500'
                    }`} />
                    <span className="text-gray-400">{feature}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          );
        })}
      </div>

      {/* Skip Payment Notice */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5 }}
        className="text-center text-gray-500 text-sm"
      >
        No credit card required • You can upgrade anytime
      </motion.p>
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
        isDisabled={!canProceed()}
        endContent={<ArrowRight className="w-4 h-4" />}
        className={`font-semibold px-8 ${
          canProceed()
            ? 'bg-gradient-to-r from-[#A855F7] to-[#7C3AED] text-white'
            : 'bg-gray-800 text-gray-500'
        }`}
      >
        Review & Confirm
      </Button>
    </div>
    </>
  );
}
