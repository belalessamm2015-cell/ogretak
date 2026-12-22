import { useEffect, useState } from 'react';
import {
  type AppData,
  type Payment,
  formatMoney,
  formatNumber,
  parseAmount,
  parsePassengers,
  round2,
} from '../lib';

interface Props {
  data: AppData;
  onAddPayment: (payment: Omit<Payment, 'id' | 'createdAt'>) => void;
  onSelectRoute: (routeId: string | null) => void;
  onSetDenominations: (values: number[]) => void;
}

export default function Calculator({ data, onAddPayment, onSelectRoute, onSetDenominations }: Props) {
  const selectedRoute = data.routes.find((r) => r.id === data.selectedRouteId) ?? null;
  const currency = selectedRoute ? selectedRoute.currency : 'EGP';

  const [fareStr, setFareStr] = useState('');
  const [passengersStr, setPassengersStr] = useState('1');
  const [paidStr, setPaidStr] = useState('');
  const [payerName, setPayerName] = useState('');
  const [note, setNote] = useState('');
  const [editingDenoms, setEditingDenoms] = useState(false);
  const [newDenomStr, setNewDenomStr] = useState('');
  const [message, setMessage] = useState('');
  const [messageOk, setMessageOk] = useState(false);

  useEffect(() => {
    if (selectedRoute) {
      setFareStr(String(selectedRoute.fare));
    } else {
      setFareStr(data.manualFare > 0 ? String(data.manualFare) : '');
    }
    // بنظبط سعر الفرد بس لما الاختيار يتغير
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.selectedRouteId]);

  const fare = parseAmount(fareStr);
  const passengers = parsePassengers(passengersStr);
  const paid = parseAmount(paidStr);
  const expected = round2(fare * passengers);
  const change = round2(paid - expected);
  const hasPaidInput = paidStr.trim() !== '';

  function changePassengers(delta: number) {
    const next = Math.max(1, passengers + delta);
    setPassengersStr(String(next));
  }

  function addDenomination() {
    const value = round2(parseAmount(newDenomStr));
    if (value <= 0) return;
    if (!data.denominations.includes(value)) {
      onSetDenominations([...data.denominations, value].sort((a, b) => a - b));
    }
    setNewDenomStr('');
  }

  function removeDenomination(value: number) {
    onSetDenominations(data.denominations.filter((v) => v !== value));
  }

  function handleAddPayment() {
    if (fareStr.trim() === '' || fare <= 0) {
      setMessage('دخل سعر الفرد الأول.');
      setMessageOk(false);
      return;
    }
    onAddPayment({
      routeId: selectedRoute ? selectedRoute.id : null,
      routeName: selectedRoute ? selectedRoute.name : 'يدوي',
      fare: round2(fare),
      currency,
      passengers,
      paid: round2(paid),
      expected,
      change,
      payerName: payerName.trim() || undefined,
      note: note.trim() || undefined,
    });
    setPaidStr('');
    setPayerName('');
    setNote('');
    setPassengersStr('1');
    setMessage('اتضافت الدفعة لرحلة دلوقتي. تقدر تكمل دفعات تانية.');
    setMessageOk(true);
  }

  return (
    <div>
      <div className="card">
        <div className="field">
          <label htmlFor="route-select">الخط</label>
          <select
            id="route-select"
            className="input"
            value={data.selectedRouteId ?? ''}
            onChange={(e) => onSelectRoute(e.target.value || null)}
          >
            <option value="">من غير خط — سعر يدوي</option>
            {data.routes.map((route) => (
              <option key={route.id} value={route.id}>
                {route.name} — {formatMoney(route.fare, route.currency)}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="fare-input">سعر الفرد</label>
          <input
            id="fare-input"
            className="input"
            type="text"
            inputMode="decimal"
            value={fareStr}
            onChange={(e) => setFareStr(e.target.value)}
            placeholder="٠"
          />
        </div>

        <div className="field">
          <label htmlFor="passengers-input">عدد الأفراد</label>
          <div className="stepper">
            <button type="button" className="stepper-btn" onClick={() => changePassengers(-1)} aria-label="إنقاص">
              −
            </button>
            <input
              id="passengers-input"
              className="input"
              type="text"
              inputMode="numeric"
              value={passengersStr}
              onChange={(e) => setPassengersStr(e.target.value)}
            />
            <button type="button" className="stepper-btn" onClick={() => changePassengers(1)} aria-label="زيادة">
              +
            </button>
          </div>
        </div>
      </div>

      <div className="expected-line">
        المطلوب للسائق: <strong>{formatMoney(expected, currency)}</strong>
      </div>

      <div className="card">
        <div className="field">
          <label htmlFor="paid-input">المبلغ المدفوع</label>
          <input
            id="paid-input"
            className="input"
            type="text"
            inputMode="decimal"
            value={paidStr}
            onChange={(e) => setPaidStr(e.target.value)}
            placeholder="٠"
          />
          <div className="chips">
            {data.denominations.map((value) => (
              <button
                key={value}
                type="button"
                className={hasPaidInput && paid === value ? 'chip active' : 'chip'}
                onClick={() => setPaidStr(String(value))}
              >
                {formatNumber(value)}
              </button>
            ))}
          </div>
          <div style={{ marginTop: 10 }}>
            <button type="button" className="btn btn-ghost btn-small" onClick={() => setEditingDenoms((v) => !v)}>
              {editingDenoms ? 'خلصت تعديل الفئات' : 'تعديل الفئات'}
            </button>
          </div>
          {editingDenoms && (
            <div style={{ marginTop: 10 }}>
              <div className="chips">
                {data.denominations.map((value) => (
                  <span key={value} className="chip">
                    {formatNumber(value)}
                    <button
                      type="button"
                      className="chip-remove"
                      aria-label={`حذف فئة ${value}`}
                      onClick={() => removeDenomination(value)}
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 120 }}
                  type="text"
                  inputMode="decimal"
                  value={newDenomStr}
                  onChange={(e) => setNewDenomStr(e.target.value)}
                  placeholder="قيمة فئة جديدة"
                />
                <button type="button" className="btn btn-secondary btn-small" onClick={addDenomination}>
                  إضافة فئة
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="payer-name">اسم الدافع (اختياري)</label>
          <input
            id="payer-name"
            className="input"
            type="text"
            value={payerName}
            onChange={(e) => setPayerName(e.target.value)}
            placeholder="اسم أو وصف اختياري"
          />
        </div>

        <div className="field">
          <label htmlFor="payment-note">ملحوظة حرة (اختياري)</label>
          <textarea
            id="payment-note"
            className="input"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="أي ملحوظة عن الدفعة دي"
          />
        </div>
      </div>

      {hasPaidInput ? (
        change >= 0 ? (
          <div className="result-box success">
            <div className="label">الباقي للراكب</div>
            <div className="big">{formatMoney(change, currency)}</div>
          </div>
        ) : (
          <div className="result-box danger">
            <div className="label">لسه ناقص</div>
            <div className="big">{formatMoney(-change, currency)}</div>
          </div>
        )
      ) : (
        <div className="result-box">
          <div className="label">الباقي</div>
          <div className="muted">دخل المبلغ المدفوع عشان يظهر الباقي</div>
        </div>
      )}

      <button type="button" className="btn btn-block" onClick={handleAddPayment}>
        إضافة الدفعة للرحلة
      </button>
      <p className={message ? (messageOk ? 'hint ok' : 'hint') : 'hint'}>{message}</p>
    </div>
  );
}
