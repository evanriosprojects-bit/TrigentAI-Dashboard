import type { Metadata, Viewport } from 'next';
import { GeistSans } from 'geist/font/sans';
import { GeistMono } from 'geist/font/mono';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'TrigentAI - AI-Powered Business Intelligence Platform',
  description: 'Transform your business with AI-powered insights, automation, and growth strategies.',
  keywords: ['AI', 'Business Intelligence', 'Automation', 'Growth Analytics', 'Dashboard'],
  authors: [{ name: 'TrigentAI Team' }],
  icons: {
    icon: [
      { url: '/Trigent AI Logo.svg', type: 'image/svg+xml' },
    ],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/Trigent AI Logo.svg" type="image/svg+xml" />
      </head>
      <body className={`${GeistSans.className} ${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}