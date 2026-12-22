export interface RouteItem {
  id: string;
  name: string;
  fare: number;
  currency: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  routeId: string | null;
  routeName: string;
  fare: number;
  currency: string;
  passengers: number;
  paid: number;
  expected: number;
  change: number;
  payerName?: string;
  note?: string;
  createdAt: string;
}

export interface Trip {
  id: string;
  routeName: string;
  currency: string;
  startedAt: string;
  endedAt?: string;
  status: 'active' | 'archived';
  payments: Payment[];
}

export interface AppData {
  version: 1;
  routes: RouteItem[];
  activeTrip: Trip;
  archivedTrips: Trip[];
  denominations: number[];
  selectedRouteId: string | null;
  manualFare: number;
  theme: 'light' | 'dark';
}

const STORAGE_KEY = 'ogretak-fare-app:v1';
const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function uid(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function emptyTrip(): Trip {
  return {
    id: uid(),
    routeName: '',
    currency: 'EGP',
    startedAt: new Date().toISOString(),
    status: 'active',
    payments: [],
  };
}

export function defaultData(): AppData {
  const prefersDark =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  return {
    version: 1,
    routes: [],
    activeTrip: emptyTrip(),
    archivedTrips: [],
    denominations: [10, 20, 50, 100, 200],
    selectedRouteId: null,
    manualFare: 0,
    theme: prefersDark ? 'dark' : 'light',
  };
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultData();
    const parsed = JSON.parse(raw) as Partial<AppData>;
    const base = defaultData();
    return {
      ...base,
      ...parsed,
      routes: Array.isArray(parsed.routes) ? parsed.routes : base.routes,
      archivedTrips: Array.isArray(parsed.archivedTrips) ? parsed.archivedTrips : base.archivedTrips,
      denominations:
        Array.isArray(parsed.denominations) && parsed.denominations.length > 0
          ? parsed.denominations
          : base.denominations,
      activeTrip: parsed.activeTrip && Array.isArray(parsed.activeTrip.payments)
        ? { ...emptyTrip(), ...parsed.activeTrip, status: 'active' as const }
        : base.activeTrip,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return defaultData();
  }
}

export function saveData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // التخزين المحلي غير متاح — التطبيق يفضل شغال بالحالة اللي في الذاكرة
  }
}

export function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** يقبل الأرقام العربية (٠-٩) والغربية (0-9) ويرجع الرقم، أو 0 لو النص فاضي/مش رقم. */
export function parseAmount(text: string): number {
  const normalized = text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٬,\s]/g, '')
    .replace('٫', '.');
  const value = parseFloat(normalized);
  return Number.isFinite(value) ? value : 0;
}

export function parsePassengers(text: string): number {
  const value = Math.trunc(parseAmount(text));
  return value >= 1 ? value : 1;
}

export function toArabicDigits(text: string): string {
  return text.replace(/[0-9]/g, (d) => ARABIC_DIGITS[Number(d)]);
}

/** تنسيق برقم عربي (١٢٣) وفواصل آلاف عربية، لحد منزلتين عشريتين. */
export function formatNumber(value: number, maximumFractionDigits = 2): string {
  const latin = round2(value).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits,
  });
  return toArabicDigits(latin).replace(/,/g, '٬').replace(/\./g, '٫');
}

export function formatMoney(value: number, currency?: string): string {
  const amount = formatNumber(value);
  return currency ? `${amount} ${currency}` : amount;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const latin = date.toLocaleString('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return toArabicDigits(latin);
}

export interface TripTotals {
  passengers: number;
  expected: number;
  received: number;
  changeDue: number;
  deficit: number;
  netCash: number;
}

export function tripTotals(trip: Trip): TripTotals {
  let passengers = 0;
  let expected = 0;
  let received = 0;
  let changeDue = 0;
  let deficit = 0;
  for (const p of trip.payments) {
    passengers += p.passengers;
    expected += p.expected;
    received += p.paid;
    if (p.change > 0) changeDue += p.change;
    else if (p.change < 0) deficit += -p.change;
  }
  return {
    passengers,
    expected: round2(expected),
    received: round2(received),
    changeDue: round2(changeDue),
    deficit: round2(deficit),
    netCash: round2(received - changeDue),
  };
}
