import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'),
  title: 'TokenTrim by Meterline — Cut Your LLM API Bill',
  description:
    'Free LLM cost optimizer across OpenAI, Anthropic, Gemini, Mistral, DeepSeek, Groq, and Together AI. Estimate downgrade, routing, caching, batch, and committed-capacity savings without login.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-[#fafaf9] text-slate-900">{children}</body>
    </html>
  );
}
