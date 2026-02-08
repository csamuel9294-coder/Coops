
"use client";

import { useSearchParams, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BRANCHES } from '@/lib/types';
import { BRANCH_PINS } from '@/lib/auth-config';
import { ArrowLeft, Lock, ClipboardList, PenTool } from 'lucide-react';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageToggle } from '@/components/language-toggle';
import { useLanguage } from '@/components/language-provider';
import { useToast } from '@/hooks/use-toast';

export default function LoginPage() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const branchId = searchParams.get('branch') || '';
  
  const [selectedSection, setSelectedSection] = useState('');
  const [pin, setPin] = useState('');
  const [currentTime, setCurrentTime] = useState<Date | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    
    const correctPin = BRANCH_PINS[branchId]?.[selectedSection];
    
    if (pin === correctPin) {
      if (selectedSection === 'cashier') {
        router.push(`/check-in?branch=${branchId}`);
      } else {
        // Map UI lane IDs to base stage IDs
        let stageId = 'wash-bay';
        if (selectedSection.startsWith('dry')) stageId = 'dry-bay';
        if (selectedSection.startsWith('int')) stageId = 'interior-clean';
        if (selectedSection === 'qc') stageId = 'quality-check';
        
        router.push(`/station/${stageId}?branch=${branchId}&lane=${selectedSection}`);
      }
    } else {
      toast({
        variant: "destructive",
        title: t.login.invalidPin,
        description: t.login.invalidPinDesc,
      });
      setPin('');
    }
  };

  const branch = BRANCHES.find(b => b.id === branchId);
  const branchName = branch ? t.branches[branch.id as keyof typeof t.branches] : 'System';

  const loginSections = [
    'cashier',
    'wash-1',
    'wash-2',
    'dry-1',
    'dry-2',
    'int-1',
    'int-2',
    'qc'
  ];

  return (
    <div className="min-h-svh flex flex-col items-center justify-center p-6 bg-background transition-colors duration-300 relative overflow-hidden">
      {/* Date and Time Display */}
      <div className="absolute top-4 right-6 text-right z-30">
        <div className="flex items-center gap-4 mb-2">
          <LanguageToggle />
          <ThemeToggle />
        </div>
        {currentTime && (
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
        )}
      </div>

      <div className="w-full max-w-md space-y-4">
        <div className="text-center space-y-2 mb-6">
          <div className="relative inline-block">
            <div className="p-4 rounded-full bg-primary/20 backdrop-blur-md border border-primary/30 shadow-2xl relative z-10">
              <ClipboardList className="w-12 h-12 text-primary" />
              <div className="absolute -bottom-1 -right-1 animate-bounce">
                <PenTool className="w-6 h-6 text-accent" />
              </div>
            </div>
          </div>
          <h1 className="text-2xl font-black text-white uppercase tracking-tighter">
            {t.appName}
          </h1>
        </div>

        <Card className="glass-morphism animate-in-fade border-white/20">
          <CardHeader className="text-center pb-2">
            <CardTitle className="text-2xl font-black text-white tracking-tight uppercase">
              {t.login.title}
            </CardTitle>
            <CardDescription className="font-bold text-primary">
              {branchName} Terminal
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-6">
              {/* Section Selection */}
              <div className="space-y-2">
                <Label className="text-white/80">{t.login.selectSection}</Label>
                <Select value={selectedSection} onValueChange={setSelectedSection}>
                  <SelectTrigger className="bg-white/5 border-white/10 text-white h-12">
                    <SelectValue placeholder={t.login.selectSection} />
                  </SelectTrigger>
                  <SelectContent>
                    {loginSections.map(sec => (
                      <SelectItem key={sec} value={sec}>
                        {t.login.sections[sec as keyof typeof t.login.sections]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="pin" className="flex items-center gap-2 text-white/80">
                  <Lock className="w-4 h-4" /> {t.login.pin}
                </Label>
                <Input 
                  id="pin" 
                  type="password" 
                  placeholder="••••" 
                  required 
                  maxLength={4} 
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/[^0-9]/g, ''))}
                  className="text-center tracking-[1em] text-2xl font-black bg-white/5 border-white/10 text-white h-12" 
                />
              </div>

              <Button 
                type="submit" 
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground h-12 text-lg font-bold mt-4 uppercase transition-all duration-300 shadow-lg"
                disabled={!selectedSection || pin.length !== 4}
              >
                {t.login.signIn}
              </Button>
            </form>
          </CardContent>
          <CardFooter>
            <Button variant="ghost" className="w-full gap-2 text-white/40 hover:text-white hover:bg-white/5" onClick={() => router.push('/')}>
              <ArrowLeft className="w-4 h-4" /> {t.login.back}
            </Button>
          </CardFooter>
        </Card>
      </div>

      <footer className="absolute bottom-6 p-6 text-center text-[10px] tracking-[0.3em] font-bold text-white/30 uppercase">
        {t.footerInfo}
      </footer>
    </div>
  );
}
