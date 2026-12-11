
import { customerStore } from '../../js/state/store.js';
import { loadCustomers } from '../../js/services/customerService.js';
import { toast } from '../../js/ui/toast.js';

const STYLE_ID = 'sv-dashboard-styles';

let unsubscribe = null;

const escapeHTML = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);

const number = (value) =>
  Number(value || 0).toLocaleString('th-TH');

function getStatus(customer) {
  return String(customer?.Status ?? '').trim().toLowerCase();
}

function computeStats(customers = []) {
  const total = customers.length;
  const active = customers.filter(c => getStatus(c) === 'active').length;
  const inactive = customers.filter(c => getStatus(c) === 'inactive').length;
  const suspended = customers.filter(c => getStatus(c) === 'suspended').length;
  const other = Math.max(0, total - active - inactive - suspended);

  return { total, active, inactive, suspended, other };
}

function percentage(value, total) {
  return total > 0 ? Math.round(value / total * 100) : 0;
}

function icon(name) {
  return `<i class="${name}" aria-hidden="true"></i>`;
}

function renderStyles() {
  if (document.getElementById(STYLE_ID)) return '';

  return `
    <style id="${STYLE_ID}">
      .sv-dashboard {
        width: 100%;
        padding: 12px 2px 32px;
        color: #172b4d;
      }

      .sv-dashboard *,
      .sv-dashboard *::before,
      .sv-dashboard *::after {
        box-sizing: border-box;
      }

      .sv-dashboard-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 16px;
        margin-bottom: 26px;
      }

      .sv-dashboard-title {
        display: flex;
        align-items: center;
        gap: 15px;
      }

      .sv-dashboard-title-icon {
        width: 54px;
        height: 54px;
        display: grid;
        place-items: center;
        flex-shrink: 0;
        border-radius: 16px;
        background: #eaf2ff;
        color: #2879e8;
        font-size: 24px;
      }

      .sv-dashboard-title h2 {
        margin: 0 0 6px;
        font-size: 1.4rem;
        font-weight: 750;
        color: #14294b;
      }

      .sv-dashboard-title p {
        margin: 0;
        font-size: .86rem;
        color: #8492a8;
      }

      .sv-dashboard-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .sv-date {
        padding: 11px 15px;
        border: 1px solid #e2eaf4;
        border-radius: 12px;
        background: #fff;
        color: #718198;
        font-size: .84rem;
      }

      .sv-refresh {
        width: 44px;
        height: 44px;
        border: none;
        border-radius: 12px;
        background: #2879e8;
        color: #fff;
        cursor: pointer;
        font-size: 16px;
        transition: .2s;
      }

      .sv-refresh:hover {
        background: #1765d2;
        transform: translateY(-2px);
      }

      .sv-refresh:disabled {
        opacity: .6;
        cursor: wait;
      }

      /* KPI Cards */
      .sv-stat-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 18px;
        margin-bottom: 22px;
      }

      .sv-stat-card {
        min-width: 0;
        min-height: 158px;
        padding: 21px 22px;
        border: 1px solid #e6edf5;
        border-radius: 18px;
        background: #fff;
        box-shadow: 0 4px 16px rgba(31, 65, 112, .035);
        transition: transform .2s, box-shadow .2s;
      }

      .sv-stat-card:hover {
        transform: translateY(-3px);
        box-shadow: 0 9px 22px rgba(31, 65, 112, .07);
      }

      .sv-stat-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 10px;
      }

      .sv-stat-label {
        color: #7d8ba1;
        font-size: .86rem;
        font-weight: 600;
      }

      .sv-stat-icon {
        display: grid;
        place-items: center;
        width: 47px;
        height: 47px;
        flex-shrink: 0;
        border-radius: 14px;
        font-size: 19px;
      }

      .sv-stat-icon.blue {
        background: #eaf2ff;
        color: #3182ed;
      }

      .sv-stat-icon.orange {
        background: #fff4df;
        color: #e5a126;
      }

      .sv-stat-icon.purple {
        background: #f1eaff;
        color: #8960d9;
      }

      .sv-stat-icon.green {
        background: #e3f8ef;
        color: #13a779;
      }

      .sv-stat-number {
        margin-top: 12px;
        color: #14294b;
        font-size: 2rem;
        font-weight: 800;
        line-height: 1.2;
        letter-spacing: -.7px;
      }

      .sv-stat-number small {
        margin-left: 4px;
        color: #8391a6;
        font-size: .8rem;
        font-weight: 500;
        letter-spacing: 0;
      }

      .sv-stat-description {
        margin-top: 7px;
        color: #9aa6b7;
        font-size: .76rem;
        line-height: 1.5;
      }

      .sv-stat-pending {
        color: #9aa6b7;
        font-size: 1.8rem;
        font-weight: 700;
      }

      /* Middle Dashboard Panels */
      .sv-dashboard-middle {
        display: grid;
        grid-template-columns: 1.4fr 1fr;
        gap: 20px;
        margin-bottom: 20px;
        align-items: stretch;
      }

      .sv-panel {
        min-width: 0;
        padding: 24px;
        border: 1px solid #e5ecf4;
        border-radius: 19px;
        background: #fff;
        box-shadow: 0 4px 16px rgba(31, 65, 112, .03);
      }

      .sv-panel-heading {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        margin-bottom: 22px;
      }

      .sv-panel-icon {
        padding-top: 2px;
        color: #3281e8;
        font-size: 20px;
      }

      .sv-panel-heading h3 {
        margin: 0 0 5px;
        color: #172d50;
        font-size: 1rem;
        font-weight: 750;
      }

      .sv-panel-heading p {
        margin: 0;
        color: #96a2b3;
        font-size: .8rem;
        line-height: 1.5;
      }

      /* Monthly Water Usage Trend */
      .sv-water-trend {
        min-height: 250px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        padding: 28px 18px;
        border: 1px dashed #dce6f3;
        border-radius: 14px;
        background: #f9fbff;
        text-align: center;
      }

      .sv-water-trend i {
        margin-bottom: 14px;
        color: #6ea4ed;
        font-size: 38px;
      }

      .sv-water-trend strong {
        margin-bottom: 7px;
        color: #536984;
        font-size: .95rem;
      }

      .sv-water-trend p {
        max-width: 340px;
        margin: 0;
        color: #94a3b8;
        font-size: .82rem;
        line-height: 1.7;
      }

      .sv-trend-unit {
        margin-top: 12px;
        padding: 6px 12px;
        border-radius: 20px;
        background: #eaf2ff;
        color: #4282d7;
        font-size: .75rem;
      }

      /* Donut Chart */
      .sv-chart-content {
        min-height: 250px;
        display: flex;
        justify-content: center;
        align-items: center;
        flex-wrap: wrap;
        gap: 32px;
      }

      .sv-donut {
        width: 165px;
        height: 165px;
        display: grid;
        place-items: center;
        flex-shrink: 0;
        border-radius: 50%;
      }

      .sv-donut-inner {
        width: 110px;
        height: 110px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        border-radius: 50%;
        background: #fff;
      }

      .sv-donut-inner strong {
        color: #172d50;
        font-size: 1.75rem;
      }

      .sv-donut-inner span {
        color: #8997aa;
        font-size: .75rem;
      }

      .sv-legend {
        display: flex;
        flex-direction: column;
        gap: 15px;
      }

      .sv-legend-item {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        color: #718098;
        font-size: .82rem;
      }

      .sv-legend-item strong {
        color: #263d5e;
        font-weight: 700;
      }

      .sv-legend-dot {
        width: 10px;
        height: 10px;
        flex-shrink: 0;
        border-radius: 50%;
      }

      /* Bottom Sections */
      .sv-dashboard-bottom {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 20px;
      }

      .sv-empty-state {
        padding: 26px 18px;
        border: 1px dashed #dce6f3;
        border-radius: 14px;
        background: #f9fbff;
        color: #8a98ab;
        font-size: .84rem;
        line-height: 1.6;
        text-align: center;
      }

      .sv-empty-state i {
        display: block;
        margin-bottom: 10px;
        color: #a5b9d8;
        font-size: 25px;
      }

      .sv-loading,
      .sv-error {
        grid-column: 1 / -1;
        padding: 40px 20px;
        color: #8492a8;
        text-align: center;
      }

      .sv-loading i {
        display: block;
        margin-bottom: 12px;
        color: #2879e8;
        font-size: 25px;
      }

      .sv-error {
        color: #dc555d;
      }

      .sv-error p {
        margin-top: 8px;
        font-size: .84rem;
        overflow-wrap: anywhere;
      }

      .sv-retry {
        margin-top: 12px;
        padding: 10px 18px;
        border: 0;
        border-radius: 10px;
        background: #2879e8;
        color: #fff;
        cursor: pointer;
      }

      @media (max-width: 1100px) {
        .sv-stat-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }

        .sv-dashboard-middle {
          grid-template-columns: 1fr;
        }
      }

      @media (max-width: 650px) {
        .sv-dashboard-header {
          align-items: flex-start;
        }

        .sv-stat-grid,
        .sv-dashboard-bottom {
          grid-template-columns: 1fr;
          gap: 13px;
        }

        .sv-dashboard-actions {
          width: 100%;
          justify-content: flex-end;
        }

        .sv-dashboard-title h2 {
          font-size: 1.2rem;
        }

        .sv-panel {
          padding: 19px;
        }

        .sv-chart-content {
          gap: 22px;
        }

        .sv-donut {
          width: 145px;
          height: 145px;
        }

        .sv-donut-inner {
          width: 98px;
          height: 98px;
        }

        .sv-water-trend {
          min-height: 210px;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        .sv-dashboard * {
          transition: none !important;
        }
      }
    </style>
  `;
}

function statCard({
  label,
  value,
  unit,
  iconName,
  color,
  description,
  pending = false
}) {
  return `
    <article class="sv-stat-card">
      <div class="sv-stat-top">
        <span class="sv-stat-label">${label}</span>
        <span class="sv-stat-icon ${color}">
          ${icon(iconName)}
        </span>
      </div>

      <div class="sv-stat-number">
        ${
          pending
            ? '<span class="sv-stat-pending">—</span>'
            : number(value)
        }
        ${unit ? `<small>${unit}</small>` : ''}
      </div>

      <div class="sv-stat-description">${description}</div>
    </article>
  `;
}

export function mountDashboardModule(root) {
  if (unsubscribe) {
    unsubscribe();
    unsubscribe = null;
  }

  root.innerHTML = `
    ${renderStyles()}

    <section class="sv-dashboard">

      <header class="sv-dashboard-header">
        <div class="sv-dashboard-title">
          <div class="sv-dashboard-title-icon">
            ${icon('fa-solid fa-droplet')}
          </div>

          <div>
            <h2>ภาพรวมระบบ</h2>
            <p>สรุปสถานะการใช้น้ำและการจัดการค่าน้ำประปาของหมู่บ้าน</p>
          </div>
        </div>

        <div class="sv-dashboard-actions">
          <span class="sv-date">
            ${new Intl.DateTimeFormat('th-TH', {
              day: 'numeric',
              month: 'long',
              year: 'numeric'
            }).format(new Date())}
          </span>

          <button
            class="sv-refresh"
            id="dashboardRefresh"
            type="button"
            title="รีเฟรชข้อมูล"
            aria-label="รีเฟรชข้อมูล"
          >
            ${icon('fa-solid fa-rotate')}
          </button>
        </div>
      </header>

      <div class="sv-stat-grid" id="dashboardStats">
        <div class="sv-loading">
          ${icon('fa-solid fa-spinner fa-spin')}
          กำลังโหลดข้อมูล...
        </div>
      </div>

      <div class="sv-dashboard-middle">

        <section class="sv-panel" id="dashboardChart">
          <div class="sv-panel-heading">
            ${icon('fa-solid fa-chart-line sv-panel-icon')}
            <div>
              <h3>แนวโน้มการใช้น้ำรายเดือน</h3>
              <p>ปริมาณการใช้น้ำรวมของทั้งหมู่บ้านในแต่ละเดือน</p>
            </div>
          </div>

          <div class="sv-water-trend">
            ${icon('fa-solid fa-chart-area')}
            <strong>รอเชื่อมต่อข้อมูลการใช้น้ำรายเดือน</strong>
            <p>
              เมื่อเชื่อมต่อข้อมูลการใช้น้ำแล้ว จะแสดงกราฟเส้น
              เพื่อเปรียบเทียบปริมาณการใช้น้ำของแต่ละเดือน
            </p>
            <span class="sv-trend-unit">หน่วย: ลูกบาศก์เมตร</span>
          </div>
        </section>

        <section class="sv-panel" id="dashboardBreakdown"></section>

      </div>

      <div class="sv-dashboard-bottom">

        <section class="sv-panel">
          <div class="sv-panel-heading">
            ${icon('fa-solid fa-gauge-high sv-panel-icon')}
            <div>
              <h3>งานมิเตอร์และการจดมิเตอร์</h3>
              <p>สถานะการบันทึกและตรวจสอบเลขมิเตอร์</p>
            </div>
          </div>

          <div class="sv-empty-state">
            ${icon('fa-solid fa-database')}
            รอเชื่อมต่อข้อมูลการจดมิเตอร์
          </div>
        </section>

        <section class="sv-panel">
          <div class="sv-panel-heading">
            ${icon('fa-regular fa-credit-card sv-panel-icon')}
            <div>
              <h3>ภาพรวมการชำระค่าน้ำ</h3>
              <p>สรุปสถานะบิลและการรับชำระเงิน</p>
            </div>
          </div>

          <div class="sv-empty-state">
            ${icon('fa-solid fa-file-invoice-dollar')}
            รอเชื่อมต่อข้อมูลบิลและการชำระเงิน
          </div>
        </section>

      </div>
    </section>
  `;

  const statsEl = root.querySelector('#dashboardStats');
  const breakdownEl = root.querySelector('#dashboardBreakdown');
  const refreshButton = root.querySelector('#dashboardRefresh');

  let isMounted = true;
  let isRefreshing = false;

  function render() {
    if (!isMounted) return;

    const {
      customers = [],
      loading,
      error
    } = customerStore.getState();

    if (loading && customers.length === 0) {
      statsEl.innerHTML = `
        <div class="sv-loading">
          ${icon('fa-solid fa-spinner fa-spin')}
          กำลังโหลดข้อมูลลูกบ้าน...
        </div>
      `;
      return;
    }

    if (error && customers.length === 0) {
      statsEl.innerHTML = `
        <div class="sv-error">
          ${icon('fa-solid fa-circle-exclamation')}
          ไม่สามารถโหลดข้อมูลลูกบ้านได้
          <p>${escapeHTML(error)}</p>
          <button class="sv-retry" id="dashboardRetry" type="button">
            ลองอีกครั้ง
          </button>
        </div>
      `;

      breakdownEl.innerHTML = '';

      root.querySelector('#dashboardRetry')
        ?.addEventListener('click', refresh);

      return;
    }

    const {
      total,
      active,
      inactive,
      suspended,
      other
    } = computeStats(customers);

    // KPI Cards
    statsEl.innerHTML = [
      statCard({
        label: 'ลูกบ้านทั้งหมด',
        value: total,
        unit: 'ราย',
        iconName: 'fa-solid fa-users',
        color: 'blue',
        description: 'จำนวนบัญชีลูกบ้านในระบบ'
      }),

      statCard({
        label: 'บิลรอชำระ',
        pending: true,
        iconName: 'fa-solid fa-file-invoice',
        color: 'orange',
        description: 'จำนวนบิลที่ยังไม่ได้ชำระ'
      }),

      statCard({
        label: 'รอตรวจสอบสลิป',
        pending: true,
        iconName: 'fa-solid fa-receipt',
        color: 'purple',
        description: 'หลักฐานการชำระเงินที่รอตรวจสอบ'
      }),

      statCard({
        label: 'รอตรวจสอบมิเตอร์',
        pending: true,
        iconName: 'fa-solid fa-gauge-high',
        color: 'green',
        description: 'รายการจดมิเตอร์ที่รอตรวจสอบ'
      })
    ].join('');

    // Customer Status Donut Chart
    const statuses = [
      {
        value: active,
        color: '#13ae7c',
        label: 'ใช้งานอยู่',
        pct: percentage(active, total)
      },
      {
        value: inactive,
        color: '#ef6872',
        label: 'ไม่ได้ใช้งาน',
        pct: percentage(inactive, total)
      },
      {
        value: suspended,
        color: '#efb83d',
        label: 'ระงับการใช้งาน',
        pct: percentage(suspended, total)
      },
      {
        value: other,
        color: '#94a3b8',
        label: 'สถานะอื่น ๆ',
        pct: percentage(other, total)
      }
    ];

    let currentPct = 0;

    const gradient = statuses.map(status => {
      const start = currentPct;
      currentPct += total > 0
        ? status.value / total * 100
        : 0;

      return `${status.color} ${start}% ${currentPct}%`;
    }).join(', ');

    breakdownEl.innerHTML = `
      <div class="sv-panel-heading">
        ${icon('fa-solid fa-users sv-panel-icon')}
        <div>
          <h3>สัดส่วนสถานะลูกบ้าน</h3>
          <p>แสดงสัดส่วนลูกบ้านตามสถานะการใช้งาน</p>
        </div>
      </div>

      <div class="sv-chart-content">
        <div
          class="sv-donut"
          style="background:${
            total
              ? `conic-gradient(${gradient})`
              : '#edf1f7'
          }"
          role="img"
          aria-label="ลูกบ้านทั้งหมด ${number(total)} ราย"
        >
          <div class="sv-donut-inner">
            <strong>${number(total)}</strong>
            <span>ราย</span>
          </div>
        </div>

        <div class="sv-legend">
          ${statuses
            .filter(status =>
              status.value > 0 || status.label !== 'สถานะอื่น ๆ'
            )
            .map(status => `
              <div class="sv-legend-item">
                <span
                  class="sv-legend-dot"
                  style="background:${status.color}"
                ></span>
                ${status.label}
                <strong>
                  ${number(status.value)} ราย (${status.pct}%)
                </strong>
              </div>
            `).join('')}
        </div>
      </div>
    `;
  }

  async function refresh() {
    if (!isMounted || isRefreshing) return;

    isRefreshing = true;
    refreshButton.disabled = true;
    refreshButton.innerHTML = icon('fa-solid fa-spinner fa-spin');

    try {
      await loadCustomers();
    } catch (err) {
      toast.error(err.message || 'ไม่สามารถโหลดข้อมูลลูกบ้านได้');
    } finally {
      isRefreshing = false;

      if (isMounted) {
        refreshButton.disabled = false;
        refreshButton.innerHTML = icon('fa-solid fa-rotate');
      }
    }
  }

  refreshButton.addEventListener('click', refresh);

  unsubscribe = customerStore.subscribe(render);
  render();

  loadCustomers().catch(err => {
    if (isMounted) {
      toast.error(err.message || 'ไม่สามารถโหลดข้อมูลลูกบ้านได้');
    }
  });

  return () => {
    isMounted = false;
    unsubscribe?.();
    unsubscribe = null;
    refreshButton.removeEventListener('click', refresh);
  };
}
