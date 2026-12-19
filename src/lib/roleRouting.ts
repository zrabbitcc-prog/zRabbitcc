import type { UserProfile } from '../types';

export type DashboardRole = 'admin' | 'driver' | 'passenger';

export type ProtectedRoute =
  | 'live_map'
  | 'my_stops'
  | 'driver_shift'
  | 'boarding_requests'
  | 'admin_approvals'
  | 'admin_buses'
  | 'account'
  | 'kotlin_code';

/**
 * Precedence rule matching Firestore users/{uid}:
 * 1. isAdmin == true -> Admin dashboard
 * 2. role == "driver" -> Driver dashboard
 * 3. role == "student" | "other" -> Passenger dashboard
 */
export function resolveDashboardRole(user: UserProfile): DashboardRole {
  if (user.isAdmin === true) return 'admin';
  if (user.role === 'driver') return 'driver';
  return 'passenger';
}

export function getDefaultRouteForRole(role: DashboardRole): ProtectedRoute {
  switch (role) {
    case 'admin':
      return 'admin_approvals';
    case 'driver':
      return 'live_map';
    case 'passenger':
      return 'live_map';
  }
}

export const ALLOWED_ROUTES: Record<DashboardRole, ProtectedRoute[]> = {
  passenger: ['live_map', 'my_stops', 'account', 'kotlin_code'],
  driver: ['live_map', 'driver_shift', 'boarding_requests', 'account', 'kotlin_code'],
  admin: ['admin_approvals', 'admin_buses', 'account', 'kotlin_code'],
};

/** Hard route guard enforced in both bottom bar and view renderer */
export function canAccessRoute(user: UserProfile, route: ProtectedRoute): boolean {
  const dash = resolveDashboardRole(user);
  return ALLOWED_ROUTES[dash].includes(route);
}
