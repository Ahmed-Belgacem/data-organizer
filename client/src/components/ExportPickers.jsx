import { useMemo, useState } from 'react';

const MONTHS = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];

function PickModal({ title, subtitle, onClose, children }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal pick-modal" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-x" onClick={onClose} aria-label="Fermer">
          <i className="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
        <h2>{title}</h2>
        <p className="muted">{subtitle}</p>
        {children}
        <div className="add-actions">
          <button className="btn" onClick={onClose}>Annuler</button>
        </div>
      </div>
    </div>
  );
}

/** Pick one year (the years present in the data). */
export function YearPicker({ years, onPick, onClose }) {
  return (
    <PickModal title="Exporter par année" subtitle="Choisissez l\u2019année à exporter" onClose={onClose}>
      <div className="pick-grid">
        {years.map((y) => (
          <button key={y} className="pick-opt" onClick={() => onPick(y)}>
            {y}
          </button>
        ))}
      </div>
    </PickModal>
  );
}

/** Pick one month (12 months). */
export function MonthPicker({ onPick, onClose }) {
  return (
    <PickModal title="Exporter par mois" subtitle="Choisissez le mois à exporter" onClose={onClose}>
      <div className="pick-grid months">
        {MONTHS.map((m, i) => (
          <button key={m} className="pick-opt" onClick={() => onPick(i + 1)}>
            {m}
          </button>
        ))}
      </div>
    </PickModal>
  );
}

/** Pick one client from the list. */
export function ClientPicker({ clients, onPick, onClose }) {
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return clients;
    return clients.filter((c) => `${c.clientName} ${c.clientNumber}`.toLowerCase().includes(t));
  }, [clients, q]);

  return (
    <PickModal title="Exporter un client" subtitle="Choisissez le client à exporter" onClose={onClose}>
      <input
        className="search pick-search"
        placeholder="Rechercher un client…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoFocus
      />
      <div className="pick-list">
        {list.map((c) => (
          <button
            key={`${c.clientNumber}|${c.clientName}`}
            className="pick-opt row"
            onClick={() => onPick({ clientName: c.clientName, clientNumber: c.clientNumber })}
          >
            <span className="pick-name">{c.clientName || '(sans nom)'}</span>
            <span className="pick-meta">N° {c.clientNumber} · {c.rows.length} ligne(s)</span>
          </button>
        ))}
        {list.length === 0 && <div className="muted pick-empty">Aucun client trouvé.</div>}
      </div>
    </PickModal>
  );
}