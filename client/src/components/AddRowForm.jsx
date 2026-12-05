import { useState } from 'react';

const MONTHS_ABBR = ['JAN', 'FEV', 'MAR', 'AVR', 'MAI', 'JUI', 'JUL', 'AOU', 'SEP', 'OCT', 'NOV', 'DEC'];
const p2 = (n) => String(n).padStart(2, '0');

/** Parse "12/05/2025", "2025-05-12", "12-05-25"… → {d,m,y} | null */
function parseDateLoose(s) {
  const t = String(s || '').trim();
  if (!t) return null;
  let m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/.exec(t);
  if (m) {
    let y = Number(m[3]);
    if (m[3].length === 2) y = 2000 + y;
    return { d: Number(m[1]), m: Number(m[2]), y };
  }
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (m) return { y: Number(m[1]), m: Number(m[2]), d: Number(m[3]) };
  return null;
}

function numOrNull(s) {
  const t = String(s || '').trim();
  if (t === '') return null;
  const n = Number(t.replace(/[\s\u00a0]/g, '').replace(',', '.'));
  return Number.isNaN(n) ? null : n;
}

const FIELDS = [
  { key: 'clientName', label: 'Nom de client', required: true, placeholder: 'Ex : ALL SEAS' },
  { key: 'clientNumber', label: 'Numéro de client', placeholder: 'Ex : 7027900' },
  { key: 'invoiceNumber', label: 'Numéro de facture', required: true, placeholder: 'Ex : 2506600271' },
  { key: 'type', label: 'Type', placeholder: 'Ex : NAVIRE, ACCES…' },
  { key: 'amountHT', label: 'Montant HT', placeholder: 'Ex : 643,600' },
  { key: 'amount', label: 'Montant TTC', placeholder: 'Ex : 643,600' },
  { key: 'invoiceDate', label: 'Date de facture', placeholder: 'jj/mm/aaaa' },
  { key: 'balance', label: 'Solde', placeholder: 'Ex : 0,000 ou 250,900' },
  { key: 'paymentDate', label: 'Date de paiement', placeholder: 'jj/mm/aaaa' },
  { key: 'pieceNumber', label: 'Numéro de pièce', placeholder: 'Ex : V0000390' },
  { key: 'rcNumber', label: 'Numéro RC', placeholder: 'Ex : 250600407' },
];

export default function AddRowForm({ onAddRow, onClose }) {
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map((f) => [f.key, ''])));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function set(key, value) {
    setValues((v) => ({ ...v, [key]: value }));
    setError('');
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const payload = {
        clientName: values.clientName.trim(),
        clientNumber: values.clientNumber.trim(),
        invoiceNumber: values.invoiceNumber.trim(),
        type: values.type.trim(),
        amountHT: numOrNull(values.amountHT),
        amount: numOrNull(values.amount),
        invoiceDate: '',
        balance: numOrNull(values.balance),
        paymentDate: '',
        pieceNumber: values.pieceNumber.trim(),
        rcNumber: values.rcNumber.trim(),
      };
      const inv = parseDateLoose(values.invoiceDate);
      if (inv) payload.invoiceDate = `${inv.y}-${p2(inv.m)}-${p2(inv.d)}`;
      const pay = parseDateLoose(values.paymentDate);
      if (pay && pay.m >= 1 && pay.m <= 12) {
        payload.paymentDate = `${p2(pay.d)}-${MONTHS_ABBR[pay.m - 1]}-${String(pay.y).slice(-2)}`;
      } else if (values.paymentDate.trim()) {
        throw new Error('Date de paiement invalide (jj/mm/aaaa).');
      }
      await onAddRow(payload);
      onClose();
    } catch (err) {
      setError(err.message || 'Échec de l\u2019ajout.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-x" onClick={onClose} aria-label="Fermer">
          <i className="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
        <h2>Ajouter une ligne</h2>
        <p className="muted">
          Renseignez les colonnes (9 données + Type). Les champs marqués * sont obligatoires. La date
          se saisit au format <b>jj/mm/aaaa</b>. Un solde vide ou non nul sera affiché en <b>impayée</b>.
        </p>
        <form onSubmit={submit} className="add-form">
          <div className="add-grid">
            {FIELDS.map((f) => (
              <label key={f.key} className="add-field">
                <span>
                  {f.label}
                  {f.required && <span className="req">*</span>}
                </span>
                <input
                  value={values[f.key]}
                  placeholder={f.placeholder}
                  onChange={(e) => set(f.key, e.target.value)}
                />
              </label>
            ))}
          </div>
          {error && <div className="alert error">{error}</div>}
          <div className="add-actions">
            <button type="button" className="btn" onClick={onClose} disabled={busy}>
              Annuler
            </button>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? (
                <>
                  <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i>
                  Ajout…
                </>
              ) : (
                <>
                  <i className="fa-solid fa-plus" aria-hidden="true"></i>
                  Ajouter
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}