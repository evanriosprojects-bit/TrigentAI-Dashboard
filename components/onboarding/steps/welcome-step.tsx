'use client';

import { motion } from 'framer-motion';
import { Button } from '@heroui/react';
import { ArrowRight, Zap, BarChart3, TrendingUp, ArrowLeft } from 'lucide-react';
import { useOnboardingStore } from '@/lib/onboarding-store';

export function WelcomeStep() {
  const { nextStep, resetOnboarding } = useOnboardingStore();

  // Go back to sign-in page
  const handleBackToHome = () => {
    resetOnboarding();
    window.location.href = '/';
  };

  const features = [
    { icon: BarChart3, label: 'Business Intelligence', color: 'text-[#E93841]' },
    { icon: Zap, label: 'AI Automation', color: 'text-white' },
    { icon: TrendingUp, label: 'Growth Analytics', color: 'text-[#E93841]' },
  ];

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.15,
        delayChildren: 0.2,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 30 },
    visible: { opacity: 1, y: 0 },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="text-center space-y-12"
    >
      {/* Subtle ambient glow */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[600px] h-[600px] bg-[#E93841]/[0.03] rounded-full blur-[120px]" />
      </div>

      {/* Animated Welcome Icon - Trigent Logo */}
      <motion.div
        variants={itemVariants}
        className="relative inline-block"
      >
        <motion.div
          className="w-24 h-24 flex items-center justify-center"
          animate={{
            scale: [1, 1.02, 1],
          }}
          transition={{ duration: 3, repeat: Infinity }}
        >
          <img 
            src="/Trigent AI Logo.svg" 
            alt="Trigent AI"
            className="w-full h-full object-contain"
          />
        </motion.div>
        
        {/* Floating particles — red accent */}
        {[...Array(5)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-1.5 h-1.5 bg-[#E93841]/30 rounded-full"
            style={{
              left: `${20 + Math.random() * 60}%`,
              top: `${20 + Math.random() * 60}%`,
            }}
            animate={{
              y: [-8, 8, -8],
              opacity: [0.2, 0.6, 0.2],
              scale: [1, 1.2, 1],
            }}
            transition={{
              duration: 2 + Math.random() * 2,
              repeat: Infinity,
              delay: Math.random() * 2,
            }}
          />
        ))}
      </motion.div>

      {/* Main Content */}
      <motion.div variants={itemVariants} className="space-y-5 relative z-10">
        <h1 className="text-4xl md:text-5xl font-semibold tracking-tight">
          <span className="text-white">Welcome to </span>
          <span className="text-[#E93841]">TrigentAI</span>
        </h1>
        
        <p className="text-base text-neutral-500 max-w-md mx-auto leading-relaxed">
          {"Let's set up your workspace so TrigentAI can work for your business."}
        </p>
      </motion.div>

      {/* Features Preview */}
      <motion.div
        variants={itemVariants}
        className="flex flex-wrap justify-center gap-3 relative z-10"
      >
        {features.map((feature, index) => (
          <motion.div
            key={feature.label}
            className="flex items-center gap-2.5 px-5 py-2.5 bg-white/[0.03] rounded-full border border-white/[0.06]"
            whileHover={{ 
              scale: 1.03, 
              borderColor: 'rgba(233, 56, 65, 0.2)',
              backgroundColor: 'rgba(233, 56, 65, 0.04)'
            }}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 + index * 0.1 }}
          >
            <feature.icon className={`w-4 h-4 ${feature.color}`} />
            <span className="text-neutral-300 text-sm font-medium">{feature.label}</span>
          </motion.div>
        ))}
      </motion.div>

      {/* CTA Button */}
      <motion.div variants={itemVariants} className="flex flex-col items-center gap-4 relative z-10">
        <Button
          size="lg"
          onClick={nextStep}
          className="bg-white text-black font-medium px-10 py-6 text-sm rounded-2xl hover:bg-neutral-200 transition-all"
          endContent={
            <motion.div
              animate={{ x: [0, 4, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              <ArrowRight className="w-4 h-4" />
            </motion.div>
          }
        >
          Get Started
        </Button>
        
        <Button
          variant="light"
          onClick={handleBackToHome}
          startContent={<ArrowLeft className="w-3.5 h-3.5" />}
          className="text-neutral-500 hover:text-white transition-colors text-sm"
        >
          Back to Home
        </Button>
      </motion.div>

      {/* Trust Indicator */}
      <motion.p
        variants={itemVariants}
        className="text-neutral-600 text-xs relative z-10"
      >
        Takes about 2 minutes • No credit card required
      </motion.p>
    </motion.div>
  );
}
