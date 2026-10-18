// src/modules/dashboard/index.js
// Dashboard overview. Built entirely from real customer data returned by
// the API (GET /customers) — counts and status breakdown, no mock values.
// Other KPIs (billing/collection) will populate once those modules ship.

import { customerStore } from '../../js/state/store.js';
import { loadCustomers } from '../../js/services/customerService.js';
import { toast } from '../../js/ui/toast.js';

let unsubscribe = null;

function computeStats(customers) {
  const total = customers.length;
  const active = customers.filter((c) => String(c.Status).toLowerCase() === 'active').length;
  const inactive = customers.filter((c) => String(c.Status).toLowerCase() === 'inactive').length;
  const suspended = customers.filter((c) => String(c.Status).toLowerCase() === 'suspended').length;
  return { total, active, inactive, suspended };
}

function statCard(label, value) {
  return `
    <div class="card stat-card">
      <div class="stat-dial" aria-hidden="true"></div>
      <div class="stat-label">${label}</div>
      <div class="stat-value">${value}</div>
    </div>
  `;
}

export function mountDashboardModule(root) {
  root.innerHTML = `
    <div class="module-header">
      <div>
        <h2>Dashboard</h2>
        <p>Live snapshot of your registered customers.</p>
      </div>
    </div>
    <div class="stat-grid" id="dashboardStats"></div>
    <div class="card" id="dashboardStatusPanel" style="padding:20px;"></div>
  `;

  const statsEl = root.querySelector('#dashboardStats');
  const statusPanelEl = root.querySelector('#dashboardStatusPanel');

  function render() {
    const { customers, loading, error } = customerStore.getState();

    if (loading && customers.length === 0) {
      statsEl.innerHTML = `<div class="loading-row" style="grid-column:1/-1;"><div class="spinner"></div></div>`;
      statusPanelEl.innerHTML = '';
      return;
    }

    if (error) {
      statsEl.innerHTML = '';
      statusPanelEl.innerHTML = `
        <p style="color:var(--danger); font-weight:600; margin-bottom:6px;">Couldn't load dashboard data</p>
        <p style="color:var(--muted); font-size:0.85rem;">${error}</p>
      `;
      return;
    }

    const { total, active, inactive, suspended } = computeStats(customers);

    statsEl.innerHTML = [
      statCard('Total Customers', total),
      statCard('Active Customers', active),
      statCard('Inactive Customers', inactive),
      statCard('Suspended Customers', suspended)
    ].join('');

    statusPanelEl.innerHTML = `
      <h3 style="font-size:1rem; margin-bottom:14px;">Customer Status Breakdown</h3>
      <div style="display:flex; flex-direction:column; gap:10px;">
        ${renderBar('Active', active, total, 'var(--success)')}
        ${renderBar('Inactive', inactive, total, 'var(--danger)')}
        ${renderBar('Suspended', suspended, total, 'var(--warning)')}
      </div>
    `;
  }

  function renderBar(label, value, total, color) {
    const pct = total > 0 ? Math.round((value / total) * 100) : 0;
    return `
      <div>
        <div style="display:flex; justify-content:space-between; font-size:0.8rem; color:var(--ink-soft); margin-bottom:4px;">
          <span>${label}</span><span>${value} (${pct}%)</span>
        </div>
        <div style="background:var(--line-soft); border-radius:999px; height:8px; overflow:hidden;">
          <div style="width:${pct}%; background:${color}; height:100%;"></div>
        </div>
      </div>
    `;
  }

  unsubscribe = customerStore.subscribe(render);
  render();

  loadCustomers().catch((err) => toast.error(err.message || 'Failed to load dashboard data.'));

  return () => {
    unsubscribe?.();
    unsubscribe = null;
  };
}
