import { useState } from 'react';
import { type AppData, formatMoney, parseAmount, round2 } from '../lib';

interface RouteInput {
  name: string;
  fare_amount: number;
  currency: string;
}

interface Props {
  data: AppData;
  onAddRoute: (input: RouteInput) => void;
  onUpdateRoute: (id: string, fields: RouteInput) => void;
  onDeleteRoute: (id: string) => void;
}

function validateRouteInput(name: string, priceText: string): string {
  if (name.trim() === '') return 'دخل اسم الخط الأول.';
  if (priceText.trim() === '') return 'دخل سعر الفرد الافتراضي.';
  if (parseAmount(priceText) < 0) return 'سعر الفرد ماينفعش يكون بالسالب.';
  return '';
}

export default function Routes({ data, onAddRoute, onUpdateRoute, onDeleteRoute }: Props) {
  const [nameText, setNameText] = useState('');
  const [priceStr, setPriceStr] = useState('');
  const [currencyText, setCurrencyText] = useState('');
  const [message, setMessage] = useState('');
  const [messageOk, setMessageOk] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNameText, setEditNameText] = useState('');
  const [editPriceStr, setEditPriceStr] = useState('');
  const [editCurrencyText, setEditCurrencyText] = useState('');
  const [editError, setEditError] = useState('');

  function handleAddRoute() {
    const error = validateRouteInput(nameText, priceStr);
    if (error) {
      setMessage(error);
      setMessageOk(false);
      return;
    }
    onAddRoute({
      name: nameText.trim(),
      fare_amount: round2(parseAmount(priceStr)),
      currency: currencyText.trim() || 'EGP',
    });
    setNameText('');
    setPriceStr('');
    setCurrencyText('');
    setMessage('اتضاف الخط. تقدر تختاره من القائمة المنسدلة في الحاسبة.');
    setMessageOk(true);
  }

  function startEdit(id: string, name: string, fareAmount: number, currency: string) {
    setEditingId(id);
    setEditNameText(name);
    setEditPriceStr(String(fareAmount));
    setEditCurrencyText(currency);
    setEditError('');
  }

  function cancelEdit() {
    setEditingId(null);
    setEditError('');
  }

  function saveEdit() {
    if (editingId === null) return;
    const error = validateRouteInput(editNameText, editPriceStr);
    if (error) {
      setEditError(error);
      return;
    }
    onUpdateRoute(editingId, {
      name: editNameText.trim(),
      fare_amount: round2(parseAmount(editPriceStr)),
      currency: editCurrencyText.trim() || 'EGP',
    });
    setEditingId(null);
    setEditError('');
  }

  function handleDeleteRoute(id: string) {
    if (
      window.confirm(
        'تحذف الخط ده؟ الرحلات السابقة هتحتفظ بنسختها من الاسم والسعر.',
      )
    ) {
      onDeleteRoute(id);
      if (editingId === id) {
        setEditingId(null);
        setEditError('');
      }
    }
  }

  return (
    <div className="screen-routes">
      <div className="card">
        <h2>إضافة خط جديد</h2>
        <div className="field">
          <label htmlFor="new-route-name">اسم الخط</label>
          <input
            id="new-route-name"
            className="input"
            type="text"
            value={nameText}
            onChange={(e) => setNameText(e.target.value)}
            placeholder="مثال: الموقف — الجامعة"
          />
        </div>
        <div className="field">
          <label htmlFor="new-route-price">سعر الفرد الافتراضي</label>
          <input
            id="new-route-price"
            className="input"
            type="text"
            inputMode="decimal"
            value={priceStr}
            onChange={(e) => setPriceStr(e.target.value)}
            placeholder="٠"
          />
        </div>
        <div className="field">
          <label htmlFor="new-route-currency">العملة (اختياري — الافتراضي EGP)</label>
          <input
            id="new-route-currency"
            className="input"
            type="text"
            value={currencyText}
            onChange={(e) => setCurrencyText(e.target.value)}
            placeholder="EGP"
          />
        </div>
        <button type="button" className="btn btn-block" onClick={handleAddRoute}>
          إضافة الخط
        </button>
        <p className={message ? (messageOk ? 'hint ok' : 'hint') : 'hint'}>{message}</p>
      </div>

      <div className="card">
        <h2>الخطوط المحفوظة</h2>
        {data.routes.length === 0 ? (
          <p className="empty">لسه مفيش خطوط محفوظة. ضيف أول خط من النموذج فوق.</p>
        ) : (
          data.routes.map((route) => (
            <div key={route.id} className="payment-item">
              <div className="top">
                <span>{route.name}</span>
                <span>{formatMoney(route.fare_amount, route.currency)}</span>
              </div>
              {editingId === route.id ? (
                <div style={{ marginTop: 10 }}>
                  <div className="field">
                    <label htmlFor={`edit-route-name-${route.id}`}>اسم الخط</label>
                    <input
                      id={`edit-route-name-${route.id}`}
                      className="input"
                      type="text"
                      value={editNameText}
                      onChange={(e) => setEditNameText(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`edit-route-price-${route.id}`}>سعر الفرد الافتراضي</label>
                    <input
                      id={`edit-route-price-${route.id}`}
                      className="input"
                      type="text"
                      inputMode="decimal"
                      value={editPriceStr}
                      onChange={(e) => setEditPriceStr(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`edit-route-currency-${route.id}`}>
                      العملة (اختياري — الافتراضي EGP)
                    </label>
                    <input
                      id={`edit-route-currency-${route.id}`}
                      className="input"
                      type="text"
                      value={editCurrencyText}
                      onChange={(e) => setEditCurrencyText(e.target.value)}
                      placeholder="EGP"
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
                <div className="row" style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() =>
                      startEdit(route.id, route.name, route.fare_amount, route.currency)
                    }
                  >
                    تعديل
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger-ghost btn-small"
                    onClick={() => handleDeleteRoute(route.id)}
                  >
                    حذف
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
