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
    { icon: Zap, label: 'AI Automation', color: 'text-[#25C6F7]' },
    { icon: TrendingUp, label: 'Growth Analytics', color: 'text-[#9CF35B]' },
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
      {/* Animated Welcome Icon - Trigent Logo */}
      <motion.div
        variants={itemVariants}
        className="relative inline-block"
      >
        <motion.div
          className="w-28 h-28 flex items-center justify-center"
          animate={{
            scale: [1, 1.02, 1],
          }}
          transition={{ duration: 3, repeat: Infinity }}
        >
          <img 
            src="/Trigent AI Logo.svg" 
            alt="Trigent AI"
            className="w-full h-full object-contain drop-shadow-2xl"
          />
        </motion.div>
        
        {/* Floating particles */}
        {[...Array(6)].map((_, i) => (
          <motion.div
            key={i}
            className="absolute w-2 h-2 bg-[#9CF35B]/40 rounded-full"
            style={{
              left: `${20 + Math.random() * 60}%`,
              top: `${20 + Math.random() * 60}%`,
            }}
            animate={{
              y: [-10, 10, -10],
              opacity: [0.3, 0.8, 0.3],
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
      <motion.div variants={itemVariants} className="space-y-6">
        <h1 className="text-5xl md:text-6xl font-bold">
          <span className="text-white">Welcome to </span>
          <span className="bg-gradient-to-r from-[#9CF35B] to-[#7dc959] bg-clip-text text-transparent">
            Trigent AI
          </span>
        </h1>
        
        <p className="text-xl text-gray-400 max-w-xl mx-auto leading-relaxed">
          Let's set up your workspace so Trigent AI can work for your business.
        </p>
      </motion.div>

      {/* Features Preview */}
      <motion.div
        variants={itemVariants}
        className="flex flex-wrap justify-center gap-6"
      >
        {features.map((feature, index) => (
          <motion.div
            key={feature.label}
            className="flex items-center gap-3 px-6 py-3 bg-gray-900/50 rounded-full border border-gray-800"
            whileHover={{ 
              scale: 1.05, 
              borderColor: 'rgba(156, 243, 91, 0.3)',
              backgroundColor: 'rgba(156, 243, 91, 0.05)'
            }}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 + index * 0.1 }}
          >
            <feature.icon className={`w-5 h-5 ${feature.color}`} />
            <span className="text-gray-300 font-medium">{feature.label}</span>
          </motion.div>
        ))}
      </motion.div>

      {/* CTA Button */}
      <motion.div variants={itemVariants} className="flex flex-col items-center gap-4">
        <Button
          size="lg"
          onClick={nextStep}
          className="bg-gradient-to-r from-[#9CF35B] to-[#7dc959] text-black font-bold px-10 py-7 text-lg rounded-2xl shadow-2xl shadow-[#9CF35B]/20 hover:shadow-[#9CF35B]/40 transition-all"
          endContent={
            <motion.div
              animate={{ x: [0, 5, 0] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            >
              <ArrowRight className="w-5 h-5" />
            </motion.div>
          }
        >
          Get Started
        </Button>
        
        <Button
          variant="light"
          onClick={handleBackToHome}
          startContent={<ArrowLeft className="w-4 h-4" />}
          className="text-gray-400 hover:text-white transition-colors"
        >
          Back to Home Page
        </Button>
      </motion.div>

      {/* Trust Indicator */}
      <motion.p
        variants={itemVariants}
        className="text-gray-500 text-sm"
      >
        Takes about 2 minutes • No credit card required
      </motion.p>
    </motion.div>
  );
}
