"use client";

import { useMemo, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  ArrowLeft, 
  Car, 
  Clock, 
  Droplets,
  Wind,
  Zap,
  ShieldCheck,
  Building2,
  Users,
  TrendingUp
} from 'lucide-react';
import { BRANCHES, SECTIONS } from '@/lib/types';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageToggle } from '@/components/language-toggle';
import { useLanguage } from '@/components/language-provider';
import { useFirestore, useCollection } from '@/firebase';
import { collection, query, where } from 'firebase/firestore';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid 
} from 'recharts';
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";

export default function ActivityOverviewPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [currentTime, setCurrentTime] = useState<Date | null>(null);

  useEffect(() => {
    setCurrentTime(new Date());
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="min-h-svh bg-background flex flex-col text-foreground">
      <header className="bg-card/50 backdrop-blur-xl border-b border-white/5 p-4 sticky top-0 z-30">
        <div className="container mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" className="text-white/60 hover:text-white hover:bg-white/10" onClick={() => router.push('/')}>
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-sm font-black tracking-[0.2em] text-primary uppercase">{t.appName}</h1>
              <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest">
                {t.branchesActivityOverview}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <h2 className="text-lg font-black tracking-tight text-white uppercase">{t.branchesActivityOverview}</h2>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block mr-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-primary">
                <Clock className="w-3 h-3" />
                <span>{currentTime?.toLocaleTimeString()}</span>
              </div>
            </div>
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="flex-1 container mx-auto p-6 space-y-12 animate-in-fade">
        <TooltipProvider>
          <div className="space-y-12">
            {/* Live Status Table */}
            <div className="space-y-4">
              <div className="flex items-center gap-3 px-1">
                <div className="p-2 rounded-lg bg-primary/10 border border-primary/20">
                  <Car className="w-5 h-5 text-primary" />
                </div>
                <h3 className="text-sm font-black text-white/60 uppercase tracking-[0.2em]">Branch Section Live View</h3>
              </div>
              <Card className="glass-morphism border-white/5 overflow-hidden">
                <Table>
                  <TableHeader className="bg-white/5">
                    <TableRow className="border-white/10 hover:bg-transparent h-16">
                      <TableHead className="w-[180px] text-[10px] font-black uppercase tracking-[0.2em] text-white/40 border-r border-white/5 pl-6">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-primary" />
                          {t.common.branchName}
                        </div>
                      </TableHead>
                      {SECTIONS.map((section) => (
                        <TableHead key={section.id} className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">
                          <div className="flex items-center gap-2">
                            {section.id === 'wash-bay' && <Droplets className="w-4 h-4 text-blue-400" />}
                            {section.id === 'dry-bay' && <Wind className="w-4 h-4 text-purple-400" />}
                            {section.id === 'interior-clean' && <Zap className="w-4 h-4 text-amber-400" />}
                            {section.id === 'quality-check' && <ShieldCheck className="w-4 h-4 text-green-400" />}
                            {t.sections[section.id as keyof typeof t.sections]}
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {BRANCHES.map((branch) => (
                      <BranchLiveRow 
                        key={branch.id} 
                        branchId={branch.id} 
                        currentTime={currentTime}
                      />
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </div>

            {/* Performance Analytics Table */}
            <div className="space-y-4">
              <div className="flex items-center gap-3 px-1">
                <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <TrendingUp className="w-5 h-5 text-amber-500" />
                </div>
                <h3 className="text-sm font-black text-white/60 uppercase tracking-[0.2em]">Daily Performance Analytics</h3>
              </div>
              <Card className="glass-morphism border-white/5 overflow-hidden">
                <Table>
                  <TableHeader className="bg-white/5">
                    <TableRow className="border-white/10 hover:bg-transparent h-16">
                      <TableHead className="w-[240px] text-[10px] font-black uppercase tracking-[0.2em] text-white/40 border-r border-white/5 pl-6">
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4 text-primary" />
                          {t.common.branchName}
                        </div>
                      </TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-white/40">
                        <div className="flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-primary" />
                          {t.dashboard.performance} (6:30 AM — 9:30 PM Avg. Minutes)
                        </div>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {BRANCHES.map((branch) => (
                      <BranchPerformanceRow 
                        key={branch.id} 
                        branchId={branch.id} 
                      />
                    ))}
                  </TableBody>
                </Table>
              </Card>
            </div>
          </div>
        </TooltipProvider>
      </main>

      <footer className="p-6 text-center text-[10px] tracking-[0.4em] font-black text-white/10 uppercase mt-auto">
        {t.footerInfo}
      </footer>
    </div>
  );
}

function BranchLiveRow({ branchId, currentTime }: { branchId: string, currentTime: Date | null }) {
  const db = useFirestore();
  const { t } = useLanguage();
  const branchName = t.branches[branchId as keyof typeof t.branches];

  const statusMap: Record<string, string> = {
    'wash-bay': 'waiting',
    'dry-bay': 'waiting-dry',
    'interior-clean': 'waiting-interior',
    'quality-check': 'waiting-qc'
  };

  const activeJobsQuery = useMemo(() => {
    if (!db) return null;
    return query(
      collection(db, 'branches', branchId, 'jobs'),
      where('status', 'in', [
        'wash-bay', 'dry-bay', 'interior-clean', 'quality-check',
        'waiting', 'waiting-dry', 'waiting-interior', 'waiting-qc'
      ])
    );
  }, [db, branchId]);

  const { data: allJobs } = useCollection(activeJobsQuery);

  const getVehiclesInStage = (stageId: string) => {
    return allJobs?.filter(job => (job as any).status === stageId) || [];
  };

  const getQueueForStage = (stageId: string) => {
    const waitingStatus = statusMap[stageId];
    return allJobs?.filter(job => (job as any).status === waitingStatus) || [];
  };

  const formatElapsedTime = (startTimeStr: string) => {
    if (!startTimeStr) return '0:00';
    const start = new Date(startTimeStr).getTime();
    const now = currentTime?.getTime() || Date.now();
    const seconds = Math.max(0, Math.floor((now - start) / 1000));
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getQueueWaitTime = (job: any, stageId: string) => {
    let entryTime = job.checkInTime;
    if (stageId === 'dry-bay' && job.washBay?.endTime) entryTime = job.washBay.endTime;
    if (stageId === 'interior-clean' && job.dryBay?.endTime) entryTime = job.dryBay.endTime;
    if (stageId === 'quality-check') {
      entryTime = job.interiorClean?.endTime || job.dryBay?.endTime || job.checkInTime;
    }
    return formatElapsedTime(entryTime);
  };

  const getLaneName = (laneId: string) => {
    if (!laneId) return '';
    const sectionName = t.login.sections[laneId as keyof typeof t.login.sections];
    if (sectionName && sectionName.toLowerCase().includes('lane')) {
      return sectionName.split('Lane').pop()?.trim() || sectionName;
    }
    return sectionName || '';
  };

  return (
    <TableRow className="border-white/5 hover:bg-white/5 transition-colors group min-h-[120px]">
      <TableCell className="font-black text-white border-r border-white/5 uppercase tracking-tight pl-6">
        <div className="flex flex-col gap-1.5">
          <span>{branchName}</span>
          <div className="flex items-center gap-1.5">
            <div className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
            <span className="text-[10px] text-primary/80 font-bold tracking-widest uppercase">
              {allJobs?.length || 0} {t.common.active}
            </span>
          </div>
        </div>
      </TableCell>
      {SECTIONS.map((section) => {
        const activeVehicles = getVehiclesInStage(section.id);
        const queueVehicles = getQueueForStage(section.id);
        const hasActivity = activeVehicles.length > 0 || queueVehicles.length > 0;

        return (
          <TableCell key={section.id} className="align-top py-4">
            <div className="flex flex-col gap-3">
              {activeVehicles.map((job: any) => (
                <div 
                  key={job.id} 
                  className={cn(
                    "flex flex-col p-2.5 rounded-lg border animate-in-fade shadow-sm space-y-1.5",
                    section.id === 'wash-bay' ? "bg-blue-500/10 border-blue-500/30 text-blue-400" :
                    section.id === 'dry-bay' ? "bg-purple-500/10 border-purple-500/30 text-purple-400" :
                    section.id === 'interior-clean' ? "bg-amber-500/10 border-amber-500/30 text-amber-400" :
                    "bg-green-500/10 border-green-500/30 text-green-400"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-white/5 pb-1">
                    <span className="font-mono font-black text-sm tracking-widest">{job.registration}</span>
                    <Car className="w-3.5 h-3.5 opacity-50" />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-2 text-[9px] font-black uppercase tracking-widest">
                    {job.laneId && section.id !== 'quality-check' && (
                      <div className="flex flex-col">
                        <span className="opacity-40">{t.common.lane}</span>
                        <span className="text-white">{getLaneName(job.laneId)}</span>
                      </div>
                    )}
                    <div className="flex flex-col">
                      <span className="opacity-40">{t.common.total}</span>
                      <span className="text-primary">{formatElapsedTime(job.checkInTime)}</span>
                    </div>
                  </div>
                </div>
              ))}

              {queueVehicles.length > 0 && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-2 px-3 py-2 rounded-md bg-white/5 border border-white/10 cursor-help group/queue transition-all hover:border-primary/50">
                      <Users className="w-3.5 h-3.5 text-white/20 group-hover/queue:text-primary transition-colors" />
                      <div className="flex flex-col">
                        <span className="text-[9px] font-black text-white/40 uppercase tracking-widest leading-none mb-0.5">
                          {t.common.queue}: <span className="text-primary">{queueVehicles.length}</span>
                        </span>
                        <span className="text-[8px] font-mono text-white/20">{t.common.waiting}</span>
                      </div>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent className="bg-popover border-white/10 p-4 shadow-2xl min-w-[240px]">
                    <div className="space-y-3">
                      <p className="text-[10px] font-black uppercase tracking-widest text-primary border-b border-white/5 pb-2">
                        {t.common.vehiclesWaiting}
                      </p>
                      <div className="space-y-2">
                        {queueVehicles.map((job: any) => (
                          <div key={job.id} className="flex flex-col p-2 bg-white/5 rounded-lg border border-white/5">
                            <div className="flex items-center justify-between mb-1.5">
                              <span className="font-mono text-xs font-black text-white">{job.registration}</span>
                              <div className="h-1 w-1 rounded-full bg-primary" />
                            </div>
                            <div className="flex items-center justify-between text-[8px] font-black uppercase tracking-widest">
                              <div className="flex flex-col">
                                <span className="text-white/30">{t.common.totalTime}</span>
                                <span className="text-primary">{formatElapsedTime(job.checkInTime)}</span>
                              </div>
                              <div className="flex flex-col text-right">
                                <span className="text-white/30">{t.common.queueTime}</span>
                                <span className="text-white/60">{getQueueWaitTime(job, section.id)}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </TooltipContent>
                </Tooltip>
              )}

              {!hasActivity && (
                <div className="text-[9px] font-bold text-white/5 uppercase tracking-[0.2em] py-2">
                  {t.common.empty}
                </div>
              )}
            </div>
          </TableCell>
        );
      })}
    </TableRow>
  );
}

function BranchPerformanceRow({ branchId }: { branchId: string }) {
  const db = useFirestore();
  const { t } = useLanguage();
  const branchName = t.branches[branchId as keyof typeof t.branches];

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }, []);

  const completedJobsQuery = useMemo(() => {
    if (!db) return null;
    return query(
      collection(db, 'branches', branchId, 'jobs'),
      where('status', '==', 'completed'),
      where('completedTime', '>=', todayStart)
    );
  }, [db, branchId, todayStart]);

  const { data: completedJobs } = useCollection(completedJobsQuery);

  const hourlyPerformance = useMemo(() => {
    const hours = [
      '06:30', '07:30', '08:30', '09:30', '10:30', '11:30', '12:30', '13:30',
      '14:30', '15:30', '16:30', '17:30', '18:30', '19:30', '20:30', '21:30'
    ];
    
    return hours.map(label => {
      const [h] = label.split(':').map(Number);
      const jobsInHour = completedJobs?.filter(job => {
        const completedDate = new Date(job.completedTime);
        return completedDate.getHours() === h;
      }) || [];
      
      const avg = jobsInHour.length > 0 
        ? Math.round(jobsInHour.reduce((acc, curr) => acc + (curr.totalDuration || 0), 0) / jobsInHour.length / 60)
        : 0;
        
      return { 
        time: label, 
        duration: avg 
      };
    });
  }, [completedJobs]);

  const chartConfig = {
    duration: {
      label: t.station.duration,
      color: "hsl(var(--primary))",
    },
  } satisfies ChartConfig;

  return (
    <TableRow className="border-white/5 hover:bg-white/5 transition-colors h-32">
      <TableCell className="w-[240px] font-black text-white border-r border-white/5 uppercase tracking-tight bg-white/[0.02] pl-6">
        {branchName}
      </TableCell>
      <TableCell className="p-4">
        <div className="h-20 w-full">
          <ChartContainer config={chartConfig}>
            <LineChart data={hourlyPerformance} margin={{ top: 10, right: 30, left: 10, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="rgba(255,255,255,0.05)" />
              <XAxis 
                dataKey="time" 
                tick={{ fontSize: 9, fill: 'rgba(255,255,255,0.4)', fontWeight: 'bold' }}
                interval={1}
                axisLine={false}
                tickLine={false}
              />
              <ChartTooltip content={<ChartTooltipContent hideLabel />} />
              <Line 
                type="monotone" 
                dataKey="duration" 
                stroke="var(--color-duration)" 
                strokeWidth={3} 
                dot={{ r: 2, fill: "var(--color-duration)", strokeWidth: 0 }}
                activeDot={{ r: 5, strokeWidth: 0 }}
              />
            </LineChart>
          </ChartContainer>
        </div>
      </TableCell>
    </TableRow>
  );
}
