// src/modules/analytics/index.js
// Placeholder entry point. Scheduled to be built next, following the same
// api -> service -> state -> module pattern as the Customer module.
// No mock data is rendered here.

export function mountAnalyticsModule(root) {
  root.innerHTML = `
    <div class="module-header">
      <div><h2>Analytics</h2></div>
    </div>
    <div class="card placeholder-panel">
      <h3>This module is coming next</h3>
      <p>Analytics (Chart.js dashboards) will connect to your Express API in the next build pass, using the same api → service → state → module architecture as Customer Management.</p>
    </div>
  `;
  return () => {};
}
