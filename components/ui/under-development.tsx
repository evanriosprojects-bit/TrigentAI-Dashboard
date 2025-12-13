'use client';

import { Card, CardBody } from '@heroui/react';
import { TrigentLogo } from '@/components/ui/trigent-logo';
import { Wrench, Sparkles, Rocket } from 'lucide-react';

export function UnderDevelopment() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 via-blue-50 to-indigo-50 dark:from-gray-900 dark:via-purple-950 dark:to-indigo-950 p-4">
      <Card className="max-w-2xl w-full shadow-2xl">
        <CardBody className="p-8 md:p-12 text-center">
          <div className="flex justify-center mb-8 animate-pulse">
            <TrigentLogo className="h-20 w-20" />
          </div>
          
          <div className="flex justify-center gap-4 mb-6">
            <div className="animate-bounce" style={{ animationDelay: '0ms' }}>
              <Wrench className="h-8 w-8 text-purple-500" />
            </div>
            <div className="animate-bounce" style={{ animationDelay: '150ms' }}>
              <Sparkles className="h-8 w-8 text-blue-500" />
            </div>
            <div className="animate-bounce" style={{ animationDelay: '300ms' }}>
              <Rocket className="h-8 w-8 text-indigo-500" />
            </div>
          </div>

          <h1 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-purple-600 via-blue-600 to-indigo-600 bg-clip-text text-transparent">
            Exciting Things Coming Soon!
          </h1>
          
          <p className="text-xl md:text-2xl text-gray-700 dark:text-gray-300 mb-6">
            Our AI Agents are Under Development
          </p>
          
          <div className="space-y-4 text-gray-600 dark:text-gray-400 mb-8">
            <p className="text-lg">
              We&apos;re working hard to bring you an amazing AI-powered experience with our three intelligent agents:
            </p>
            
            <div className="grid md:grid-cols-3 gap-4 mt-6">
              <div className="p-4 rounded-lg bg-purple-100 dark:bg-purple-900/30">
                <h3 className="font-semibold text-purple-700 dark:text-purple-300 mb-2">BI Agent</h3>
                <p className="text-sm">Business Intelligence & Analytics</p>
              </div>
              <div className="p-4 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                <h3 className="font-semibold text-blue-700 dark:text-blue-300 mb-2">AI Agent</h3>
                <p className="text-sm">Workflow Automation & Content</p>
              </div>
              <div className="p-4 rounded-lg bg-indigo-100 dark:bg-indigo-900/30">
                <h3 className="font-semibold text-indigo-700 dark:text-indigo-300 mb-2">GX Agent</h3>
                <p className="text-sm">Growth Intelligence & Strategy</p>
              </div>
            </div>
          </div>

          <div className="text-center">
            <p className="text-lg font-medium text-gray-800 dark:text-gray-200 mb-2">
              🚀 Launching Very Soon!
            </p>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Stay tuned for the future of AI-powered business intelligence
            </p>
          </div>

          <div className="mt-8 pt-8 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Made with ❤️ by the TrigentAI Team
            </p>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
