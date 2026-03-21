'use client';

import { useState, useRef, useEffect } from 'react';
import { Card, CardBody, Button, Input, Switch, Tabs, Tab, Select, SelectItem, Avatar, Chip, Textarea } from '@heroui/react';
import { User, Lock, Bell, Palette, Database, Key, Shield, Download, Upload, Trash2, Crown, Clock, CheckCircle, Zap, Camera, X, Plus, Globe, MapPin, Linkedin, Github, Twitter, Link as LinkIcon, Image as ImageIcon, Building2 } from 'lucide-react';
import { useAuthStore, useAppStore } from '@/lib/store';
import { useOnboardingStore } from '@/lib/onboarding-store';
import { useTheme } from 'next-themes';
import { geminiService } from '@/lib/gemini';
import { DatabaseService } from '@/lib/database';
import { useSupabaseAuth } from '@/lib/hooks/use-supabase-auth';

export function SettingsPage() {
  const { user, logout, isTrialExpired, getTrialDaysLeft, updateSubscription } = useAuthStore();
  const { data: onboardingData } = useOnboardingStore();
  const { user: authUser } = useSupabaseAuth();
  const { theme, setTheme } = useTheme();
  const coverInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const [notifications, setNotifications] = useState({
    email: true,
    push: false,
    reports: true,
    automations: true
  });
  const [profile, setProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    username: user?.name?.toLowerCase().replace(/\s+/g, '') || '',
    company: '',
    role: '',
    bio: '',
    website: '',
    location: '',
    timezone: 'America/New_York'
  });
  const [skills, setSkills] = useState<string[]>(['Marketing', 'Analytics', 'AI']);
  const [newSkill, setNewSkill] = useState('');
  const [socialLinks, setSocialLinks] = useState({
    linkedin: '',
    github: '',
    twitter: '',
    website: ''
  });
  const [coverImage, setCoverImage] = useState<string | null>(null);
  const [apiKeys, setApiKeys] = useState({
    gemini: '',
    nanoBanana: '',
    instagram: '',
    facebook: ''
  });
  const [testingApi, setTestingApi] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<{ success: boolean; message: string } | null>(null);

  // Load profile data from Supabase on mount
  useEffect(() => {
    if (!authUser?.id) return;
    const loadProfile = async () => {
      try {
        const [userProfile, workspaces] = await Promise.all([
          DatabaseService.getUser(authUser.id),
          DatabaseService.getUserWorkspaces(authUser.id),
        ]);
        const ws = workspaces?.[0];
        setProfile(prev => ({
          ...prev,
          name: userProfile?.full_name || userProfile?.display_name || prev.name,
          email: userProfile?.email || prev.email,
          username: userProfile?.display_name?.toLowerCase().replace(/\s+/g, '') || prev.username,
          company: (ws as any)?.business_name || prev.company,
          role: userProfile?.role || prev.role,
          location: ws?.location
            ? [
                (ws.location as any).city,
                (ws.location as any).state,
                (ws.location as any).country,
              ].filter(Boolean).join(', ')
            : prev.location,
        }));
      } catch (e) {
        console.error('Failed to load profile from Supabase:', e);
      }
    };
    loadProfile();
  }, [authUser?.id]);

  const trialDaysLeft = getTrialDaysLeft();
  const isExpired = isTrialExpired();
  const subscriptionType = user?.subscription?.type || 'free';

  const handleUpgradeToPro = () => {
    // In a real app, this would integrate with payment processing
    updateSubscription({
      type: 'pro',
      expires_at: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString() // 1 year from now
    });
    alert('Upgraded to Pro! (This is a demo - no actual payment processed)');
  };

  const handleSaveProfile = async () => {
    if (!authUser?.id) return;
    setIsSaving(true);
    setSaveSuccess(false);
    try {
      await DatabaseService.updateUser(authUser.id, {
        full_name: profile.name,
        display_name: profile.name,
        email: profile.email,
        role: profile.role as any,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (e) {
      console.error('Failed to save profile:', e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestGeminiApi = async () => {
    setTestingApi(true);
    setApiTestResult(null);
    
    try {
      const result = await geminiService.testConnection();
      setApiTestResult(result);
    } catch (error: any) {
      setApiTestResult({
        success: false,
        message: error.message || 'Failed to test API'
      });
    } finally {
      setTestingApi(false);
    }
  };

  const handleSaveApiKeys = () => {
    console.log('Saving API keys:', apiKeys);
    // In a real app, this would securely store the API keys
  };

  const handleExportData = () => {
    // Export user data
    const userData = {
      profile,
      settings: { notifications, theme },
      timestamp: new Date().toISOString()
    };
    
    const blob = new Blob([JSON.stringify(userData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'trigentai-data.json';
    a.click();
  };

  const handleDeleteAccount = () => {
    if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      // Clear local data and logout
      localStorage.clear();
      logout();
    }
  };

  const handleAddSkill = () => {
    if (newSkill.trim() && !skills.includes(newSkill.trim())) {
      setSkills([...skills, newSkill.trim()]);
      setNewSkill('');
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter(s => s !== skillToRemove));
  };

  const handleCoverImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        setCoverImage(event.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const timezones = [
    { key: 'America/New_York', label: 'Eastern Time (ET)' },
    { key: 'America/Chicago', label: 'Central Time (CT)' },
    { key: 'America/Denver', label: 'Mountain Time (MT)' },
    { key: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
    { key: 'Europe/London', label: 'London (GMT)' },
    { key: 'Europe/Paris', label: 'Paris (CET)' },
    { key: 'Asia/Tokyo', label: 'Tokyo (JST)' },
    { key: 'Asia/Singapore', label: 'Singapore (SGT)' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white">Settings</h1>
          <p className="text-gray-600 dark:text-neutral-400 mt-1">
            Manage your account and application preferences
          </p>
        </div>
      </div>

      <Tabs aria-label="Settings options" className="w-full overflow-x-auto"
        classNames={{ tabList: 'overflow-x-auto flex-nowrap' }}
      >
        {/* Subscription Tab */}
        <Tab key="subscription" title={
          <div className="flex items-center space-x-2">
            <Crown className="w-4 h-4" />
            <span className="hidden sm:inline">Subscription</span>
          </div>
        }>
          <Card className="p-6 mt-6">
            <CardBody className="p-0">
              <div className="space-y-6">
                {/* Current Plan */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Current Plan
                  </h3>
                  <div className="flex items-center justify-between p-4 bg-gradient-to-r from-blue-50 to-purple-50 dark:from-blue-900/20 dark:to-purple-900/20 rounded-lg border border-blue-200 dark:border-blue-700">
                    <div className="flex items-center space-x-3">
                      {subscriptionType === 'pro' ? (
                        <Crown className="w-6 h-6 text-yellow-500" />
                      ) : subscriptionType === 'trial' ? (
                        <Clock className="w-6 h-6 text-orange-500" />
                      ) : (
                        <User className="w-6 h-6 text-neutral-500" />
                      )}
                      <div>
                        <h4 className="font-medium text-gray-900 dark:text-white">
                          {subscriptionType === 'pro' ? 'Pro Plan' : subscriptionType === 'trial' ? 'Free Trial' : 'Free Plan'}
                        </h4>
                        <p className="text-sm text-gray-600 dark:text-neutral-400">
                          {subscriptionType === 'pro' 
                            ? 'Full access to all features'
                            : subscriptionType === 'trial'
                            ? isExpired 
                              ? 'Trial has expired' 
                              : `${trialDaysLeft} days remaining`
                            : 'Limited features available'
                          }
                        </p>
                      </div>
                    </div>
                    {subscriptionType !== 'pro' && (
                      <Button
                        color="primary"
                        variant="flat"
                        startContent={<Crown className="w-4 h-4" />}
                        onClick={handleUpgradeToPro}
                      >
                        Upgrade to Pro
                      </Button>
                    )}
                  </div>
                </div>

                {/* Features Comparison */}
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Features
                  </h3>
                  <div className="space-y-3">
                    {[
                      { feature: 'BI Agent Data Analysis', free: true, pro: true },
                      { feature: 'AI Agent Workflow Automation', free: true, pro: true },
                      { feature: 'GX Agent Growth Tracking', free: true, pro: true },
                      { feature: 'Advanced AI Models (Gemini)', free: false, pro: true },
                      { feature: 'Professional Image Generation', free: false, pro: true },
                      { feature: 'Social Media Publishing', free: false, pro: true },
                      { feature: 'Unlimited Automations', free: false, pro: true },
                      { feature: 'Priority Support', free: false, pro: true },
                      { feature: 'Team Collaboration', free: false, pro: true },
                    ].map((item) => (
                      <div key={item.feature} className="flex items-center justify-between py-2 border-b border-gray-200 dark:border-white/[0.06] last:border-0">
                        <span className="text-sm text-gray-700 dark:text-neutral-300">{item.feature}</span>
                        <div className="flex space-x-4">
                          <div className="flex items-center space-x-1">
                            <span className="text-xs text-neutral-500">Free</span>
                            {item.free ? (
                              <CheckCircle className="w-4 h-4 text-green-500" />
                            ) : (
                              <div className="w-4 h-4 border border-gray-300 rounded"></div>
                            )}
                          </div>
                          <div className="flex items-center space-x-1">
                            <span className="text-xs text-neutral-500">Pro</span>
                            <CheckCircle className="w-4 h-4 text-green-500" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Trial Information */}
                {subscriptionType === 'trial' && (
                  <div className="p-4 bg-orange-50 dark:bg-orange-900/20 rounded-lg border border-orange-200 dark:border-orange-700">
                    <div className="flex items-start space-x-2">
                      <Clock className="w-5 h-5 text-orange-500 mt-0.5" />
                      <div>
                        <h4 className="font-medium text-orange-900 dark:text-orange-100">
                          {isExpired ? 'Trial Expired' : 'Trial Active'}
                        </h4>
                        <p className="text-sm text-orange-700 dark:text-orange-300 mt-1">
                          {isExpired 
                            ? 'Your free trial has ended. Upgrade to Pro to continue using premium features.'
                            : `Your trial expires in ${trialDaysLeft} days. Upgrade now to keep all features.`
                          }
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </CardBody>
          </Card>
        </Tab>

        {/* Profile Tab - Connext-inspired Design */}
        <Tab key="profile" title="Profile">
          <div className="mt-6 space-y-6">
            {/* Cover Image Section */}
            <Card className="overflow-hidden bg-[#0a0b08] border border-white/[0.06]">
              <div className="relative">
                {/* Cover Image */}
                <div 
                  className="h-40 bg-gradient-to-br from-[#9CF35B]/20 via-[#0d0e0a] to-[#25C6F7]/10 relative"
                  style={coverImage ? { 
                    backgroundImage: `url(${coverImage})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center'
                  } : {}}
                >
                  <input 
                    ref={coverInputRef}
                    type="file" 
                    accept="image/*" 
                    className="hidden" 
                    onChange={handleCoverImageUpload}
                  />
                  <Button
                    size="sm"
                    variant="flat"
                    className="absolute top-3 right-3 bg-gray-900/80 text-white hover:bg-gray-800"
                    startContent={<ImageIcon className="w-4 h-4" />}
                    onPress={() => coverInputRef.current?.click()}
                  >
                    {coverImage ? 'Change cover' : 'Add cover image'}
                  </Button>
                </div>
                
                {/* Profile Picture */}
                <div className="absolute -bottom-12 left-6">
                  <div className="relative">
                    <Avatar
                      src={user?.avatar}
                      name={user?.name}
                      className="w-24 h-24 border-4 border-[#0a0b08]"
                    />
                    <input 
                      ref={avatarInputRef}
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                    />
                    <button 
                      className="absolute bottom-0 right-0 w-8 h-8 bg-[#9CF35B] rounded-full flex items-center justify-center text-gray-900 hover:bg-[#8ae34a] transition-colors"
                      onClick={() => avatarInputRef.current?.click()}
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
              
              <CardBody className="pt-16 px-6 pb-6">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <h3 className="text-xl font-semibold text-white">{user?.name}</h3>
                    <p className="text-neutral-400 text-sm">{user?.email}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="bordered"
                      className="border-white/[0.06] text-neutral-300 hover:border-red-500 hover:text-red-400"
                    >
                      Delete photo
                    </Button>
                    <Button
                      size="sm"
                      className="bg-[#9CF35B] text-gray-900 font-medium hover:bg-[#8ae34a]"
                      onPress={() => avatarInputRef.current?.click()}
                    >
                      Upload new photo
                    </Button>
                  </div>
                </div>
                
                {/* Profile Form */}
                <div className="space-y-6">
                  {/* Full Name */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    <label className="text-sm font-medium text-neutral-300 pt-3">Full name</label>
                    <div className="md:col-span-2">
                      <Input
                        placeholder="Enter your full name"
                        value={profile.name}
                        onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                        classNames={{
                          input: 'text-white',
                          inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-gray-600 data-[focus=true]:border-[#9CF35B]',
                        }}
                      />
                    </div>
                  </div>
                  
                  {/* Username */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    <label className="text-sm font-medium text-neutral-300 pt-3">Username</label>
                    <div className="md:col-span-2">
                      <div className="flex">
                        <span className="inline-flex items-center px-3 text-sm text-neutral-500 bg-white/[0.02] border border-r-0 border-white/[0.06] rounded-l-xl">
                          trigentai.com/
                        </span>
                        <Input
                          placeholder="username"
                          value={profile.username}
                          onChange={(e) => setProfile({ ...profile, username: e.target.value })}
                          classNames={{
                            base: 'flex-1',
                            input: 'text-white',
                            inputWrapper: 'bg-white/[0.03] border border-white/[0.06] rounded-l-none hover:border-gray-600 data-[focus=true]:border-[#9CF35B]',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                  
                  {/* About You */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    <label className="text-sm font-medium text-neutral-300 pt-3">About you</label>
                    <div className="md:col-span-2">
                      <Textarea
                        placeholder="Tell us about yourself..."
                        value={profile.bio}
                        onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                        minRows={3}
                        classNames={{
                          input: 'text-white',
                          inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-gray-600 data-[focus=true]:border-[#9CF35B]',
                        }}
                      />
                      <p className="text-xs text-neutral-500 mt-1">Brief description for your profile.</p>
                    </div>
                  </div>
                  
                  {/* Skills */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    <label className="text-sm font-medium text-neutral-300 pt-3">Skills</label>
                    <div className="md:col-span-2">
                      <div className="flex flex-wrap gap-2 mb-3">
                        {skills.map((skill) => (
                          <Chip
                            key={skill}
                            onClose={() => handleRemoveSkill(skill)}
                            variant="flat"
                            classNames={{
                              base: 'bg-[#9CF35B]/10 border border-[#9CF35B]/30',
                              content: 'text-[#9CF35B] text-sm',
                              closeButton: 'text-[#9CF35B]/70 hover:text-[#9CF35B]'
                            }}
                          >
                            {skill}
                          </Chip>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <Input
                          placeholder="Add a skill..."
                          value={newSkill}
                          onChange={(e) => setNewSkill(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleAddSkill()}
                          classNames={{
                            input: 'text-white',
                            inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-gray-600 data-[focus=true]:border-[#9CF35B]',
                          }}
                        />
                        <Button
                          isIconOnly
                          className="bg-[#9CF35B]/10 text-[#9CF35B] border border-[#9CF35B]/30"
                          onPress={handleAddSkill}
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                  
                  {/* Company */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    <label className="text-sm font-medium text-neutral-300 pt-3">Company</label>
                    <div className="md:col-span-2">
                      <Input
                        placeholder="Your company name"
                        value={profile.company}
                        onChange={(e) => setProfile({ ...profile, company: e.target.value })}
                        classNames={{
                          input: 'text-white',
                          inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-gray-600 data-[focus=true]:border-[#9CF35B]',
                        }}
                      />
                    </div>
                  </div>
                  
                  {/* Role */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    <label className="text-sm font-medium text-neutral-300 pt-3">Role</label>
                    <div className="md:col-span-2">
                      <Input
                        placeholder="Your role"
                        value={profile.role}
                        onChange={(e) => setProfile({ ...profile, role: e.target.value })}
                        classNames={{
                          input: 'text-white',
                          inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-gray-600 data-[focus=true]:border-[#9CF35B]',
                        }}
                      />
                    </div>
                  </div>
                  
                  {/* Personal Website */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    <label className="text-sm font-medium text-neutral-300 pt-3">Personal website</label>
                    <div className="md:col-span-2">
                      <Input
                        placeholder="https://yourwebsite.com"
                        value={profile.website}
                        onChange={(e) => setProfile({ ...profile, website: e.target.value })}
                        startContent={<Globe className="w-4 h-4 text-neutral-500" />}
                        classNames={{
                          input: 'text-white',
                          inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-gray-600 data-[focus=true]:border-[#9CF35B]',
                        }}
                      />
                    </div>
                  </div>
                  
                  {/* Location & Timezone */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    <label className="text-sm font-medium text-neutral-300 pt-3">Location & Timezone</label>
                    <div className="md:col-span-2 grid grid-cols-2 gap-4">
                      <Input
                        placeholder="City, Country"
                        value={profile.location}
                        onChange={(e) => setProfile({ ...profile, location: e.target.value })}
                        startContent={<MapPin className="w-4 h-4 text-neutral-500" />}
                        classNames={{
                          input: 'text-white',
                          inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-gray-600 data-[focus=true]:border-[#9CF35B]',
                        }}
                      />
                      <Select
                        placeholder="Select timezone"
                        selectedKeys={[profile.timezone]}
                        onSelectionChange={(keys) => {
                          const selected = Array.from(keys)[0] as string;
                          setProfile({ ...profile, timezone: selected });
                        }}
                        classNames={{
                          trigger: 'bg-white/[0.03] border border-white/[0.06] data-[hover=true]:border-gray-600',
                          value: 'text-white',
                        }}
                      >
                        {timezones.map((tz) => (
                          <SelectItem key={tz.key}>{tz.label}</SelectItem>
                        ))}
                      </Select>
                    </div>
                  </div>
                  
                  {/* Social Links */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                    <label className="text-sm font-medium text-neutral-300 pt-3">Social links</label>
                    <div className="md:col-span-2 space-y-3">
                      <Input
                        placeholder="LinkedIn profile URL"
                        value={socialLinks.linkedin}
                        onChange={(e) => setSocialLinks({ ...socialLinks, linkedin: e.target.value })}
                        startContent={<Linkedin className="w-4 h-4 text-[#0A66C2]" />}
                        classNames={{
                          input: 'text-white',
                          inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-gray-600 data-[focus=true]:border-[#9CF35B]',
                        }}
                      />
                      <Input
                        placeholder="GitHub profile URL"
                        value={socialLinks.github}
                        onChange={(e) => setSocialLinks({ ...socialLinks, github: e.target.value })}
                        startContent={<Github className="w-4 h-4 text-neutral-400" />}
                        classNames={{
                          input: 'text-white',
                          inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-gray-600 data-[focus=true]:border-[#9CF35B]',
                        }}
                      />
                      <Input
                        placeholder="Twitter/X profile URL"
                        value={socialLinks.twitter}
                        onChange={(e) => setSocialLinks({ ...socialLinks, twitter: e.target.value })}
                        startContent={<Twitter className="w-4 h-4 text-neutral-400" />}
                        classNames={{
                          input: 'text-white',
                          inputWrapper: 'bg-white/[0.03] border border-white/[0.06] hover:border-gray-600 data-[focus=true]:border-[#9CF35B]',
                        }}
                      />
                    </div>
                  </div>
                </div>
                
                {/* Onboarding Information */}
                {onboardingData?.workspace?.workspaceName && (
                  <div className="mt-8 pt-6 border-t border-white/[0.06]">
                    <h3 className="text-sm font-semibold text-neutral-300 mb-4 flex items-center gap-2">
                      <Building2 className="w-4 h-4" />
                      Business Profile
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {onboardingData.workspace?.workspaceName && (
                        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                          <span className="text-[11px] uppercase tracking-wider text-neutral-500 font-medium">Workspace</span>
                          <p className="text-sm text-white mt-1">{onboardingData.workspace.workspaceName}</p>
                        </div>
                      )}
                      {onboardingData.workspace?.businessName && (
                        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                          <span className="text-[11px] uppercase tracking-wider text-neutral-500 font-medium">Business</span>
                          <p className="text-sm text-white mt-1">{onboardingData.workspace.businessName}</p>
                        </div>
                      )}
                      {onboardingData.workspace?.industry && (
                        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                          <span className="text-[11px] uppercase tracking-wider text-neutral-500 font-medium">Industry</span>
                          <p className="text-sm text-white mt-1">{onboardingData.workspace.industry}</p>
                        </div>
                      )}
                      {onboardingData.location?.country && (
                        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                          <span className="text-[11px] uppercase tracking-wider text-neutral-500 font-medium">Location</span>
                          <p className="text-sm text-white mt-1">
                            {[onboardingData.location.city, onboardingData.location.state, onboardingData.location.country].filter(Boolean).join(', ')}
                          </p>
                        </div>
                      )}
                      {onboardingData.location?.primaryMarket && (
                        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                          <span className="text-[11px] uppercase tracking-wider text-neutral-500 font-medium">Market</span>
                          <p className="text-sm text-white mt-1 capitalize">{onboardingData.location.primaryMarket}</p>
                        </div>
                      )}
                      {onboardingData.goals?.businessStage && (
                        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                          <span className="text-[11px] uppercase tracking-wider text-neutral-500 font-medium">Stage</span>
                          <p className="text-sm text-white mt-1 capitalize">{onboardingData.goals.businessStage}</p>
                        </div>
                      )}
                      {onboardingData.goals?.primaryGoals && onboardingData.goals.primaryGoals.length > 0 && (
                        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] md:col-span-2">
                          <span className="text-[11px] uppercase tracking-wider text-neutral-500 font-medium">Goals</span>
                          <div className="flex flex-wrap gap-2 mt-2">
                            {onboardingData.goals.primaryGoals.map((goal: string) => (
                              <span key={goal} className="text-xs px-2.5 py-1 rounded-full bg-[#9CF35B]/10 text-[#9CF35B] border border-[#9CF35B]/20 capitalize">
                                {goal.replace(/-/g, ' ')}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {onboardingData.plan?.selectedPlan && (
                        <div className="p-3 rounded-xl bg-white/[0.02] border border-white/[0.06]">
                          <span className="text-[11px] uppercase tracking-wider text-neutral-500 font-medium">Plan</span>
                          <p className="text-sm text-white mt-1 capitalize">{onboardingData.plan.selectedPlan} ({onboardingData.plan.billingCycle})</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Save Button */}
                <div className="flex justify-end items-center gap-4 mt-8 pt-6 border-t border-white/[0.06]">
                  {saveSuccess && (
                    <span className="text-sm text-green-400 flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" /> Saved successfully
                    </span>
                  )}
                  <Button
                    className="bg-white text-black font-medium hover:bg-neutral-200 px-8"
                    onPress={handleSaveProfile}
                    isLoading={isSaving}
                  >
                    Save Changes
                  </Button>
                </div>
              </CardBody>
            </Card>
          </div>
        </Tab>

        {/* Preferences Tab */}
        <Tab key="preferences" title="Preferences">
          <div className="space-y-6 mt-6">
            {/* Cloud Status */}
            <Card className="p-6">
              <CardBody className="p-0">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  <Database className="w-5 h-5 inline mr-2" />
                  Cloud Sync
                </h3>
                <div className="p-4 border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <div className="flex items-center">
                    <CheckCircle className="w-5 h-5 text-green-500 mr-3" />
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white">Connected to Supabase</h4>
                      <p className="text-sm text-gray-600 dark:text-neutral-400">
                        Your data is securely synced and accessible from anywhere.
                      </p>
                    </div>
                  </div>
                </div>
              </CardBody>
            </Card>

            {/* Theme Selection */}
            <Card className="p-6">
              <CardBody className="p-0">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  <Palette className="w-5 h-5 inline mr-2" />
                  Theme
                </h3>
                <Select
                  label="Choose theme"
                  selectedKeys={[theme || 'system']}
                  onSelectionChange={(keys) => {
                    const selected = Array.from(keys)[0] as string;
                    setTheme(selected);
                  }}
                  className="max-w-xs"
                >
                  <SelectItem key="light">Light</SelectItem>
                  <SelectItem key="dark">Dark</SelectItem>
                  <SelectItem key="system">System</SelectItem>
                </Select>
              </CardBody>
            </Card>

            {/* Notification Settings */}
            <Card className="p-6">
              <CardBody className="p-0">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  <Bell className="w-5 h-5 inline mr-2" />
                  Notifications
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white">Email Notifications</h4>
                      <p className="text-sm text-gray-600 dark:text-neutral-400">
                        Receive updates via email
                      </p>
                    </div>
                    <Switch
                      isSelected={notifications.email}
                      onValueChange={(checked) => 
                        setNotifications({ ...notifications, email: checked })
                      }
                      color="primary"
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white">Push Notifications</h4>
                      <p className="text-sm text-gray-600 dark:text-neutral-400">
                        Browser push notifications
                      </p>
                    </div>
                    <Switch
                      isSelected={notifications.push}
                      onValueChange={(checked) => 
                        setNotifications({ ...notifications, push: checked })
                      }
                      color="primary"
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white">Report Notifications</h4>
                      <p className="text-sm text-gray-600 dark:text-neutral-400">
                        Notify when reports are ready
                      </p>
                    </div>
                    <Switch
                      isSelected={notifications.reports}
                      onValueChange={(checked) => 
                        setNotifications({ ...notifications, reports: checked })
                      }
                      color="primary"
                    />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white">Automation Alerts</h4>
                      <p className="text-sm text-gray-600 dark:text-neutral-400">
                        Notify when automations complete
                      </p>
                    </div>
                    <Switch
                      isSelected={notifications.automations}
                      onValueChange={(checked) => 
                        setNotifications({ ...notifications, automations: checked })
                      }
                      color="primary"
                    />
                  </div>
                </div>
              </CardBody>
            </Card>
          </div>
        </Tab>

        {/* API Keys Tab */}
        <Tab key="api-keys" title="API Keys">
          <Card className="p-6 mt-6">
            <CardBody className="p-0">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                <Key className="w-5 h-5 inline mr-2" />
                API Configuration
              </h3>
              <p className="text-gray-600 dark:text-neutral-400 mb-6">
                Configure your API keys to enable AI features and social media integration.
              </p>

              <div className="space-y-6">
                {/* AI API Keys */}
                <div>
                  <h4 className="font-medium text-gray-900 dark:text-white mb-3">AI Services</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                      type="password"
                      label="Gemini API Key"
                      placeholder="Enter your Gemini API key"
                      value={apiKeys.gemini}
                      onChange={(e) => setApiKeys({ ...apiKeys, gemini: e.target.value })}
                      description="Get your API key from Google AI Studio"
                    />
                    
                    <Input
                      type="password"
                      label="Nano Banana API Key"
                      placeholder="Enter your Nano Banana API key"
                      value={apiKeys.nanoBanana}
                      onChange={(e) => setApiKeys({ ...apiKeys, nanoBanana: e.target.value })}
                      description="For AI image generation"
                    />
                  </div>
                  
                  {/* Model Configuration Display */}
                  <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg border">
                    <h5 className="font-medium text-gray-900 dark:text-white mb-3 flex items-center">
                      <Database className="w-4 h-4 mr-2" />
                      Current Model Configuration
                    </h5>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                      <div>
                        <p className="text-gray-600 dark:text-neutral-400">Advanced Text Model:</p>
                        <p className="font-mono text-purple-600 dark:text-purple-400">
                          {geminiService.getModelInfo().textModel}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-600 dark:text-neutral-400">Lite Model:</p>
                        <p className="font-mono text-purple-600 dark:text-purple-400">
                          {geminiService.getModelInfo().liteModel}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-600 dark:text-neutral-400">Image Model:</p>
                        <p className="font-mono text-purple-600 dark:text-purple-400">
                          {geminiService.getModelInfo().imageModel}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center">
                        <div className={`w-2 h-2 rounded-full mr-2 ${geminiService.getModelInfo().isConfigured ? 'bg-green-500' : 'bg-red-500'}`} />
                        <p className="text-xs text-neutral-500">
                          {geminiService.getModelInfo().isConfigured ? 'API Key Configured' : 'API Key Required'}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        color="primary"
                        variant="flat"
                        startContent={<Zap className="w-4 h-4" />}
                        onClick={handleTestGeminiApi}
                        isLoading={testingApi}
                        isDisabled={!geminiService.getModelInfo().isConfigured}
                      >
                        {testingApi ? 'Testing...' : 'Test API'}
                      </Button>
                    </div>
                    {apiTestResult && (
                      <div className={`mt-3 p-3 rounded-lg ${apiTestResult.success ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700' : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-700'}`}>
                        <div className="flex items-start space-x-2">
                          {apiTestResult.success ? (
                            <CheckCircle className="w-4 h-4 text-green-600 dark:text-green-400 mt-0.5" />
                          ) : (
                            <Shield className="w-4 h-4 text-red-600 dark:text-red-400 mt-0.5" />
                          )}
                          <div className="flex-1">
                            <p className={`text-sm font-medium ${apiTestResult.success ? 'text-green-800 dark:text-green-300' : 'text-red-800 dark:text-red-300'}`}>
                              {apiTestResult.success ? '✅ API Connection Successful!' : '❌ API Connection Failed'}
                            </p>
                            <p className={`text-xs mt-1 ${apiTestResult.success ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                              {apiTestResult.message}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Social Media API Keys */}
                <div>
                  <h4 className="font-medium text-gray-900 dark:text-white mb-3">Social Media Integration</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Input
                      type="password"
                      label="Instagram Access Token"
                      placeholder="Enter Instagram access token"
                      value={apiKeys.instagram}
                      onChange={(e) => setApiKeys({ ...apiKeys, instagram: e.target.value })}
                      description="From Instagram Basic Display API"
                    />
                    
                    <Input
                      type="password"
                      label="Facebook Access Token"
                      placeholder="Enter Facebook access token"
                      value={apiKeys.facebook}
                      onChange={(e) => setApiKeys({ ...apiKeys, facebook: e.target.value })}
                      description="From Facebook Graph API"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button color="primary" onClick={handleSaveApiKeys}>
                    Save API Keys
                  </Button>
                </div>
              </div>

              {/* API Setup Instructions */}
              <div className="mt-8 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <h5 className="font-medium text-blue-900 dark:text-blue-100 mb-2">
                  Setup Instructions
                </h5>
                <div className="text-sm text-blue-800 dark:text-blue-200 space-y-1">
                  <p>• <strong>Gemini API:</strong> Visit Google AI Studio to get your API key</p>
                  <p>• <strong>Instagram:</strong> Create a Facebook Developer account and set up Instagram Basic Display API</p>
                  <p>• <strong>Facebook:</strong> Use Facebook Graph API with appropriate permissions</p>
                  <p>• <strong>Nano Banana:</strong> Contact support for image generation API access</p>
                </div>
              </div>
            </CardBody>
          </Card>
        </Tab>

        {/* Data & Privacy Tab */}
        <Tab key="privacy" title="Data & Privacy">
          <div className="space-y-6 mt-6">
            <Card className="p-6">
              <CardBody className="p-0">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  <Database className="w-5 h-5 inline mr-2" />
                  Data Management
                </h3>
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-white/[0.06] rounded-lg">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white">Export Data</h4>
                      <p className="text-sm text-gray-600 dark:text-neutral-400">
                        Download all your data in JSON format
                      </p>
                    </div>
                    <Button
                      variant="light"
                      startContent={<Download className="w-4 h-4" />}
                      onClick={handleExportData}
                    >
                      Export
                    </Button>
                  </div>

                  <div className="flex items-center justify-between p-4 border border-gray-200 dark:border-white/[0.06] rounded-lg">
                    <div>
                      <h4 className="font-medium text-gray-900 dark:text-white">Clear Local Data</h4>
                      <p className="text-sm text-gray-600 dark:text-neutral-400">
                        Remove all locally stored data and cache
                      </p>
                    </div>
                    <Button
                      variant="light"
                      color="warning"
                      startContent={<Trash2 className="w-4 h-4" />}
                      onClick={() => {
                        if (confirm('Are you sure you want to clear all local data?')) {
                          localStorage.clear();
                          window.location.reload();
                        }
                      }}
                    >
                      Clear
                    </Button>
                  </div>
                </div>
              </CardBody>
            </Card>

            <Card className="p-6">
              <CardBody className="p-0">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                  <Shield className="w-5 h-5 inline mr-2" />
                  Privacy & Security
                </h3>
                <div className="space-y-4 text-gray-600 dark:text-neutral-400">
                  <div>
                    <h4 className="font-medium text-gray-900 dark:text-white">Data Storage</h4>
                    <p className="text-sm">
                      Your data is encrypted and stored securely with Supabase. Access it from any device, anytime.
                    </p>
                  </div>
                  
                  <div>
                    <h4 className="font-medium text-gray-900 dark:text-white">AI Processing</h4>
                    <p className="text-sm">
                      AI processing uses Google's Gemini API. Data sent to AI services is processed according to their privacy policies.
                    </p>
                  </div>
                  
                  <div>
                    <h4 className="font-medium text-gray-900 dark:text-white">Third-party Integrations</h4>
                    <p className="text-sm">
                      Social media integrations require API tokens that are stored securely and never shared with third parties.
                    </p>
                  </div>
                </div>
              </CardBody>
            </Card>

            <Card className="p-6 border-red-200 dark:border-red-800">
              <CardBody className="p-0">
                <h3 className="text-lg font-semibold text-red-600 dark:text-red-400 mb-4">
                  Danger Zone
                </h3>
                <div className="flex items-center justify-between p-4 border border-red-200 dark:border-red-800 rounded-lg">
                  <div>
                    <h4 className="font-medium text-red-900 dark:text-red-100">Delete Account</h4>
                    <p className="text-sm text-red-700 dark:text-red-300">
                      Permanently delete your account and all associated data
                    </p>
                  </div>
                  <Button
                    color="danger"
                    variant="light"
                    startContent={<Trash2 className="w-4 h-4" />}
                    onClick={handleDeleteAccount}
                  >
                    Delete Account
                  </Button>
                </div>
              </CardBody>
            </Card>
          </div>
        </Tab>
      </Tabs>
    </div>
  );
}
