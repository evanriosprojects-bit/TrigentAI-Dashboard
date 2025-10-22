'use client';

import { useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Button, Input, Spinner } from '@heroui/react';
import { ArrowRight, ArrowLeft, Building2, Globe, Palette, Search, Wand2, Hash } from 'lucide-react';
import { useOnboardingStore, WorkspaceType, INDUSTRIES } from '@/lib/onboarding-store';

const workspaceTypes: Array<{ id: WorkspaceType; label: string; description: string; icon: React.ReactNode }> = [
  { id: 'personal', label: 'Personal', description: 'Individual use', icon: <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg> },
  { id: 'startup', label: 'Startup', description: 'Small team', icon: <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg> },
  { id: 'agency', label: 'Agency', description: 'Client work', icon: <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg> },
  { id: 'enterprise', label: 'Enterprise', description: 'Large org', icon: <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 21h18M3 10h18M3 7l9-4 9 4M4 10h16v11H4V10z" /></svg> },
];

const brandColors = [
  { id: 'green', color: '#9CF35B', label: 'Trigent Green' },
  { id: 'blue', color: '#25C6F7', label: 'Ocean Blue' },
  { id: 'red', color: '#E93841', label: 'Bold Red' },
  { id: 'purple', color: '#A855F7', label: 'Royal Purple' },
  { id: 'orange', color: '#F97316', label: 'Sunset Orange' },
  { id: 'pink', color: '#EC4899', label: 'Hot Pink' },
  { id: 'teal', color: '#14B8A6', label: 'Teal' },
  { id: 'yellow', color: '#FACC15', label: 'Golden' },
];

export function WorkspaceStep() {
  const { data, setWorkspace, nextStep, prevStep, canProceed } = useOnboardingStore();
  const workspace = data.workspace;
  const [industrySearch, setIndustrySearch] = useState('');
  const [isExtractingTheme, setIsExtractingTheme] = useState(false);
  const [themeError, setThemeError] = useState<string | null>(null);
  const [customHexInput, setCustomHexInput] = useState('');
  const [secondaryHexInput, setSecondaryHexInput] = useState('');
  const [showCustomColor, setShowCustomColor] = useState(false);
  const [extractedPalette, setExtractedPalette] = useState<string[]>([]);

  const filteredIndustries = INDUSTRIES.filter(ind => 
    ind.label.toLowerCase().includes(industrySearch.toLowerCase())
  );

  // SUPABASE EDGE FUNCTION URL - Primary source for color extraction
  const EDGE_FUNCTION_URL = 'https://emiezzncbvmjiyadogng.supabase.co/functions/v1/extract-site-colors';

  // Extract brand colors from website URL - Edge Function first, then API fallback
  const extractThemeFromUrl = useCallback(async () => {
    const siteUrl = workspace?.siteUrl;
    if (!siteUrl) {
      setThemeError('Please enter a website URL first');
      return;
    }

    setIsExtractingTheme(true);
    setThemeError(null);

    try {
      // PRIMARY: Try Supabase Edge Function first (more powerful)
      console.log('[workspace-step] Trying edge function first...');
      
      const edgeResponse = await fetch(EDGE_FUNCTION_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''}`,
        },
        body: JSON.stringify({ url: siteUrl }),
      });

      if (edgeResponse.ok) {
        const edgeData = await edgeResponse.json();
        console.log('[workspace-step] Edge function response:', edgeData);

        if (edgeData.success && edgeData.palette && edgeData.palette.length > 0) {
          const primaryColor = edgeData.palette[0];
          const secondaryColor = edgeData.palette[1] || edgeData.palette[0];
          
          // Save both colors
          setWorkspace({ 
            brandColor: primaryColor,
            secondaryColor: secondaryColor,
            extractedPalette: edgeData.palette,
          });
          setCustomHexInput(primaryColor);
          setSecondaryHexInput(secondaryColor);
          setExtractedPalette(edgeData.palette);
          setShowCustomColor(true);
          setThemeError(null);
          setIsExtractingTheme(false);
          return;
        }
      }

      // FALLBACK: Try our Next.js API if edge function fails
      console.log('[workspace-step] Edge function failed, trying API fallback...');
      
      const response = await fetch('/api/extract-colors', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: siteUrl }),
      });

      const data = await response.json();
      console.log('[workspace-step] API response:', data);

      if (data.success && data.palette && data.palette.length > 0) {
        const primaryColor = data.palette[0];
        const secondaryColor = data.palette[1] || data.palette[0];
        
        setWorkspace({ 
          brandColor: primaryColor,
          secondaryColor: secondaryColor,
          extractedPalette: data.palette,
        });
        setCustomHexInput(primaryColor);
        setSecondaryHexInput(secondaryColor);
        setExtractedPalette(data.palette);
        setShowCustomColor(true);
        setThemeError(null);
      } else if (data.primaryColor) {
        setWorkspace({ brandColor: data.primaryColor });
        setCustomHexInput(data.primaryColor);
        setShowCustomColor(true);
        setThemeError(null);
      } else {
        // Last resort: Try favicon extraction
        console.log('[workspace-step] No colors from APIs, trying favicon...');
        await extractFromFavicon(siteUrl);
      }
    } catch (error) {
      console.error('Theme extraction failed:', error);
      await extractFromFavicon(siteUrl);
    } finally {
      setIsExtractingTheme(false);
    }
  }, [workspace?.siteUrl, setWorkspace]);

  // Fallback: Extract color from favicon
  const extractFromFavicon = useCallback(async (siteUrl: string) => {
    try {
      let url = siteUrl;
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        url = 'https://' + url;
      }

      const domain = new URL(url).hostname;
      const faviconUrl = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
      
      const img = new Image();
      img.crossOrigin = 'anonymous';
      
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error('Failed to load favicon'));
        img.src = faviconUrl;
      });

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Could not get canvas context');
      }
      
      canvas.width = 64;
      canvas.height = 64;
      ctx.drawImage(img, 0, 0, 64, 64);
      
      const imageData = ctx.getImageData(0, 0, 64, 64).data;
      const colorCounts: Record<string, number> = {};
      
      for (let i = 0; i < imageData.length; i += 4) {
        const r = imageData[i];
        const g = imageData[i + 1];
        const b = imageData[i + 2];
        const a = imageData[i + 3];
        
        // Skip transparent pixels
        if (a < 128) continue;
        // Skip white/near-white
        if (r > 240 && g > 240 && b > 240) continue;
        // Skip black/near-black
        if (r < 15 && g < 15 && b < 15) continue;
        // Skip grayscale
        const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
        if (maxDiff < 20) continue;
        
        const qr = Math.round(r / 32) * 32;
        const qg = Math.round(g / 32) * 32;
        const qb = Math.round(b / 32) * 32;
        const key = `${qr},${qg},${qb}`;
        colorCounts[key] = (colorCounts[key] || 0) + 1;
      }

      let maxCount = 0;
      let dominantColor = '';
      
      for (const [color, count] of Object.entries(colorCounts)) {
        if (count > maxCount) {
          maxCount = count;
          dominantColor = color;
        }
      }

      if (dominantColor && maxCount > 10) {
        const [r, g, b] = dominantColor.split(',').map(Number);
        const hex = `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
        setWorkspace({ brandColor: hex });
        setCustomHexInput(hex);
        setShowCustomColor(true);
        setThemeError(null);
        return;
      }
      
      // If favicon extraction also fails
      setThemeError('Could not auto-detect theme. Please select a color manually.');
    } catch (fallbackError) {
      // Log error but don't show raw error object
      const errorMessage = fallbackError instanceof Error ? fallbackError.message : 'Unknown error';
      console.warn('Favicon extraction failed:', errorMessage);
      setThemeError('Could not auto-detect theme. Please select a color manually.');
    }
  }, [setWorkspace]);

  // Find closest predefined brand color
  const findClosestBrandColor = (hex: string): string => {
    const hexToRgb = (h: string) => {
      const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h);
      return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
      } : { r: 0, g: 0, b: 0 };
    };

    const targetRgb = hexToRgb(hex);
    let minDistance = Infinity;
    let closest = brandColors[0].color;

    for (const bc of brandColors) {
      const bcRgb = hexToRgb(bc.color);
      const distance = Math.sqrt(
        Math.pow(targetRgb.r - bcRgb.r, 2) +
        Math.pow(targetRgb.g - bcRgb.g, 2) +
        Math.pow(targetRgb.b - bcRgb.b, 2)
      );
      if (distance < minDistance) {
        minDistance = distance;
        closest = bc.color;
      }
    }

    return closest;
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
          className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[#25C6F7] to-[#1ab4e0] mb-4"
        >
          <Building2 className="w-8 h-8 text-white" />
        </motion.div>
        <h2 className="text-3xl font-bold text-white">Create Your Workspace</h2>
        <p className="text-gray-400">
          All data, AI usage, and reports will attach to this workspace.
        </p>
      </div>

      {/* Form */}
      <div className="space-y-6">
        {/* Workspace Name */}
        <div className="space-y-2">
          <label className="text-sm font-medium text-gray-300">Workspace Name *</label>
          <Input
            placeholder="e.g., My Startup, Personal Research"
            value={workspace?.workspaceName || ''}
            onChange={(e) => setWorkspace({ workspaceName: e.target.value })}
            startContent={<Building2 className="w-4 h-4 text-gray-400" />}
            classNames={{
              input: 'bg-transparent text-white placeholder:text-gray-500',
              inputWrapper: 'bg-gray-900/50 border border-gray-800 hover:border-[#25C6F7]/50 focus-within:border-[#25C6F7] transition-colors'
            }}
            size="lg"
          />
        </div>

        {/* Business Name & URL (optional) */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-300">
              Business Name <span className="text-gray-500">(optional)</span>
            </label>
            <Input
              placeholder="Your company name"
              value={workspace?.businessName || ''}
              onChange={(e) => setWorkspace({ businessName: e.target.value })}
              classNames={{
                input: 'bg-transparent text-white placeholder:text-gray-500',
                inputWrapper: 'bg-gray-900/50 border border-gray-800 hover:border-[#25C6F7]/50 focus-within:border-[#25C6F7] transition-colors'
              }}
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium text-gray-300">
              Website URL <span className="text-gray-500">(optional)</span>
            </label>
            <Input
              placeholder="https://yoursite.com"
              value={workspace?.siteUrl || ''}
              onChange={(e) => setWorkspace({ siteUrl: e.target.value })}
              startContent={<Globe className="w-4 h-4 text-gray-400" />}
              classNames={{
                input: 'bg-transparent text-white placeholder:text-gray-500',
                inputWrapper: 'bg-gray-900/50 border border-gray-800 hover:border-[#25C6F7]/50 focus-within:border-[#25C6F7] transition-colors'
              }}
            />
          </div>
        </div>

        {/* Workspace Type */}
        <div className="space-y-3">
          <label className="text-sm font-medium text-gray-300">Workspace Type *</label>
          <div className="grid grid-cols-4 gap-3">
            {workspaceTypes.map((type) => (
              <motion.button
                key={type.id}
                type="button"
                onClick={() => setWorkspace({ workspaceType: type.id })}
                className={`p-4 rounded-xl border text-center transition-all ${
                  workspace?.workspaceType === type.id
                    ? 'bg-[#25C6F7]/10 border-[#25C6F7]/40 text-white'
                    : 'bg-gray-900/50 border-gray-800 text-gray-400 hover:border-gray-700 hover:bg-gray-900/70'
                }`}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <span className={`mb-2 block ${workspace?.workspaceType === type.id ? 'text-[#25C6F7]' : 'text-gray-500'}`}>
                  {type.icon}
                </span>
                <span className="font-medium text-sm block">{type.label}</span>
                <span className="text-xs text-gray-500">{type.description}</span>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Industry Selection */}
        <div className="space-y-3">
          <label className="text-sm font-medium text-gray-300">Industry *</label>
          <div className="relative">
            <Input
              placeholder="Search industry..."
              value={industrySearch}
              onChange={(e) => setIndustrySearch(e.target.value)}
              startContent={<Search className="w-4 h-4 text-gray-400" />}
              classNames={{
                input: 'bg-transparent text-white placeholder:text-gray-500',
                inputWrapper: 'bg-gray-900/50 border border-gray-800 hover:border-gray-700 focus-within:border-[#25C6F7] transition-colors'
              }}
            />
          </div>
          <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto custom-scrollbar">
            {filteredIndustries.map((industry) => (
              <motion.button
                key={industry.id}
                type="button"
                onClick={() => setWorkspace({ industry: industry.id })}
                className={`p-3 rounded-lg border text-left transition-all flex items-center gap-2 ${
                  workspace?.industry === industry.id
                    ? 'bg-[#25C6F7]/10 border-[#25C6F7] text-white'
                    : 'bg-gray-900/50 border-gray-800 text-gray-400 hover:border-gray-700'
                }`}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
              >
                <span>{industry.icon}</span>
                <span className="text-sm font-medium truncate">{industry.label}</span>
              </motion.button>
            ))}
          </div>
        </div>

        {/* Brand Color */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-sm font-medium text-gray-300 flex items-center gap-2">
              <Palette className="w-4 h-4" />
              Brand Color <span className="text-gray-500">(optional)</span>
            </label>
          </div>
          
          {/* Auto-detect button - visible only when URL is set */}
          {workspace?.siteUrl && (
            <motion.button
              onClick={extractThemeFromUrl}
              disabled={isExtractingTheme}
              className="w-full py-3 px-4 rounded-xl border border-gray-800 bg-gray-900/50 hover:bg-gray-900/70 hover:border-[#25C6F7]/50 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
            >
              {isExtractingTheme ? (
                <>
                  <Spinner size="sm" color="primary" />
                  <span className="text-gray-300 text-sm">Detecting theme...</span>
                </>
              ) : (
                <>
                  <Wand2 className="w-4 h-4 text-[#25C6F7]" />
                  <span className="text-gray-300 text-sm font-medium">Auto-detect from website</span>
                </>
              )}
            </motion.button>
          )}
          
          {themeError && (
            <p className="text-xs text-red-400">{themeError}</p>
          )}

          {/* Extracted Colors Display - Show when we have extracted colors */}
          {extractedPalette.length > 0 && showCustomColor && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-4 rounded-xl bg-gray-900/70 border border-[#25C6F7]/30"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium text-gray-300">Extracted from your website</span>
                <button
                  onClick={() => {
                    setExtractedPalette([]);
                    setShowCustomColor(false);
                    setCustomHexInput('');
                    setSecondaryHexInput('');
                  }}
                  className="text-xs text-gray-500 hover:text-gray-300"
                >
                  Clear
                </button>
              </div>
              
              {/* Primary & Secondary Colors */}
              <div className="grid grid-cols-2 gap-3 mb-3">
                <div className="space-y-1">
                  <span className="text-xs text-gray-400">Primary</span>
                  <div className="flex items-center gap-2">
                    <div 
                      className="w-10 h-10 rounded-lg border border-gray-700"
                      style={{ backgroundColor: customHexInput }}
                    />
                    <span className="text-sm font-mono text-gray-300">{customHexInput}</span>
                  </div>
                </div>
                {secondaryHexInput && secondaryHexInput !== customHexInput && (
                  <div className="space-y-1">
                    <span className="text-xs text-gray-400">Secondary</span>
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-10 h-10 rounded-lg border border-gray-700"
                        style={{ backgroundColor: secondaryHexInput }}
                      />
                      <span className="text-sm font-mono text-gray-300">{secondaryHexInput}</span>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Full Palette */}
              {extractedPalette.length > 2 && (
                <div className="space-y-2">
                  <span className="text-xs text-gray-400">Full palette (click to select)</span>
                  <div className="flex gap-2">
                    {extractedPalette.map((color, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setWorkspace({ brandColor: color });
                          setCustomHexInput(color);
                        }}
                        className={`w-8 h-8 rounded-lg border transition-all ${
                          customHexInput === color 
                            ? 'border-white scale-110' 
                            : 'border-gray-700 hover:border-gray-500 hover:scale-105'
                        }`}
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          )}
          
          {/* Preset Colors + Custom Option */}
          <div className="flex flex-wrap gap-3 items-center">
            {brandColors.map((color) => (
              <motion.button
                key={color.id}
                type="button"
                onClick={() => {
                  setWorkspace({ brandColor: color.color });
                  setShowCustomColor(false);
                  setCustomHexInput('');
                }}
                className={`w-12 h-12 rounded-xl transition-all ${
                  workspace?.brandColor === color.color && !showCustomColor
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-[#060703] scale-110'
                    : 'hover:scale-105'
                }`}
                style={{ backgroundColor: color.color }}
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
                title={color.label}
              />
            ))}
            
            {/* Custom Color Toggle */}
            <motion.button
              type="button"
              onClick={() => setShowCustomColor(!showCustomColor)}
              className={`w-12 h-12 rounded-xl border-2 border-dashed transition-all flex items-center justify-center ${
                showCustomColor
                  ? 'border-[#25C6F7] bg-[#25C6F7]/10'
                  : 'border-gray-700 hover:border-gray-600 bg-gray-900/50'
              }`}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              title="Custom color"
            >
              <Hash className={`w-5 h-5 ${showCustomColor ? 'text-[#25C6F7]' : 'text-gray-500'}`} />
            </motion.button>
          </div>
          
          {/* Custom Hex Input */}
          {showCustomColor && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-center gap-3"
            >
              <div className="relative flex-1">
                <Input
                  placeholder="Enter hex code (e.g., #FF5733)"
                  value={customHexInput}
                  onChange={(e) => {
                    let value = e.target.value.toUpperCase();
                    // Add # if not present
                    if (value && !value.startsWith('#')) {
                      value = '#' + value;
                    }
                    // Limit to 7 characters (#XXXXXX)
                    if (value.length <= 7) {
                      setCustomHexInput(value);
                      // Validate and apply if valid hex
                      if (/^#[0-9A-F]{6}$/i.test(value)) {
                        setWorkspace({ brandColor: value });
                      }
                    }
                  }}
                  startContent={
                    <div 
                      className="w-5 h-5 rounded border border-gray-700"
                      style={{ 
                        backgroundColor: /^#[0-9A-F]{6}$/i.test(customHexInput) 
                          ? customHexInput 
                          : '#1a1a1a' 
                      }}
                    />
                  }
                  classNames={{
                    input: 'bg-transparent text-white placeholder:text-gray-500 font-mono',
                    inputWrapper: 'bg-gray-900/50 border border-gray-800 hover:border-[#25C6F7]/50 focus-within:border-[#25C6F7] transition-colors'
                  }}
                />
              </div>
              {/^#[0-9A-F]{6}$/i.test(customHexInput) && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="flex items-center gap-2 text-[#9CF35B] text-sm"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Applied</span>
                </motion.div>
              )}
            </motion.div>
          )}
        </div>
      </div>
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
            ? 'bg-gradient-to-r from-[#25C6F7] to-[#1ab4e0] text-white'
            : 'bg-gray-800 text-gray-500'
        }`}
      >
        Continue
      </Button>
    </div>
    </>
  );
}
