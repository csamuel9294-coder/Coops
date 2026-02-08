
"use client";

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, BarChart2, LayoutDashboard } from 'lucide-react';
import { BRANCHES } from '@/lib/types';
import SplashScreen from '@/components/splash-screen';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageToggle } from '@/components/language-toggle';
import { useLanguage } from '@/components/language-provider';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

export default function Home() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const [showSplash, setShowSplash] = useState<boolean | null>(null);
  const [currentTime, setCurrentTime] = useState<Date | null>(null);

  useEffect(() => {
    // Check if splash screen has been shown in this session
    const hasSeenSplash = sessionStorage.getItem('hasSeenSplash');
    if (hasSeenSplash === 'true') {
      setShowSplash(false);
    } else {
      setShowSplash(true);
    }

    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleSplashComplete = () => {
    sessionStorage.setItem('hasSeenSplash', 'true');
    setShowSplash(false);
  };

  if (showSplash === null) {
    return <div className="min-h-svh bg-background" />;
  }

  if (showSplash) {
    return <SplashScreen onComplete={handleSplashComplete} />;
  }

  return (
    <div className="min-h-svh flex flex-col bg-background transition-colors duration-300 overflow-x-hidden">
      {/* Header Utilities */}
      <div className="absolute top-4 right-6 flex items-center gap-4 z-30">
        <LanguageToggle />
        <ThemeToggle />
        <div className="text-right hidden lg:block">
          {currentTime ? (
            <div className="space-y-0.5">
              <p className="text-[10px] md:text-xs font-bold text-primary tracking-tight uppercase">
                {currentTime.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}
              </p>
              <p className="text-[10px] font-mono font-medium text-white/60">
                {currentTime.toLocaleTimeString()}
              </p>
            </div>
          ) : (
            <div className="h-10 w-32 bg-white/10 animate-pulse rounded" />
          )}
        </div>
      </div>

      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-6 container mx-auto">
        <div className="text-center mb-12 space-y-2">
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white uppercase tracking-tighter">
            {t.companyName}
          </h1>
          <p className="text-lg md:text-xl font-medium text-primary tracking-[0.1em] md:tracking-[0.2em] uppercase">
            {t.appName}
          </p>
        </div>

        <div className="w-full max-w-5xl">
          <h2 className="text-center text-sm md:text-lg font-bold text-white/70 uppercase tracking-widest mb-6 md:mb-8">
            {t.chooseBranch}
          </h2>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6 mb-12">
            {BRANCHES.map((branch) => (
              <button
                key={branch.id}
                onClick={() => router.push(`/login?branch=${branch.id}`)}
                className={cn(
                  "group relative aspect-square rounded-2xl p-4 md:p-6 flex flex-col items-center justify-center transition-all duration-300 hover:scale-105 hover:shadow-2xl shadow-lg border-4 border-white",
                  branch.color
                )}
              >
                <MapPin className={cn("w-8 h-8 md:w-10 md:h-10 mb-2 md:mb-4 opacity-40 transition-transform duration-300 group-hover:scale-110", branch.textColor)} />
                <span className={cn(
                  "text-sm md:text-lg font-black text-center leading-tight uppercase drop-shadow-sm transition-transform duration-300 group-hover:scale-110 group-hover:-translate-y-1",
                  branch.textColor
                )}>
                  {t.branches[branch.id as keyof typeof t.branches]}
                </span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap justify-center items-center gap-4 md:gap-6">
            <Button 
              variant="outline" 
              size="sm"
              className="bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10 rounded-full px-8 h-12 font-bold uppercase tracking-widest text-xs transition-all shadow-xl"
              onClick={() => router.push('/activity-overview')}
            >
              <BarChart2 className="w-5 h-5 mr-3" />
              {t.branchesActivityOverview}
            </Button>

            <Button 
              variant="outline" 
              size="sm"
              className="bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10 rounded-full px-8 h-12 font-bold uppercase tracking-widest text-xs transition-all shadow-xl"
              onClick={() => router.push('/kpi')}
            >
              <LayoutDashboard className="w-5 h-5 mr-3" />
              {t.common.kpiAndMetrics}
            </Button>
          </div>
        </div>
      </main>

      <footer className="p-6 text-center text-[10px] tracking-[0.3em] font-bold text-white/30 uppercase">
        {t.footerInfo}
      </footer>
    </div>
  );
}
