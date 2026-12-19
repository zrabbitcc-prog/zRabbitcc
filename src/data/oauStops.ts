import type { BusStop, LatLng } from '../types';

/**
 * The 9 fixed OAU campus bus stops (exact hardcoded coordinates).
 * No fixed route order — drivers choose their own path between stops.
 */
export const OAU_STOPS: BusStop[] = [
  {
    id: 'A',
    name: 'Road 7 bus stop',
    shortName: 'Road 7',
    directionHint: 'Eastern perimeter axis',
    nearestLandmark: 'Road 7 Junction & Staff Quarters East',
    lat: 7.511683534180499,
    lng: 4.547582048646192,
  },
  {
    id: 'B',
    name: 'Quarters bus stop',
    shortName: 'Quarters',
    directionHint: 'Central–East link',
    nearestLandmark: 'Senior Staff Quarters',
    lat: 7.519884401495656,
    lng: 4.535962719167111,
  },
  {
    id: 'C',
    name: 'New Market bus stop',
    shortName: 'New Market',
    directionHint: 'Western campus commercial hub',
    nearestLandmark: 'New Market Square',
    lat: 7.5171515997493445,
    lng: 4.51327019719667,
  },
  {
    id: 'D',
    name: 'SUB bus stop (to Road 7)',
    shortName: 'SUB → Road 7',
    directionHint: 'To Road 7',
    nearestLandmark: 'Students Union Building (East bay)',
    lat: 7.517168620339826,
    lng: 4.523141874033607,
  },
  {
    id: 'E',
    name: 'SUB bus stop (to OAU Gate / Religious Ground)',
    shortName: 'SUB → Gate',
    directionHint: 'To OAU Gate / Religious Ground',
    nearestLandmark: 'Students Union Building (West bay)',
    lat: 7.517605481814403,
    lng: 4.522180458570605,
  },
  {
    id: 'F',
    name: 'Bank bus stop (to D or Religious Ground)',
    shortName: 'Bank',
    directionHint: 'To SUB (D) or Religious Ground',
    nearestLandmark: 'University Banking Row',
    lat: 7.514763037557944,
    lng: 4.522518098524309,
  },
  {
    id: 'G',
    name: 'Religious Ground bus stop (to Campus Gate)',
    shortName: 'Religious Ground',
    directionHint: 'To Campus Gate',
    nearestLandmark: 'Religious Ground Chapel Axis',
    lat: 7.512658141685751,
    lng: 4.522947301866587,
  },
  {
    id: 'H',
    name: 'Local Government bus stop (to Campus Gate or Religious Ground)',
    shortName: 'Local Govt',
    directionHint: 'To Campus Gate or Religious Ground',
    nearestLandmark: 'Ife Central Local Govt. Road',
    lat: 7.508145801311576,
    lng: 4.525510520141024,
  },
  {
    id: 'I',
    name: 'Campus Gate bus stop (to H or further)',
    shortName: 'Campus Gate',
    directionHint: 'To Local Govt (H) or further',
    nearestLandmark: 'Main Campus Gate',
    lat: 7.497302815662101,
    lng: 4.522730480100623,
  },
];

export const STOP_BY_ID: Record<BusStop['id'], BusStop> = Object.fromEntries(
  OAU_STOPS.map((s) => [s.id, s])
) as Record<BusStop['id'], BusStop>;

/**
 * Campus road graph nodes and edges used to render the minimal basemap roads
 * and drive realistic free-roaming bus trajectories (no fixed bus routes!).
 * Coordinates align precisely with the 9 real OAU bus stops.
 */
export const CAMPUS_NODES: Record<string, LatLng> = {
  A: { lat: 7.511683534180499, lng: 4.547582048646192 },
  B: { lat: 7.519884401495656, lng: 4.535962719167111 },
  C: { lat: 7.5171515997493445, lng: 4.51327019719667 },
  D: { lat: 7.517168620339826, lng: 4.523141874033607 },
  E: { lat: 7.517605481814403, lng: 4.522180458570605 },
  F: { lat: 7.514763037557944, lng: 4.522518098524309 },
  G: { lat: 7.512658141685751, lng: 4.522947301866587 },
  H: { lat: 7.508145801311576, lng: 4.525510520141024 },
  I: { lat: 7.497302815662101, lng: 4.522730480100623 },

  // Road shaping waypoints matching real OAU avenues
  j_gate_s: { lat: 7.5024, lng: 4.5245 },
  j_h_bend: { lat: 7.5108, lng: 4.5242 },
  j_sub_w: { lat: 7.5174, lng: 4.5180 },
  j_mkt_s: { lat: 7.5136, lng: 4.5168 },
  j_sub_e: { lat: 7.5186, lng: 4.5284 },
  j_q_loop: { lat: 7.5194, lng: 4.5416 },
  j_r7_n: { lat: 7.5159, lng: 4.5458 },
  j_r7_w: { lat: 7.5094, lng: 4.5398 },
  j_south_link: { lat: 7.5065, lng: 4.5326 },
};

/** Undirected adjacency list representing campus road corridors */
export const CAMPUS_EDGES: Array<[string, string, 'primary' | 'secondary']> = [
  // Main Road 1 corridor (Campus Gate -> Local Govt -> Religious Ground -> Bank -> SUB)
  ['I', 'j_gate_s', 'primary'],
  ['j_gate_s', 'H', 'primary'],
  ['H', 'j_h_bend', 'primary'],
  ['j_h_bend', 'G', 'primary'],
  ['G', 'F', 'primary'],
  ['F', 'E', 'primary'],
  ['F', 'D', 'primary'],
  ['E', 'D', 'primary'],

  // SUB -> New Market corridor
  ['E', 'j_sub_w', 'primary'],
  ['j_sub_w', 'C', 'primary'],
  ['C', 'j_mkt_s', 'secondary'],
  ['j_mkt_s', 'F', 'secondary'],

  // SUB -> Quarters -> Road 7 corridor
  ['D', 'j_sub_e', 'primary'],
  ['j_sub_e', 'B', 'primary'],
  ['B', 'j_q_loop', 'primary'],
  ['j_q_loop', 'j_r7_n', 'primary'],
  ['j_r7_n', 'A', 'primary'],

  // Southern Road 7 bypass back to Local Govt
  ['A', 'j_r7_w', 'secondary'],
  ['j_r7_w', 'j_south_link', 'secondary'],
  ['j_south_link', 'H', 'secondary'],
  ['j_south_link', 'j_sub_e', 'secondary'],
];

/** Build adjacency map for dynamic path choosing */
export const ROAD_ADJ: Record<string, string[]> = (() => {
  const adj: Record<string, string[]> = {};
  for (const [a, b] of CAMPUS_EDGES) {
    if (!adj[a]) adj[a] = [];
    if (!adj[b]) adj[b] = [];
    adj[a].push(b);
    adj[b].push(a);
  }
  return adj;
})();

/** Map bounds encompassing all 9 stops with comfortable framing */
export const MAP_BOUNDS = {
  minLat: 7.4945,
  maxLat: 7.5230,
  minLng: 4.5095,
  maxLng: 4.5515,
};

/** Decorative muted campus landmarks for subtle geographic orientation */
export const CAMPUS_ZONES = [
  { label: 'OAU Academic Core', lat: 7.5193, lng: 4.5210, rx: 0.0046, ry: 0.0022 },
  { label: 'Staff Quarters', lat: 7.5180, lng: 4.5378, rx: 0.0045, ry: 0.0028 },
  { label: 'Religious Ground Park', lat: 7.5122, lng: 4.5262, rx: 0.0026, ry: 0.0020 },
  { label: 'Sports Complex Reserve', lat: 7.5038, lng: 4.5205, rx: 0.0035, ry: 0.0025 },
  { label: 'Market Gardens', lat: 7.5150, lng: 4.5130, rx: 0.0025, ry: 0.0022 },
];

export const CAMPUS_LABELS = [
  { text: 'OAU Campus Core', lat: 7.5196, lng: 4.5220 },
  { text: 'Students Union Area', lat: 7.5185, lng: 4.5234 },
  { text: 'Senior Staff Quarters', lat: 7.5209, lng: 4.5365 },
  { text: 'Road 7 Axis', lat: 7.5125, lng: 4.5472 },
  { text: 'New Market', lat: 7.5181, lng: 4.5130 },
  { text: 'Religious Ground', lat: 7.5124, lng: 4.5270 },
  { text: 'Main Gate Approach', lat: 7.4995, lng: 4.5256 },
];

/** Default passenger position near Bank / Religious Ground corridor (tests On-Path live!) */
export const DEFAULT_USER_LOCATION: LatLng = {
  lat: 7.5142,
  lng: 4.52265,
};
