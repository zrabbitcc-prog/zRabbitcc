import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  Bus,
  Crosshair,
  LocateFixed,
  Map as MapIcon,
  Minus,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  UserCircle2,
} from 'lucide-react';
import { SplashScreen } from './components/SplashScreen';
import { AuthScreen, type AuthResult } from './components/AuthScreen';
import {
  PendingReviewScreen,
  RoleVerificationView,
} from './components/RoleVerificationView';
import { CampusMap } from './components/CampusMap';
import { BusSheet, OnPathCard, StopSheet } from './components/MapSheets';
import { MyStopsView } from './components/MyStopsView';
import { DriverShiftView } from './components/DriverShiftView';
import { BoardingRequestsView } from './components/BoardingRequestsView';
import { AdminReviewView } from './components/AdminReviewView';
import { AdminBusesView } from './components/AdminBusesView';
import { AccountTabView } from './components/AccountAuthView';
import { AccessRestrictedView } from './components/AccessRestrictedView';
import { AndroidSourceView } from './components/AndroidSourceView';
import { DEFAULT_USER_LOCATION, OAU_STOPS } from './data/oauStops';
import {
  createInitialFleet,
  setBusSignalLost,
  stepFleet,
  type SimBusState,
} from './lib/fleetSim';
import {
  STALE_AFTER_MS,
  checkOnPath,
  findNearestStops,
  haversineMeters,
} from './lib/geo';
import {
  canAccessRoute,
  getDefaultRouteForRole,
  resolveDashboardRole,
  type DashboardRole,
  type ProtectedRoute,
} from './lib/roleRouting';
import { playTapChime, triggerHaptic } from './lib/feedback';
import type {
  AuthAccount,
  BoardingRequest,
  BusStop,
  DriverBus,
  LatLng,
  UserProfile,
} from './types';

const ADMIN_EMAIL = 'zrabbitcc@gmail.com';
const STORAGE_ACCOUNTS_KEY = 'oau_bus_accounts_v5';
const STORAGE_PROFILES_KEY = 'oau_bus_profiles_v5';
const STORAGE_SESSION_KEY = 'oau_bus_session_uid_v5';
const STORAGE_FAV_STOPS_KEY = 'oau_bus_fav_stops_v3';
const STORAGE_THEME_KEY = 'oau_bus_theme_v1';

function loadAccounts(): AuthAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_ACCOUNTS_KEY);
    if (raw) return JSON.parse(raw) as AuthAccount[];
  } catch {
    // Ignore storage errors
  }
  return [];
}

function loadProfiles(): UserProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILES_KEY);
    if (raw) return JSON.parse(raw) as UserProfile[];
  } catch {
    // Ignore storage errors
  }
  return [];
}

function loadSessionUid(): string | null {
  try {
    return localStorage.getItem(STORAGE_SESSION_KEY);
  } catch {
    return null;
  }
}

function loadFavStops(): BusStop['id'][] {
  try {
    const raw = localStorage.getItem(STORAGE_FAV_STOPS_KEY);
    if (raw) return JSON.parse(raw) as BusStop['id'][];
  } catch {
    // Ignore
  }
  return ['D', 'F'];
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  // Strict 2-second splash screen before auth gate check
  const [splashDone, setSplashDone] = useState(false);

  // Strict auth store — NO auto-login, NO guest bypass
  const [accounts, setAccounts] = useState<AuthAccount[]>(loadAccounts);
  const [profiles, setProfiles] = useState<UserProfile[]>(loadProfiles);
  const [sessionUid, setSessionUid] = useState<string | null>(loadSessionUid);
  const [roleLoading, setRoleLoading] = useState(false);

  const [gateOverlay, setGateOverlay] = useState<'none' | 'android'>('none');
  const [refreshNote, setRefreshNote] = useState<string | null>(null);
  const [resubmitMode, setResubmitMode] = useState(false);

  // Role-gated navigation route
  const [activeRoute, setActiveRoute] = useState<ProtectedRoute>('live_map');

  // Passenger saved stops
  const [favoriteStopIds, setFavoriteStopIds] = useState<BusStop['id'][]>(loadFavStops);

  // Live fleet state
  const [fleet, setFleet] = useState<SimBusState[]>(() => createInitialFleet(Date.now()));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [userLocation, setUserLocation] = useState<LatLng>(DEFAULT_USER_LOCATION);
  const [selectedBusId, setSelectedBusId] = useState<string | null>(null);
  const [selectedStopId, setSelectedStopId] = useState<BusStop['id'] | null>(null);
  const [placeUserMode, setPlaceUserMode] = useState(false);

  const [recenterSignal, setRecenterSignal] = useState(0);
  const [zoomDeltaSignal, setZoomDeltaSignal] = useState({ seq: 0, delta: 0 });

  // Driver shift + boarding requests list
  const [driverOnShift, setDriverOnShift] = useState(true);
  const [driverLastBroadcast, setDriverLastBroadcast] = useState<number>(() => Date.now());
  const [boardingRequests, setBoardingRequests] = useState<BoardingRequest[]>([]);

  // Persist theme & app data
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(STORAGE_THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_ACCOUNTS_KEY, JSON.stringify(accounts));
    } catch {
      // Ignore
    }
  }, [accounts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROFILES_KEY, JSON.stringify(profiles));
    } catch {
      // Ignore
    }
  }, [profiles]);

  useEffect(() => {
    try {
      if (sessionUid) localStorage.setItem(STORAGE_SESSION_KEY, sessionUid);
      else localStorage.removeItem(STORAGE_SESSION_KEY);
    } catch {
      // Ignore
    }
  }, [sessionUid]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_FAV_STOPS_KEY, JSON.stringify(favoriteStopIds));
    } catch {
      // Ignore
    }
  }, [favoriteStopIds]);

  const handleSplashComplete = useCallback(() => {
    setSplashDone(true);
  }, []);

  const currentUser = useMemo(
    () => (sessionUid ? profiles.find((p) => p.uid === sessionUid) || null : null),
    [sessionUid, profiles]
  );

  const dashboardRole: DashboardRole | null = useMemo(
    () => (currentUser && currentUser.status === 'approved' ? resolveDashboardRole(currentUser) : null),
    [currentUser]
  );

  // Sync default landing route whenever dashboard role changes
  useEffect(() => {
    if (!dashboardRole) return;
    if (!ALLOWED_ROUTE_CHECK(dashboardRole, activeRoute)) {
      setActiveRoute(getDefaultRouteForRole(dashboardRole));
    }
  }, [dashboardRole]);

  // Brief clear if stored sessionUid no longer exists
  useEffect(() => {
    if (sessionUid && !currentUser) {
      setSessionUid(null);
    }
  }, [sessionUid, currentUser]);

  // Run fleet simulation only when an approved user is past the splash screen
  const lastFrameRef = useRef<number>(Date.now());
  const pausedBusIdRef = useRef<string | null>(null);
  pausedBusIdRef.current = driverOnShift ? null : 'bus-01';
  const fleetActive = Boolean(splashDone && dashboardRole);

  useEffect(() => {
    if (!fleetActive) return;
    lastFrameRef.current = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      const dtSec = Math.min(0.4, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;
      setNowMs(now);
      setFleet((prev) => stepFleet(prev, dtSec, now, pausedBusIdRef.current));
    }, 120);
    return () => window.clearInterval(timer);
  }, [fleetActive]);

  // Auth handlers
  const triggerRoleTransition = useCallback((uid: string) => {
    setRoleLoading(true);
    setSessionUid(uid);
    setGateOverlay('none');
    setResubmitMode(false);
    setRefreshNote(null);
    const prof = profiles.find((p) => p.uid === uid);
    if (prof && prof.status === 'approved') {
      setActiveRoute(getDefaultRouteForRole(resolveDashboardRole(prof)));
    }
    window.setTimeout(() => setRoleLoading(false), 320);
  }, [profiles]);

  const ensureAdminProfile = useCallback((uid: string, email: string, name: string) => {
    setProfiles((prev) => {
      const exists = prev.some((p) => p.uid === uid);
      if (exists) {
        return prev.map((p) =>
          p.uid === uid
            ? {
                ...p,
                isAdmin: true,
                role: 'admin',
                status: 'approved',
                onboardingComplete: true,
                rejectionReason: undefined,
              }
            : p
        );
      }
      const adminProfile: UserProfile = {
        uid,
        role: 'admin',
        name: name || 'OAU Transit Admin',
        email,
        status: 'approved',
        onboardingComplete: true,
        isAdmin: true,
        docs: [],
        createdAt: Date.now(),
      };
      return [adminProfile, ...prev];
    });
  }, []);

  const handleEmailLogin = useCallback(
    (email: string, password: string): AuthResult => {
      const normalized = email.trim().toLowerCase();
      const account = accounts.find((a) => a.email === normalized && a.provider === 'password');

      // First-time admin bootstrap strictly for ADMIN_EMAIL via normal login screen
      if (!account && normalized === ADMIN_EMAIL) {
        const uid = 'usr-oau-admin';
        setAccounts((prev) => [
          ...prev,
          { uid, email: normalized, password, provider: 'password', name: 'OAU Transit Admin', isAdmin: true },
        ]);
        ensureAdminProfile(uid, normalized, 'OAU Transit Admin');
        setRoleLoading(true);
        setSessionUid(uid);
        setGateOverlay('none');
        setResubmitMode(false);
        setRefreshNote(null);
        setActiveRoute('admin_approvals');
        window.setTimeout(() => setRoleLoading(false), 260);
        return { ok: true };
      }

      if (!account) {
        return {
          ok: false,
          error: 'No account found with this email. Switch to Sign Up to create one.',
        };
      }
      if (account.password !== password) {
        return {
          ok: false,
          error: 'Incorrect password. Double-check your password or use "Forgot password?".',
        };
      }
      if (normalized === ADMIN_EMAIL) {
        ensureAdminProfile(account.uid, normalized, account.name);
        setRoleLoading(true);
        setSessionUid(account.uid);
        setGateOverlay('none');
        setResubmitMode(false);
        setRefreshNote(null);
        setActiveRoute('admin_approvals');
        window.setTimeout(() => setRoleLoading(false), 260);
        return { ok: true };
      }
      triggerRoleTransition(account.uid);
      return { ok: true };
    },
    [accounts, ensureAdminProfile, triggerRoleTransition]
  );

  const handleEmailSignUp = useCallback(
    (email: string, password: string, name: string): AuthResult => {
      const normalized = email.trim().toLowerCase();
      const existing = accounts.find((a) => a.email === normalized);

      // Admin sign-up promotes & routes directly to Admin Approvals (no duplicate error blocking first setup)
      if (normalized === ADMIN_EMAIL) {
        if (existing) {
          if (existing.password !== password) {
            return {
              ok: false,
              error: 'Incorrect password for the existing admin account. Switch to Log In.',
            };
          }
          ensureAdminProfile(existing.uid, normalized, existing.name || name);
          setSessionUid(existing.uid);
          setGateOverlay('none');
          setResubmitMode(false);
          setActiveRoute('admin_approvals');
          return { ok: true };
        }
        const uid = 'usr-oau-admin';
        setAccounts((prev) => [
          ...prev,
          { uid, email: normalized, password, provider: 'password', name: name || 'OAU Transit Admin', isAdmin: true },
        ]);
        ensureAdminProfile(uid, normalized, name || 'OAU Transit Admin');
        setSessionUid(uid);
        setGateOverlay('none');
        setResubmitMode(false);
        setActiveRoute('admin_approvals');
        return { ok: true };
      }

      if (existing) {
        return {
          ok: false,
          error: 'This email is already in use. Switch to Log In instead.',
        };
      }
      const uid = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setAccounts((prev) => [
        ...prev,
        { uid, email: normalized, password, provider: 'password', name, isAdmin: false },
      ]);
      setProfiles((prev) => [
        {
          uid,
          role: 'student',
          name,
          email: normalized,
          status: 'pending',
          onboardingComplete: false,
          isAdmin: false,
          docs: [],
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      setSessionUid(uid);
      setGateOverlay('none');
      setResubmitMode(false);
      return { ok: true };
    },
    [accounts, ensureAdminProfile]
  );

  const handleGoogleContinue = useCallback(
    (email: string, name: string): AuthResult => {
      const existing = accounts.find((a) => a.email === email);
      if (existing) {
        triggerRoleTransition(existing.uid);
        return { ok: true };
      }
      const uid = `goog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setAccounts((prev) => [
        ...prev,
        { uid, email, password: '', provider: 'google', name, isAdmin: false },
      ]);
      setProfiles((prev) => [
        {
          uid,
          role: 'student',
          name,
          email,
          status: 'pending',
          onboardingComplete: false,
          isAdmin: false,
          docs: [],
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      setSessionUid(uid);
      setGateOverlay('none');
      setResubmitMode(false);
      return { ok: true };
    },
    [accounts, triggerRoleTransition]
  );

  const handleSignOut = useCallback(() => {
    triggerHaptic(12);
    setSessionUid(null);
    setGateOverlay('none');
    setResubmitMode(false);
    setRefreshNote(null);
    setSelectedBusId(null);
    setSelectedStopId(null);
    setActiveRoute('live_map');
  }, []);

  const handleSubmitVerification = useCallback((updated: UserProfile) => {
    setProfiles((prev) => {
      const exists = prev.some((p) => p.uid === updated.uid);
      return exists
        ? prev.map((p) => (p.uid === updated.uid ? updated : p))
        : [updated, ...prev];
    });
    setResubmitMode(false);
    setRefreshNote(null);
  }, []);

  const handleRefreshStatus = useCallback(() => {
    triggerHaptic(10);
    const latest = loadProfiles();
    setProfiles(latest);
    const matched = sessionUid ? latest.find((p) => p.uid === sessionUid) : null;
    if (matched?.status === 'approved') {
      setRefreshNote('Approved — loading your dashboard…');
      setActiveRoute(getDefaultRouteForRole(resolveDashboardRole(matched)));
    } else if (matched?.status === 'rejected') {
      setRefreshNote('Status updated: verification declined.');
    } else {
      setRefreshNote('Still pending review. Check again shortly.');
    }
  }, [sessionUid]);

  const handleApproveUser = useCallback((uid: string) => {
    setProfiles((prev) =>
      prev.map((u) =>
        u.uid === uid
          ? { ...u, status: 'approved', onboardingComplete: true, rejectionReason: undefined }
          : u
      )
    );
  }, []);

  const handleRejectUser = useCallback((uid: string, reason: string) => {
    const cleanReason =
      reason.trim() || 'Document could not be verified. Please upload a clearer photo.';
    setProfiles((prev) =>
      prev.map((u) =>
        u.uid === uid ? { ...u, status: 'rejected', rejectionReason: cleanReason } : u
      )
    );
  }, []);

  // Derived fleet metrics
  const buses: DriverBus[] = useMemo(() => fleet.map((f) => f.bus), [fleet]);
  const driverBus = useMemo(() => buses.find((b) => b.id === 'bus-01') || null, [buses]);

  useEffect(() => {
    if (driverBus && driverOnShift) {
      setDriverLastBroadcast(driverBus.lastSeen);
    }
  }, [driverBus?.lastSeen, driverOnShift]);

  const activeBusCount = useMemo(
    () => buses.filter((b) => b.onShift && nowMs - b.lastSeen <= STALE_AFTER_MS).length,
    [buses, nowMs]
  );

  const staleBusCount = useMemo(
    () => buses.filter((b) => b.onShift && nowMs - b.lastSeen > STALE_AFTER_MS).length,
    [buses, nowMs]
  );

  const pendingApprovalsCount = useMemo(
    () => profiles.filter((p) => p.status === 'pending').length,
    [profiles]
  );

  const unreadDriverRequests = useMemo(
    () => boardingRequests.filter((r) => r.status === 'pending').length,
    [boardingRequests]
  );

  const ackedDriverRequests = useMemo(
    () => boardingRequests.filter((r) => r.status === 'acked').length,
    [boardingRequests]
  );

  const latestBoardingRequest = boardingRequests[0] || null;

  const nearestStop = useMemo(
    () => findNearestStops(userLocation, OAU_STOPS, 1)[0],
    [userLocation]
  );

  const onPathMatch = useMemo(
    () => checkOnPath(userLocation, buses, nowMs),
    [userLocation, buses, nowMs]
  );

  const selectedStop = useMemo(
    () => OAU_STOPS.find((s) => s.id === selectedStopId) || null,
    [selectedStopId]
  );

  const selectedBus = useMemo(
    () => buses.find((b) => b.id === selectedBusId) || null,
    [buses, selectedBusId]
  );

  const handleToggleFavStop = useCallback((stopId: BusStop['id']) => {
    setFavoriteStopIds((prev) =>
      prev.includes(stopId) ? prev.filter((id) => id !== stopId) : [...prev, stopId]
    );
  }, []);

  const handleSelectBus = useCallback((busId: string) => {
    triggerHaptic(8);
    setSelectedStopId(null);
    setSelectedBusId(busId);
  }, []);

  const handleSelectStop = useCallback((stopId: BusStop['id']) => {
    triggerHaptic(8);
    setSelectedBusId(null);
    setSelectedStopId(stopId);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedBusId(null);
    setSelectedStopId(null);
  }, []);

  const handleAskToStop = useCallback(
    (bus: DriverBus) => {
      if (!currentUser) return;
      triggerHaptic([15, 25]);
      playTapChime();
      const nearest = findNearestStops(userLocation, OAU_STOPS, 1)[0];
      const distM = Math.round(haversineMeters(userLocation, { lat: bus.lat, lng: bus.lng }));
      const nextReq: BoardingRequest = {
        id: `req-${Date.now()}`,
        userId: currentUser.uid,
        userName: currentUser.name,
        driverId: bus.id,
        busVehicleNo: bus.vehicleNo,
        userLat: userLocation.lat,
        userLng: userLocation.lng,
        nearestStopId: nearest.stop.id,
        distanceMeters: distM,
        status: 'pending',
        createdAt: Date.now(),
      };
      setBoardingRequests((prev) => [nextReq, ...prev]);
    },
    [userLocation, currentUser]
  );

  const handleAckRequest = useCallback((requestId: string) => {
    setBoardingRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, status: 'acked', ackedAt: Date.now() } : r))
    );
  }, []);

  const handleSimulateDriverAlert = useCallback(() => {
    const nearest = findNearestStops(userLocation, OAU_STOPS, 1)[0];
    const nextReq: BoardingRequest = {
      id: `req-sim-${Date.now()}`,
      userId: currentUser?.uid || 'test-passenger',
      userName: currentUser?.name || 'Test Passenger',
      driverId: 'bus-01',
      busVehicleNo: 'OAU-01',
      userLat: userLocation.lat,
      userLng: userLocation.lng,
      nearestStopId: nearest.stop.id,
      distanceMeters: 95,
      status: 'pending',
      createdAt: Date.now(),
    };
    setBoardingRequests((prev) => [nextReq, ...prev]);
  }, [userLocation, currentUser]);

  const handleToggleSignalLost = useCallback((busId: string, lost: boolean) => {
    triggerHaptic(10);
    setFleet((prev) => setBusSignalLost(prev, busId, lost, Date.now()));
  }, []);

  const ThemeToggleBtn = (
    <button
      type="button"
      onClick={() => {
        triggerHaptic(8);
        setDarkMode((d) => !d);
      }}
      aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
      className="spring-press flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-[#F8FAFC] text-[#0B1F4B] hover:bg-slate-100 dark:border-slate-700 dark:bg-[#1E293B] dark:text-[#F5A623] dark:hover:bg-slate-800"
    >
      {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );

  // Strict unapproved gate (Signed out / Role Picker / Pending Review)
  if (!currentUser || !dashboardRole) {
    return (
      <div className="flex h-full w-full flex-col overflow-hidden bg-[#F8FAFC] text-slate-900 dark:bg-[#0F172A] dark:text-slate-100">
        {!splashDone && <SplashScreen onComplete={handleSplashComplete} />}

        {(currentUser || gateOverlay !== 'none') && (
          <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-8 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-[#0F172A]/95 md:px-6">
            <button
              type="button"
              onClick={() => setGateOverlay('none')}
              className="font-display text-base font-extrabold tracking-tight text-[#0B1F4B] dark:text-white whitespace-nowrap shrink-0"
            >
              OAU Bus Tracker
            </button>
            <div className="flex items-center gap-3 shrink-0">
              {gateOverlay === 'android' && (
                <button
                  type="button"
                  onClick={() => setGateOverlay('none')}
                  className="spring-press rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#0B1F4B] hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 whitespace-nowrap"
                >
                  Back to Sign In
                </button>
              )}
              {ThemeToggleBtn}
            </div>
          </header>
        )}

        {!currentUser && gateOverlay === 'none' && (
          <div className="fixed right-4 top-4 z-30">{ThemeToggleBtn}</div>
        )}

        <main className="relative min-h-0 flex-1 overflow-hidden">
          {gateOverlay === 'android' ? (
            <AndroidSourceView />
          ) : !currentUser ? (
            <AuthScreen
              onEmailLogin={handleEmailLogin}
              onEmailSignUp={handleEmailSignUp}
              onGoogleContinue={handleGoogleContinue}
              onOpenAndroidCode={() => setGateOverlay('android')}
            />
          ) : !currentUser.onboardingComplete || resubmitMode ? (
            <RoleVerificationView
              user={currentUser}
              onSubmitForReview={handleSubmitVerification}
              onSignOut={handleSignOut}
            />
          ) : (
            <PendingReviewScreen
              user={currentUser}
              onRefreshStatus={handleRefreshStatus}
              onResubmitDocs={() => setResubmitMode(true)}
              onSignOut={handleSignOut}
              refreshNote={refreshNote}
            />
          )}
        </main>
      </div>
    );
  }

  // Strictly role-scoped bottom & top navigation tabs (ZERO cross-role leaks!)
  type TabItem = {
    id: ProtectedRoute;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  };

  const navItems: TabItem[] =
    dashboardRole === 'admin'
      ? [
          {
            id: 'admin_approvals',
            label: 'Approvals',
            icon: ShieldCheck,
            badge: pendingApprovalsCount,
          },
          { id: 'admin_buses', label: 'Buses', icon: Bus },
          { id: 'account', label: 'Account', icon: UserCircle2 },
        ]
      : dashboardRole === 'driver'
      ? [
          { id: 'live_map', label: 'Live Map', icon: MapIcon },
          { id: 'driver_shift', label: 'Driver Shift', icon: Bus },
          {
            id: 'boarding_requests',
            label: 'Requests',
            icon: Bell,
            badge: unreadDriverRequests,
          },
          { id: 'account', label: 'Account', icon: UserCircle2 },
        ]
      : [
          { id: 'live_map', label: 'Live Map', icon: MapIcon },
          { id: 'my_stops', label: 'My Stops', icon: Bookmark },
          { id: 'account', label: 'Account', icon: UserCircle2 },
        ];

  // Hard route guard around main content
  const renderMainContent = () => {
    if (roleLoading) {
      return (
        <div className="mx-auto flex h-full w-full max-w-3xl flex-col gap-4 p-6">
          <div className="h-8 w-48 rounded-xl shimmer" />
          <div className="h-40 w-full rounded-3xl shimmer" />
          <div className="h-28 w-full rounded-3xl shimmer" />
        </div>
      );
    }

    if (!canAccessRoute(currentUser, activeRoute)) {
      return (
        <AccessRestrictedView
          attemptedRoute={activeRoute}
          userRoleLabel={dashboardRole}
          onGoHome={() => setActiveRoute(getDefaultRouteForRole(dashboardRole))}
        />
      );
    }

    switch (activeRoute) {
      case 'live_map':
        return (
          <div className="relative h-full w-full animate-fade-in">
            <CampusMap
              buses={buses}
              userLocation={userLocation}
              selectedBusId={selectedBusId}
              selectedStopId={selectedStopId}
              onSelectBus={handleSelectBus}
              onSelectStop={handleSelectStop}
              onMoveUser={(pos) => {
                triggerHaptic(10);
                setUserLocation(pos);
              }}
              onClearSelection={handleClearSelection}
              placeUserMode={placeUserMode}
              onExitPlaceUserMode={() => setPlaceUserMode(false)}
              darkMode={darkMode}
              nowMs={nowMs}
              recenterSignal={recenterSignal}
              zoomDeltaSignal={zoomDeltaSignal}
            />

            {/* Floating Top Status Pill */}
            <div className="pointer-events-none absolute left-3 right-3 top-3 z-20 flex flex-col items-center gap-2 md:left-6 md:right-auto md:top-5 md:items-start">
              <div className="pointer-events-auto inline-flex max-w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-1 rounded-full border border-slate-200/80 bg-white/95 px-4 py-2 text-xs font-semibold text-[#0B1F4B] shadow-md backdrop-blur-md dark:border-slate-700/80 dark:bg-[#0F172A]/95 dark:text-slate-100">
                <span className="tabular-nums whitespace-nowrap">
                  {activeBusCount} active buses
                  {staleBusCount > 0 ? ` · ${staleBusCount} stale` : ''}
                </span>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className="font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  ₦100/ticket, cashless on board
                </span>
              </div>

              <div className="pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-slate-200/70 bg-white/90 p-1 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-[#0F172A]/90">
                {OAU_STOPS.map((stop) => {
                  const active = selectedStopId === stop.id;
                  return (
                    <button
                      key={stop.id}
                      type="button"
                      onClick={() => handleSelectStop(stop.id)}
                      title={stop.name}
                      className={`spring-press flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold ${
                        active
                          ? 'bg-[#F5A623] text-[#0B1F4B]'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B1F4B] dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      {stop.id}
                    </button>
                  );
                })}
              </div>
            </div>

            {dashboardRole === 'driver' && unreadDriverRequests > 0 && (
              <button
                type="button"
                onClick={() => setActiveRoute('boarding_requests')}
                className="spring-press absolute right-4 top-3 z-20 hidden items-center gap-2 rounded-full bg-[#F5A623] px-4 py-2 text-xs font-extrabold text-[#0B1F4B] shadow-lg md:inline-flex md:top-5"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>{unreadDriverRequests} Boarding Request{unreadDriverRequests > 1 ? 's' : ''}</span>
              </button>
            )}

            {/* Floating Bottom-Right Map FABs */}
            <div className="absolute bottom-[calc(11.5rem+env(safe-area-inset-bottom))] right-3 z-20 flex flex-col gap-2 md:bottom-6 md:right-6">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(10);
                  setPlaceUserMode((m) => !m);
                }}
                title="Tap map to move your blue dot (test 80m on-path detection)"
                aria-label="Move my location on map"
                className={`spring-press flex h-12 w-12 items-center justify-center rounded-2xl border shadow-md backdrop-blur-md ${
                  placeUserMode
                    ? 'border-[#0B1F4B] bg-[#0B1F4B] text-[#F5A623] dark:border-[#F5A623] dark:bg-[#F5A623] dark:text-[#0B1F4B]'
                    : 'border-slate-200/80 bg-white/95 text-[#0B1F4B] hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F172A]/95 dark:text-slate-100'
                }`}
              >
                <Crosshair className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(8);
                  setRecenterSignal((s) => s + 1);
                }}
                title="Recenter map"
                aria-label="Recenter map"
                className="spring-press flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200/80 bg-white/95 text-[#0B1F4B] shadow-md backdrop-blur-md hover:bg-slate-50 dark:border-slate-700 dark:bg-[#0F172A]/95 dark:text-slate-100"
              >
                <LocateFixed className="h-5 w-5" />
              </button>
              <div className="hidden flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-md backdrop-blur-md dark:border-slate-700 dark:bg-[#0F172A]/95 md:flex">
                <button
                  type="button"
                  onClick={() =>
                    setZoomDeltaSignal((prev) => ({ seq: prev.seq + 1, delta: 0.28 }))
                  }
                  aria-label="Zoom in"
                  className="flex h-10 w-12 items-center justify-center text-[#0B1F4B] hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <div className="h-px bg-slate-200 dark:bg-slate-700" />
                <button
                  type="button"
                  onClick={() =>
                    setZoomDeltaSignal((prev) => ({ seq: prev.seq + 1, delta: -0.28 }))
                  }
                  aria-label="Zoom out"
                  className="flex h-10 w-12 items-center justify-center text-[#0B1F4B] hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <Minus className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Bottom Sheet / Side Inspector */}
            <div className="pointer-events-none absolute bottom-16 left-0 right-0 z-20 p-3 md:bottom-6 md:left-6 md:right-auto md:w-[390px] md:p-0">
              <div className="pointer-events-auto">
                {selectedStop ? (
                  <StopSheet
                    stop={selectedStop}
                    buses={buses}
                    userLocation={userLocation}
                    nowMs={nowMs}
                    onClose={handleClearSelection}
                    onSelectBus={handleSelectBus}
                  />
                ) : selectedBus ? (
                  <BusSheet
                    bus={selectedBus}
                    userLocation={userLocation}
                    nowMs={nowMs}
                    activeRequest={latestBoardingRequest}
                    onClose={handleClearSelection}
                    onAskToStop={handleAskToStop}
                    onSelectStop={handleSelectStop}
                    onToggleSignalLost={handleToggleSignalLost}
                  />
                ) : (
                  <OnPathCard
                    match={onPathMatch}
                    nearestStop={nearestStop}
                    activeRequest={latestBoardingRequest}
                    onAskToStop={handleAskToStop}
                    onSelectBus={handleSelectBus}
                    onSelectStop={handleSelectStop}
                  />
                )}
              </div>
            </div>
          </div>
        );

      case 'my_stops':
        return (
          <MyStopsView
            buses={buses}
            userLocation={userLocation}
            favoriteStopIds={favoriteStopIds}
            onToggleFavorite={handleToggleFavStop}
            onOpenStopOnMap={(stopId) => {
              setSelectedBusId(null);
              setSelectedStopId(stopId);
              setActiveRoute('live_map');
            }}
            nowMs={nowMs}
          />
        );

      case 'driver_shift':
        return (
          <DriverShiftView
            driverBus={driverBus}
            onShift={driverOnShift}
            onToggleShift={() => {
              setDriverOnShift((prev) => !prev);
              setDriverLastBroadcast(Date.now());
            }}
            incomingRequest={latestBoardingRequest}
            onAckRequest={handleAckRequest}
            onSimulateIncomingRequest={handleSimulateDriverAlert}
            nowMs={nowMs}
            lastBroadcastAt={driverLastBroadcast}
          />
        );

      case 'boarding_requests':
        return (
          <BoardingRequestsView
            requests={boardingRequests}
            onAckRequest={handleAckRequest}
            onSimulatePing={handleSimulateDriverAlert}
            nowMs={nowMs}
          />
        );

      case 'admin_approvals':
        return (
          <AdminReviewView
            queue={profiles}
            onApprove={handleApproveUser}
            onReject={handleRejectUser}
            nowMs={nowMs}
          />
        );

      case 'admin_buses':
        return (
          <AdminBusesView
            buses={buses}
            onToggleSignalLost={handleToggleSignalLost}
            nowMs={nowMs}
          />
        );

      case 'account':
        return (
          <AccountTabView
            user={currentUser}
            savedStopsCount={favoriteStopIds.length}
            driverVehicleNo={driverBus?.vehicleNo || 'OAU-01'}
            driverOnShift={driverOnShift}
            ackedRequestsCount={ackedDriverRequests}
            pendingApprovalsCount={pendingApprovalsCount}
            activeBusesCount={activeBusCount}
            onSignOut={handleSignOut}
            onSignIn={handleSignOut}
          />
        );

      case 'kotlin_code':
        return <AndroidSourceView />;
    }
  };

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#F8FAFC] text-slate-900 dark:bg-[#0F172A] dark:text-slate-100">
      {!splashDone && <SplashScreen onComplete={handleSplashComplete} />}

      {/* Clean 3-zone Top Bar tailored strictly to signed-in role */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-8 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-[#0F172A]/95 md:px-6">
        <button
          type="button"
          onClick={() => setActiveRoute(getDefaultRouteForRole(dashboardRole))}
          className="font-display text-base font-extrabold tracking-tight text-[#0B1F4B] dark:text-white whitespace-nowrap shrink-0"
        >
          OAU Bus Tracker
        </button>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Role navigation">
          {navItems.map((item) => {
            const active = activeRoute === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setActiveRoute(item.id);
                }}
                className={`relative flex items-center gap-1.5 py-1 text-sm transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'font-semibold text-[#0B1F4B] dark:text-[#F5A623]'
                    : 'font-medium text-slate-600 hover:text-[#0B1F4B] dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#F5A623] px-1.5 font-mono text-[10px] font-extrabold text-[#0B1F4B] tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">{ThemeToggleBtn}</div>
      </header>

      <main className="relative min-h-0 flex-1 overflow-hidden">{renderMainContent()}</main>

      {/* Role-scoped Mobile Bottom Tab Bar */}
      <nav
        aria-label="Primary navigation"
        className={`fixed bottom-0 left-0 right-0 z-40 grid h-16 border-t border-slate-200 bg-white/95 backdrop-blur-md dark:border-slate-800 dark:bg-[#0F172A]/95 md:hidden ${
          navItems.length === 4 ? 'grid-cols-4' : 'grid-cols-3'
        }`}
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setActiveRoute(item.id);
              }}
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                active
                  ? 'text-[#0B1F4B] dark:text-[#F5A623]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute -right-2.5 -top-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#F5A623] px-1 font-mono text-[9px] font-extrabold text-[#0B1F4B] tabular-nums">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

// Local helper alias used inside role sync effect
function ALLOWED_ROUTE_CHECK(role: DashboardRole, route: ProtectedRoute): boolean {
  if (role === 'admin') {
    return route === 'admin_approvals' || route === 'admin_buses' || route === 'account' || route === 'kotlin_code';
  }
  if (role === 'driver') {
    return route === 'live_map' || route === 'driver_shift' || route === 'boarding_requests' || route === 'account' || route === 'kotlin_code';
  }
  return route === 'live_map' || route === 'my_stops' || route === 'account' || route === 'kotlin_code';
}
