
// src/modules/customer/customerTable.js
// Renders the customer table with status priority and client-side pagination.

import {
  formatStatusBadge,
  escapeHtml
} from '../../utils/formatter.js';

const PAGE_SIZE = 8;
let currentPage = 1;

// ============================================================
// PAGINATION
// ============================================================

export function resetCustomerTablePage() {
  currentPage = 1;
}

// ============================================================
// SORT CUSTOMERS
// ============================================================

/**
 * Sort customers by status priority, then CustomerID ASC.
 *
 * Priority:
 * 1. Active
 * 2. Inactive
 *
 * CustomerID is the internal identifier.
 * CustomerCode is display-only and must not be used for sorting.
 */
function sortCustomers(customers = []) {
  const getStatusPriority = (status) => {
    const normalized = String(status ?? '')
      .trim()
      .toLowerCase();

    if (normalized === 'active') return 1;
    if (normalized === 'inactive') return 2;

    return 3;
  };

  const getCustomerId = (id) => {
    if (
      id === null ||
      id === undefined ||
      String(id).trim() === ''
    ) {
      return Number.MAX_SAFE_INTEGER;
    }

    const numericId = Number(id);

    return Number.isFinite(numericId)
      ? numericId
      : Number.MAX_SAFE_INTEGER;
  };

  return [...customers].sort((a, b) => {
    const statusDifference =
      getStatusPriority(a?.Status) -
      getStatusPriority(b?.Status);

    if (statusDifference !== 0) {
      return statusDifference;
    }

    return (
      getCustomerId(a?.CustomerID) -
      getCustomerId(b?.CustomerID)
    );
  });
}

// ============================================================
// RENDER CUSTOMER TABLE
// ============================================================

/**
 * @param {HTMLElement} container
 * @param {{ customers: Array, loading: boolean, error: string|null }} state
 * @param {{ onView: Function, onEdit: Function, onDelete: Function }} handlers
 */
export function renderCustomerTable(
  container,
  state,
  handlers = {}
) {
  if (!container) return;

  const {
    customers = [],
    loading = false,
    error = null
  } = state || {};

  // ==========================================================
  // LOADING STATE
  // ==========================================================

  if (loading) {
    container.innerHTML = `
      <div class="card table-wrap">
        <div class="loading-row">
          <div class="spinner"></div>
        </div>
      </div>
    `;
    return;
  }

  // ==========================================================
  // ERROR STATE
  // ==========================================================

  if (error) {
    container.innerHTML = `
      <div class="card table-wrap">
        <div class="empty-row" style="padding:40px; text-align:center;">
          <p style="color:var(--danger); font-weight:600; margin-bottom:6px;">
            ไม่สามารถโหลดข้อมูลลูกบ้านได้
          </p>
          <p style="color:var(--muted); font-size:0.85rem;">
            ${escapeHtml(error)}
          </p>
        </div>
      </div>
    `;
    return;
  }

  // ==========================================================
  // SORT AND PAGINATION
  // ==========================================================

  const sortedCustomers = sortCustomers(
    Array.isArray(customers) ? customers : []
  );

  const totalPages = Math.max(
    1,
    Math.ceil(sortedCustomers.length / PAGE_SIZE)
  );

  // Keep current page within the available range.
  if (currentPage > totalPages) {
    currentPage = totalPages;
  }

  if (currentPage < 1) {
    currentPage = 1;
  }

  const start = (currentPage - 1) * PAGE_SIZE;

  const pageItems = sortedCustomers.slice(
    start,
    start + PAGE_SIZE
  );

  // ==========================================================
  // TABLE ROWS
  // ==========================================================

  const rows = pageItems.length
    ? pageItems.map((customer) => {
        const customerId = escapeHtml(
          customer.CustomerID
        );

        const customerCode = escapeHtml(
          customer.CustomerCode
        );

        const customerName = escapeHtml(
          customer.CustomerName
        );

        const houseNo = escapeHtml(
          customer.HouseNo
        );

        const phone = escapeHtml(
          customer.Phone
        );

        return `
          <tr data-id="${customerId}">
            <td class="code">${customerCode}</td>
            <td>${customerName}</td>
            <td>${houseNo}</td>
            <td>${phone}</td>
            <td>${formatStatusBadge(customer.Status)}</td>

            <td class="actions">
              <button
                type="button"
                class="icon-btn view"
                data-action="view"
                title="ดูข้อมูลลูกบ้าน"
                aria-label="ดูข้อมูลลูกบ้าน"
              >👁</button>

              <button
                type="button"
                class="icon-btn"
                data-action="edit"
                title="แก้ไขข้อมูลลูกบ้าน"
                aria-label="แก้ไขข้อมูลลูกบ้าน"
              >✎</button>

              <button
                type="button"
                class="icon-btn danger"
                data-action="delete"
                title="เปลี่ยนสถานะลูกบ้านเป็นไม่ได้ใช้งาน"
                aria-label="เปลี่ยนสถานะลูกบ้านเป็นไม่ได้ใช้งาน"
              >🗑</button>
            </td>
          </tr>
        `;
      }).join('')
    : `
      <tr class="empty-row">
        <td colspan="6">
          ไม่พบข้อมูลลูกบ้านที่ตรงกับการค้นหา
        </td>
      </tr>
    `;

  // ==========================================================
  // RENDER HTML
  // ==========================================================

  container.innerHTML = `
    <div class="card table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>รหัสลูกบ้าน</th>
            <th>ชื่อลูกบ้าน</th>
            <th>บ้านเลขที่</th>
            <th>เบอร์โทรศัพท์</th>
            <th>สถานะ</th>
            <th>จัดการ</th>
          </tr>
        </thead>

        <tbody>
          ${rows}
        </tbody>
      </table>
    </div>

    <div class="pagination">
      <span>
        หน้า ${currentPage} จาก ${totalPages}
        · ลูกบ้านทั้งหมด ${sortedCustomers.length} ราย
      </span>

      <button
        type="button"
        class="btn btn-sm btn-outline"
        id="prevPageBtn"
        ${currentPage <= 1 ? 'disabled' : ''}
      >
        ก่อนหน้า
      </button>

      <button
        type="button"
        class="btn btn-sm btn-outline"
        id="nextPageBtn"
        ${currentPage >= totalPages ? 'disabled' : ''}
      >
        ถัดไป
      </button>
    </div>
  `;

  // ==========================================================
  // ROW ACTIONS
  // ==========================================================

  container.querySelectorAll('tbody tr[data-id]')
    .forEach((row) => {
      const id = row.dataset.id;

      const customer = pageItems.find(
        (item) =>
          String(item.CustomerID) === String(id)
      );

      if (!customer) return;

      row.querySelector('[data-action="view"]')
        ?.addEventListener('click', () => {
          handlers.onView?.(customer);
        });

      row.querySelector('[data-action="edit"]')
        ?.addEventListener('click', () => {
          handlers.onEdit?.(customer);
        });

      row.querySelector('[data-action="delete"]')
        ?.addEventListener('click', () => {
          handlers.onDelete?.(customer);
        });
    });

  // ==========================================================
  // PREVIOUS PAGE
  // ==========================================================

  container.querySelector('#prevPageBtn')
    ?.addEventListener('click', () => {
      if (currentPage > 1) {
        currentPage -= 1;
        renderCustomerTable(container, state, handlers);
      }
    });

  // ==========================================================
  // NEXT PAGE
  // ==========================================================

  container.querySelector('#nextPageBtn')
    ?.addEventListener('click', () => {
      if (currentPage < totalPages) {
        currentPage += 1;
        renderCustomerTable(container, state, handlers);
      }
    });
}
