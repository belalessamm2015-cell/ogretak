import { useEffect, useState } from 'react';
import {
  type AppData,
  formatMoney,
  formatNumber,
  parseAmount,
  parsePassengers,
  round2,
} from '../lib';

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

interface Props {
  data: AppData;
  onAddPayment: (input: AddPaymentInput) => void;
  onSelectRoute: (id: string | null) => void;
  onSetDenominations: (values: number[]) => void;
  onResetTrip: () => void;
}

export default function Calculator({
  data,
  onAddPayment,
  onSelectRoute,
  onSetDenominations,
  onResetTrip,
}: Props) {
  const selectedRoute = data.routes.find((r) => r.id === data.selectedRouteId) ?? null;
  const currency = selectedRoute ? selectedRoute.currency : 'EGP';

  const [priceStr, setPriceStr] = useState('');
  const [countStr, setCountStr] = useState('1');
  const [amountStr, setAmountStr] = useState('');
  const [payerText, setPayerText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [editingDenoms, setEditingDenoms] = useState(false);
  const [newDenomStr, setNewDenomStr] = useState('');
  const [message, setMessage] = useState('');
  const [messageOk, setMessageOk] = useState(false);

  useEffect(() => {
    const route = data.routes.find((r) => r.id === data.selectedRouteId) ?? null;
    if (route) {
      setPriceStr(String(route.fare_amount));
    } else {
      setPriceStr(data.manualFare > 0 ? String(data.manualFare) : '');
    }
    // بنظبط سعر الفرد بس لما الاختيار يتغير
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.selectedRouteId]);

  const priceValue = parseAmount(priceStr);
  const countValue = parsePassengers(countStr);
  const amountValue = parseAmount(amountStr);
  const requiredTotal = round2(priceValue * countValue);
  const remainder = round2(amountValue - requiredTotal);
  const hasAmountInput = amountStr.trim() !== '';

  function adjustCount(delta: number) {
    const next = Math.max(1, countValue + delta);
    setCountStr(String(next));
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

  function handleResetTrip() {
    if (window.confirm('تبدأ رحلة جديدة؟ الرحلة الحالية هتتحفظ كرحلة سابقة للعرض فقط.')) {
      onResetTrip();
    }
  }

  function handleAddPayment() {
    if (priceStr.trim() === '' || priceValue <= 0) {
      setMessage('دخل سعر الفرد الأول.');
      setMessageOk(false);
      return;
    }
    onAddPayment({
      route_id: selectedRoute ? selectedRoute.id : null,
      route_name: selectedRoute ? selectedRoute.name : 'يدوي',
      fare_amount: round2(priceValue),
      currency,
      passengers_count: countValue,
      amount_paid: round2(amountValue),
      payer_name: payerText.trim() || undefined,
      note: noteText.trim() || undefined,
    });
    setAmountStr('');
    setPayerText('');
    setNoteText('');
    setCountStr('1');
    setMessage('اتضافت الدفعة لرحلة دلوقتي. تقدر تكمل دفعات تانية.');
    setMessageOk(true);
  }

  return (
    <div className="screen-calc">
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
                {route.name} — {formatMoney(route.fare_amount, route.currency)}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="price-input">سعر الفرد</label>
          <input
            id="price-input"
            className="input"
            type="text"
            inputMode="decimal"
            value={priceStr}
            onChange={(e) => setPriceStr(e.target.value)}
            placeholder="٠"
          />
        </div>

        <div className="field">
          <label htmlFor="count-input">عدد الأفراد</label>
          <div className="stepper">
            <button type="button" className="stepper-btn" onClick={() => adjustCount(-1)} aria-label="إنقاص">
              −
            </button>
            <input
              id="count-input"
              className="input"
              type="text"
              inputMode="numeric"
              value={countStr}
              onChange={(e) => setCountStr(e.target.value)}
            />
            <button type="button" className="stepper-btn" onClick={() => adjustCount(1)} aria-label="زيادة">
              +
            </button>
          </div>
        </div>

        <div className="row">
          <button type="button" className="btn btn-ghost btn-small" onClick={handleResetTrip}>
            تصفير الرحلة
          </button>
        </div>
      </div>

      <div className="expected-line">
        المطلوب للسائق: <strong>{formatMoney(requiredTotal, currency)}</strong>
      </div>

      <div className="card">
        <div className="field">
          <label htmlFor="amount-input">المبلغ المدفوع</label>
          <input
            id="amount-input"
            className="input"
            type="text"
            inputMode="decimal"
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            placeholder="٠"
          />
          <div className="chips">
            {data.denominations.map((value) => (
              <button
                key={value}
                type="button"
                className={hasAmountInput && amountValue === value ? 'chip active' : 'chip'}
                onClick={() => setAmountStr(String(value))}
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
            value={payerText}
            onChange={(e) => setPayerText(e.target.value)}
            placeholder="اسم أو وصف اختياري"
          />
        </div>

        <div className="field">
          <label htmlFor="payment-note">ملحوظة حرة (اختياري)</label>
          <textarea
            id="payment-note"
            className="input"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="أي ملحوظة عن الدفعة دي"
          />
        </div>
      </div>

      {hasAmountInput ? (
        remainder >= 0 ? (
          <div className="result-box success">
            <div className="label">الباقي للراكب</div>
            <div className="big">{formatMoney(remainder, currency)}</div>
          </div>
        ) : (
          <div className="result-box danger">
            <div className="label">لسه ناقص</div>
            <div className="big">{formatMoney(-remainder, currency)}</div>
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
