import { useMemo, useState } from 'react';
import ClientTable from '../components/ClientTable.jsx';
import AddRowForm from '../components/AddRowForm.jsx';
import { YearPicker, MonthPicker, ClientPicker } from '../components/ExportPickers.jsx';
import { downloadExport } from '../api.js';

const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

const fmtAmt = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** month (1-12) of the Date de facture, or null */
function monthOf(r) {
  const m = /^\d{4}-(\d{2})-/.exec(String(r.invoiceDate || ''));
  return m ? Number(m[1]) : null;
}

export default function DashboardPage({ data, stats, onRefresh, onUpdateRow, onAddRow, onDeleteRow }) {
  const [query, setQuery] = useState('');       // client name / number
  const [qFacture, setQFacture] = useState(''); // invoice number
  const [filter, setFilter] = useState('all'); // all | paid | unpaid
  const [year, setYear] = useState('all');     // Date de facture year
  const [month, setMonth] = useState('all');   // Date de facture month
  const [payYear, setPayYear] = useState('all'); // Date de paiement year
  const [payMonth, setPayMonth] = useState('all'); // Date de paiement month
  const [type, setType] = useState('all');     // all | <Type> | '__none__' (rows without a type)
  const [showAdd, setShowAdd] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [pick, setPick] = useState(null); // null | 'year' | 'month' | 'client'

  const years = useMemo(() => {
    const set = new Set();
    for (const c of data.clients || []) {
      for (const r of c.rows || []) if (r.year) set.add(r.year);
    }
    return [...set].sort((a, b) => b - a); // newest first
  }, [data]);

  const types = useMemo(() => {
    const set = new Set();
    for (const c of data.clients || []) {
      for (const r of c.rows || []) if (r.type) set.add(r.type);
    }
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [data]);

  const payYears = useMemo(() => {
    const set = new Set();
    for (const c of data.clients || []) {
      for (const r of c.rows || []) {
        if (r.paymentDate) {
          const m = /\b(\d{2})\b$/.exec(String(r.paymentDate));
          if (!m) continue;
          const y = 2000 + Number(m[1]);
          set.add(y);
        }
      }
    }
    return [...set].sort((a, b) => b - a);
  }, [data]);

  const payMonthOf = (r) => {
    const s = String(r.paymentDate || '').toUpperCase();
    const M = {JAN:1,FEV:2,MAR:3,AVR:4,MAI:5,JUN:6,JUI:7,AOU:8,SEP:9,OCT:10,NOV:11,DEC:12};
    for (const k of Object.keys(M)) if (s.includes(k)) return M[k];
    return null;
  };

  const clients = useMemo(() => {
    const q = query.trim().toLowerCase();
    const qf = qFacture.trim().toLowerCase();
    return (data.clients || [])
      .map((c) => {
        let rows = c.rows;
        const invFilterOn = (year !== 'all' || month !== 'all');
        const payFilterOn = (payYear !== 'all' || payMonth !== 'all');
        if (invFilterOn) {
          rows = rows.filter((r) => {
            let ok = true;
            if (year !== 'all' && r.year !== year) ok = false;
            if (ok && month !== 'all') ok = (monthOf(r) === Number(month));
            return ok;
          });
        }
        if (payFilterOn) {
          rows = rows.filter((r) => {
            let ok = true;
            if (payYear !== 'all') {
              const s = String(r.paymentDate || '').toUpperCase();
              const m = /\b(\d{2})\b$/.exec(s);
              if (!m || (2000 + Number(m[1])) !== payYear) ok = false;
            }
            if (ok && payMonth !== 'all') ok = (payMonthOf(r) === Number(payMonth));
            return ok;
          });
        }
        if (type !== 'all') rows = rows.filter((r) => (type === '__none__' ? !r.type : r.type === type));
        if (filter === 'paid') rows = rows.filter((r) => r.paid);
        else if (filter === 'unpaid') rows = rows.filter((r) => !r.paid);
        if (qf) rows = rows.filter((r) => String(r.invoiceNumber).toLowerCase().includes(qf));
        return { ...c, rows };
      })
      .filter((c) => c.rows.length > 0)
      .filter((c) => !q || c.clientName.toLowerCase().includes(q) || c.clientNumber.includes(q));
  }, [data, query, qFacture, filter, year, month, payYear, payMonth, type]);

  const shownRows = clients.reduce((n, c) => n + c.rows.length, 0);
  const paidRows = clients.reduce((n, c) => n + c.rows.filter((r) => r.paid).length, 0);

  /** Montant payé / impayé of all companies for the visible rows — one amount
   *  per invoice per client (an invoice split over several payment rows is not
   *  counted several times), split by the effective payée/impayée state.
   *  Follows every filter (year, month, type, état, recherche client / n° facture). */
  const { paidAmount, unpaidAmount } = useMemo(() => {
    let paid = 0;
    let unpaid = 0;
    for (const c of clients) {
      const seen = new Map();
      for (const r of c.rows) if (!seen.has(r.invoiceNumber)) seen.set(r.invoiceNumber, r);
      for (const r of seen.values()) {
        if (typeof r.amount !== 'number') continue;
        if (r.paid) paid += r.amount;
        else unpaid += r.amount;
      }
    }
    return { paidAmount: paid, unpaidAmount: unpaid };
  }, [clients]);

  const totalAmount = paidAmount + unpaidAmount;

  /** Export of a client list for the picker (all rows, unused for totals here). */
  const clientList = useMemo(
    () => (data.clients || []).map((c) => ({ clientName: c.clientName, clientNumber: c.clientNumber, rows: c.rows })),
    [data]
  );

  async function runExport(params) {
    setExporting(true);
    setExportError('');
    try {
      await downloadExport(params);
    } catch (e) {
      setExportError(e.message || 'Échec de l\u2019export.');
    } finally {
      setExporting(false);
    }
  }

  /** Exports are independent of the display filters — the user is asked which
   *  year / month / client to export. */
  function doExport(mode) {
    setMenuOpen(false);
    if (mode === 'all') {
      runExport({ mode: 'all' });
    } else if (mode === 'year') {
      setPick('year');
    } else if (mode === 'month') {
      setPick('month');
    } else if (mode === 'client') {
      setPick('client');
    }
  }

  const EXPORT_OPTIONS = [
    { mode: 'all', icon: 'fa-box-archive', label: 'Tout exporter', hint: 'toutes les factures — Montant total et Solde total sous chaque client' },
    { mode: 'year', icon: 'fa-calendar-days', label: 'Par année', hint: 'choisissez l\u2019année (2025, 2026, …)' },
    { mode: 'month', icon: 'fa-calendar-day', label: 'Par mois', hint: 'choisissez le mois (Janvier … Décembre)' },
    { mode: 'client', icon: 'fa-building-user', label: 'Par client', hint: 'choisissez le client — ses factures + ses totaux' },
  ];

  return (
    <section className="dashboard-page">
      <div className="dash-head">
        <div className="dash-title-group">
          <h1>Tableau de bord</h1>
          <span className="page-sub">Suivi du chiffre d&apos;affaires et des règlements par client</span>
        </div>
        <div className="controls">
          <span className="muted" style={{fontSize:'12px', marginLeft:'4px', marginRight:'4px'}}>Date de facture</span>
          <select
            className="search year-select"
            value={String(year)}
            onChange={(e) => setYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            title="Année (Date de facture)"
          >
            <option value="all">Toutes</option>
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <select
            className="search month-select"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            title="Mois (Date de facture)"
          >
            <option value="all">Tous</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
          <span className="muted" style={{fontSize:'12px', marginLeft:'8px', marginRight:'4px'}}>Date de paiement</span>
          <select
            className="search year-select"
            value={String(payYear)}
            onChange={(e) => setPayYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
            title="Année (Date de paiement)"
          >
            <option value="all">Toutes</option>
            {payYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <select
            className="search month-select"
            value={payMonth}
            onChange={(e) => setPayMonth(e.target.value)}
            title="Mois (Date de paiement)"
          >
            <option value="all">Tous</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>{m}</option>
            ))}
          </select>
          <select
            className="search type-select"
            value={type}
            onChange={(e) => setType(e.target.value)}
            title="Filtrer par type de facture"
          >
            <option value="all">Tous les types</option>
            {types.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
            <option value="__none__">Sans type</option>
          </select>
          <div className="field">
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input
              className="search"
              placeholder="Rechercher un client…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="field">
            <i className="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
            <input
              className="search"
              placeholder="Rechercher un n° de facture…"
              value={qFacture}
              onChange={(e) => setQFacture(e.target.value)}
            />
          </div>
          <div className="segmented" role="group" aria-label="Filtrer par état de paiement">
            {[
              { k: 'all', l: 'Toutes' },
              { k: 'paid', l: 'Payées' },
              { k: 'unpaid', l: 'Impayées' },
            ].map((o) => (
              <button
                key={o.k}
                className={filter === o.k ? 'seg active' : 'seg'}
                onClick={() => setFilter(o.k)}
              >
                {o.l}
              </button>
            ))}
          </div>
        </div>
        <div className="control-row">
          <button className="btn primary" onClick={() => setShowAdd(true)}>
            <i className="fa-solid fa-square-plus" aria-hidden="true"></i>
            Ajouter une ligne
          </button>
          <div className="export-menu">
            <button className="btn" onClick={() => setMenuOpen((o) => !o)} disabled={exporting}>
              {exporting ? (
                <>
                  <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i>
                  Export en cours…
                </>
              ) : (
                <>
                  <i className="fa-solid fa-file-export" aria-hidden="true"></i>
                  Exporter
                  <i className="fa-solid fa-chevron-down" aria-hidden="true"></i>
                </>
              )}
            </button>
            {menuOpen && (
              <div className="export-dropdown">
                {EXPORT_OPTIONS.map((o) => (
                  <button key={o.mode} className="export-opt" onClick={() => doExport(o.mode)}>
                    <span className="export-opt-label">
                      <i className={`fa-solid ${o.icon}`} aria-hidden="true"></i>
                      {o.label}
                    </span>
                    <span className="export-opt-hint">{o.hint}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <button className="btn" onClick={onRefresh}>
            <i className="fa-solid fa-arrows-rotate" aria-hidden="true"></i>
            Actualiser
          </button>
          {exportError && <span className="alert error inline">{exportError}</span>}
        </div>
      </div>

      <div className="stat-cards">
        <div className="card">
          <span className="card-label"><i className="fa-solid fa-building" aria-hidden="true"></i>Clients</span>
          <span className="num">{clients.length}</span>
        </div>
        <div className="card">
          <span className="card-label"><i className="fa-solid fa-list" aria-hidden="true"></i>Lignes affichées</span>
          <span className="num">{shownRows}</span>
        </div>
        <div className="card green" title="Somme des Montants TTC des factures payées (factures dédoublonnées par client)">
          <span className="card-label"><i className="fa-solid fa-circle-check" aria-hidden="true"></i>Montant TTC payé</span>
          <span className="num">{fmtAmt.format(paidAmount)}</span>
        </div>
        <div className="card red" title="Somme des Montants TTC des factures impayées (factures dédoublonnées par client)">
          <span className="card-label"><i className="fa-solid fa-circle-exclamation" aria-hidden="true"></i>Montant TTC impayé</span>
          <span className="num">{fmtAmt.format(unpaidAmount)}</span>
        </div>
        <div className="card total" title="Somme des Montants TTC des factures visibles (factures dédoublonnées par client)">
          <span className="card-label"><i className="fa-solid fa-sack-dollar" aria-hidden="true"></i>Montant TTC total</span>
          <span className="num">{fmtAmt.format(totalAmount)}</span>
        </div>
        <div className="card green">
          <span className="card-label"><i className="fa-solid fa-check" aria-hidden="true"></i>Payées</span>
          <span className="num">{paidRows}</span>
        </div>
        <div className="card red">
          <span className="card-label"><i className="fa-solid fa-xmark" aria-hidden="true"></i>Impayées</span>
          <span className="num">{shownRows - paidRows}</span>
        </div>
      </div>

      {!stats ? (
        <div className="empty">
          <i className="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>
          Chargement…
        </div>
      ) : stats.total === 0 ? (
        <div className="empty">
          <i className="fa-solid fa-inbox" aria-hidden="true"></i>
          <strong>Aucune donnée.</strong>
          <span>Importez d&apos;abord un fichier depuis l&apos;onglet «&nbsp;Importer&nbsp;».</span>
        </div>
      ) : clients.length === 0 ? (
        <div className="empty">
          <i className="fa-solid fa-filter-circle-xmark" aria-hidden="true"></i>
          <strong>Aucune ligne pour cette vue.</strong>
          <span>Essayez une autre année, un autre mois, un autre type ou un autre filtre.</span>
        </div>
      ) : (
        clients.map((c) => (
          <ClientTable
            key={`${c.clientNumber}-${c.clientName}`}
            client={c}
            onUpdateRow={onUpdateRow}
            onDeleteRow={onDeleteRow}
          />
        ))
      )}

      {pick === 'year' && (
        <YearPicker
          years={years.length ? years : [new Date().getFullYear()]}
          onClose={() => setPick(null)}
          onPick={(y) => {
            setPick(null);
            runExport({ mode: 'year', year: y });
          }}
        />
      )}
      {pick === 'month' && (
        <MonthPicker
          onClose={() => setPick(null)}
          onPick={(mo) => {
            setPick(null);
            runExport({ mode: 'month', month: mo });
          }}
        />
      )}
      {pick === 'client' && (
        <ClientPicker
          clients={clientList}
          onClose={() => setPick(null)}
          onPick={(c) => {
            setPick(null);
            runExport({ mode: 'client', clientName: c.clientName, clientNumber: c.clientNumber });
          }}
        />
      )}

      {showAdd && <AddRowForm onAddRow={onAddRow} onClose={() => setShowAdd(false)} />}
    </section>
  );
}