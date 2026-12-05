import { useCallback, useEffect, useState } from 'react';
import { getInvoices, getStats, updateInvoice, createInvoice, deleteInvoice } from './api.js';
import SubmitPage from './pages/SubmitPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import ommpLogo from './assets/ommp.png';
import SplashIntro from './SplashIntro.jsx';

export default function App() {
  const [tab, setTab] = useState('submit');
  const [data, setData] = useState({ clients: [], total: 0 });
  const [stats, setStats] = useState(null);

  const [showSplash, setShowSplash] = useState(true);

  const refresh = useCallback(async () => {
    const [inv, st] = await Promise.all([getInvoices(), getStats()]);
    setData(inv);
    setStats(st);
  }, []);

  const updateRow = useCallback(
    async (id, patch) => {
      await updateInvoice(id, patch);
      await refresh();
    },
    [refresh]
  );

  const addRow = useCallback(
    async (payload) => {
      await createInvoice(payload);
      await refresh();
    },
    [refresh]
  );

  const removeRow = useCallback(
    async (id) => {
      await deleteInvoice(id);
      await refresh();
    },
    [refresh]
  );

  useEffect(() => {
    refresh().catch(() => {});
  }, [refresh]);

  if (showSplash) return <SplashIntro onDone={() => setShowSplash(false)} />;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <img src={ommpLogo} alt="OMMP" style={{height:'34px', width:'auto', display:'block'}} />
          <span className="brand-text">
            <span className="brand-name">Registre des factures</span>
          </span>
        </div>
        <nav className="tabs">
          <button
            className={tab === 'submit' ? 'tab active' : 'tab'}
            onClick={() => setTab('submit')}
          >
            <i className="fa-solid fa-file-arrow-up" aria-hidden="true"></i>
            Importer
          </button>
          <button
            className={tab === 'dashboard' ? 'tab active' : 'tab'}
            onClick={() => setTab('dashboard')}
          >
            <i className="fa-solid fa-table-columns" aria-hidden="true"></i>
            Tableau de bord
          </button>
        </nav>
      </header>

      <main className="content">
        {tab === 'submit' ? (
          <SubmitPage
            stats={stats}
            onUploaded={async () => {
              await refresh();
              setTab('dashboard');
            }}
          />
        ) : (
          <DashboardPage
            data={data}
            stats={stats}
            onRefresh={refresh}
            onUpdateRow={updateRow}
            onAddRow={addRow}
            onDeleteRow={removeRow}
          />
        )}
      </main>
    </div>
  );
}
