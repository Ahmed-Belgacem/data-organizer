// Small fetch wrapper around the backend API.
const BASE = import.meta.env.VITE_API_URL || '';

async function req(path, options) {
  const res = await fetch(`${BASE}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export function uploadFile(file) {
  const form = new FormData();
  form.append('file', file);
  return req('/api/upload', { method: 'POST', body: form });
}

export function getInvoices() {
  return req('/api/invoices');
}

export function getStats() {
  return req('/api/stats');
}

export function updateInvoice(id, patch) {
  return req(`/api/invoices/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
}

export function createInvoice(payload) {
  return req('/api/invoices', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function deleteInvoice(id) {
  return req(`/api/invoices/${id}`, { method: 'DELETE' });
}

export function clearData() {
  return req('/api/invoices', { method: 'DELETE' });
}

/** Download an export as an organised .xlsx file. mode: all | year | month | client */
export async function downloadExport(params) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
  ).toString();
  const res = await fetch(`${BASE}/api/export?${qs}`);
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const cd = res.headers.get('Content-Disposition') || '';
  const m = /filename="?([^"]+)"?/.exec(cd);
  a.href = url;
  a.download = m ? m[1] : `factures_${params.mode || 'all'}.xlsx`;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  // Keep the anchor + object URL alive long enough for the download to start:
  // revoking (or removing either) immediately after click() can silently abort
  // the download in some browsers.
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 5000);
}
