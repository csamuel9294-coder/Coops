
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  ArrowLeft, 
  Zap, 
  Rocket, 
  Sparkles, 
  Armchair, 
  ChevronRight,
  Clock,
  Calendar as CalendarIcon,
  Search,
  Check,
  History,
  Car,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageToggle } from '@/components/language-toggle';
import { useLanguage } from '@/components/language-provider';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from '@/lib/utils';
import { collection, addDoc, query, orderBy, where } from 'firebase/firestore';
import { useFirestore, useCollection } from '@/firebase';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

export default function CashierPage() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const searchParams = useSearchParams();
  const branchId = searchParams.get('branch') || 'pos';
  const branchName = t.branches[branchId as keyof typeof t.branches];
  const { toast } = useToast();
  const db = useFirestore();

  const [regLetters, setRegLetters] = useState('');
  const [regNumbers, setRegNumbers] = useState('');
  const [vehicleType, setVehicleType] = useState<string>('');
  const [vehicleColor, setVehicleColor] = useState<string>('');
  const [selectedService, setSelectedService] = useState<'express' | 'express-plus' | 'super' | null>(null);
  const [logSearch, setLogSearch] = useState('');
  
  // Extra Services
  const [addInterior, setAddInterior] = useState(false);
  const [buffHeadlights, setBuffHeadlights] = useState(false);
  const [engineWash, setEngineWash] = useState(false);
  const [armorAll, setArmorAll] = useState(false);
  const [extraDirty, setExtraDirty] = useState(false);

  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    setCurrentTime(new Date());
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Log Query - Fetch jobs for today
  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }, []);

  const jobsQuery = useMemo(() => {
    if (!db) return null;
    return query(
      collection(db, 'branches', branchId, 'jobs'),
      where('checkInTime', '>=', todayStart),
      orderBy('checkInTime', 'desc')
    );
  }, [db, branchId, todayStart]);

  const { data: dailyJobs } = useCollection(jobsQuery);

  const filteredJobs = useMemo(() => {
    if (!dailyJobs) return [];
    return dailyJobs.filter(job => 
      job.registration.toLowerCase().includes(logSearch.toLowerCase())
    );
  }, [dailyJobs, logSearch]);

  const averageServiceTime = useMemo(() => {
    if (!dailyJobs) return 0;
    const completedJobs = dailyJobs.filter(job => job.completedTime && job.totalDuration);
    if (completedJobs.length === 0) return 0;
    const total = completedJobs.reduce((acc, job) => acc + (job.totalDuration || 0), 0);
    return Math.round(total / completedJobs.length);
  }, [dailyJobs]);

  const formatDuration = (seconds: number) => {
    if (seconds === 0) return '--';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const handleLettersChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/[^a-zA-Z]/g, '').toUpperCase();
    if (val.length <= 3) {
      setRegLetters(val);
    }
  };

  const handleNumbersChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/[^0-9]/g, '');
    if (val.length <= 4) {
      setRegNumbers(val);
    }
  };

  const hasAnySelection = selectedService !== null || addInterior || buffHeadlights || engineWash || armorAll || extraDirty;

  const handleSendToQueue = () => {
    if (!regLetters || !regNumbers || !hasAnySelection || !vehicleType || !vehicleColor) return;
    setIsConfirmOpen(true);
  };

  const confirmSend = async () => {
    if (!db) return;
    const fullReg = `${regLetters} ${regNumbers}`;
    
    let status = 'waiting';
    const isWashService = !!selectedService;
    const hasExteriorExtras = buffHeadlights || engineWash || armorAll || extraDirty;
    
    if (!isWashService && !hasExteriorExtras && addInterior) {
      status = 'waiting-interior';
    }

    const jobData = {
      registration: fullReg,
      vehicleType: vehicleType,
      vehicleColor: vehicleColor,
      service: selectedService || null,
      additionalInterior: addInterior,
      buffHeadlights: buffHeadlights,
      engineWash: engineWash,
      armorAll: armorAll,
      extraDirty: extraDirty,
      branchId: branchId,
      status: status,
      checkInTime: new Date().toISOString(),
    };

    addDoc(collection(db, 'branches', branchId, 'jobs'), jobData)
      .catch(async (serverError) => {
        const permissionError = new FirestorePermissionError({
          path: `branches/${branchId}/jobs`,
          operation: 'create',
          requestResourceData: jobData,
        });
        errorEmitter.emit('permission-error', permissionError);
      });

    toast({
      title: t.cashier.successToast.replace('{reg}', fullReg),
      description: `${branchName} - ${getServiceDisplayText()}`,
    });

    // Reset all fields
    setRegLetters('');
    setRegNumbers('');
    setVehicleType('');
    setVehicleColor('');
    setSelectedService(null);
    setAddInterior(false);
    setBuffHeadlights(false);
    setEngineWash(false);
    setArmorAll(false);
    setExtraDirty(false);
    setIsConfirmOpen(false);
  };

  if (!isMounted || !currentTime) return <div className="min-h-svh bg-background" />;

  const formattedDate = currentTime.toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const getServiceDisplayText = (job?: any) => {
    const data = job || { 
      service: selectedService, 
      additionalInterior: addInterior, 
      buffHeadlights, 
      engineWash, 
      armorAll,
      extraDirty
    };

    const isInteriorOnly = !data.service && data.additionalInterior && !data.buffHeadlights && !data.engineWash && !data.armorAll && !data.extraDirty;
    
    if (isInteriorOnly) {
      return t.cashier['interior-only'];
    }

    let mainText = "";
    if (data.service) {
      mainText = t.cashier[data.service as keyof typeof t.cashier];
    }
    
    const extras = [];
    if (data.additionalInterior) extras.push(t.cashier.additionalInterior);
    if (data.buffHeadlights) extras.push(t.cashier.buffHeadlights);
    if (data.engineWash) extras.push(t.cashier.engineWash);
    if (data.armorAll) extras.push(t.cashier.armorAll);
    if (data.extraDirty) extras.push(t.cashier.extraDirty);

    if (mainText && extras.length > 0) {
      return mainText + ' + ' + extras.join(' + ');
    } else if (mainText) {
      return mainText;
    } else if (extras.length > 0) {
      return extras.join(' + ');
    }
    
    return '';
  };

  const vehicleTypes = ['car', 'small-suv', 'large-suv', 'van-other'];
  const vehicleColors = ['white', 'black', 'silver', 'gray', 'blue', 'red', 'green', 'yellow', 'orange', 'brown', 'other'];

  const formatTime = (isoString?: string) => {
    if (!isoString) return null;
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Logic for conditional dialog titles and text
  const isWashQueue = !!selectedService;
  const isInteriorQueueOnly = !selectedService && addInterior;

  return (
    <div className="min-h-svh bg-background flex flex-col text-foreground">
      <header className="bg-card/50 backdrop-blur-xl border-b border-white/5 p-4 sticky top-0 z-30">
        <div className="container mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" className="text-white/60 hover:text-white hover:bg-white/10" onClick={() => router.push(`/login?branch=${branchId}`)}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="hidden md:block">
              <h1 className="text-sm font-black tracking-[0.2em] text-primary uppercase">{t.appName}</h1>
              <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest">
                {branchName} • {t.login.sections.cashier}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <h2 className="text-lg font-black tracking-tight text-white uppercase">{t.cashier.title}</h2>
            <div className="flex items-center gap-2 text-[10px] text-white/40 font-bold">
              <CalendarIcon className="w-3 h-3" />
              <span>{formattedDate}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block mr-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-primary">
                <Clock className="w-3 h-3" />
                <span>{currentTime.toLocaleTimeString()}</span>
              </div>
            </div>
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto p-6 max-w-4xl space-y-12 animate-in-fade">
        {/* Entry Area */}
        <section className="max-w-2xl mx-auto space-y-8">
          <div className="space-y-6">
            <div className="space-y-3">
              <Label className="text-sm font-bold text-white/60 uppercase tracking-widest px-1">
                {t.cashier.regLabel}
              </Label>
              <div className="flex items-center gap-3">
                <div className="flex-1 flex items-center bg-white/5 border-white/10 rounded-2xl p-1 focus-within:ring-2 ring-primary/20 transition-all h-24">
                  <Input
                    value={regLetters}
                    onChange={handleLettersChange}
                    placeholder="ABC"
                    className="!text-[55px] font-black text-center border-none bg-transparent tracking-widest placeholder:text-white/10 h-full w-1/2 uppercase"
                  />
                  <div className="h-12 w-px bg-white/10" />
                  <Input
                    value={regNumbers}
                    onChange={handleNumbersChange}
                    placeholder="1234"
                    className="!text-[55px] font-black text-center border-none bg-transparent tracking-widest placeholder:text-white/10 h-full w-1/2"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-sm font-bold text-white/60 uppercase tracking-widest px-1">
                  {t.cashier.vehicleTypeLabel}
                </Label>
                <Select value={vehicleType} onValueChange={setVehicleType}>
                  <SelectTrigger className="h-24 bg-white/5 border-white/10 rounded-xl text-white font-bold text-lg">
                    <SelectValue placeholder={t.cashier.vehicleTypeLabel} />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicleTypes.map((type) => (
                      <SelectItem key={type} value={type} className="font-bold text-lg">
                        {t.cashier.types[type as keyof typeof t.cashier.types]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-sm font-bold text-white/60 uppercase tracking-widest px-1">
                  {t.cashier.vehicleColorLabel}
                </Label>
                <Select value={vehicleColor} onValueChange={setVehicleColor}>
                  <SelectTrigger className="h-24 bg-white/5 border-white/10 rounded-xl text-white font-bold text-lg">
                    <SelectValue placeholder={t.cashier.vehicleColorLabel} />
                  </SelectTrigger>
                  <SelectContent>
                    {vehicleColors.map((color) => (
                      <SelectItem key={color} value={color} className="font-bold text-lg">
                        {t.cashier.colors[color as keyof typeof t.cashier.colors]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <Label className="text-sm font-bold text-white/60 uppercase tracking-widest px-1">
              {t.cashier.serviceLabel}
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <ServiceButton 
                active={selectedService === 'express'} 
                onClick={() => setSelectedService(selectedService === 'express' ? null : 'express')}
                icon={<Zap className="w-5 h-5" />}
                label={t.cashier['express']}
                color="bg-blue-500/10 text-blue-400 border-blue-500/20"
              />
              <ServiceButton 
                active={selectedService === 'express-plus'} 
                onClick={() => setSelectedService(selectedService === 'express-plus' ? null : 'express-plus')}
                icon={<Rocket className="w-5 h-5" />}
                label={t.cashier['express-plus']}
                color="bg-purple-500/10 text-purple-400 border-purple-500/20"
              />
              <ServiceButton 
                active={selectedService === 'super'} 
                onClick={() => setSelectedService(selectedService === 'super' ? null : 'super')}
                icon={<Sparkles className="w-5 h-5" />}
                label={t.cashier['super']}
                color="bg-amber-500/10 text-amber-400 border-amber-500/20"
              />
            </div>
          </div>

          <div className="space-y-4">
            <Label className="text-sm font-bold text-white/60 uppercase tracking-widest px-1">
              {t.cashier.extraServicesLabel}
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <ExtraServiceToggle 
                active={addInterior} 
                onClick={() => setAddInterior(!addInterior)}
                icon={<Armchair className="w-4 h-4" />}
                label={t.cashier.additionalInterior}
              />
              <ExtraServiceToggle 
                active={buffHeadlights} 
                onClick={() => setBuffHeadlights(!buffHeadlights)}
                icon={<Search className="w-4 h-4" />}
                label={t.cashier.buffHeadlights}
              />
              <ExtraServiceToggle 
                active={engineWash} 
                onClick={() => setEngineWash(!engineWash)}
                icon={<Zap className="w-4 h-4" />}
                label={t.cashier.engineWash}
              />
              <ExtraServiceToggle 
                active={armorAll} 
                onClick={() => setArmorAll(!armorAll)}
                icon={<Check className="w-4 h-4" />}
                label={t.cashier.armorAll}
              />
              <ExtraServiceToggle 
                active={extraDirty} 
                onClick={() => setExtraDirty(!extraDirty)}
                icon={<AlertCircle className="w-4 h-4" />}
                label={t.cashier.extraDirty}
              />
            </div>
          </div>

          <Button 
            className="w-full h-20 rounded-3xl text-2xl font-black uppercase tracking-tighter bg-primary hover:bg-primary/90 text-primary-foreground shadow-2xl shadow-primary/20 transition-all active:scale-[0.98] disabled:opacity-20 mt-8"
            disabled={!regLetters || !regNumbers || !hasAnySelection || !vehicleType || !vehicleColor}
            onClick={handleSendToQueue}
          >
            {t.cashier.sendToQueue}
            <ChevronRight className="w-8 h-8 ml-2" />
          </Button>
        </section>

        {/* Daily Log Section */}
        <section className="space-y-6 pt-12 border-t border-white/5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20">
                <History className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h3 className="text-xl font-black text-white uppercase tracking-tight">{t.common.dailyLog}</h3>
                <p className="text-xs text-white/40 font-bold uppercase tracking-widest">{t.common.servicedToday}</p>
              </div>
            </div>

            {/* Service Time Average */}
            <div className="flex flex-col items-center bg-white/5 border border-white/10 rounded-2xl px-6 py-2 shadow-inner">
              <div className="flex items-center gap-2 mb-0.5">
                <TrendingUp className="w-3 h-3 text-primary" />
                <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.1em]">
                  {t.cashier.serviceTimeAverage}
                </span>
              </div>
              <span className="text-xl font-black text-primary font-mono tabular-nums leading-none">
                {formatDuration(averageServiceTime)}
              </span>
            </div>
            
            <div className="relative w-full md:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/20" />
              <Input 
                placeholder={t.common.searchPlaceholder} 
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                className="pl-10 bg-white/5 border-white/10 text-white placeholder:text-white/20"
              />
            </div>
          </div>

          <Card className="glass-morphism border-white/5 overflow-hidden">
            <Table>
              <TableHeader className="bg-white/5">
                <TableRow className="border-white/10 hover:bg-transparent">
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.common.registration}</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.common.vehicleInfo}</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.common.services}</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.common.timeIn}</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.common.timeOut}</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.common.totalTimeInWash}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredJobs.length > 0 ? (
                  filteredJobs.map((job) => (
                    <TableRow key={job.id} className="border-white/5 hover:bg-white/5 transition-colors group">
                      <TableCell className="font-mono font-black text-lg text-primary uppercase tracking-wider">
                        {job.registration}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <p className="text-xs font-bold text-white/80 uppercase">
                            {t.cashier.types[job.vehicleType as keyof typeof t.cashier.types]}
                          </p>
                          <div className="flex items-center gap-1.5">
                            <div className="w-2 h-2 rounded-full border border-white/20" style={{ backgroundColor: job.vehicleColor !== 'other' ? job.vehicleColor : undefined }} />
                            <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">
                              {t.cashier.colors[job.vehicleColor as keyof typeof t.cashier.colors]}
                            </span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[200px]">
                        <p className="text-[10px] font-bold text-white/60 leading-tight uppercase">
                          {getServiceDisplayText(job)}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs font-mono font-medium text-white/40">
                        {formatTime(job.checkInTime)}
                      </TableCell>
                      <TableCell>
                        {job.completedTime ? (
                          <span className="text-xs font-mono font-black text-green-400">
                            {formatTime(job.completedTime)}
                          </span>
                        ) : (
                          <span className="text-[10px] font-black text-primary/40 uppercase flex items-center gap-1.5 animate-pulse">
                            <Clock className="w-3 h-3" />
                            {t.common.inProgress}
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs font-mono font-black text-primary">
                        {job.totalDuration ? formatDuration(job.totalDuration) : '--'}
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={6} className="h-32 text-center">
                      <div className="flex flex-col items-center gap-2 opacity-20">
                        <Car className="w-8 h-8" />
                        <p className="text-xs font-bold uppercase tracking-[0.2em]">{t.common.noVehiclesFound}</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </section>
      </main>

      <AlertDialog open={isConfirmOpen} onOpenChange={setIsConfirmOpen}>
        <AlertDialogContent className="glass-morphism border-white/20">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white uppercase font-black tracking-tight">
              {isWashQueue ? t.cashier.confirmHeaderWash : isInteriorQueueOnly ? t.cashier.confirmHeaderInterior : t.cashier.confirmHeader}
            </AlertDialogTitle>
            <AlertDialogDescription asChild className="text-white/60 font-medium">
              <div className="space-y-4 pt-2">
                <p>
                  {isWashQueue ? t.cashier.confirmTextWash : isInteriorQueueOnly ? t.cashier.confirmTextInterior : t.cashier.confirmText}
                </p>
                <div className="bg-white/5 p-6 rounded-2xl space-y-4 border border-white/10">
                  <div className="flex flex-col gap-4">
                    <p className="text-[55px] font-black text-white tracking-[0.2em] uppercase leading-none">
                      {regLetters} {regNumbers}
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="px-3 py-1 rounded-lg bg-primary/20 text-primary border border-primary/30 uppercase text-xs font-black">
                        {t.cashier.types[vehicleType as keyof typeof t.cashier.types]}
                      </span>
                      <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-white/5 border border-white/10">
                        <div className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: vehicleColor !== 'other' ? vehicleColor : undefined }} />
                        <p className="text-xs font-black text-white/60 uppercase tracking-widest">
                          {t.cashier.colors[vehicleColor as keyof typeof t.cashier.colors]}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-white/10">
                    <p className="text-primary text-xl font-black uppercase tracking-tight">
                      {getServiceDisplayText()}
                    </p>
                  </div>
                </div>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-6">
            <AlertDialogCancel className="bg-white/5 border-white/10 text-white hover:bg-white/10 h-12 uppercase font-bold tracking-widest">
              {t.login.backLabel}
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmSend} className="bg-primary text-primary-foreground font-black h-12 uppercase tracking-widest">
              {t.cashier.sendToQueueConfirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <footer className="p-6 text-center text-[10px] tracking-[0.4em] font-black text-white/10 uppercase mt-auto">
        {t.footerInfo}
      </footer>
    </div>
  );
}

function ServiceButton({ active, onClick, icon, label, color }: any) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "relative flex flex-col items-center justify-center p-4 rounded-2xl border-2 transition-all duration-300 gap-2 group",
        active 
          ? `${color} ring-4 ring-white/10 scale-[1.02]` 
          : "bg-white/5 border-white/5 text-white/40 grayscale hover:grayscale-0 hover:bg-white/10"
      )}
    >
      <div className={cn(
        "p-2 rounded-xl transition-transform duration-300",
        active ? "scale-110 bg-white/10" : "group-hover:scale-110"
      )}>
        {icon}
      </div>
      <span className="text-[10px] font-black uppercase tracking-tight text-center leading-tight">
        {label}
      </span>
    </button>
  );
}

function ExtraServiceToggle({ active, onClick, icon, label }: any) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 p-4 rounded-xl border transition-all duration-200 text-left",
        active 
          ? "bg-primary/20 border-primary text-primary shadow-lg shadow-primary/5" 
          : "bg-white/5 border-white/5 text-white/40 hover:bg-white/10 hover:border-white/10"
      )}
    >
      <div className={cn(
        "p-2 rounded-lg",
        active ? "bg-primary/20" : "bg-white/5"
      )}>
        {icon}
      </div>
      <span className="text-xs font-bold uppercase tracking-widest flex-1">
        {label}
      </span>
      {active && (
        <div className="w-2 h-2 rounded-full bg-primary animate-pulse" />
      )}
    </button>
  );
}
