import { useEffect, useState } from 'react';
import Calculator from './screens/Calculator';
import Routes from './screens/Routes';
import TripLog from './screens/TripLog';
import {
  type AppData,
  type Payment,
  clone,
  emptyTrip,
  loadData,
  paymentAmounts,
  saveData,
  uid,
} from './lib';

type Screen = 'calc' | 'trip' | 'routes';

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

export default function App() {
  const [data, setData] = useState<AppData>(loadData);
  const [screen, setScreen] = useState<Screen>('calc');

  useEffect(() => {
    saveData(data);
    document.documentElement.dataset.theme = data.theme;
  }, [data]);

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

  return (
    <div className="app">
      <header className="header">
        <h1>حاسبة أجرة الميكروباص</h1>
        <button type="button" className="theme-btn" onClick={toggleTheme}>
          {data.theme === 'dark' ? 'الوضع الفاتح' : 'الوضع الداكن'}
        </button>
      </header>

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
            الحاسبة
          </button>
          <button
            type="button"
            className={screen === 'trip' ? 'nav-btn active' : 'nav-btn'}
            onClick={() => setScreen('trip')}
          >
            سجل الرحلة
          </button>
          <button
            type="button"
            className={screen === 'routes' ? 'nav-btn active' : 'nav-btn'}
            onClick={() => setScreen('routes')}
          >
            إدارة الخطوط
          </button>
        </div>
      </nav>
    </div>
  );
}
