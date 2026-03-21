'use client';

import { motion } from 'framer-motion';

interface OnboardingProgressProps {
  progress: number;
}

export function OnboardingProgress({ progress }: OnboardingProgressProps) {
  return (
    <div className="relative w-32 h-1.5 bg-white/[0.06] rounded-full overflow-hidden">
      <motion.div
        className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#E93841] to-[#c72d35] rounded-full"
        initial={{ width: 0 }}
        animate={{ width: `${progress}%` }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
      />
      
      {/* Shimmer effect */}
      <motion.div
        className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent"
        animate={{ x: ['-100%', '200%'] }}
        transition={{ duration: 2, repeat: Infinity, ease: 'linear', repeatDelay: 1 }}
      />
    </div>
  );
}
