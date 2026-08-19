'use client';

import type { ReactNode } from 'react';
import { SignedIn, SignedOut } from '@clerk/nextjs';
import { usePathname } from 'next/navigation';
import { ArrowRight, FileSearch2, ShieldCheck, Sparkles } from 'lucide-react';
import { SignInButton } from '@clerk/nextjs';

export default function AuthShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isAuthRoute =
    pathname === '/sign-in' ||
    pathname.startsWith('/sign-in/') ||
    pathname === '/sign-up' ||
    pathname.startsWith('/sign-up/');

  if (isAuthRoute) {
    return children;
  }

  return (
    <>
      <SignedOut>
        <main className="relative flex min-h-[calc(100dvh-4rem)] items-center justify-center overflow-hidden bg-slate-50 px-6 py-16 text-center">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(99,102,241,0.16),_transparent_42%)]" />
          <div className="relative max-w-3xl">
            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-xl shadow-indigo-200">
              <FileSearch2 className="size-6" />
            </div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-indigo-600">
              Understand documents faster
            </p>
            <h1 className="mt-4 text-4xl font-bold tracking-[-0.04em] text-slate-950 sm:text-6xl">
              Turn any PDF into a conversation.
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
              Upload your document, ask questions in plain English, and get
              clear answers grounded in the source.
            </p>
            <SignInButton mode="redirect">
              <button className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-slate-950 px-6 text-sm font-semibold text-white shadow-lg transition hover:-translate-y-0.5 hover:bg-slate-800">
                Start reading smarter
                <ArrowRight className="size-4" />
              </button>
            </SignInButton>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-3 text-sm text-slate-500">
              <span className="inline-flex items-center gap-2">
                <Sparkles className="size-4 text-indigo-500" /> AI-powered search
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="size-4 text-emerald-500" /> Private workspace
              </span>
            </div>
          </div>
        </main>
      </SignedOut>
      <SignedIn>{children}</SignedIn>
    </>
  );
}
