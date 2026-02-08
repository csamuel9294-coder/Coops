
"use client";

import { useMemo, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  ArrowLeft, 
  Car, 
  Clock, 
  TrendingUp,
  LayoutDashboard,
  BarChart3,
  Activity,
  Calendar as CalendarIcon,
  ChevronUp,
  Timer,
  LayoutGrid,
  Zap,
  Wind,
  Droplets,
  Filter
} from 'lucide-react';
import { BRANCHES } from '@/lib/types';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageToggle } from '@/components/language-toggle';
import { useLanguage } from '@/components/language-provider';
import { useFirestore } from '@/firebase';
import { collection, query, where, onSnapshot, orderBy } from 'firebase/firestore';
import { format, startOfMonth, endOfMonth, startOfDay, endOfDay, subDays } from 'date-fns';
import { cn } from '@/lib/utils';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from '@/hooks/use-toast';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from '@/components/ui/checkbox';

const BRANCH_ABBREVIATIONS: Record<string, string> = {
  'el-socorro': 'ELS',
  'brentwood': 'BW',
  'four-roads': '4R',
  'nagar': 'Nag',
  'piarco': 'Pia',
  'pos': 'POS',
  'tobago': 'TGO',
  'twin-walls': 'TW'
};

export default function KPIPage() {
  const router = useRouter();
  const { t, lang } = useLanguage();
  const { toast } = useToast();
  const db = useFirestore();
  const [allJobs, setAllJobs] = useState<any[]>([]);
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  
  const [startDate, setStartDate] = useState<Date | undefined>(startOfMonth(new Date()));
  const [endDate, setEndDate] = useState<Date | undefined>(endOfMonth(new Date()));

  // Branch filter state for the table ONLY
  const [selectedBranchIds, setSelectedBranchIds] = useState<string[]>(BRANCHES.map(b => b.id));

  useEffect(() => {
    setCurrentTime(new Date());
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!db || !startDate || !endDate) return;

    const fromIso = startOfDay(startDate).toISOString();
    const toIso = endOfDay(endDate).toISOString();

    const unsubscribes = BRANCHES.map(branch => {
      const q = query(
        collection(db, 'branches', branch.id, 'jobs'),
        where('status', '==', 'completed'),
        where('checkInTime', '>=', fromIso),
        where('checkInTime', '<=', toIso),
        orderBy('checkInTime', 'desc')
      );
      
      return onSnapshot(q, (snapshot) => {
        setAllJobs(prev => {
          const otherJobs = prev.filter(j => j.branchId !== branch.id);
          const branchJobs = snapshot.docs.map(doc => ({ 
            ...doc.data(), 
            id: doc.id, 
            branchId: branch.id 
          }));
          return [...otherJobs, ...branchJobs];
        });
      }, (error) => {
        console.error(`Error fetching branch ${branch.id}:`, error);
      });
    });

    return () => unsubscribes.forEach(unsub => unsub());
  }, [db, startDate, endDate]);

  const stats = useMemo(() => {
    const totalVehicles = allJobs.length;
    const totalDuration = allJobs.reduce((acc, job) => acc + (job.totalDuration || 0), 0);
    const avgDuration = totalVehicles > 0 ? Math.round(totalDuration / totalVehicles) : 0;

    return {
      totalVehicles,
      avgDuration
    };
  }, [allJobs]);

  const branchRanking = useMemo(() => {
    const counts: Record<string, number> = {};
    BRANCHES.forEach(b => counts[b.id] = 0);
    allJobs.forEach(job => {
      if (counts[job.branchId] !== undefined) {
        counts[job.branchId]++;
      }
    });

    return BRANCHES
      .map(b => ({
        id: b.id,
        abbreviation: BRANCH_ABBREVIATIONS[b.id] || b.id.substring(0, 3).toUpperCase(),
        count: counts[b.id]
      }))
      .sort((a, b) => b.count - a.count);
  }, [allJobs]);

  const branchAvgRanking = useMemo(() => {
    const branchStats: Record<string, { totalTime: number; count: number }> = {};
    BRANCHES.forEach(b => branchStats[b.id] = { totalTime: 0, count: 0 });

    allJobs.forEach(job => {
      if (branchStats[job.branchId]) {
        branchStats[job.branchId].totalTime += (job.totalDuration || 0);
        branchStats[job.branchId].count++;
      }
    });

    return BRANCHES
      .map(b => {
        const stats = branchStats[b.id];
        const avg = stats.count > 0 ? Math.round(stats.totalTime / stats.count) : 0;
        return {
          id: b.id,
          abbreviation: BRANCH_ABBREVIATIONS[b.id] || b.id.substring(0, 3).toUpperCase(),
          avg
        };
      })
      .sort((a, b) => {
        if (a.avg === 0) return 1;
        if (b.avg === 0) return -1;
        return a.avg - b.avg;
      });
  }, [allJobs]);

  const laneStats = useMemo(() => {
    const stats: Record<string, Record<string, { totalTime: number; count: number }>> = {};
    BRANCHES.forEach(b => {
      stats[b.id] = {
        'wash-1': { totalTime: 0, count: 0 },
        'wash-2': { totalTime: 0, count: 0 },
        'dry-1': { totalTime: 0, count: 0 },
        'dry-2': { totalTime: 0, count: 0 },
        'int-1': { totalTime: 0, count: 0 },
        'int-2': { totalTime: 0, count: 0 },
      };
    });

    allJobs.forEach(job => {
      const bId = job.branchId;
      if (!stats[bId]) return;

      if (job.washBay?.duration && job.washBay?.laneId) {
        const lId = job.washBay.laneId;
        if (stats[bId][lId]) {
          stats[bId][lId].totalTime += job.washBay.duration;
          stats[bId][lId].count++;
        }
      }
      if (job.dryBay?.duration && job.dryBay?.laneId) {
        const lId = job.dryBay.laneId;
        if (stats[bId][lId]) {
          stats[bId][lId].totalTime += job.dryBay.duration;
          stats[bId][lId].count++;
        }
      }
      if (job.interiorClean?.duration && job.interiorClean?.laneId) {
        const lId = job.interiorClean.laneId;
        if (stats[bId][lId]) {
          stats[bId][lId].totalTime += job.interiorClean.duration;
          stats[bId][lId].count++;
        }
      }
    });

    return stats;
  }, [allJobs]);

  const formatDuration = (seconds: number) => {
    if (seconds === 0) return '0m 0s';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const handleStartDateChange = (date: Date | undefined) => {
    if (date && endDate && date > endDate) {
      toast({
        variant: "destructive",
        title: t.common.invalidDateRange,
        description: t.common.invalidDateRangeDesc,
      });
      return;
    }
    setStartDate(date);
  };

  const handleEndDateChange = (date: Date | undefined) => {
    if (date && startDate && date < startDate) {
      toast({
        variant: "destructive",
        title: t.common.invalidDateRange,
        description: t.common.invalidDateRangeDesc,
      });
      return;
    }
    setEndDate(date);
  };

  const setToday = () => {
    const now = new Date();
    setStartDate(startOfDay(now));
    setEndDate(endOfDay(now));
  };

  const setLast7Days = () => {
    const now = new Date();
    setStartDate(startOfDay(subDays(now, 7)));
    setEndDate(endOfDay(now));
  };

  const toggleBranch = (branchId: string) => {
    setSelectedBranchIds(prev => 
      prev.includes(branchId) 
        ? prev.filter(id => id !== branchId) 
        : [...prev, branchId]
    );
  };

  const selectAllBranches = () => setSelectedBranchIds(BRANCHES.map(b => b.id));
  const deselectAllBranches = () => setSelectedBranchIds([]);

  return (
    <div className="min-h-svh bg-background flex flex-col text-foreground overflow-x-hidden">
      <header className="bg-card/50 backdrop-blur-xl border-b border-white/5 px-6 py-3 sticky top-0 z-50 flex items-center justify-between h-[64px]">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" className="text-white/60 hover:text-white hover:bg-white/10" onClick={() => router.push('/')}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="hidden sm:block">
            <h1 className="text-sm font-black tracking-[0.2em] text-primary uppercase leading-tight">{t.appName}</h1>
            <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest">{t.common.kpiAndMetrics}</p>
          </div>
        </div>

        <h2 className="text-lg font-black tracking-tighter text-white uppercase absolute left-1/2 -translate-x-1/2 hidden md:block">
          Enterprise Analytics Terminal
        </h2>

        <div className="flex items-center gap-4">
          <div className="hidden lg:flex flex-col items-end mr-2">
            <span className="text-[9px] font-black text-primary uppercase tracking-widest">System Live</span>
            <span className="text-xs font-mono font-bold text-white/60">{currentTime?.toLocaleTimeString()}</span>
          </div>
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </header>

      <div className="bg-background/80 backdrop-blur-3xl border-b border-white/5 sticky top-[64px] z-40 py-3 px-6 shadow-2xl">
        <div className="container mx-auto flex flex-col md:flex-row items-center justify-between gap-4 max-w-[1400px]">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-green-500/10 border border-green-500/20">
              <Activity className="w-4 h-4 text-green-500 animate-pulse" />
            </div>
            <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.3em] whitespace-nowrap">
              Enterprise Monitoring
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6">
            <div className="flex items-center gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                className="bg-primary/10 border-primary/20 text-primary font-black h-9 rounded-xl hover:bg-primary/20 text-[10px] uppercase tracking-widest px-4"
                onClick={setToday}
              >
                {t.kpi.todayOnly}
              </Button>
              <Button 
                variant="outline" 
                size="sm" 
                className="bg-primary/10 border-primary/20 text-primary font-black h-9 rounded-xl hover:bg-primary/20 text-[10px] uppercase tracking-widest px-4"
                onClick={setLast7Days}
              >
                {t.kpi.last7Days}
              </Button>
            </div>

            <div className="flex items-center gap-4 bg-white/5 p-1 rounded-2xl border border-white/5">
              <span className="text-[9px] font-black text-primary/60 uppercase tracking-[0.2em] px-3">{t.kpi.customFilter}</span>
              
              <div className="flex items-center gap-3">
                <span className="text-[10px] font-black text-white/30 uppercase tracking-widest">{t.common.startDate}</span>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="bg-white/5 border-white/10 text-white font-bold h-9 rounded-xl text-[10px]">
                      <CalendarIcon className="mr-2 h-3 w-3 text-primary" />
                      {startDate ? format(startDate, "PP") : <span>{t.common.pickDate}</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 glass-morphism border-white/20" align="start">
                    <Calendar mode="single" selected={startDate} onSelect={handleStartDateChange} initialFocus className="rounded-xl" />
                  </PopoverContent>
                </Popover>
              </div>

              <div className="flex items-center gap-3 pr-2">
                <span className="text-[10px] font-black text-white/30 uppercase tracking-widest">{t.common.endDate}</span>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="bg-white/5 border-white/10 text-white font-bold h-9 rounded-xl text-[10px]">
                      <CalendarIcon className="mr-2 h-3 w-3 text-primary" />
                      {endDate ? format(endDate, "PP") : <span>{t.common.pickDate}</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0 glass-morphism border-white/20" align="start">
                    <Calendar mode="single" selected={endDate} onSelect={handleEndDateChange} initialFocus className="rounded-xl" />
                  </PopoverContent>
                </Popover>
              </div>
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-3">
            <div className="h-8 w-px bg-white/5" />
            <div className="text-[10px] font-black text-white/40 uppercase tracking-widest">
              Nodes: <span className="text-primary">{BRANCHES.length}</span>
            </div>
          </div>
        </div>
      </div>

      <main className="flex-1 container mx-auto p-4 lg:p-6 space-y-8 animate-in-fade max-w-[1400px]">
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <Card className="glass-morphism border-primary/20 bg-primary/5 p-6 lg:p-8 relative overflow-hidden group">
            <div className="absolute -right-12 -bottom-12 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none">
              <Car className="w-64 h-64" />
            </div>
            
            <div className="relative z-10 flex flex-col md:flex-row gap-8">
              <div className="flex-1 space-y-4">
                <div className="flex items-center gap-3 text-primary border-b border-white/5 pb-4">
                  <BarChart3 className="w-6 h-6" />
                  <CardTitle className="text-sm font-black uppercase tracking-[0.2em]">{t.kpi.totalServiced}</CardTitle>
                </div>
                
                <div className="py-4">
                  <span className="text-6xl lg:text-8xl font-black text-white tracking-tighter tabular-nums leading-none">
                    {stats.totalVehicles}
                  </span>
                  <p className="text-[10px] text-white/40 font-black uppercase tracking-[0.2em] mt-4">
                    Enterprise volume for selected period
                  </p>
                </div>
              </div>

              <div className="w-full md:w-80 space-y-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] font-black text-white/30 uppercase tracking-widest">Volume Ranking</span>
                  <div className="h-px flex-1 bg-white/5 ml-3" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2">
                  {branchRanking.map((branch, index) => (
                    <div 
                      key={branch.id} 
                      className={cn(
                        "flex items-center justify-between p-2.5 rounded-xl border transition-all",
                        index === 0 && branch.count > 0 ? "bg-primary/20 border-primary/40 shadow-lg shadow-primary/10" : "bg-white/5 border-white/5"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className={cn("text-[10px] font-black w-4 text-center", index === 0 ? "text-primary" : "text-white/20")}>{index + 1}</span>
                        <span className="text-xs font-black text-white uppercase tracking-tighter">{branch.abbreviation}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-mono font-black text-white">{branch.count}</span>
                        {index === 0 && branch.count > 0 && <ChevronUp className="w-3 h-3 text-primary animate-bounce" />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card className="glass-morphism border-amber-500/20 bg-amber-500/5 p-6 lg:p-8 relative overflow-hidden group">
            <div className="absolute -right-12 -bottom-12 opacity-5 group-hover:opacity-10 transition-opacity pointer-events-none">
              <Clock className="w-64 h-64" />
            </div>

            <div className="relative z-10 flex flex-col md:flex-row gap-8">
              <div className="flex-1 space-y-4">
                <div className="flex items-center gap-3 text-amber-400 border-b border-white/5 pb-4">
                  <TrendingUp className="w-6 h-6" />
                  <CardTitle className="text-sm font-black uppercase tracking-[0.2em]">{t.kpi.overallAvgTime}</CardTitle>
                </div>

                <div className="py-4">
                  <span className="text-6xl lg:text-8xl font-black text-white tracking-tighter tabular-nums leading-none">
                    {formatDuration(stats.avgDuration)}
                  </span>
                  <p className="text-[10px] text-white/40 font-black uppercase tracking-[0.2em] mt-4">
                    Enterprise facility efficiency
                  </p>
                </div>
              </div>

              <div className="w-full md:w-80 space-y-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[9px] font-black text-white/30 uppercase tracking-widest">Efficiency Ranking</span>
                  <div className="h-px flex-1 bg-white/5 ml-3" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-1 gap-2">
                  {branchAvgRanking.map((branch, index) => (
                    <div 
                      key={branch.id} 
                      className={cn(
                        "flex items-center justify-between p-2.5 rounded-xl border transition-all",
                        index === 0 && branch.avg > 0 ? "bg-amber-500/20 border-amber-500/40 shadow-lg shadow-amber-500/10" : "bg-white/5 border-white/5"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <span className={cn("text-[10px] font-black w-4 text-center", index === 0 ? "text-amber-400" : "text-white/20")}>{index + 1}</span>
                        <span className="text-xs font-black text-white uppercase tracking-tighter">{branch.abbreviation}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-mono font-black text-white">{branch.avg > 0 ? formatDuration(branch.avg) : '--'}</span>
                        {index === 0 && branch.avg > 0 && <Timer className="w-3 h-3 text-amber-400 animate-pulse" />}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </div>

        <Card className="glass-morphism border-white/10 bg-card/30 overflow-hidden">
          <CardHeader className="border-b border-white/5 bg-white/5 p-6 flex flex-row items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20">
                <LayoutGrid className="w-6 h-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg font-black uppercase tracking-tight text-white">
                  {t.kpi.laneEfficiency}
                </CardTitle>
                <p className="text-[10px] text-white/40 font-bold uppercase tracking-widest">
                  {t.kpi.laneEfficiencyDesc}
                </p>
              </div>
            </div>

            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="bg-white/5 border-white/10 text-white font-bold h-10 rounded-xl px-4 uppercase tracking-widest text-xs gap-2">
                  <Filter className="w-4 h-4 text-primary" />
                  {t.kpi.filterBranches}
                  <Badge className="bg-primary/20 text-primary border-none ml-1">{selectedBranchIds.length}</Badge>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64 glass-morphism border-white/20 p-4 rounded-2xl" align="end">
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <span className="text-[10px] font-black text-primary uppercase tracking-widest">{t.kpi.filterBranches}</span>
                    <div className="flex gap-2">
                      <button onClick={selectAllBranches} className="text-[9px] font-black text-white/40 hover:text-primary uppercase tracking-widest">{t.kpi.selectAll}</button>
                      <button onClick={deselectAllBranches} className="text-[9px] font-black text-white/40 hover:text-primary uppercase tracking-widest">{t.kpi.deselectAll}</button>
                    </div>
                  </div>
                  <div className="grid gap-2 max-h-[300px] overflow-y-auto pr-2">
                    {BRANCHES.map((branch) => (
                      <div key={branch.id} className="flex items-center justify-between group cursor-pointer" onClick={() => toggleBranch(branch.id)}>
                        <span className={cn("text-xs font-bold uppercase tracking-widest transition-colors", selectedBranchIds.includes(branch.id) ? "text-white" : "text-white/20")}>
                          {t.branches[branch.id as keyof typeof t.branches]}
                        </span>
                        <Checkbox checked={selectedBranchIds.includes(branch.id)} onCheckedChange={() => toggleBranch(branch.id)} className="border-white/10 data-[state=checked]:bg-primary data-[state=checked]:border-primary" />
                      </div>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader className="bg-white/5">
                <TableRow className="border-white/10 hover:bg-transparent h-14">
                  <TableHead className="w-[180px] text-[10px] font-black uppercase tracking-[0.2em] text-white/40 border-r border-white/5 pl-8">
                    {t.common.branchName}
                  </TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-400 bg-blue-500/5 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <Droplets className="w-3 h-3" />
                      {t.login.sections['wash-1']}
                    </div>
                  </TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-blue-400 bg-blue-500/5 text-center border-r border-white/5">
                    <div className="flex items-center justify-center gap-2">
                      <Droplets className="w-3 h-3" />
                      {t.login.sections['wash-2']}
                    </div>
                  </TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-400 bg-purple-500/5 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <Wind className="w-3 h-3" />
                      {t.login.sections['dry-1']}
                    </div>
                  </TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-purple-400 bg-purple-500/5 text-center border-r border-white/5">
                    <div className="flex items-center justify-center gap-2">
                      <Wind className="w-3 h-3" />
                      {t.login.sections['dry-2']}
                    </div>
                  </TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400 bg-amber-500/5 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <Zap className="w-3 h-3" />
                      {t.login.sections['int-1']}
                    </div>
                  </TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400 bg-amber-500/5 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <Zap className="w-3 h-3" />
                      {t.login.sections['int-2']}
                    </div>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {BRANCHES.filter(b => selectedBranchIds.includes(b.id)).map((branch) => {
                  const stats = laneStats[branch.id] || {};
                  return (
                    <TableRow key={branch.id} className="border-white/5 hover:bg-white/5 transition-colors h-16">
                      <TableCell className="font-black text-white uppercase tracking-tighter border-r border-white/5 pl-8">
                        {t.branches[branch.id as keyof typeof t.branches]}
                      </TableCell>
                      {['wash-1', 'wash-2', 'dry-1', 'dry-2', 'int-1', 'int-2'].map((laneKey) => {
                        const lane = stats[laneKey];
                        const avg = lane?.count > 0 ? Math.round(lane.totalTime / lane.count) : 0;
                        return (
                          <TableCell 
                            key={laneKey} 
                            className={cn(
                              "text-center font-mono font-bold text-sm tabular-nums",
                              avg > 0 ? "text-white" : "text-white/10",
                              (laneKey === 'wash-2' || laneKey === 'dry-2') && "border-r border-white/5"
                            )}
                          >
                            {avg > 0 ? formatDuration(avg) : '--'}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })}
                {selectedBranchIds.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-white/20 font-black uppercase tracking-widest text-xs">
                      No branches selected for comparison
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="glass-morphism border-white/5 bg-white/5 p-4 rounded-[24px] flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-primary/10 border border-primary/20">
              <LayoutDashboard className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h3 className="text-[11px] font-black text-white uppercase tracking-widest">Live Enterprise Analytics</h3>
              <p className="text-[9px] text-white/30 font-bold uppercase tracking-[0.1em]">Aggregating live telemetry from all active stations</p>
            </div>
          </div>
          
          <div className="flex items-center gap-6">
            <div className="flex flex-col items-end">
              <span className="text-[8px] font-black text-white/20 uppercase tracking-widest">Data Streams</span>
              <span className="text-xs font-mono font-bold text-green-500">Live & Synchronized</span>
            </div>
            <div className="h-8 w-px bg-white/5" />
            <div className="flex flex-col items-end">
              <span className="text-[8px] font-black text-white/20 uppercase tracking-widest">Reporting Period</span>
              <span className="text-xs font-mono font-bold text-white/60">
                {startDate ? format(startDate, 'MMM d') : '-'} to {endDate ? format(endDate, 'MMM d') : '-'}
              </span>
            </div>
          </div>
        </Card>
      </main>

      <footer className="p-4 text-center text-[10px] tracking-[0.4em] font-black text-white/5 uppercase mt-auto">
        {t.footerInfo}
      </footer>
    </div>
  );
}
