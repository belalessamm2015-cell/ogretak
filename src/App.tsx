import { useCallback, useEffect, useRef, useState } from 'react';
import Calculator from './screens/Calculator';
import Routes from './screens/Routes';
import TripLog from './screens/TripLog';
import { isSupabaseConfigured } from './supabaseClient';
import {
  type AuthUserInfo,
  initAuth,
  linkEmail,
  signInByEmailLink,
  signOutUser,
  syncNow,
} from './sync';
import {
  type AppData,
  type Payment,
  clone,
  emptyTrip,
  loadData,
  paymentAmounts,
  saveData,
  toArabicDigits,
  uid,
} from './lib';

type Screen = 'calc' | 'trip' | 'routes';

type SyncState = 'idle' | 'syncing' | 'ok' | 'error';

interface AddPaymentInput {
  route_id: string | null;
  route_name: string;
  fare_amount: number;
  currency: string;
  passengers_count: number;
  amount_paid: number;
  payer_name?: string;
  note?: string;
}

interface UpdatePaymentFields {
  fare_amount: number;
  passengers_count: number;
  amount_paid: number;
  payer_name?: string;
  note?: string;
}

interface RouteInput {
  name: string;
  fare_amount: number;
  currency: string;
}

function currentTimeText(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return toArabicDigits(`${hh}:${mm}`);
}

export default function App() {
  const [data, setData] = useState<AppData>(loadData);
  const [screen, setScreen] = useState<Screen>('calc');
  const [authUser, setAuthUser] = useState<AuthUserInfo | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [emailText, setEmailText] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [authMsgOk, setAuthMsgOk] = useState(false);
  const [syncState, setSyncState] = useState<SyncState>('idle');
  const [nowText, setNowText] = useState(currentTimeText);

  const dataRef = useRef<AppData>(data);
  const authUserRef = useRef<AuthUserInfo | null>(null);
  const syncingRef = useRef(false);
  const lastSyncedJsonRef = useRef('');

  const runSync = useCallback(async (userId: string) => {
    if (syncingRef.current) return;
    syncingRef.current = true;
    setSyncState('syncing');
    try {
      const merged = await syncNow(dataRef.current, userId);
      const mergedJson = JSON.stringify(merged);
      lastSyncedJsonRef.current = mergedJson;
      if (mergedJson !== JSON.stringify(dataRef.current)) {
        setData(merged);
      }
      setSyncState('ok');
    } catch {
      setSyncState('error');
    } finally {
      syncingRef.current = false;
    }
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNowText(currentTimeText()), 20000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);

  useEffect(() => {
    saveData(data);
    document.documentElement.dataset.theme = data.theme;
  }, [data]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    void initAuth((user) => {
      setAuthUser(user);
      if (user) {
        void runSync(user.id);
      }
    }).then((fn) => {
      if (cancelled) {
        fn();
      } else {
        unsubscribe = fn;
      }
    });
    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [runSync]);

  useEffect(() => {
    if (!isSupabaseConfigured || !authUser || !navigator.onLine) return;
    if (JSON.stringify(dataRef.current) === lastSyncedJsonRef.current) return;
    const timer = window.setTimeout(() => {
      const user = authUserRef.current;
      if (!user || !navigator.onLine) return;
      if (JSON.stringify(dataRef.current) === lastSyncedJsonRef.current) return;
      void runSync(user.id);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [data, authUser, runSync]);

  useEffect(() => {
    const handler = () => {
      const user = authUserRef.current;
      if (!isSupabaseConfigured || !user) return;
      void runSync(user.id);
    };
    window.addEventListener('online', handler);
    return () => window.removeEventListener('online', handler);
  }, [runSync]);

  function update(fn: (draft: AppData) => void) {
    setData((prev) => {
      const draft = clone(prev);
      fn(draft);
      return draft;
    });
  }

  function addPayment(input: AddPaymentInput) {
    update((draft) => {
      const { expected_fare, change_due } = paymentAmounts(
        input.fare_amount,
        input.passengers_count,
        input.amount_paid,
      );
      const payment: Payment = {
        id: uid(),
        trip_id: draft.activeTrip.id,
        passengers_count: input.passengers_count,
        amount_paid: input.amount_paid,
        expected_fare,
        change_due,
        created_at: new Date().toISOString(),
        payer_name: input.payer_name,
        note: input.note,
        fare_amount: input.fare_amount,
        currency: input.currency,
        route_id: input.route_id,
        route_name: input.route_name,
      };
      if (draft.activeTrip.payments.length === 0) {
        draft.activeTrip.route_id = input.route_id;
        draft.activeTrip.route_name = input.route_name;
        draft.activeTrip.fare_snapshot = input.fare_amount;
        draft.activeTrip.currency = input.currency;
      }
      draft.activeTrip.payments.push(payment);
    });
  }

  function updatePayment(id: string, fields: UpdatePaymentFields) {
    update((draft) => {
      const payment = draft.activeTrip.payments.find((p) => p.id === id);
      if (!payment) return;
      const { expected_fare, change_due } = paymentAmounts(
        fields.fare_amount,
        fields.passengers_count,
        fields.amount_paid,
      );
      payment.fare_amount = fields.fare_amount;
      payment.passengers_count = fields.passengers_count;
      payment.amount_paid = fields.amount_paid;
      payment.expected_fare = expected_fare;
      payment.change_due = change_due;
      payment.payer_name = fields.payer_name;
      payment.note = fields.note;
    });
  }

  function deletePayment(id: string) {
    update((draft) => {
      draft.activeTrip.payments = draft.activeTrip.payments.filter((p) => p.id !== id);
    });
  }

  function resetTrip() {
    update((draft) => {
      if (draft.activeTrip.payments.length > 0) {
        draft.activeTrip.status = 'archived';
        draft.activeTrip.ended_at = new Date().toISOString();
        draft.archivedTrips.unshift(draft.activeTrip);
      }
      draft.activeTrip = emptyTrip();
    });
  }

  function addRoute(input: RouteInput) {
    update((draft) => {
      draft.routes.push({
        id: uid(),
        user_id: null,
        name: input.name,
        fare_amount: input.fare_amount,
        currency: input.currency,
        created_at: new Date().toISOString(),
      });
    });
  }

  function updateRoute(id: string, fields: RouteInput) {
    update((draft) => {
      const route = draft.routes.find((r) => r.id === id);
      if (!route) return;
      route.name = fields.name;
      route.fare_amount = fields.fare_amount;
      route.currency = fields.currency;
    });
  }

  function deleteRoute(id: string) {
    update((draft) => {
      const route = draft.routes.find((r) => r.id === id);
      draft.routes = draft.routes.filter((r) => r.id !== id);
      if (draft.selectedRouteId === id) {
        draft.selectedRouteId = null;
        if (route) draft.manualFare = route.fare_amount;
      }
      if (draft.activeTrip.route_id === id) {
        draft.activeTrip.route_id = null;
      }
      for (const trip of draft.archivedTrips) {
        if (trip.route_id === id) {
          trip.route_id = null;
        }
      }
    });
  }

  function setDenominations(values: number[]) {
    update((draft) => {
      draft.denominations = [...values];
    });
  }

  function setSelectedRoute(id: string | null) {
    update((draft) => {
      draft.selectedRouteId = id;
    });
  }

  function toggleTheme() {
    update((draft) => {
      draft.theme = draft.theme === 'dark' ? 'light' : 'dark';
    });
  }

  async function handleLinkEmail() {
    const email = emailText.trim();
    if (!email.includes('@')) {
      setAuthMsgOk(false);
      setAuthMsg('اكتب إيميل صحيح فيه @ الأول.');
      return;
    }
    const { error } = await linkEmail(email);
    if (error) {
      setAuthMsgOk(false);
      setAuthMsg(error);
    } else {
      setAuthMsgOk(true);
      setAuthMsg(
        'بعتنا لينك على إيميلك. دوس عليه عشان تكمل الترقية، وبعدها ارجع هنا وبياناتك هتتزامن.',
      );
    }
  }

  async function handleSignInByLink() {
    const email = emailText.trim();
    if (!email.includes('@')) {
      setAuthMsgOk(false);
      setAuthMsg('اكتب إيميل صحيح فيه @ الأول.');
      return;
    }
    const { error } = await signInByEmailLink(email);
    if (error) {
      setAuthMsgOk(false);
      setAuthMsg(error);
    } else {
      setAuthMsgOk(true);
      setAuthMsg(
        'بعتنا لينك تسجيل الدخول على إيميلك. دوس عليه عشان تدخل بحسابك، وبيانات الجهاز هتتدمج مع بيانات حسابك.',
      );
    }
  }

  async function handleSignOut() {
    await signOutUser();
    setAuthMsgOk(true);
    setAuthMsg('خرجت من الحساب. بيانات الجهاز المحلية هتفضل موجودة كما هي.');
  }

  const accountLabel = !authUser
    ? 'الحساب'
    : authUser.isAnonymous
      ? 'ترقية الحساب'
      : 'حسابي';

  const syncStatusText =
    syncState === 'syncing'
      ? 'جار المزامنة…'
      : syncState === 'ok'
        ? 'تمت آخر مزامنة بنجاح.'
        : syncState === 'error'
          ? 'المزامنة فشلت وبياناتك محفوظة محليًا، وهتتعاد تلقائيًا.'
          : 'المزامنة جاهزة.';

  return (
    <div className="app">
      <div className="status-bar" aria-hidden="true">
        <span>{nowText}</span>
        <span className="notch" />
        <span className="status-icons">
          <span className="signal">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>5G</span>
          <span className="battery" />
        </span>
      </div>
      <header className="header">
        <h1>حاسبة أجرة الميكروباص</h1>
        <div className="header-actions">
          <button
            type="button"
            className="theme-btn"
            onClick={() => setAuthOpen((prev) => !prev)}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
            </svg>
            {accountLabel}
          </button>
          <button type="button" className="theme-btn" onClick={toggleTheme}>
            {data.theme === 'dark' ? (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
            {data.theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
          </button>
        </div>
      </header>

      {authOpen && (
        <section className="card">
          {!isSupabaseConfigured ? (
            <p>
              المزامنة مش مفعّلة لسه. حط VITE_SUPABASE_URL وVITE_SUPABASE_ANON_KEY في ملف .env
              وأعد تشغيل التطبيق. بياناتك بتتخزن محليًا على الجهاز زي ما هي دلوقتي.
            </p>
          ) : !authUser ? (
            <>
              <p>
                مفيش جلسة حاليًا. لو عندك حساب بإيميل سجّل دخول بيه، أو أعد تحميل الصفحة
                لبدء جلسة ضيف جديدة.
              </p>
              <div className="field">
                <label htmlFor="auth-email">الإيميل</label>
                <input
                  id="auth-email"
                  className="input email-input"
                  type="email"
                  inputMode="email"
                  dir="ltr"
                  value={emailText}
                  onChange={(event) => setEmailText(event.target.value)}
                />
              </div>
              <button type="button" className="btn" onClick={handleSignInByLink}>
                إرسال لينك تسجيل الدخول
              </button>
            </>
          ) : authUser.isAnonymous ? (
            <>
              <p>
                أنت ضيف على الجهاز ده وبياناتك محفوظة عليه. اربط إيميلك عشان تتنقل لحسابك
                وتتزامن عبر أجهزتك.
              </p>
              <div className="field">
                <label htmlFor="auth-email">الإيميل</label>
                <input
                  id="auth-email"
                  className="input email-input"
                  type="email"
                  inputMode="email"
                  dir="ltr"
                  value={emailText}
                  onChange={(event) => setEmailText(event.target.value)}
                />
              </div>
              <button type="button" className="btn" onClick={handleLinkEmail}>
                إرسال لينك الربط
              </button>
              <p className="muted">
                أو عندك حساب جاهز؟ سجّل دخول بيه وبيانات الجهاز دي هتتدمج مع بيانات حسابك.
              </p>
              <button type="button" className="btn btn-ghost" onClick={handleSignInByLink}>
                إرسال لينك تسجيل الدخول
              </button>
            </>
          ) : (
            <>
              <p>مسجل بالإيميل: {authUser.email ?? ''}</p>
              <button type="button" className="btn btn-ghost" onClick={handleSignOut}>
                تسجيل الخروج
              </button>
            </>
          )}
          {authMsg && (
            <p className={authMsgOk ? 'hint ok' : 'hint'}>{authMsg}</p>
          )}
          {isSupabaseConfigured && <p className="muted">{syncStatusText}</p>}
        </section>
      )}

      {screen === 'calc' && (
        <Calculator
          data={data}
          onAddPayment={addPayment}
          onSelectRoute={setSelectedRoute}
          onSetDenominations={setDenominations}
          onResetTrip={resetTrip}
        />
      )}
      {screen === 'trip' && (
        <TripLog
          data={data}
          onUpdatePayment={updatePayment}
          onDeletePayment={deletePayment}
          onResetTrip={resetTrip}
        />
      )}
      {screen === 'routes' && (
        <Routes
          data={data}
          onAddRoute={addRoute}
          onUpdateRoute={updateRoute}
          onDeleteRoute={deleteRoute}
        />
      )}

      <nav className="bottom-nav">
        <div className="bottom-nav-inner">
          <button
            type="button"
            className={screen === 'calc' ? 'nav-btn active' : 'nav-btn'}
            onClick={() => setScreen('calc')}
          >
            <span className="nav-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="5" y="2.5" width="14" height="19" rx="2.5" />
                <path d="M8.5 7h7M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01" />
              </svg>
            </span>
            الحاسبة
          </button>
          <button
            type="button"
            className={screen === 'trip' ? 'nav-btn active' : 'nav-btn'}
            onClick={() => setScreen('trip')}
          >
            <span className="nav-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 2.5h12V21l-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6-2 1.6z" />
                <path d="M9 8h6M9 12h6" />
              </svg>
            </span>
            سجل الرحلة
          </button>
          <button
            type="button"
            className={screen === 'routes' ? 'nav-btn active' : 'nav-btn'}
            onClick={() => setScreen('routes')}
          >
            <span className="nav-icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 21.5S5 16 5 10.2A7 7 0 1 1 19 10.2C19 16 12 21.5 12 21.5z" />
                <circle cx="12" cy="10" r="2.6" />
              </svg>
            </span>
            إدارة الخطوط
          </button>
        </div>
      </nav>
      <div className="home-indicator" aria-hidden="true" />
    </div>
  );
}
