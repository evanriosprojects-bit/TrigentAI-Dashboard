'use client';

import { motion } from 'framer-motion';
import { Button, Input, RadioGroup, Radio } from '@heroui/react';
import { ArrowRight, ArrowLeft, User, Mail, Briefcase, Rocket, BarChart3, GraduationCap, UserCircle } from 'lucide-react';
import { useOnboardingStore, UserRole } from '@/lib/onboarding-store';

const roleOptions: Array<{ id: UserRole; label: string; icon: React.ReactNode }> = [
  { id: 'founder', label: 'Founder / CEO', icon: <Rocket className="w-5 h-5" /> },
  { id: 'manager', label: 'Manager', icon: <Briefcase className="w-5 h-5" /> },
  { id: 'analyst', label: 'Analyst', icon: <BarChart3 className="w-5 h-5" /> },
  { id: 'student', label: 'Student', icon: <GraduationCap className="w-5 h-5" /> },
  { id: 'other', label: 'Other', icon: <UserCircle className="w-5 h-5" /> },
];

export function ProfileStep() {
  const { data, setProfile, nextStep, prevStep, canProceed } = useOnboardingStore();
  const profile = data.profile;

  const handleRoleChange = (value: string) => {
    setProfile({ role: value as UserRole });
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="max-w-xl mx-auto space-y-8 pb-2"
    >
      {/* Header */}
      <div className="text-center space-y-3">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-4"
          style={{
            background: 'linear-gradient(135deg, #E93841 0%, #25C6F7 50%, #E93841 100%)'
          }}
        >
          <User className="w-8 h-8 text-white" />
        </motion.div>
        <h2 className="text-3xl font-bold text-white">Create Your Profile</h2>
        <p className="text-neutral-400">
          Tell us a bit about yourself. This helps personalize your experience.
        </p>
      </div>

      {/* Form */}
      <div className="space-y-6">
        {/* Full Name */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-neutral-300">Full Name *</label>
          <Input
            placeholder="Enter your full name"
            value={profile?.fullName || ''}
            onChange={(e) => setProfile({ fullName: e.target.value })}
            startContent={<User className="w-4 h-4 text-neutral-400" />}
            classNames={{
              input: 'bg-transparent text-white placeholder:text-neutral-500',
              inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-[#E93841]/50 focus-within:border-[#E93841] transition-colors shadow-none'
            }}
            size="lg"
          />
        </div>

        {/* Preferred Name (Optional) */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-neutral-300">
            Preferred Name <span className="text-neutral-500">(optional)</span>
          </label>
          <Input
            placeholder="What should we call you?"
            value={profile?.preferredName || ''}
            onChange={(e) => setProfile({ preferredName: e.target.value })}
            classNames={{
              input: 'bg-transparent text-white placeholder:text-neutral-500',
              inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-[#E93841]/50 focus-within:border-[#E93841] transition-colors shadow-none'
            }}
            size="lg"
          />
        </div>

        {/* Email */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-neutral-300">Email Address *</label>
          <Input
            type="email"
            placeholder="your@email.com"
            value={profile?.email || ''}
            onChange={(e) => setProfile({ email: e.target.value })}
            startContent={<Mail className="w-4 h-4 text-neutral-400" />}
            classNames={{
              input: 'bg-transparent text-white placeholder:text-neutral-500',
              inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-[#E93841]/50 focus-within:border-[#E93841] transition-colors shadow-none'
            }}
            size="lg"
          />
        </div>

        {/* Role Selection */}
        <div className="space-y-3">
          <label className="text-sm font-medium text-neutral-300 flex items-center gap-2">
            <Briefcase className="w-4 h-4" />
            Your Role *
          </label>
          <div className="grid grid-cols-2 gap-3">
            {roleOptions.map((role) => (
              <motion.button
                key={role.id}
                type="button"
                onClick={() => handleRoleChange(role.id)}
                className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
                  profile?.role === role.id
                    ? 'bg-[#E93841]/10 border-[#E93841]/40 text-white'
                    : 'bg-white/[0.03] border-white/[0.06] text-neutral-400 hover:border-gray-700 hover:bg-white/[0.05]'
                }`}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <span className={profile?.role === role.id ? 'text-[#E93841]' : 'text-neutral-500'}>
                  {role.icon}
                </span>
                <span className="font-medium">{role.label}</span>
              </motion.button>
            ))}
          </div>
        </div>
      </div>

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
    </motion.div>
  );
}
