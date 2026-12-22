import { useState } from 'react';
import {
  type AppData,
  type Payment,
  formatDateTime,
  formatMoney,
  formatNumber,
  parseAmount,
  parsePassengers,
  round2,
  tripTotals,
} from '../lib';

interface UpdatePaymentFields {
  fare_amount: number;
  passengers_count: number;
  amount_paid: number;
  payer_name?: string;
  note?: string;
}

interface Props {
  data: AppData;
  onUpdatePayment: (id: string, fields: UpdatePaymentFields) => void;
  onDeletePayment: (id: string) => void;
  onResetTrip: () => void;
}

function PaymentSummary({ payment }: { payment: Payment }) {
  return (
    <div>
      <div className="meta">{formatDateTime(payment.created_at)}</div>
      <div className="amounts">
        <span>
          {formatMoney(payment.fare_amount, payment.currency)} ×{' '}
          {formatNumber(payment.passengers_count)} ={' '}
          {formatMoney(payment.expected_fare, payment.currency)}
        </span>
      </div>
      <div className="amounts">
        <span>المدفوع: {formatMoney(payment.amount_paid, payment.currency)}</span>
        {payment.change_due > 0 && (
          <span className="positive">الباقي: {formatMoney(payment.change_due, payment.currency)}</span>
        )}
        {payment.change_due < 0 && (
          <span className="negative">الناقص: {formatMoney(-payment.change_due, payment.currency)}</span>
        )}
      </div>
      {payment.note && <div className="meta">{payment.note}</div>}
    </div>
  );
}

export default function TripLog({ data, onUpdatePayment, onDeletePayment, onResetTrip }: Props) {
  const activeTrip = data.activeTrip;
  const totals = tripTotals(activeTrip);
  const currency = activeTrip.currency || 'EGP';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPriceStr, setEditPriceStr] = useState('');
  const [editCountStr, setEditCountStr] = useState('1');
  const [editAmountStr, setEditAmountStr] = useState('');
  const [editPayerText, setEditPayerText] = useState('');
  const [editNoteText, setEditNoteText] = useState('');
  const [editError, setEditError] = useState('');
  const [expandedArchiveIds, setExpandedArchiveIds] = useState<string[]>([]);

  function handleResetTrip() {
    if (window.confirm('تبدأ رحلة جديدة؟ الرحلة الحالية هتتحفظ كرحلة سابقة للعرض فقط.')) {
      onResetTrip();
    }
  }

  function startEdit(payment: Payment) {
    setEditingId(payment.id);
    setEditPriceStr(String(payment.fare_amount));
    setEditCountStr(String(payment.passengers_count));
    setEditAmountStr(String(payment.amount_paid));
    setEditPayerText(payment.payer_name ?? '');
    setEditNoteText(payment.note ?? '');
    setEditError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError('');
  }

  function saveEdit() {
    if (editingId === null) return;
    const priceValue = parseAmount(editPriceStr);
    const amountValue = parseAmount(editAmountStr);
    if (editPriceStr.trim() === '' || priceValue < 0 || amountValue < 0) {
      setEditError('دخل سعر الفرد والمبلغ المدفوع صالحين (٠ أو أكبر).');
      return;
    }
    onUpdatePayment(editingId, {
      fare_amount: round2(priceValue),
      passengers_count: parsePassengers(editCountStr),
      amount_paid: round2(amountValue),
      payer_name: editPayerText.trim() || undefined,
      note: editNoteText.trim() || undefined,
    });
    setEditingId(null);
    setEditError('');
  }

  function handleDelete(payment: Payment) {
    if (window.confirm('تحذف الدفعة دي من الرحلة الحالية؟ مش هينفع ترجعها بعد الحذف.')) {
      onDeletePayment(payment.id);
      if (editingId === payment.id) {
        setEditingId(null);
        setEditError('');
      }
    }
  }

  function toggleArchive(id: string) {
    setExpandedArchiveIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  return (
    <div>
      <div className="card">
        <h2>إجماليات الرحلة الحالية</h2>
        <div className="totals-grid">
          <div className="total-item">
            <div className="label">إجمالي الأفراد المحسوبين</div>
            <div className="value">{formatNumber(totals.passengers)}</div>
          </div>
          <div className="total-item">
            <div className="label">إجمالي المبالغ المستلمة</div>
            <div className="value">{formatMoney(totals.received, currency)}</div>
          </div>
          <div className="total-item">
            <div className="label">إجمالي البواقي المستحقة للركاب</div>
            <div className="value">{formatMoney(totals.changeDue, currency)}</div>
          </div>
          <div className="total-item">
            <div className="label">صافي المستحق للسائق</div>
            <div className="value">{formatMoney(totals.netCash, currency)}</div>
          </div>
        </div>
        {totals.deficit > 0 && (
          <p className="hint">لسه ناقص لم يُدفع: {formatMoney(totals.deficit, currency)}</p>
        )}
        <button
          type="button"
          className="btn btn-ghost btn-block"
          style={{ marginTop: 10 }}
          disabled={activeTrip.payments.length === 0}
          onClick={handleResetTrip}
        >
          رحلة جديدة / تصفير
        </button>
      </div>

      <div className="card">
        <h2>دفعات الرحلة الحالية</h2>
        {activeTrip.payments.length === 0 ? (
          <p className="empty">لسه مفيش دفعات في الرحلة الحالية. ضيف أول دفعة من شاشة الحاسبة.</p>
        ) : (
          activeTrip.payments.map((payment) => (
            <div key={payment.id} className="payment-item">
              <div className="top">
                <span>{payment.payer_name || payment.route_name || 'دفعة'}</span>
              </div>
              {editingId === payment.id ? (
                <div>
                  <div className="field" style={{ marginTop: 10 }}>
                    <label htmlFor={`edit-price-${payment.id}`}>سعر الفرد</label>
                    <input
                      id={`edit-price-${payment.id}`}
                      className="input"
                      type="text"
                      inputMode="decimal"
                      value={editPriceStr}
                      onChange={(e) => setEditPriceStr(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`edit-count-${payment.id}`}>عدد الأفراد</label>
                    <input
                      id={`edit-count-${payment.id}`}
                      className="input"
                      type="text"
                      inputMode="numeric"
                      value={editCountStr}
                      onChange={(e) => setEditCountStr(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`edit-amount-${payment.id}`}>المبلغ المدفوع</label>
                    <input
                      id={`edit-amount-${payment.id}`}
                      className="input"
                      type="text"
                      inputMode="decimal"
                      value={editAmountStr}
                      onChange={(e) => setEditAmountStr(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`edit-payer-${payment.id}`}>اسم الدافع (اختياري)</label>
                    <input
                      id={`edit-payer-${payment.id}`}
                      className="input"
                      type="text"
                      value={editPayerText}
                      onChange={(e) => setEditPayerText(e.target.value)}
                      placeholder="اسم أو وصف اختياري"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`edit-note-${payment.id}`}>ملحوظة حرة (اختياري)</label>
                    <textarea
                      id={`edit-note-${payment.id}`}
                      className="input"
                      value={editNoteText}
                      onChange={(e) => setEditNoteText(e.target.value)}
                      placeholder="أي ملحوظة عن الدفعة دي"
                    />
                  </div>
                  {editError && <p className="hint">{editError}</p>}
                  <div className="row">
                    <button type="button" className="btn btn-small" onClick={saveEdit}>
                      حفظ
                    </button>
                    <button type="button" className="btn btn-ghost btn-small" onClick={cancelEdit}>
                      إلغاء
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <PaymentSummary payment={payment} />
                  <div className="row" style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => startEdit(payment)}
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger-ghost btn-small"
                      onClick={() => handleDelete(payment)}
                    >
                      حذف
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <div className="card">
        <h2>الرحلات السابقة</h2>
        {data.archivedTrips.length === 0 ? (
          <p className="empty">لسه مفيش رحلات سابقة محفوظة.</p>
        ) : (
          data.archivedTrips.map((trip) => {
            const archivedTotals = tripTotals(trip);
            const tripCurrency = trip.currency || 'EGP';
            const expanded = expandedArchiveIds.includes(trip.id);
            return (
              <div key={trip.id} className="archive-item">
                <div className="top">
                  <span>{trip.route_name || 'رحلة بدون خط'}</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-small"
                    onClick={() => toggleArchive(trip.id)}
                  >
                    {expanded ? 'إخفاء' : 'عرض'}
                  </button>
                </div>
                <div className="muted">
                  من {formatDateTime(trip.created_at)} إلى{' '}
                  {trip.ended_at ? formatDateTime(trip.ended_at) : '—'}
                </div>
                <div className="totals-grid" style={{ marginTop: 10 }}>
                  <div className="total-item">
                    <div className="label">إجمالي الأفراد المحسوبين</div>
                    <div className="value">{formatNumber(archivedTotals.passengers)}</div>
                  </div>
                  <div className="total-item">
                    <div className="label">إجمالي المبالغ المستلمة</div>
                    <div className="value">{formatMoney(archivedTotals.received, tripCurrency)}</div>
                  </div>
                  <div className="total-item">
                    <div className="label">إجمالي البواقي المستحقة للركاب</div>
                    <div className="value">{formatMoney(archivedTotals.changeDue, tripCurrency)}</div>
                  </div>
                  <div className="total-item">
                    <div className="label">صافي المستحق للسائق</div>
                    <div className="value">{formatMoney(archivedTotals.netCash, tripCurrency)}</div>
                  </div>
                </div>
                {archivedTotals.deficit > 0 && (
                  <p className="hint">
                    لسه ناقص لم يُدفع: {formatMoney(archivedTotals.deficit, tripCurrency)}
                  </p>
                )}
                {expanded && (
                  <div style={{ marginTop: 10 }}>
                    {trip.payments.length === 0 ? (
                      <p className="empty">مفيش دفعات في الرحلة دي.</p>
                    ) : (
                      trip.payments.map((payment) => (
                        <div key={payment.id} className="payment-item">
                          <div className="top">
                            <span>{payment.payer_name || payment.route_name || 'دفعة'}</span>
                          </div>
                          <PaymentSummary payment={payment} />
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
