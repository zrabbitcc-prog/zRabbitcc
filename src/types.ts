export type UserRole = 'student' | 'driver' | 'other' | 'admin';
export type VerificationStatus = 'pending' | 'approved' | 'rejected';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface GpsPoint {
  lat: number;
  lng: number;
  heading: number;
  speed: number; // m/s
  ts: number; // epoch ms
}

export interface BusStop {
  id: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I';
  name: string;
  shortName: string;
  directionHint: string;
  nearestLandmark: string;
  lat: number;
  lng: number;
}

export interface DriverBus {
  id: string;
  vehicleNo: string;
  plate: string;
  driverName: string;
  onShift: boolean;
  lastSeen: number; // epoch ms
  smoothedSpeed: number; // m/s clamped 3..7
  heading: number; // degrees 0..360
  trail: GpsPoint[]; // rolling max 30
  /** Current visual position for smooth interpolation */
  lat: number;
  lng: number;
  /** Optional flags for simulating stale / offline buses */
  signalLostSimulated?: boolean;
}

export interface ApproachingBus {
  bus: DriverBus;
  distanceMeters: number;
  etaSeconds: number;
  etaMinutes: number;
  bearingDeltaDeg: number;
  straightness: number; // 0..1
  confidence: 'approaching' | 'maybe approaching';
}

export interface OnPathMatch {
  bus: DriverBus;
  distanceToTrailMeters: number;
  distanceToBusMeters: number;
  eligibleToFlag: boolean;
  reasonIfIneligible?: string;
}

export type BoardingStatus = 'pending' | 'acked' | 'expired';

export interface BoardingRequest {
  id: string;
  userId: string;
  userName: string;
  driverId: string;
  busVehicleNo: string;
  userLat: number;
  userLng: number;
  nearestStopId: BusStop['id'];
  distanceMeters: number;
  status: BoardingStatus;
  createdAt: number;
  ackedAt?: number;
}

export interface UploadedDoc {
  id: string;
  label: string;
  fileName: string;
  storagePath?: string; // verification-docs/{userId}/{fileName}
  dataUrl?: string;
  sizeKb: number;
}

export interface UserProfile {
  uid: string;
  role: UserRole;
  name: string;
  email: string;
  status: VerificationStatus;
  onboardingComplete: boolean;
  isAdmin?: boolean;
  occupation?: string;
  department?: string;
  admissionNumber?: string;
  vehiclePlate?: string;
  rejectionReason?: string;
  docs: UploadedDoc[];
  createdAt: number;
}

export interface AuthAccount {
  uid: string;
  email: string;
  password: string;
  provider: 'password' | 'google';
  name: string;
  isAdmin?: boolean;
}

export type AppView = 'map' | 'driver' | 'account' | 'admin' | 'android';

export const OCCUPATIONS = [
  'Lecturer',
  'Civil Servant',
  'Gatekeeper',
  'Banker/Account',
  'Teacher',
  'Other',
] as const;
