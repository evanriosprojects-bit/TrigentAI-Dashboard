'use client';

import { useEffect, useState, useRef } from 'react';

interface TaskSequence {
  status: string;
  lines: string[];
}

const TASK_SEQUENCES: TaskSequence[] = [
  {
    status: 'Analyzing your data',
    lines: [
      'Reading document contents...',
      'Extracting key information...',
      'Identifying data patterns...',
      'Processing business metrics...',
      'Generating insights...',
    ],
  },
  {
    status: 'Building visualizations',
    lines: [
      'Analyzing data structure...',
      'Selecting optimal chart types...',
      'Calculating aggregations...',
      'Preparing data series...',
      'Rendering visualizations...',
    ],
  },
  {
    status: 'Generating recommendations',
    lines: [
      'Reviewing business context...',
      'Comparing industry benchmarks...',
      'Identifying growth opportunities...',
      'Prioritizing action items...',
      'Finalizing recommendations...',
    ],
  },
];

const LoadingAnimation = ({ progress }: { progress: number }) => (
  <div className="relative w-6 h-6">
    <svg
      viewBox="0 0 240 240"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full"
      aria-label={`Loading progress: ${Math.round(progress)}%`}
    >
      <title>Loading Progress Indicator</title>

      <defs>
        <mask id="progress-mask">
          <rect width="240" height="240" fill="black" />
          <circle
            r="120"
            cx="120"
            cy="120"
            fill="white"
            strokeDasharray={`${(progress / 100) * 754}, 754`}
            transform="rotate(-90 120 120)"
          />
        </mask>
      </defs>

      <style>
        {`
          @keyframes rotate-cw {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          @keyframes rotate-ccw {
            from { transform: rotate(360deg); }
            to { transform: rotate(0deg); }
          }
          .g-spin circle {
            transform-origin: 120px 120px;
          }
          .g-spin circle:nth-child(1) { animation: rotate-cw 8s linear infinite; }
          .g-spin circle:nth-child(2) { animation: rotate-ccw 8s linear infinite; }
          .g-spin circle:nth-child(3) { animation: rotate-cw 8s linear infinite; }
          .g-spin circle:nth-child(4) { animation: rotate-ccw 8s linear infinite; }
          .g-spin circle:nth-child(5) { animation: rotate-cw 8s linear infinite; }
          .g-spin circle:nth-child(6) { animation: rotate-ccw 8s linear infinite; }

          .g-spin circle:nth-child(2n) { animation-delay: 0.2s; }
          .g-spin circle:nth-child(3n) { animation-delay: 0.3s; }
        `}
      </style>

      <g
        className="g-spin"
        strokeWidth="16"
        strokeDasharray="18% 40%"
        mask="url(#progress-mask)"
      >
        <circle r="150" cx="120" cy="120" stroke="#E93841" opacity="0.95" />
        <circle r="130" cx="120" cy="120" stroke="#25C6F7" opacity="0.95" />
        <circle r="110" cx="120" cy="120" stroke="#9CF35B" opacity="0.95" />
        <circle r="90" cx="120" cy="120" stroke="#A855F7" opacity="0.95" />
        <circle r="70" cx="120" cy="120" stroke="#FACC15" opacity="0.95" />
        <circle r="50" cx="120" cy="120" stroke="#EC4899" opacity="0.95" />
      </g>
    </svg>
  </div>
);

interface AILoadingStateProps {
  customSequences?: TaskSequence[];
}

export function AILoadingState({ customSequences }: AILoadingStateProps) {
  const sequences = customSequences || TASK_SEQUENCES;
  const [sequenceIndex, setSequenceIndex] = useState(0);
  const [visibleLines, setVisibleLines] = useState<Array<{ text: string; number: number }>>([]);
  const [scrollPosition, setScrollPosition] = useState(0);
  const codeContainerRef = useRef<HTMLDivElement>(null);
  const lineHeight = 28;

  const currentSequence = sequences[sequenceIndex];
  const totalLines = currentSequence.lines.length;

  useEffect(() => {
    const initialLines = [];
    for (let i = 0; i < Math.min(3, totalLines); i++) {
      initialLines.push({
        text: currentSequence.lines[i],
        number: i + 1,
      });
    }
    setVisibleLines(initialLines);
    setScrollPosition(0);
  }, [sequenceIndex, currentSequence.lines, totalLines]);

  useEffect(() => {
    const advanceTimer = setInterval(() => {
      const firstVisibleLineIndex = Math.floor(scrollPosition / lineHeight);
      const nextLineIndex = (firstVisibleLineIndex + 3) % totalLines;

      if (nextLineIndex < firstVisibleLineIndex && nextLineIndex !== 0) {
        setSequenceIndex((prevIndex) => (prevIndex + 1) % sequences.length);
        return;
      }

      if (nextLineIndex >= visibleLines.length && nextLineIndex < totalLines) {
        setVisibleLines((prevLines) => [
          ...prevLines,
          {
            text: currentSequence.lines[nextLineIndex],
            number: nextLineIndex + 1,
          },
        ]);
      }

      setScrollPosition((prevPosition) => prevPosition + lineHeight);
    }, 1500);

    return () => clearInterval(advanceTimer);
  }, [scrollPosition, visibleLines, totalLines, sequenceIndex, currentSequence.lines, lineHeight, sequences.length]);

  useEffect(() => {
    if (codeContainerRef.current) {
      codeContainerRef.current.scrollTop = scrollPosition;
    }
  }, [scrollPosition]);

  return (
    <div className="flex items-center justify-center w-full py-8">
      <div className="space-y-4 w-full max-w-sm">
        <div className="ml-2 flex items-center space-x-3 text-gray-300 font-medium">
          <LoadingAnimation progress={(sequenceIndex / sequences.length) * 100} />
          <span className="text-sm">{currentSequence.status}...</span>
        </div>

        <div className="relative">
          <div
            ref={codeContainerRef}
            className="font-mono text-xs overflow-hidden w-full h-[84px] relative rounded-lg bg-gray-900/50"
            style={{ scrollBehavior: 'smooth' }}
          >
            <div>
              {visibleLines.map((line) => (
                <div
                  key={`${line.number}-${line.text}`}
                  className="flex h-[28px] items-center px-3"
                >
                  <div className="text-gray-500 pr-3 select-none w-6 text-right">
                    {line.number}
                  </div>
                  <div className="text-gray-300 flex-1 ml-1">{line.text}</div>
                </div>
              ))}
            </div>
          </div>

          <div
            className="absolute top-0 left-0 right-0 bottom-0 pointer-events-none rounded-lg"
            style={{
              background: 'linear-gradient(to bottom, rgba(6,7,3,0.9) 0%, rgba(6,7,3,0.5) 30%, transparent 100%)',
            }}
          />
        </div>
      </div>
    </div>
  );
}

export default AILoadingState;
