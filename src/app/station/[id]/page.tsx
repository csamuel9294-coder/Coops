
"use client";

import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { 
  ArrowLeft, 
  Timer, 
  AlertTriangle, 
  RefreshCcw,
  Clock,
  Car,
  Play,
  Square,
  ShieldAlert,
  Search,
  History,
  TrendingUp,
  CheckCircle2,
  LayoutGrid,
  XCircle,
  AlertCircle,
  Target,
  BarChart3,
  ChevronDown,
  ChevronRight
} from 'lucide-react';
import { WashStage } from '@/lib/types';
import { useToast } from '@/hooks/use-toast';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageToggle } from '@/components/language-toggle';
import { useLanguage } from '@/components/language-provider';
import { useFirestore, useCollection } from '@/firebase';
import { 
  collection, 
  query, 
  where, 
  doc, 
  updateDoc, 
  orderBy 
} from 'firebase/firestore';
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
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from '@/lib/utils';

export default function StationPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t, lang } = useLanguage();
  const { toast } = useToast();
  const db = useFirestore();
  
  const stageId = params.id as WashStage;
  const branchId = searchParams.get('branch') || 'pos';
  const laneId = searchParams.get('lane') || '';
  const stageName = t.sections[stageId as keyof typeof t.sections];
  const branchName = t.branches[branchId as keyof typeof t.branches];
  const laneName = t.login.sections[laneId as keyof typeof t.login.sections] || stageName;

  const isQC = stageId === 'quality-check';
  const isDryBay = stageId === 'dry-bay';
  const isInterior = stageId === 'interior-clean';

  const [confirmingJob, setConfirmingJob] = useState<{ id: string, reg: string, action: 'start' | 'stop', jobData?: any } | null>(null);
  const [isLanesFilledOpen, setIsLanesFilledOpen] = useState(false);
  const [isInspectionOpen, setIsInspectionOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState<Date | null>(null);
  const [logSearch, setLogSearch] = useState('');
  
  // Quality Check State
  const [qcChecks, setQcChecks] = useState<Record<string, Record<string, boolean>>>({});

  const qcCriteria = [
    'dirtySpots',
    'excessiveWater',
    'insufficientArmorAll'
  ];

  const failedAreasCount = useMemo(() => {
    return Object.values(qcChecks).filter(criteria => 
      Object.values(criteria).some(val => val === true)
    ).length;
  }, [qcChecks]);

  const isQCFail = failedAreasCount > 3;

  useEffect(() => {
    setCurrentTime(new Date());
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }, []);

  const waitingStatus = useMemo(() => {
    if (stageId === 'wash-bay') return 'waiting';
    if (stageId === 'dry-bay') return 'waiting-dry';
    if (stageId === 'interior-clean') return 'waiting-interior';
    if (stageId === 'quality-check') return 'waiting-qc';
    return 'waiting';
  }, [stageId]);

  const waitingQuery = useMemo(() => {
    if (!db) return null;
    return query(
      collection(db, 'branches', branchId, 'jobs'),
      where('status', '==', waitingStatus),
      orderBy('checkInTime', 'asc')
    );
  }, [db, branchId, waitingStatus]);

  const myActiveQuery = useMemo(() => {
    if (!db || !laneId) return null;
    return query(
      collection(db, 'branches', branchId, 'jobs'),
      where('status', '==', stageId),
      where('laneId', '==', laneId)
    );
  }, [db, branchId, stageId, laneId]);

  const historyQuery = useMemo(() => {
    if (!db) return null;
    return query(
      collection(db, 'branches', branchId, 'jobs'),
      where('checkInTime', '>=', todayStart),
      orderBy('checkInTime', 'desc')
    );
  }, [db, branchId, todayStart]);

  const { data: waitingQueue } = useCollection(waitingQuery);
  const { data: myActiveVehicles } = useCollection(myActiveQuery);
  const { data: dailyJobs } = useCollection(historyQuery);

  const stageHistory = useMemo(() => {
    if (!dailyJobs) return [];
    const stageField = stageId.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
    return dailyJobs.filter(job => 
      job[stageField]?.laneId === laneId && 
      job[stageField]?.endTime
    );
  }, [dailyJobs, laneId, stageId]);

  const filteredHistory = useMemo(() => {
    return stageHistory.filter(job => 
      job.registration.toLowerCase().includes(logSearch.toLowerCase())
    );
  }, [stageHistory, logSearch]);

  const averageStageTime = useMemo(() => {
    if (stageHistory.length === 0) return 0;
    const stageField = stageId.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
    const total = stageHistory.reduce((acc, job) => acc + (job[stageField]?.duration || 0), 0);
    return Math.round(total / stageHistory.length);
  }, [stageHistory, stageId]);

  const qcStats = useMemo(() => {
    if (!isQC || stageHistory.length === 0) return { total: 0, passRate: 0 };
    const total = stageHistory.length;
    const passed = stageHistory.filter(job => job.qualityCheck?.passed !== false).length;
    return {
      total,
      passRate: Math.round((passed / total) * 100)
    };
  }, [isQC, stageHistory]);

  const formatDuration = (seconds: number) => {
    if (seconds === 0) return '--';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const handleStartRequest = (id: string, reg: string) => {
    if ((myActiveVehicles?.length || 0) >= 1) {
      setIsLanesFilledOpen(true);
      return;
    }
    setConfirmingJob({ id, reg, action: 'start' });
    setQcChecks({});
  };

  const handleStopRequest = (id: string, reg: string, jobData: any) => {
    if (stageId === 'dry-bay') {
      setConfirmingJob({ id, reg, action: 'stop', jobData });
      setIsInspectionOpen(true);
    } else {
      setConfirmingJob({ id, reg, action: 'stop', jobData });
    }
  };

  const confirmAction = async () => {
    if (!db || !confirmingJob) return;

    const jobRef = doc(db, 'branches', branchId, 'jobs', confirmingJob.id);
    const now = new Date();
    const isoNow = now.toISOString();
    
    const stageField = stageId.replace(/-([a-z])/g, (g) => g[1].toUpperCase());

    let updateData: any = {};

    if (confirmingJob.action === 'start') {
      updateData = {
        status: stageId,
        laneId: laneId,
        [`${stageField}.startTime`]: isoNow,
        [`${stageField}.laneId`]: laneId,
      };
    } else {
      const startTime = confirmingJob.jobData?.[stageField]?.startTime;
      const duration = startTime ? Math.floor((now.getTime() - new Date(startTime).getTime()) / 1000) : 0;
      
      let nextStatus = '';
      if (stageId === 'wash-bay') {
        nextStatus = 'waiting-dry';
      } else if (stageId === 'dry-bay') {
        const needsInterior = confirmingJob.jobData?.additionalInterior || confirmingJob.jobData?.service === 'interior-only';
        nextStatus = needsInterior ? 'waiting-interior' : 'waiting-qc';
      } else if (stageId === 'interior-clean') {
        nextStatus = 'waiting-qc';
      } else if (stageId === 'quality-check') {
        nextStatus = 'completed';
      }

      updateData = {
        status: nextStatus,
        laneId: null,
        [`${stageField}.endTime`]: isoNow,
        [`${stageField}.duration`]: duration,
      };

      if (stageId === 'quality-check') {
        updateData[`${stageField}.checks`] = qcChecks;
        updateData[`${stageField}.passed`] = !isQCFail;
      }

      if (nextStatus === 'completed') {
        const checkInTime = confirmingJob.jobData?.checkInTime;
        const totalDuration = checkInTime ? Math.floor((now.getTime() - new Date(checkInTime).getTime()) / 1000) : 0;
        updateData.completedTime = isoNow;
        updateData.totalDuration = totalDuration;
      }
    }

    updateDoc(jobRef, updateData);

    toast({
      title: confirmingJob.action === 'start' ? t.station.statusActive : t.station.stageCompleted,
      description: confirmingJob.action === 'start' 
        ? t.station.startedDesc.replace('{stage}', stageName).replace('{reg}', confirmingJob.reg)
        : t.station.finishDesc.replace('{stage}', stageName).replace('{reg}', confirmingJob.reg),
    });

    setConfirmingJob(null);
    setIsInspectionOpen(false);
  };

  const toggleQCCheck = (area: string, criterion: string) => {
    setQcChecks(prev => ({
      ...prev,
      [area]: {
        ...(prev[area] || {}),
        [criterion]: !prev[area]?.[criterion]
      }
    }));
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

  const getServiceDisplayText = (job: any) => {
    const base = t.cashier[job.service as keyof typeof t.cashier] || job.service || '';
    const extras = [];
    if (job.additionalInterior) extras.push(t.cashier.additionalInterior);
    if (job.buffHeadlights) extras.push(t.cashier.buffHeadlights);
    if (job.engineWash) extras.push(t.cashier.engineWash);
    if (job.armorAll) extras.push(t.cashier.armorAll);
    if (job.extraDirty) extras.push(t.cashier.extraDirty);

    if (base && extras.length > 0) return `${base} + ${extras.join(' + ')}`;
    return base || extras.join(' + ');
  };

  const formatTime = (isoString?: string) => {
    if (!isoString) return null;
    return new Date(isoString).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getQCIssuesSummary = (checks: any) => {
    if (!checks) return 'None';
    const issues = new Set<string>();
    Object.values(checks).forEach((area: any) => {
      Object.entries(area).forEach(([criterion, val]) => {
        if (val) issues.add(t.station.qcCriteria[criterion as keyof typeof t.station.qcCriteria]);
      });
    });
    return issues.size > 0 ? Array.from(issues).join(', ') : 'None';
  };

  const getQCAreasSummary = (checks: any) => {
    if (!checks) return 'None';
    const areas = Object.entries(checks)
      .filter(([_, criteria]: [any, any]) => Object.values(criteria).some(val => val === true))
      .map(([areaId, _]) => t.station.qcAreas[areaId as keyof typeof t.station.qcAreas]);
    return areas.length > 0 ? areas.join(', ') : 'None';
  };

  const getStartButtonText = () => {
    if (isDryBay) return t.station.startDrying;
    if (isInterior) return t.station.startInterior;
    if (isQC) return t.station.startQC;
    return t.station.startTimer;
  };

  const getStopButtonText = () => {
    if (isDryBay) return t.station.completeDrying;
    if (isInterior) return t.station.completeInterior;
    if (isQC) return t.station.completeQC;
    return t.station.completeStage;
  };

  const getConfirmEndTitle = () => {
    if (isInterior) return t.station.confirmEndInterior;
    if (isQC) return t.station.confirmEndQC;
    return t.station.completeStage;
  };

  if (!currentTime) return <div className="min-h-svh bg-background" />;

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
                {branchName} • {laneName}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-center">
            <h2 className="text-lg font-black tracking-tight text-white uppercase">{laneName}</h2>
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

      <main className="flex-1 container mx-auto p-6 space-y-12 animate-in-fade">
        <div className="space-y-12">
          {/* Vehicles in Station - Landscape Focused */}
          <section className="space-y-6">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-black text-white/60 uppercase tracking-[0.2em]">
                {t.station.vehiclesInStation}
              </h3>
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 font-black px-4 py-1">
                {myActiveVehicles?.length || 0} / 1 {t.station.statusActive}
              </Badge>
            </div>
            
            <div className="space-y-6">
              {myActiveVehicles?.map((job: any) => {
                const stageField = stageId.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
                const startTime = job[stageField]?.startTime;

                return (
                  <Card key={job.id} className="glass-morphism border-primary/30 ring-2 ring-primary/20 overflow-hidden w-full">
                    <CardContent className="p-0 flex flex-col">
                      <div className="flex flex-col xl:flex-row border-b border-white/10">
                        <div className="flex-1 p-8 space-y-6">
                          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                            <div className="space-y-3">
                              <p className="text-5xl md:text-7xl font-black font-mono tracking-widest uppercase text-white leading-none">
                                {job.registration}
                              </p>
                              <div className="flex flex-wrap items-center gap-3">
                                <Badge variant="secondary" className="bg-white/10 text-white/80 uppercase text-xs font-black px-3 py-1">
                                  {t.cashier.types[job.vehicleType as keyof typeof t.cashier.types]}
                                </Badge>
                                <div className="flex items-center gap-2 bg-white/5 px-3 py-1 rounded-full border border-white/5">
                                  <div className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: job.vehicleColor !== 'other' ? job.vehicleColor : undefined }} />
                                  <span className="text-xs font-black text-white/40 uppercase tracking-widest">
                                    {t.cashier.colors[job.vehicleColor as keyof typeof t.cashier.colors]}
                                  </span>
                                </div>
                                {isQC && (
                                  <Badge 
                                    className={cn(
                                      "font-black uppercase text-xs px-3 py-1",
                                      isQCFail ? "bg-red-600 animate-pulse" : "bg-green-600"
                                    )}
                                  >
                                    {isQCFail ? "QC FAIL" : "QC PASS"}
                                  </Badge>
                                )}
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-2">
                              <div className="flex items-center gap-4 text-5xl md:text-6xl font-black font-mono text-primary tabular-nums">
                                <Timer className="w-10 h-10 animate-pulse text-primary/40" />
                                {formatElapsedTime(startTime)}
                              </div>
                              <div className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-white/40">
                                <Clock className="w-3 h-3" />
                                {t.common.totalTime}: <span className="text-primary">{formatElapsedTime(job.checkInTime)}</span>
                              </div>
                            </div>
                          </div>

                          <div className="p-4 bg-primary/5 border border-primary/20 rounded-2xl">
                            <p className="text-sm font-black text-primary uppercase tracking-[0.1em] leading-relaxed">
                              {getServiceDisplayText(job)}
                            </p>
                          </div>
                        </div>

                        <Button 
                          variant="destructive" 
                          className="w-full xl:w-72 h-32 xl:h-auto rounded-none font-black uppercase text-xl px-12 text-center leading-tight whitespace-normal shadow-2xl transition-all active:scale-95 bg-red-600 hover:bg-red-700 xl:border-l xl:border-white/10"
                          onClick={() => handleStopRequest(job.id, job.registration, job)}
                        >
                          <div className="flex flex-col items-center gap-2">
                            <Square className="w-8 h-8 fill-current" />
                            {getStopButtonText()}
                          </div>
                        </Button>
                      </div>
                      
                      {/* Quality Control Checklist Section with Overhead Diagram */}
                      {isQC && (
                        <div className="p-8 space-y-8 bg-black/20">
                          {isQCFail && (
                            <Alert variant="destructive" className="bg-red-600/20 border-red-600 text-white animate-pulse rounded-3xl p-6">
                              <XCircle className="h-6 w-6 text-white" />
                              <AlertTitle className="font-black uppercase tracking-[0.2em] text-lg">QC FAILED</AlertTitle>
                              <AlertDescription className="font-bold text-base mt-2">
                                Issues identified in {failedAreasCount} areas. Threshold for PASS is maximum 3 areas.
                              </AlertDescription>
                            </Alert>
                          )}

                          <div className="flex items-center justify-between">
                            <h4 className="text-lg font-black text-primary uppercase tracking-[0.2em] flex items-center gap-3">
                              <CheckCircle2 className="w-6 h-6" />
                              {t.station.qcCheckTitle}
                            </h4>
                          </div>
                          
                          {/* Expanded Overhead Diagram View for Landscape */}
                          <div className="relative w-full max-w-5xl mx-auto aspect-[2/1] md:aspect-[3/1] bg-white/5 rounded-[40px] p-12 border border-white/10 flex items-center justify-center overflow-visible">
                            <div className="relative w-40 h-64 md:w-56 md:h-96">
                              <svg viewBox="0 0 100 200" className="w-full h-full fill-white/10 stroke-white/20 stroke-[0.5]">
                                <path d="M20,40 Q20,20 50,20 Q80,20 80,40 L80,160 Q80,180 50,180 Q20,180 20,160 Z" />
                                <path d="M25,60 Q50,55 75,60 L70,80 Q50,75 30,80 Z" fill="rgba(255,255,255,0.05)" />
                                <path d="M25,140 Q50,145 75,140 L70,155 Q50,160 30,155 Z" fill="rgba(255,255,255,0.05)" />
                                <rect x="15" y="45" width="6" height="15" rx="2" fill="currentColor" className="text-white/20" />
                                <rect x="79" y="45" width="6" height="15" rx="2" fill="currentColor" className="text-white/20" />
                                <rect x="15" y="140" width="6" height="15" rx="2" fill="currentColor" className="text-white/20" />
                                <rect x="79" y="140" width="6" height="15" rx="2" fill="currentColor" className="text-white/20" />
                              </svg>

                              {/* Interactive Labels with Popovers */}
                              <QCZonePopover 
                                area="vehicleFront" 
                                label={t.station.qcAreas.vehicleFront}
                                pos="top-[-15%] left-1/2 -translate-x-1/2"
                                hasIssues={Object.values(qcChecks.vehicleFront || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="leftFrontFender" 
                                label={t.station.qcAreas.leftFrontFender}
                                pos="top-[15%] left-[-100%] md:left-[-140%]"
                                hasIssues={Object.values(qcChecks.leftFrontFender || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="rightFrontFender" 
                                label={t.station.qcAreas.rightFrontFender}
                                pos="top-[15%] right-[-100%] md:right-[-140%]"
                                hasIssues={Object.values(qcChecks.rightFrontFender || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="leftFrontDoor" 
                                label={t.station.qcAreas.leftFrontDoor}
                                pos="top-[35%] left-[-100%] md:left-[-140%]"
                                hasIssues={Object.values(qcChecks.leftFrontDoor || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="rightFrontDoor" 
                                label={t.station.qcAreas.rightFrontDoor}
                                pos="top-[35%] right-[-100%] md:right-[-140%]"
                                hasIssues={Object.values(qcChecks.rightFrontDoor || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="leftRearDoor" 
                                label={t.station.qcAreas.leftRearDoor}
                                pos="top-[50%] left-[-100%] md:left-[-140%]"
                                hasIssues={Object.values(qcChecks.leftRearDoor || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="rightRearDoor" 
                                label={t.station.qcAreas.rightRearDoor}
                                pos="top-[50%] right-[-100%] md:right-[-140%]"
                                hasIssues={Object.values(qcChecks.rightRearDoor || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="leftRearFender" 
                                label={t.station.qcAreas.leftRearFender}
                                pos="top-[65%] left-[-100%] md:left-[-140%]"
                                hasIssues={Object.values(qcChecks.leftRearFender || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="rightRearFender" 
                                label={t.station.qcAreas.rightRearFender}
                                pos="top-[65%] right-[-100%] md:right-[-140%]"
                                hasIssues={Object.values(qcChecks.rightRearFender || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="vehicleRear" 
                                label={t.station.qcAreas.vehicleRear}
                                pos="bottom-[-15%] left-1/2 -translate-x-1/2"
                                hasIssues={Object.values(qcChecks.vehicleRear || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="tyres" 
                                label={t.station.qcAreas.tyres}
                                pos="top-[50%] left-[-150%] md:left-[-200%] translate-y-[-50%]"
                                hasIssues={Object.values(qcChecks.tyres || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="leftUnders" 
                                label={t.station.qcAreas.leftUnders}
                                pos="top-[80%] left-[-100%] md:left-[-140%]"
                                hasIssues={Object.values(qcChecks.leftUnders || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                              <QCZonePopover 
                                area="rightUnders" 
                                label={t.station.qcAreas.rightUnders}
                                pos="top-[80%] right-[-100%] md:right-[-140%]"
                                hasIssues={Object.values(qcChecks.rightUnders || {}).some(v => v)}
                                qcChecks={qcChecks}
                                qcCriteria={qcCriteria}
                                t={t}
                                toggleQCCheck={toggleQCCheck}
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
              
              {(!myActiveVehicles || myActiveVehicles.length === 0) && (
                <div className="h-64 border-2 border-dashed border-white/5 rounded-[40px] flex flex-col items-center justify-center text-white/20 gap-4">
                  <RefreshCcw className="w-12 h-12 opacity-20 animate-spin-slow" />
                  <p className="text-sm font-black uppercase tracking-[0.3em]">
                    {t.station.noVehicles.replace('{stage}', stageName)}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Queue Processing */}
          <section className="space-y-6 pt-8 border-t border-white/5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-black text-white/60 uppercase tracking-[0.2em]">
                {t.station.queueProcessing}
              </h3>
              <Badge variant="outline" className="bg-white/5 text-white/40 border-white/10 px-4 py-1">
                {waitingQueue?.length || 0} {t.common.vehiclesWaiting}
              </Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {waitingQueue?.map((job: any) => (
                <Card key={job.id} className="glass-morphism border-white/10 hover:border-white/30 transition-all overflow-hidden group">
                  <CardContent className="p-0 flex flex-col h-full">
                    <div className="p-6 flex-1 space-y-4">
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <p className="text-3xl font-black font-mono uppercase text-white group-hover:text-primary transition-colors">
                            {job.registration}
                          </p>
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-black text-white/30 uppercase tracking-widest">
                              {t.cashier.types[job.vehicleType as keyof typeof t.cashier.types]}
                            </span>
                            <div className="w-2 h-2 rounded-full border border-white/20" style={{ backgroundColor: job.vehicleColor !== 'other' ? job.vehicleColor : undefined }} />
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-[10px] font-black text-primary/60 uppercase tracking-widest mb-1">{t.common.waiting}</p>
                          <div className="text-xl font-mono font-bold text-primary">
                            {formatElapsedTime(job.checkInTime)}
                          </div>
                        </div>
                      </div>
                      <div className="p-3 bg-white/5 rounded-xl border border-white/5">
                        <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest leading-tight line-clamp-2">
                          {getServiceDisplayText(job)}
                        </p>
                      </div>
                    </div>
                    <Button 
                      className="w-full h-16 rounded-none bg-primary hover:bg-primary/90 text-primary-foreground font-black uppercase text-sm tracking-widest transition-all active:scale-95"
                      onClick={() => handleStartRequest(job.id, job.registration)}
                    >
                      <div className="flex items-center gap-2">
                        <Play className="w-5 h-5 fill-current" />
                        {getStartButtonText()}
                      </div>
                    </Button>
                  </CardContent>
                </Card>
              ))}
              
              {(!waitingQueue || waitingQueue.length === 0) && (
                <div className="col-span-full py-20 text-center text-white/10 flex flex-col items-center gap-4 bg-white/5 rounded-[40px] border border-dashed border-white/10">
                  <Car className="w-12 h-12 opacity-10" />
                  <p className="text-sm font-black uppercase tracking-[0.4em]">{t.common.empty}</p>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Lane Activity Log */}
        <section className="space-y-6 pt-12 border-t border-white/5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="flex items-center gap-4">
              <div className="p-4 rounded-3xl bg-primary/10 border border-primary/20">
                <History className="w-8 h-8 text-primary" />
              </div>
              <div>
                <h3 className="text-2xl font-black text-white uppercase tracking-tight">{laneName} {t.station.dailyHistory}</h3>
                <p className="text-xs text-white/40 font-bold uppercase tracking-widest">{t.station.laneHistoryDesc}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              {isQC ? (
                <>
                  <div className="flex flex-col items-center bg-white/5 border border-white/10 rounded-3xl px-8 py-4 shadow-inner min-w-[160px]">
                    <div className="flex items-center gap-2 mb-1">
                      <BarChart3 className="w-4 h-4 text-primary" />
                      <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">
                        {t.station.totalVehicles}
                      </span>
                    </div>
                    <span className="text-3xl font-black text-primary font-mono tabular-nums leading-none">
                      {qcStats.total}
                    </span>
                  </div>
                  <div className="flex flex-col items-center bg-white/5 border border-white/10 rounded-3xl px-8 py-4 shadow-inner min-w-[160px]">
                    <div className="flex items-center gap-2 mb-1">
                      <Target className="w-4 h-4 text-green-400" />
                      <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">
                        {t.station.passRate}
                      </span>
                    </div>
                    <span className="text-3xl font-black text-green-400 font-mono tabular-nums leading-none">
                      {qcStats.passRate}%
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex flex-col items-center bg-white/5 border border-white/10 rounded-3xl px-8 py-4 shadow-inner min-w-[240px]">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className="w-4 h-4 text-primary" />
                    <span className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em]">
                      {stageName} {t.dashboard.performance}
                    </span>
                  </div>
                  <span className="text-3xl font-black text-primary font-mono tabular-nums leading-none">
                    {formatDuration(averageStageTime)}
                  </span>
                </div>
              )}
            </div>
            
            <div className="relative w-full md:w-96">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/20" />
              <Input 
                placeholder={t.common.searchPlaceholder} 
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                className="pl-12 h-14 bg-white/5 border-white/10 text-white placeholder:text-white/20 rounded-2xl font-bold"
              />
            </div>
          </div>

          <Card className="glass-morphism border-white/5 overflow-hidden rounded-[32px]">
            <Table>
              <TableHeader className="bg-white/5">
                <TableRow className="border-white/10 hover:bg-transparent h-14">
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.common.registration}</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.common.vehicleInfo}</TableHead>
                  {isQC && (
                    <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.station.arrivedAtQC}</TableHead>
                  )}
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.common.services}</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.station.sectionDuration}</TableHead>
                  <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.station.totalWashTime}</TableHead>
                  {isQC ? (
                    <>
                      <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.station.issuesDetected}</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.station.areasWithIssues}</TableHead>
                      <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.station.qcResult}</TableHead>
                    </>
                  ) : (
                    <TableHead className="text-[10px] font-black uppercase tracking-widest text-white/40">{t.station.finished}</TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredHistory.length > 0 ? (
                  filteredHistory.map((job) => {
                    const stageField = stageId.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
                    const duration = job[stageField]?.duration || 0;
                    const startTime = job[stageField]?.startTime;
                    const endTime = job[stageField]?.endTime;
                    const passed = job[stageField]?.passed !== false; 

                    return (
                      <TableRow key={job.id} className="border-white/5 hover:bg-white/5 transition-colors group h-20">
                        <TableCell className="font-mono font-black text-xl text-primary uppercase tracking-wider">
                          {job.registration}
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <p className="text-xs font-black text-white/80 uppercase">
                              {t.cashier.types[job.vehicleType as keyof typeof t.cashier.types]}
                            </p>
                            <div className="flex items-center gap-1.5">
                              <div className="w-3 h-3 rounded-full border border-white/20" style={{ backgroundColor: job.vehicleColor !== 'other' ? job.vehicleColor : undefined }} />
                              <span className="text-[10px] font-black text-white/40 uppercase tracking-widest">
                                {t.cashier.colors[job.vehicleColor as keyof typeof t.cashier.colors]}
                              </span>
                            </div>
                          </div>
                        </TableCell>
                        {isQC && (
                          <TableCell className="text-xs font-mono font-bold text-white/40">
                            {formatTime(startTime)}
                          </TableCell>
                        )}
                        <TableCell className="max-w-[250px]">
                          <p className="text-[10px] font-black text-white/60 leading-tight uppercase">
                            {getServiceDisplayText(job)}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs font-mono font-black text-primary">
                          {formatDuration(duration)}
                        </TableCell>
                        <TableCell className="text-xs font-mono font-black text-white/60">
                          {job.totalDuration ? formatDuration(job.totalDuration) : '--'}
                        </TableCell>
                        {isQC ? (
                          <>
                            <TableCell className="max-w-[150px]">
                              <p className="text-[10px] font-black text-white/40 uppercase">
                                {getQCIssuesSummary(job[stageField]?.checks)}
                              </p>
                            </TableCell>
                            <TableCell className="max-w-[150px]">
                              <p className="text-[10px] font-black text-white/40 uppercase">
                                {getQCAreasSummary(job[stageField]?.checks)}
                              </p>
                            </TableCell>
                            <TableCell>
                              <Badge className={cn("font-black text-[10px] uppercase px-3 py-1", passed ? "bg-green-600" : "bg-red-600")}>
                                {passed ? "PASS" : "FAIL"}
                              </Badge>
                            </TableCell>
                          </>
                        ) : (
                          <TableCell className="text-xs font-mono font-bold text-white/40">
                            {formatTime(endTime)}
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })
                ) : (
                  <TableRow>
                    <TableCell colSpan={isQC ? 9 : 7} className="h-40 text-center">
                      <div className="flex flex-col items-center gap-3 opacity-20">
                        <Car className="w-10 h-10" />
                        <p className="text-xs font-black uppercase tracking-[0.3em]">{t.common.noVehiclesFound}</p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </section>
      </main>

      <AlertDialog open={!!confirmingJob && !isInspectionOpen} onOpenChange={() => setConfirmingJob(null)}>
        <AlertDialogContent className="glass-morphism border-white/20">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white uppercase font-black tracking-tight flex items-center gap-2">
              {confirmingJob?.action === 'start' ? <Play className="w-5 h-5 text-primary" /> : <Square className="w-5 h-5 text-destructive" />}
              {confirmingJob?.action === 'start' ? getStartButtonText() : getConfirmEndTitle()}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-white/60 font-medium">
              {confirmingJob?.action === 'start' 
                ? `${t.common.confirm} ${t.common.start.toLowerCase()} ${confirmingJob?.reg}?`
                : `${t.common.confirm} ${t.common.end.toLowerCase()} ${confirmingJob?.reg}?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="bg-white/5 border-white/10 text-white hover:bg-white/10">{t.login.backLabel}</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmAction} 
              className={cn(
                "font-black uppercase tracking-widest",
                confirmingJob?.action === 'start' ? "bg-primary text-primary-foreground" : "bg-destructive text-white"
              )}
            >
              {t.common.confirm}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isInspectionOpen} onOpenChange={setIsInspectionOpen}>
        <AlertDialogContent className="glass-morphism border-red-500/50 animate-none">
          <AlertDialogHeader className="space-y-6">
            <div className="flex justify-center">
              <div className="p-4 rounded-full bg-red-500/20 border-2 border-red-500">
                <ShieldAlert className="w-16 h-16 text-red-500" />
              </div>
            </div>
            <AlertDialogTitle className="text-red-500 text-2xl font-black tracking-tight text-center">
              {t.station.inspectionTitle}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-white text-lg font-bold text-center leading-relaxed">
              {t.station.inspectionDesc}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="sm:flex-col gap-4 mt-6">
            <AlertDialogAction 
              onClick={confirmAction} 
              className="w-full h-16 bg-red-600 hover:bg-red-700 text-white font-black uppercase text-sm tracking-widest border-2 border-white/20"
            >
              {t.station.inspectionComplete}
            </AlertDialogAction>
            <AlertDialogCancel 
              onClick={() => { setIsInspectionOpen(false); setConfirmingJob(null); }}
              className="w-full bg-white/5 border-white/10 text-white hover:bg-white/10 h-10 uppercase font-bold text-xs"
            >
              {t.login.backLabel}
            </AlertDialogCancel>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={isLanesFilledOpen} onOpenChange={setIsLanesFilledOpen}>
        <AlertDialogContent className="glass-morphism border-destructive/20">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive uppercase font-black tracking-tight flex items-center gap-2">
              <AlertTriangle className="w-6 h-6" />
              {t.station.laneOccupied}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-white/60 font-medium">
              {t.station.laneOccupiedDesc}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setIsLanesFilledOpen(false)} className="bg-destructive text-white font-bold">
              {t.common.ok}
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

function QCZonePopover({ area, label, pos, hasIssues, qcChecks, qcCriteria, t, toggleQCCheck }: any) {
  return (
    <div className={cn("absolute z-10 transition-transform duration-500 hover:scale-110", pos)}>
      <Popover>
        <PopoverTrigger asChild>
          <button className="flex flex-col items-center group transition-all duration-300">
            <div className={cn(
              "px-4 py-2 rounded-2xl border backdrop-blur-md shadow-2xl transition-all duration-300",
              hasIssues 
                ? "bg-amber-500/60 border-amber-500 text-white ring-4 ring-amber-500/20" 
                : "bg-black/60 border-white/20 text-white/60 group-hover:text-white group-hover:border-white/40"
            )}>
              <span className="text-xs font-black uppercase tracking-[0.2em] whitespace-nowrap">
                {label}
              </span>
            </div>
            <div className={cn(
              "w-0.5 h-6 bg-gradient-to-b from-white/20 to-transparent",
              hasIssues && "from-amber-500"
            )} />
            <div className={cn(
              "w-3 h-3 rounded-full border-2 border-white/40",
              hasIssues ? "bg-amber-500 border-amber-500 animate-pulse" : "bg-white/20 group-hover:bg-white/40"
            )} />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72 glass-morphism border-white/20 p-5 rounded-3xl" side="top" align="center" sideOffset={10}>
          <div className="space-y-4">
            <h4 className="text-xs font-black uppercase tracking-[0.2em] text-primary border-b border-white/10 pb-3">
              {label}
            </h4>
            <div className="grid grid-cols-1 gap-2.5">
              {qcCriteria.map((criterion: string) => (
                <div 
                  key={criterion} 
                  className={cn(
                    "flex items-center justify-between p-3 rounded-2xl border transition-all cursor-pointer group",
                    qcChecks[area]?.[criterion] 
                      ? "bg-primary/20 border-primary" 
                      : "bg-white/5 border-white/5 hover:border-white/20"
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleQCCheck(area, criterion);
                  }}
                >
                  <span className={cn(
                    "text-xs font-black uppercase tracking-wide",
                    qcChecks[area]?.[criterion] ? "text-white" : "text-white/40"
                  )}>
                    {t.station.qcCriteria[criterion as keyof typeof t.station.qcCriteria]}
                  </span>
                  <Checkbox 
                    checked={qcChecks[area]?.[criterion] || false} 
                    onCheckedChange={() => toggleQCCheck(area, criterion)}
                    className="border-primary data-[state=checked]:bg-primary rounded-lg scale-110"
                  />
                </div>
              ))}
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
