'use client';

import { useState, useEffect } from 'react';

// Rotating verbs for streaming states (matching Dyad's approach)
const INITIAL_VERBS = ['thinking', 'pondering', 'contemplating', 'analyzing', 'considering', 'reflecting', 'processing'];
const STREAMING_VERBS = ['crafting', 'weaving', 'assembling', 'composing', 'building', 'generating', 'writing'];

function useRotatingVerb(verbs: string[], intervalMs = 2500) {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % verbs.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [verbs, intervalMs]);
  return verbs[index];
}

export function StreamingAnimation({ variant = 'initial' }: { variant?: 'initial' | 'streaming' }) {
  const verbs = variant === 'initial' ? INITIAL_VERBS : STREAMING_VERBS;
  const verb = useRotatingVerb(verbs, 2200);

  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-gray-400">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#9CF35B]/50 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#9CF35B]/80" />
      </span>
      <span className="transition-opacity duration-300">{verb}</span>
      <span className="animate-pulse">...</span>
    </span>
  );
}
