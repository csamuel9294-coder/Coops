"use client";

import { useState, useEffect } from 'react';
import { Progress as UIProgress } from '@/components/ui/progress';
import { useLanguage } from './language-provider';

interface SplashScreenProps {
  onComplete: () => void;
}

export default function SplashScreen({ onComplete }: SplashScreenProps) {
  const { t } = useLanguage();
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const duration = 4000;
    const interval = 40;
    const increment = 100 / (duration / interval);

    const timer = setInterval(() => {
      setProgress((oldProgress) => {
        const newProgress = oldProgress + increment;
        if (newProgress >= 100) {
          clearInterval(timer);
          setTimeout(onComplete, 200);
          return 100;
        }
        return newProgress;
      });
    }, interval);

    return () => clearInterval(timer);
  }, [onComplete]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-primary text-white p-6 overflow-hidden">
      <div className="absolute inset-0 opacity-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-72 h-72 bg-white rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-accent rounded-full blur-3xl animate-pulse delay-700"></div>
      </div>

      <div className="relative z-10 flex flex-col items-center space-y-8 max-w-md w-full text-center">
        <div className="relative">
          <div className="p-8 rounded-full bg-white/20 backdrop-blur-md shadow-2xl ring-4 ring-white/30 animate-bounce">
            <svg 
              viewBox="0 0 24 24" 
              fill="none" 
              stroke="currentColor" 
              strokeWidth="2" 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              className="w-20 h-20 text-white"
            >
              <path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 13.1V16c0 .6.4 1 1 1h2" />
              <circle cx="7" cy="17" r="2" />
              <circle cx="17" cy="17" r="2" />
              <path d="M5 10V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5" />
              <path d="M8 10V3" strokeDasharray="2 2" />
              <path d="M12 10V3" strokeDasharray="2 2" />
              <path d="M16 10V3" strokeDasharray="2 2" />
              <circle cx="12" cy="13" r="1" className="animate-ping" />
              <circle cx="9" cy="11" r="0.5" className="animate-ping delay-300" />
              <circle cx="15" cy="11" r="0.5" className="animate-ping delay-500" />
            </svg>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-black tracking-tight leading-none uppercase">
            {t.companyName}
          </h1>
          <p className="text-sm font-medium tracking-widest opacity-80 uppercase">
            {t.appName}
          </p>
        </div>

        <div className="w-full space-y-4">
          <UIProgress value={progress} className="h-2 bg-white/20" />
          <div className="flex justify-between items-center text-xs font-bold tracking-widest opacity-70 uppercase">
            <span>{t.initializing}</span>
            <span>{Math.round(progress)}%</span>
          </div>
        </div>
      </div>
      
      <div className="absolute bottom-8 text-[10px] tracking-[0.2em] opacity-40 uppercase">
        {t.footerInfo}
      </div>
    </div>
  );
}
