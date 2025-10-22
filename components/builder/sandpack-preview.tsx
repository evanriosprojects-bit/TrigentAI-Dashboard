'use client';

import { useMemo } from 'react';
import {
  SandpackProvider,
  SandpackPreview,
} from '@codesandbox/sandpack-react';

interface SandpackPreviewWrapperProps {
  files: Record<string, string>;
  refreshKey: number;
}

// Detect which npm dependencies the generated code actually imports
function detectDependencies(files: Record<string, string>): Record<string, string> {
  const deps: Record<string, string> = {
    // Always include (small, commonly used)
    'lucide-react': 'latest',
    'clsx': 'latest',
    'tailwind-merge': 'latest',
  };

  const allCode = Object.values(files).join('\n');

  // Only add larger deps when detected in imports
  const optionalDeps: Record<string, string> = {
    'framer-motion': 'latest',
    'recharts': 'latest',
    'react-router-dom': 'latest',
    'class-variance-authority': 'latest',
    'date-fns': 'latest',
    'react-hook-form': 'latest',
    'zod': 'latest',
    '@hookform/resolvers': 'latest',
    'cmdk': 'latest',
    'react-icons': 'latest',
    'react-hot-toast': 'latest',
    'sonner': 'latest',
    '@tanstack/react-table': 'latest',
    'zustand': 'latest',
    '@radix-ui/react-slot': 'latest',
    '@radix-ui/react-dialog': 'latest',
    '@radix-ui/react-dropdown-menu': 'latest',
    '@radix-ui/react-tabs': 'latest',
    '@radix-ui/react-tooltip': 'latest',
    '@radix-ui/react-accordion': 'latest',
    '@radix-ui/react-select': 'latest',
    '@radix-ui/react-popover': 'latest',
    '@radix-ui/react-switch': 'latest',
    '@radix-ui/react-checkbox': 'latest',
  };

  for (const [pkg, version] of Object.entries(optionalDeps)) {
    // Check for exact or scoped import
    if (allCode.includes(`from '${pkg}`) || allCode.includes(`from "${pkg}`)) {
      deps[pkg] = version;
    }
  }

  return deps;
}

// Convert project files to Sandpack format + ensure entry point/CSS exist
function prepareSandpackFiles(projectFiles: Record<string, string>): Record<string, string> {
  const files: Record<string, string> = {};

  for (const [path, content] of Object.entries(projectFiles)) {
    const sandpackPath = path.startsWith('/') ? path : `/${path}`;
    files[sandpackPath] = content;
  }

  // Find which CSS file exists
  const cssImport = files['/src/index.css']
    ? 'import "./index.css";'
    : files['/src/styles.css']
      ? 'import "./styles.css";'
      : files['/src/globals.css']
        ? 'import "./globals.css";'
        : 'import "./index.css";';

  // Ensure React entry point exists
  if (!files['/src/index.tsx'] && !files['/src/main.tsx']) {
    files['/src/index.tsx'] = `import { createRoot } from "react-dom/client";
import App from "./App";
${cssImport}

const root = document.getElementById("root");
if (root) {
  createRoot(root).render(<App />);
}`;
  }

  // Ensure CSS exists (dark theme defaults)
  if (!files['/src/index.css'] && !files['/src/styles.css'] && !files['/src/globals.css']) {
    files['/src/index.css'] = `*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}
body {
  font-family: 'Geist Sans', Inter, system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
  background: #0a0a0a;
  color: #ffffff;
  -webkit-font-smoothing: antialiased;
}
code, pre, kbd, samp {
  font-family: 'Geist Mono', 'SF Mono', Menlo, monospace;
}
#root {
  min-height: 100vh;
}`;
  }

  return files;
}

export function SandpackPreviewWrapper({ files, refreshKey }: SandpackPreviewWrapperProps) {
  const sandpackFiles = useMemo(() => prepareSandpackFiles(files), [files]);
  const dependencies = useMemo(() => detectDependencies(files), [files]);

  return (
    <div className="sandpack-container">
      <SandpackProvider
        key={refreshKey}
        template="react-ts"
        files={sandpackFiles}
        customSetup={{
          dependencies,
        }}
        options={{
          externalResources: ['https://cdn.tailwindcss.com'],
        }}
        theme="dark"
      >
        <SandpackPreview
          showOpenInCodeSandbox={false}
          showRefreshButton={false}
          style={{
            height: '100%',
            width: '100%',
            border: 'none',
            borderRadius: 0,
          }}
        />
      </SandpackProvider>
    </div>
  );
}

export default SandpackPreviewWrapper;
