import { useEffect, useMemo, useRef, useState } from 'react';

const MONTHS_ABBR = ['JAN', 'FEV', 'MAR', 'AVR', 'MAI', 'JUI', 'JUL', 'AOU', 'SEP', 'OCT', 'NOV', 'DEC'];
const MONTHS_NUM = {
  JAN: '01', FEV: '02', MAR: '03', AVR: '04', MAI: '05',
  JUN: '06', JUI: '06', // report spells June "JUN"
  JUL: '07', AOU: '08', SEP: '09', OCT: '10', NOV: '11', DEC: '12',
};

const nf = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const p2 = (n) => String(n).padStart(2, '0');

/** Parse a loose date ("12/05/2025", "12-05-25" or "2025-05-12"). */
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

function fmtAmount(v) {
  if (v === null || v === undefined || v === '') return '—';
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isNaN(n) ? String(v) : nf.format(n);
}

function fmtIso(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-');
  if (!y || !m || !d) return String(iso);
  return `${d}/${m}/${y}`;
}

function fmtReportDate(s) {
  if (!s) return '';
  const m = /^(\d{2})-([A-Za-z]{3})-(\d{2})$/.exec(String(s));
  if (!m) return String(s);
  return `${m[1]}/${MONTHS_NUM[m[2].toUpperCase()] || m[2]}/${2000 + Number(m[3])}`;
}

// Column definitions: key → label + how the value is formatted and edited.
const COLUMNS = [
  { key: 'clientName', label: 'Nom de client', kind: 'text' },
  { key: 'clientNumber', label: 'Numéro de client', kind: 'text' },
  { key: 'invoiceNumber', label: 'Numéro de facture', kind: 'text' },
  { key: 'type', label: 'Type', kind: 'text' },
  { key: 'amountHT', label: 'Montant HT', kind: 'number', align: 'num' },
  { key: 'amount', label: 'Montant TTC', kind: 'number', align: 'num' },
  { key: 'invoiceDate', label: 'Date de facture', kind: 'isoDate' },
  { key: 'balance', label: 'Solde', kind: 'number', align: 'num' },
  { key: 'paymentDate', label: 'Date de paiement', kind: 'reportDate' },
  { key: 'pieceNumber', label: 'Numéro de pièce', kind: 'text' },
  { key: 'rcNumber', label: 'Numéro RC', kind: 'text' },
];

function displayValue(raw, kind) {
  if (kind === 'number') return fmtAmount(raw);
  if (kind === 'isoDate') return fmtIso(raw) || '—';
  if (kind === 'reportDate') return fmtReportDate(raw) || '—';
  return raw === null || raw === undefined || raw === '' ? '—' : String(raw);
}

function beginValue(raw, kind) {
  if (raw === null || raw === undefined) return '';
  if (kind === 'number') return String(raw);
  if (kind === 'isoDate') return fmtIso(raw);
  if (kind === 'reportDate') return fmtReportDate(raw);
  return String(raw);
}

/** Convert the input draft back to the stored value. Returns {value} or {error}. */
function parseValue(draft, kind) {
  const t = String(draft).trim();
  if (kind === 'number') {
    if (t === '') return { value: null };
    const n = Number(t.replace(/[\s\u00a0]/g, '').replace(',', '.'));
    return Number.isNaN(n) ? { error: true } : { value: n };
  }
  if (kind === 'isoDate') {
    if (t === '') return { value: '' };
    const p = parseDateLoose(t);
    return p ? { value: `${p.y}-${p2(p.m)}-${p2(p.d)}` } : { error: true };
  }
  if (kind === 'reportDate') {
    if (t === '') return { value: '' };
    const p = parseDateLoose(t);
    if (!p) return { error: true };
    return { value: `${p2(p.d)}-${MONTHS_ABBR[p.m - 1] || '???'}-${String(p.y).slice(-2)}` };
  }
  return { value: draft };
}

function sameValue(a, b) {
  if (a === b) return true;
  if (a === null || a === undefined) return b === '' || b === null;
  if (b === null || b === undefined) return a === '';
  return String(a) === String(b);
}

/** A table cell that turns into an input when clicked and saves on blur/Enter. */
function EditableCell({ raw, kind, align, onCommit }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const inputRef = useRef(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  function begin() {
    if (saving || !onCommit) return;
    setError(false);
    setDraft(beginValue(raw, kind));
    cancelRef.current = false;
    setEditing(true);
  }

  async function finish() {
    if (cancelRef.current) {
      cancelRef.current = false;
      setEditing(false);
      return;
    }
    setEditing(false);
    const parsed = parseValue(draft, kind);
    if (parsed.error) {
      setError(true);
      return;
    }
    if (sameValue(raw, parsed.value)) return;
    setSaving(true);
    try {
      await onCommit(parsed.value);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }

  if (editing) {
    return (
      <td className={align || ''}>
        <input
          ref={inputRef}
          className="cell-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              e.currentTarget.blur();
            } else if (e.key === 'Escape') {
              cancelRef.current = true;
              e.currentTarget.blur();
            }
          }}
          onBlur={finish}
        />
      </td>
    );
  }

  const cls = [align, 'cell-editable', saving ? 'cell-saving' : '', error ? 'cell-error' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <td className={cls} onClick={begin} title={onCommit ? 'Cliquer pour modifier' : undefined}>
      {displayValue(raw, kind)}
    </td>
  );
}

/** Payée / Impayée column control. Toggling persists a manual status override. */
function StatusToggle({ paid, saving, onToggle }) {
  return (
    <button
      type="button"
      className={paid ? 'status-toggle paid' : 'status-toggle unpaid'}
      onClick={onToggle}
      disabled={saving}
      title={paid ? 'Marquer comme impayée' : 'Marquer comme payée'}
    >
      <i className={paid ? 'fa-solid fa-check' : 'fa-solid fa-xmark'} aria-hidden="true"></i>
      {paid ? 'Payée' : 'Impayée'}
    </button>
  );
}

/** Montant total / Solde total per client (counting each invoice once). */
function clientTotals(rows) {
  const seen = new Map();
  for (const r of rows) if (!seen.has(r.invoiceNumber)) seen.set(r.invoiceNumber, r);
  let amount = 0;
  let balance = 0;
  for (const r of seen.values()) {
    if (typeof r.amount === 'number') amount += r.amount;
    if (typeof r.balance === 'number') balance += r.balance;
  }
  return { amount, balance };
}

export default function ClientTable({ client, onUpdateRow, onDeleteRow }) {
  const rows = client.rows || [];
  const [open, setOpen] = useState(true);
  const [savingId, setSavingId] = useState(null);
  const unpaidCount = rows.filter((r) => !r.paid).length;
  const totals = useMemo(() => clientTotals(rows), [rows]);

  async function toggleStatus(r) {
    if (savingId || !onUpdateRow) return;
    const next = r.paid ? 'unpaid' : 'paid';
    setSavingId(r.id);
    try {
      await onUpdateRow(r.id, { status: next });
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(r) {
    if (savingId || !onDeleteRow) return;
    if (!window.confirm(`Supprimer définitivement cette ligne ?\n\nClient : ${r.clientName}\nFacture : ${r.invoiceNumber}`)) {
      return;
    }
    setSavingId(r.id);
    try {
      await onDeleteRow(r.id);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="client-block">
      <div
        className={`client-head ${unpaidCount > 0 ? 'overdue' : 'settled'}`}
        role="button"
        tabIndex={0}
        aria-expanded={open}
        title={open ? 'Cliquer pour masquer le contenu' : 'Cliquer pour afficher le contenu'}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setOpen((o) => !o);
          }
        }}
      >
        <button
          type="button"
          className="collapse-btn"
          onClick={(e) => {
            e.stopPropagation();
            setOpen((o) => !o);
          }}
          aria-label={open ? 'Masquer le contenu' : 'Afficher le contenu'}
        >
          <i className={open ? 'fa-solid fa-chevron-down' : 'fa-solid fa-chevron-right'} aria-hidden="true"></i>
        </button>
        <h2>{client.clientName || '(sans nom)'}</h2>
        <span className="pill">N° {client.clientNumber}</span>
        <span className="count">{rows.length} ligne(s)</span>
        {unpaidCount > 0 && <span className="pill red">{unpaidCount} impayée(s)</span>}

        <div className="totals">
          <div className="tot">
            <span className="tot-label">Montant TTC</span>
            <b>{nf.format(totals.amount)}</b>
          </div>
          <div className={totals.balance !== 0 ? 'tot red' : 'tot'}>
            <span className="tot-label">Solde total</span>
            <b>{nf.format(totals.balance)}</b>
          </div>
        </div>
      </div>

      {open && (
        <div className="table-wrap">
          <table className="grid">
            <thead>
              <tr>
                {COLUMNS.map((c) => (
                  <th key={c.key}>{c.label}</th>
                ))}
                <th>Statut</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr
                  key={r.id || `${r.invoiceNumber}-${r.pieceNumber}-${i}`}
                  className={r.paid ? 'row paid' : 'row unpaid'}
                >
                  {COLUMNS.map((c) => (
                    <EditableCell
                      key={c.key}
                      raw={r[c.key]}
                      kind={c.kind}
                      align={c.align}
                      onCommit={
                        onUpdateRow && r.id
                          ? (v) => onUpdateRow(r.id, { [c.key]: v })
                          : null
                      }
                    />
                  ))}
                  <td className="status-cell">
                    <div className="status-cell-inner">
                      <StatusToggle
                        paid={r.paid}
                        saving={savingId === r.id}
                        onToggle={() => toggleStatus(r)}
                      />
                      <button
                        type="button"
                        className="delete-btn"
                        title="Supprimer cette ligne"
                        onClick={() => handleDelete(r)}
                        disabled={savingId === r.id}
                      >
                        <i className="fa-solid fa-trash-can" aria-hidden="true"></i>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
