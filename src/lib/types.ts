export type WashStage = 'wash-bay' | 'dry-bay' | 'interior-clean' | 'quality-check';

export interface Branch {
  id: string;
  name: string;
  location: string;
  color: string;
  textColor: string;
}

export interface Section {
  id: WashStage;
  label: string;
}

export interface Vehicle {
  id: string;
  registration: string;
  checkInTime: string;
  branchId: string;
  status: 'active' | 'completed' | 'cancelled';
  stages: Record<WashStage, StageData>;
}

export interface StageData {
  startTime?: string;
  endTime?: string;
  duration?: number; // seconds
  anomaly?: boolean;
  anomalyMessage?: string;
}

export const BRANCHES: Branch[] = [
  { id: 'el-socorro', name: 'El Socorro', location: 'Trinidad', color: 'bg-blue-950', textColor: 'text-white' },
  { id: 'brentwood', name: 'Brentwood', location: 'Trinidad', color: 'bg-blue-950', textColor: 'text-white' },
  { id: 'four-roads', name: 'Four Roads', location: 'Trinidad', color: 'bg-blue-950', textColor: 'text-white' },
  { id: 'nagar', name: 'Nagar', location: 'Trinidad', color: 'bg-blue-950', textColor: 'text-white' },
  { id: 'piarco', name: 'Piarco', location: 'Trinidad', color: 'bg-blue-950', textColor: 'text-white' },
  { id: 'pos', name: 'Port-of-Spain', location: 'Trinidad', color: 'bg-blue-950', textColor: 'text-white' },
  { id: 'tobago', name: 'Tobago', location: 'Tobago', color: 'bg-blue-950', textColor: 'text-white' },
  { id: 'twin-walls', name: 'Twin Walls', location: 'Trinidad', color: 'bg-blue-950', textColor: 'text-white' },
];

export const SECTIONS: Section[] = [
  { id: 'wash-bay', label: 'Wash Bay' },
  { id: 'dry-bay', label: 'Dry Bay' },
  { id: 'interior-clean', label: 'Interior Clean' },
  { id: 'quality-check', label: 'Quality Check' },
];
