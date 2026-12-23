import { round2, type AppData, type Payment, type RouteItem, type Trip } from './lib';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export interface AuthUserInfo {
  id: string;
  email: string | null;
  isAnonymous: boolean;
}

interface RemoteRouteRow {
  id: string;
  user_id: string | null;
  name: string;
  fare_amount: number | string;
  currency: string;
  created_at: string;
}

interface RemoteTripRow {
  id: string;
  user_id: string | null;
  route_id: string | null;
  fare_snapshot: number | string;
  notes: string | null;
  created_at: string;
  route_name: string | null;
  currency: string | null;
  status: string | null;
  ended_at: string | null;
}

interface RemotePaymentRow {
  id: string;
  trip_id: string;
  passengers_count: number | string;
  amount_paid: number | string;
  expected_fare: number | string;
  change_due: number | string;
  created_at: string;
  payer_name: string | null;
  note: string | null;
  fare_amount: number | string;
  currency: string | null;
  route_id: string | null;
  route_name: string | null;
}

function toAuthUserInfo(user: {
  id: string;
  email?: string | null;
  is_anonymous?: boolean;
}): AuthUserInfo {
  return {
    id: user.id,
    email: user.email ?? null,
    isAnonymous: user.is_anonymous === true,
  };
}

export async function initAuth(
  onUser: (user: AuthUserInfo | null) => void,
): Promise<() => void> {
  if (!isSupabaseConfigured || !supabase) {
    onUser(null);
    return () => undefined;
  }

  let lastKey: string | undefined;
  const emit = (user: AuthUserInfo | null): void => {
    const key = user ? `${user.id}|${user.email ?? ''}|${user.isAnonymous}` : 'null';
    if (key === lastKey) return;
    lastKey = key;
    onUser(user);
  };

  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    emit(session?.user ? toAuthUserInfo(session.user) : null);
  });
  const subscription = data.subscription;

  const { data: sessionData } = await supabase.auth.getSession();
  if (sessionData.session?.user) {
    emit(toAuthUserInfo(sessionData.session.user));
  } else {
    const { data: anonData, error } = await supabase.auth.signInAnonymously();
    if (!error && anonData.user) {
      emit(toAuthUserInfo(anonData.user));
    } else {
      emit(null);
    }
  }

  return () => subscription.unsubscribe();
}

export async function linkEmail(email: string): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured || !supabase) {
    return { error: 'المزامنة غير مفعّلة على هذا الجهاز' };
  }
  const { error } = await supabase.auth.updateUser(
    { email },
    { emailRedirectTo: window.location.origin + window.location.pathname },
  );
  return { error: error ? error.message : null };
}

export async function signInByEmailLink(
  email: string,
): Promise<{ error: string | null }> {
  if (!isSupabaseConfigured || !supabase) {
    return { error: 'المزامنة غير مفعّلة على هذا الجهاز' };
  }
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: window.location.origin + window.location.pathname },
  });
  return { error: error ? error.message : null };
}

export async function signOutUser(): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  await supabase.auth.signOut();
}

function remoteRouteToRouteItem(row: RemoteRouteRow): RouteItem {
  return {
    id: row.id,
    user_id: row.user_id,
    name: row.name,
    fare_amount: round2(Number(row.fare_amount)),
    currency: row.currency ?? 'EGP',
    created_at: row.created_at,
  };
}

function routeItemToRemoteRow(route: RouteItem): RemoteRouteRow {
  return {
    id: route.id,
    user_id: route.user_id,
    name: route.name,
    fare_amount: round2(route.fare_amount),
    currency: route.currency,
    created_at: route.created_at,
  };
}

function remotePaymentToPayment(row: RemotePaymentRow): Payment {
  return {
    id: row.id,
    trip_id: row.trip_id,
    passengers_count: Math.trunc(Number(row.passengers_count)),
    amount_paid: round2(Number(row.amount_paid)),
    expected_fare: round2(Number(row.expected_fare)),
    change_due: round2(Number(row.change_due)),
    created_at: row.created_at,
    payer_name: row.payer_name ? row.payer_name : undefined,
    note: row.note ? row.note : undefined,
    fare_amount: round2(Number(row.fare_amount)),
    currency: row.currency ?? 'EGP',
    route_id: row.route_id,
    route_name: row.route_name ?? '',
  };
}

function paymentToRemoteRow(payment: Payment): RemotePaymentRow {
  return {
    id: payment.id,
    trip_id: payment.trip_id,
    passengers_count: payment.passengers_count,
    amount_paid: round2(payment.amount_paid),
    expected_fare: round2(payment.expected_fare),
    change_due: round2(payment.change_due),
    created_at: payment.created_at,
    payer_name: payment.payer_name ? payment.payer_name : null,
    note: payment.note ? payment.note : null,
    fare_amount: round2(payment.fare_amount),
    currency: payment.currency,
    route_id: payment.route_id,
    route_name: payment.route_name,
  };
}

function remoteTripFields(row: RemoteTripRow): Omit<Trip, 'payments'> {
  return {
    id: row.id,
    user_id: row.user_id,
    route_id: row.route_id,
    fare_snapshot: round2(Number(row.fare_snapshot)),
    notes: row.notes ? row.notes : undefined,
    created_at: row.created_at,
    route_name: row.route_name ?? '',
    currency: row.currency ?? 'EGP',
    ended_at: row.ended_at ?? undefined,
    status: row.status === 'archived' ? 'archived' : 'active',
  };
}

function tripToRemoteRow(trip: Trip): RemoteTripRow {
  return {
    id: trip.id,
    user_id: trip.user_id,
    route_id: trip.route_id,
    fare_snapshot: round2(trip.fare_snapshot),
    notes: trip.notes ? trip.notes : null,
    created_at: trip.created_at,
    route_name: trip.route_name,
    currency: trip.currency,
    status: trip.status,
    ended_at: trip.ended_at ?? null,
  };
}

export async function syncNow(data: AppData, userId: string): Promise<AppData> {
  if (!isSupabaseConfigured || !supabase) return data;

  // 1) Pull: جلب كل صفوف المستخدم من البعيد
  const routesResult = await supabase
    .from('routes')
    .select('*')
    .eq('user_id', userId);
  if (routesResult.error) throw routesResult.error;
  const remoteRouteRows = (routesResult.data ?? []) as unknown as RemoteRouteRow[];

  const tripsResult = await supabase.from('trips').select('*').eq('user_id', userId);
  if (tripsResult.error) throw tripsResult.error;
  const remoteTripRows = (tripsResult.data ?? []) as unknown as RemoteTripRow[];

  const remoteTripIds = remoteTripRows.map((row) => row.id);
  let remotePaymentRows: RemotePaymentRow[] = [];
  if (remoteTripIds.length > 0) {
    const paymentsResult = await supabase
      .from('payments')
      .select('*')
      .in('trip_id', remoteTripIds);
    if (paymentsResult.error) throw paymentsResult.error;
    remotePaymentRows = (paymentsResult.data ?? []) as unknown as RemotePaymentRow[];
  }

  // 2) تحويل الصفوف البعيدة إلى أنواع التطبيق وتجميع دفعات كل رحلة
  const remoteRoutes: RouteItem[] = remoteRouteRows.map(remoteRouteToRouteItem);
  const remotePayments: Payment[] = remotePaymentRows.map(remotePaymentToPayment);
  const paymentsByTripId = new Map<string, Payment[]>();
  for (const payment of remotePayments) {
    const list = paymentsByTripId.get(payment.trip_id);
    if (list) list.push(payment);
    else paymentsByTripId.set(payment.trip_id, [payment]);
  }
  const remoteTrips: Trip[] = remoteTripRows.map((row) => ({
    ...remoteTripFields(row),
    payments: paymentsByTripId.get(row.id) ?? [],
  }));

  // 3) Merge باتحاد حسب id — المحلي يكسب عند التعارض
  const mergedRoutesById = new Map<string, RouteItem>();
  for (const route of remoteRoutes) mergedRoutesById.set(route.id, route);
  for (const route of data.routes) mergedRoutesById.set(route.id, route);

  const mergedTripsById = new Map<string, Trip>();
  for (const remoteTrip of remoteTrips) {
    mergedTripsById.set(remoteTrip.id, remoteTrip);
  }
  const localTrips: Trip[] = [data.activeTrip, ...data.archivedTrips];
  for (const localTrip of localTrips) {
    const existing = mergedTripsById.get(localTrip.id);
    if (!existing) {
      mergedTripsById.set(localTrip.id, localTrip);
      continue;
    }
    const mergedPaymentsById = new Map<string, Payment>();
    for (const payment of existing.payments) mergedPaymentsById.set(payment.id, payment);
    for (const payment of localTrip.payments) mergedPaymentsById.set(payment.id, payment);
    mergedTripsById.set(localTrip.id, {
      ...existing,
      ...localTrip,
      payments: Array.from(mergedPaymentsById.values()),
    });
  }

  // اختيار الرحلة الحالية من المدمج
  let selectedTripId: string;
  if (data.activeTrip.payments.length > 0) {
    selectedTripId = data.activeTrip.id;
  } else {
    const remoteActiveTrips = remoteTrips
      .filter((trip) => trip.status === 'active')
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    selectedTripId = remoteActiveTrips[0]?.id ?? data.activeTrip.id;
  }

  const allMergedTrips: Trip[] = Array.from(mergedTripsById.values()).map((trip) => {
    if (trip.id === selectedTripId) return { ...trip, status: 'active' as const };
    // أي رحلة active بعيدة أخرى (وباقي الرحلات) تتحول لأرشيف من غير اختراع ended_at
    return { ...trip, status: 'archived' as const };
  });
  const activeTrip = allMergedTrips.find((trip) => trip.id === selectedTripId) ?? {
    ...data.activeTrip,
    status: 'active' as const,
  };
  const archivedTrips = allMergedTrips.filter((trip) => trip.id !== selectedTripId);

  // 4) تطبيق user_id على كل الكيانات المدمجة
  const mergedRoutes: RouteItem[] = Array.from(mergedRoutesById.values()).map((route) => ({
    ...route,
    user_id: userId,
  }));
  const mergedActiveTrip: Trip = { ...activeTrip, user_id: userId };
  const mergedArchivedTrips: Trip[] = archivedTrips.map((trip) => ({
    ...trip,
    user_id: userId,
  }));
  const mergedAllTrips: Trip[] = [mergedActiveTrip, ...mergedArchivedTrips];
  const mergedPayments: Payment[] = mergedAllTrips.flatMap((trip) => trip.payments);

  // 5) Push: upsert بالترتيب routes ثم trips ثم payments
  if (mergedRoutes.length > 0) {
    const routeRows = mergedRoutes.map(routeItemToRemoteRow);
    const { error } = await supabase.from('routes').upsert(routeRows, { onConflict: 'id' });
    if (error) throw error;
  }
  if (mergedAllTrips.length > 0) {
    const tripRows = mergedAllTrips.map(tripToRemoteRow);
    const { error } = await supabase.from('trips').upsert(tripRows, { onConflict: 'id' });
    if (error) throw error;
  }
  if (mergedPayments.length > 0) {
    const paymentRows = mergedPayments.map(paymentToRemoteRow);
    const { error } = await supabase.from('payments').upsert(paymentRows, { onConflict: 'id' });
    if (error) throw error;
  }

  // 6) Prune: حذف البعيد غير الموجود في المدمج بالترتيب العكسي
  const mergedPaymentIds = new Set(mergedPayments.map((payment) => payment.id));
  const stalePaymentIds = remotePayments
    .map((payment) => payment.id)
    .filter((id) => !mergedPaymentIds.has(id));
  if (stalePaymentIds.length > 0) {
    const { error } = await supabase.from('payments').delete().in('id', stalePaymentIds);
    if (error) throw error;
  }

  const mergedTripIds = new Set(mergedAllTrips.map((trip) => trip.id));
  const staleTripIds = remoteTripRows
    .map((row) => row.id)
    .filter((id) => !mergedTripIds.has(id));
  if (staleTripIds.length > 0) {
    const { error } = await supabase
      .from('trips')
      .delete()
      .eq('user_id', userId)
      .in('id', staleTripIds);
    if (error) throw error;
  }

  const mergedRouteIds = new Set(mergedRoutes.map((route) => route.id));
  const staleRouteIds = remoteRouteRows
    .map((row) => row.id)
    .filter((id) => !mergedRouteIds.has(id));
  if (staleRouteIds.length > 0) {
    const { error } = await supabase
      .from('routes')
      .delete()
      .eq('user_id', userId)
      .in('id', staleRouteIds);
    if (error) throw error;
  }

  // 7) إرجاع البيانات المدمجة مع الإعدادات المحلية كما هي
  return {
    version: 1,
    routes: mergedRoutes,
    activeTrip: mergedActiveTrip,
    archivedTrips: mergedArchivedTrips,
    denominations: data.denominations,
    selectedRouteId: data.selectedRouteId,
    manualFare: data.manualFare,
    theme: data.theme,
  };
}
