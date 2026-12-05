import { useRef, useState } from 'react';
import { uploadFile } from '../api.js';

export default function SubmitPage({ stats, onUploaded }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef(null);

  function pick(f) {
    setError('');
    setResult(null);
    if (!f) return;
    if (!/\.(xlsx|xls)$/i.test(f.name)) {
      setError('Veuillez choisir un fichier Excel (.xlsx ou .xls).');
      return;
    }
    setFile(f);
  }

  async function submit() {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const res = await uploadFile(file);
      setResult(res);
      await onUploaded?.();
    } catch (e) {
      setError(e.message || 'Échec de l\u2019import.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="submit-page">
      <h1>Importer le fichier Excel</h1>
      <p className="muted">
        Déposez le fichier «&nbsp;Historique de la facturation et des règlements&nbsp;» (.xlsx).
        Les lignes du fichier seront <b>ajoutées</b> aux données déjà enregistrées — rien n&apos;est
        remplacé. Les doublons du fichier par rapport aux données existantes sont évités
        automatiquement.
      </p>

      <div
        className={drag ? 'dropzone drag' : 'dropzone'}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          pick(e.dataTransfer.files?.[0]);
        }}
        onClick={() => inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,.xls"
          hidden
          onChange={(e) => pick(e.target.files?.[0])}
        />
        {file ? (
          <div className="file-name">
            <i className="fa-solid fa-file-excel" aria-hidden="true"></i>
            {file.name}
          </div>
        ) : (
          <div>
            <div className="drop-icon">
              <i className="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>
            </div>
            <div>Cliquez ou glissez-déposez votre fichier ici</div>
            <div className="drop-hint">Format accepté : .xlsx ou .xls — historique de facturation et de règlements</div>
          </div>
        )}
      </div>

      <div className="actions">
        <button className="btn primary" disabled={!file || busy} onClick={submit}>
          {busy ? (
            <>
              <i className="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i>
              Import en cours…
            </>
          ) : (
            <>
              <i className="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>
              Importer
            </>
          )}
        </button>
        {file && !busy && (
          <button className="btn" onClick={() => { setFile(null); setResult(null); }}>
            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
            Effacer
          </button>
        )}
      </div>

      {error && (
        <div className="alert error">
          <i className="fa-solid fa-circle-exclamation" aria-hidden="true"></i>
          <div>{error}</div>
        </div>
      )}

      {result && (
        <div className="alert ok">
          <i className="fa-solid fa-circle-check" aria-hidden="true"></i>
          <div>
            <strong>Import réussi</strong> — {result.fileName}
            <ul className="summary">
              <li className="green-text">Ajoutées&nbsp;: {result.added} ligne(s)</li>
              <li>Sautées (doublons)&nbsp;: {result.skipped}</li>
              <li>Dans le fichier&nbsp;: {result.stats.clients} clients · {result.stats.invoices} factures · {result.stats.rows} lignes</li>
              <li className="green-text">Payées&nbsp;: {result.stats.paid}</li>
              <li className="red-text">Impayées&nbsp;: {result.stats.unpaid}</li>
            </ul>
          </div>
        </div>
      )}

      {stats && !result && (
        <div className="current">
          Données actuelles&nbsp;: {stats.clients} clients · {stats.total} lignes ·{' '}
          <span className="red-text">{stats.unpaid} impayées</span>
        </div>
      )}
    </section>
  );
}
