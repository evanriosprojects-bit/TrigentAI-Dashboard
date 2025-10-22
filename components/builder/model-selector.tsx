'use client';

import { useState, useEffect, useRef } from 'react';
import { useBuilderStore, type ModelConfig, type ProviderConfig } from '@/lib/builder-store';
import { ChevronDown, ChevronRight, Check, Lock, DollarSign } from 'lucide-react';
import { PROVIDER_ICON_MAP } from './provider-icons';

const PROVIDER_COLORS: Record<string, string> = {
  openai: '#10a37f',
  anthropic: '#d97706',
  google: '#4285f4',
  openrouter: '#f43f5e',
  xai: '#8b5cf6',
};

function PriceBadge({ dollarSigns }: { dollarSigns: number }) {
  if (dollarSigns === 0) {
    return (
      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400">
        FREE
      </span>
    );
  }
  return (
    <span className="flex items-center gap-px text-gray-500">
      {Array.from({ length: 5 }).map((_, i) => (
        <DollarSign
          key={i}
          className={`w-2.5 h-2.5 ${i < dollarSigns ? 'text-amber-400/80' : 'text-gray-700'}`}
        />
      ))}
    </span>
  );
}

function ProviderSubmenu({
  provider,
  selectedModel,
  onSelect,
}: {
  provider: ProviderConfig;
  selectedModel: ModelConfig | null;
  onSelect: (model: ModelConfig) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const modelCount = provider.models.length;

  return (
    <div className="relative">
      <button
        onClick={() => provider.enabled && setIsOpen(!isOpen)}
        className={`w-full flex items-center gap-2 px-3 py-2 text-left transition-all ${
          provider.enabled
            ? 'text-gray-300 hover:bg-gray-800/40'
            : 'text-gray-600 cursor-not-allowed'
        }`}
      >
        {(() => {
          const Icon = PROVIDER_ICON_MAP[provider.id];
          return Icon ? (
            <Icon size={14} className="flex-shrink-0" />
          ) : (
            <div
              className="w-3.5 h-3.5 rounded-full flex-shrink-0"
              style={{ backgroundColor: PROVIDER_COLORS[provider.id] || '#666' }}
            />
          );
        })()}
        <span className="flex-1 text-xs font-medium">{provider.displayName}</span>
        <span className="text-[10px] text-gray-500">{modelCount} models</span>
        {!provider.enabled && <Lock className="w-3 h-3 text-gray-600" />}
        {provider.enabled && (
          <ChevronRight className={`w-3 h-3 text-gray-500 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
        )}
      </button>

      {/* Inline accordion models list */}
      {isOpen && provider.enabled && (
        <div className="bg-gray-900/30 border-y border-gray-800/20">
          {provider.models.map((model) => (
            <button
              key={model.name}
              onClick={() => onSelect(model)}
              className={`w-full flex items-center gap-2 pl-7 pr-3 py-2 text-left transition-all ${
                selectedModel?.name === model.name
                  ? 'bg-[#9CF35B]/10 text-[#9CF35B]'
                  : 'text-gray-300 hover:bg-gray-800/40'
              }`}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs truncate">{model.displayName}</span>
                  {model.tag && (
                    <span className="text-[9px] px-1 py-0.5 rounded bg-gray-700/50 text-gray-400 whitespace-nowrap">
                      {model.tag}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] text-gray-600">
                    {model.contextWindow >= 1000000
                      ? `${(model.contextWindow / 1000000).toFixed(0)}M`
                      : `${(model.contextWindow / 1000).toFixed(0)}K`} ctx
                  </span>
                </div>
              </div>
              <PriceBadge dollarSigns={model.dollarSigns} />
              {selectedModel?.name === model.name && (
                <Check className="w-3.5 h-3.5 text-[#9CF35B] flex-shrink-0" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ModelSelector({ dropDirection = 'up' }: { dropDirection?: 'up' | 'down' }) {
  const { selectedModel, providers, setSelectedModel, setProviders, setAvailableModels } = useBuilderStore();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Fetch models on mount
  useEffect(() => {
    async function fetchModels() {
      try {
        const res = await fetch('/api/builder/models');
        if (res.ok) {
          const data = await res.json();
          setProviders(data.providers);
          const allModels = data.providers.flatMap((p: ProviderConfig) => p.models);
          setAvailableModels(allModels);
        }
      } catch (err) {
        console.error('Failed to fetch models:', err);
      }
    }
    fetchModels();
  }, [setProviders, setAvailableModels]);

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  const handleSelect = (model: ModelConfig) => {
    setSelectedModel(model);
    setIsOpen(false);
  };

  const primaryProviders = providers.filter((p) => !p.secondary);
  const secondaryProviders = providers.filter((p) => p.secondary);

  return (
    <div className="relative" ref={containerRef}>
      {/* Trigger — compact pill button for the controls row */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 h-7 max-w-[140px] px-2 rounded-md border border-gray-700/50 bg-gray-800/30 hover:bg-gray-800/60 transition-all text-xs"
      >
        {selectedModel ? (
          <>
            {(() => {
              const Icon = PROVIDER_ICON_MAP[selectedModel.provider];
              return Icon ? (
                <Icon size={12} className="flex-shrink-0" />
              ) : (
                <div
                  className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: PROVIDER_COLORS[selectedModel.provider] || '#9CF35B' }}
                />
              );
            })()}
            <span className="text-gray-200 truncate text-[11px]">{selectedModel.displayName}</span>
          </>
        ) : (
          <span className="text-gray-500 text-[11px]">Model</span>
        )}
        <ChevronDown className={`w-3 h-3 text-gray-500 flex-shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown */}
      {isOpen && (
        <div className={`absolute ${dropDirection === 'up' ? 'bottom-full mb-1' : 'top-full mt-1'} left-0 w-72 bg-[#0a0b04] rounded-xl border border-gray-800/50 shadow-2xl z-50 overflow-hidden`}>
          <div className="px-3 py-2 border-b border-gray-800/30">
            <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">Cloud Models</p>
          </div>

          <div className="max-h-80 overflow-y-auto custom-scrollbar py-1">
            {/* Primary providers */}
            {primaryProviders.map((provider) => (
              <ProviderSubmenu
                key={provider.id}
                provider={provider}
                selectedModel={selectedModel}
                onSelect={handleSelect}
              />
            ))}

            {/* Secondary providers */}
            {secondaryProviders.length > 0 && (
              <>
                <div className="px-3 py-1.5 mt-1 border-t border-gray-800/30">
                  <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Other Providers</p>
                </div>
                {secondaryProviders.map((provider) => (
                  <ProviderSubmenu
                    key={provider.id}
                    provider={provider}
                    selectedModel={selectedModel}
                    onSelect={handleSelect}
                  />
                ))}
              </>
            )}

            {providers.length === 0 && (
              <div className="px-3 py-6 text-center">
                <p className="text-xs text-gray-500">Loading models...</p>
              </div>
            )}
          </div>

          <div className="px-3 py-2 border-t border-gray-800/30">
            <p className="text-[10px] text-gray-600">
              <Lock className="w-2.5 h-2.5 inline mr-1" />
              Add API keys in .env.local to enable
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
