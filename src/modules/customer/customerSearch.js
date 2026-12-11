
// src/modules/customer/customerSearch.js
// Customer search, status filter and add-customer toolbar.

import {
  setSearchTerm,
  setStatusFilter
} from '../../js/services/customerService.js';

import { customerStore } from '../../js/state/store.js';

let debounceTimer = null;
let pendingSearchTerm = null;

// ============================================================
// HELPERS
// ============================================================

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

/**
 * Apply pending search before another toolbar action.
 */
function flushPendingSearch(input = null) {
  clearTimeout(debounceTimer);

  const value = input
    ? input.value
    : pendingSearchTerm;

  if (value !== null && value !== undefined) {
    setSearchTerm(value);
  }

  pendingSearchTerm = null;
}

// ============================================================
// RENDER TOOLBAR
// ============================================================

/**
 * Render the customer toolbar.
 *
 * @param {HTMLElement} container
 * @param {Function} onAddClick
 */
export function renderCustomerToolbar(container, onAddClick) {
  const {
    searchTerm = '',
    statusFilter = 'all',
    customers = []
  } = customerStore.getState();

  // Preserve pending search when toolbar is rendered again.
  clearTimeout(debounceTimer);

  const displayedSearchTerm =
    pendingSearchTerm ?? searchTerm;

  container.innerHTML = `
    <section class="customer-toolbar">

      <div class="customer-toolbar-heading">
        <div>
          <h3>รายชื่อลูกบ้าน</h3>
          <p>ค้นหา ตรวจสอบ และจัดการข้อมูลลูกบ้านในระบบ</p>
        </div>

        <button
          type="button"
          class="btn btn-primary customer-add-btn"
          id="addCustomerBtn"
        >
          <i class="fa-solid fa-plus" aria-hidden="true"></i>
          <span>เพิ่มลูกบ้าน</span>
        </button>
      </div>

      <div class="customer-toolbar-controls">

        <div class="customer-search-box">
          <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>

          <input
            type="search"
            id="customerSearchInput"
            placeholder="ค้นหาชื่อ รหัสลูกบ้าน บ้านเลขที่ หรือเบอร์โทรศัพท์"
            value="${escapeHtml(displayedSearchTerm)}"
            aria-label="ค้นหาข้อมูลลูกบ้าน"
            autocomplete="off"
          />

          <button
            type="button"
            id="clearCustomerSearch"
            class="customer-clear-search"
            aria-label="ล้างคำค้นหา"
            ${displayedSearchTerm ? '' : 'hidden'}
          >
            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>

        <div class="customer-filter-box">
          <i class="fa-solid fa-filter" aria-hidden="true"></i>

          <select
            id="customerStatusFilter"
            aria-label="กรองตามสถานะลูกบ้าน"
          >
            <option
              value="all"
              ${statusFilter === 'all' ? 'selected' : ''}
            >
              ทุกสถานะ
            </option>

            <option
              value="active"
              ${statusFilter === 'active' ? 'selected' : ''}
            >
              ใช้งานอยู่
            </option>

            <option
              value="inactive"
              ${statusFilter === 'inactive' ? 'selected' : ''}
            >
              ไม่ได้ใช้งาน
            </option>
          </select>
        </div>

      </div>

      <div class="customer-toolbar-footer">
        <span>
          <i class="fa-solid fa-users" aria-hidden="true"></i>
          ลูกบ้านในระบบ
          <strong>${Number(customers.length).toLocaleString('th-TH')}</strong>
          ราย
        </span>

        <span class="customer-sort-note">
          <i class="fa-solid fa-arrow-down-wide-short" aria-hidden="true"></i>
          เรียงลูกบ้านที่ใช้งานอยู่ก่อน ตามลำดับที่ระบบจัดรหัส
        </span>
      </div>

    </section>

    <style>
      .customer-toolbar {
        margin-bottom: 18px;
        padding: 22px;
        border: 1px solid #e6edf5;
        border-radius: 18px;
        background: #fff;
        box-shadow: 0 4px 16px rgba(31, 65, 112, .035);
      }

      .customer-toolbar-heading {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 16px;
        margin-bottom: 20px;
      }

      .customer-toolbar-heading h3 {
        margin: 0 0 6px;
        color: #172d50;
        font-size: 1.05rem;
        font-weight: 750;
      }

      .customer-toolbar-heading p {
        margin: 0;
        color: #8a98ab;
        font-size: .82rem;
      }

      .customer-add-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
        min-height: 43px;
        padding: 0 18px;
        border: 0;
        border-radius: 11px;
        background: #2879e8;
        color: #fff;
        font-size: .86rem;
        font-weight: 650;
        white-space: nowrap;
        box-shadow: 0 4px 10px rgba(40, 121, 232, .16);
        transition: .2s ease;
      }

      .customer-add-btn:hover {
        background: #1765d2;
        transform: translateY(-1px);
      }

      .customer-toolbar-controls {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 210px;
        gap: 12px;
      }

      .customer-search-box,
      .customer-filter-box {
        min-width: 0;
        min-height: 47px;
        display: flex;
        align-items: center;
        gap: 11px;
        padding: 0 14px;
        border: 1px solid #e3eaf3;
        border-radius: 11px;
        background: #f9fbfe;
        color: #8494aa;
        transition: border-color .2s, box-shadow .2s;
      }

      .customer-search-box:focus-within,
      .customer-filter-box:focus-within {
        border-color: #70a6ed;
        box-shadow: 0 0 0 3px rgba(40, 121, 232, .09);
      }

      .customer-search-box > i,
      .customer-filter-box > i {
        flex-shrink: 0;
        color: #7892b3;
        font-size: .9rem;
      }

      .customer-search-box input,
      .customer-filter-box select {
        width: 100%;
        min-width: 0;
        height: 43px;
        border: 0;
        outline: none;
        background: transparent;
        color: #263d5e;
        font-family: inherit;
        font-size: .84rem;
      }

      .customer-search-box input::placeholder {
        color: #a0acbc;
      }

      .customer-filter-box select {
        cursor: pointer;
      }

      .customer-clear-search {
        width: 27px;
        height: 27px;
        flex-shrink: 0;
        display: grid;
        place-items: center;
        border: 0;
        border-radius: 7px;
        background: #eaf0f8;
        color: #73849b;
        cursor: pointer;
      }

      .customer-clear-search[hidden] {
        display: none;
      }

      .customer-toolbar-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        flex-wrap: wrap;
        gap: 9px;
        margin-top: 16px;
        color: #8997aa;
        font-size: .77rem;
      }

      .customer-toolbar-footer span {
        display: inline-flex;
        align-items: center;
        gap: 7px;
      }

      .customer-toolbar-footer i {
        color: #6d94c7;
      }

      .customer-toolbar-footer strong {
        color: #2879e8;
        font-weight: 750;
      }

      @media (max-width: 700px) {
        .customer-toolbar {
          padding: 17px;
          border-radius: 15px;
        }

        .customer-toolbar-heading {
          align-items: flex-start;
        }

        .customer-toolbar-controls {
          grid-template-columns: 1fr;
        }

        .customer-search-box {
          min-height: 48px;
        }

        .customer-toolbar-footer {
          align-items: flex-start;
          flex-direction: column;
        }
      }

      @media (max-width: 420px) {
        .customer-toolbar-heading {
          flex-direction: column;
        }

        .customer-add-btn {
          width: 100%;
        }
      }
    </style>
  `;

  const input = container.querySelector('#customerSearchInput');
  const filter = container.querySelector('#customerStatusFilter');
  const addButton = container.querySelector('#addCustomerBtn');
  const clearButton = container.querySelector('#clearCustomerSearch');

  // ==========================================================
  // SEARCH WITH DEBOUNCE
  // ==========================================================

  input.addEventListener('input', (event) => {
    const value = event.target.value;

    pendingSearchTerm = value;
    clearButton.hidden = !value;

    clearTimeout(debounceTimer);

    debounceTimer = setTimeout(() => {
      setSearchTerm(value);
      pendingSearchTerm = null;
      debounceTimer = null;
    }, 250);
  });

  // ==========================================================
  // CLEAR SEARCH
  // ==========================================================

  clearButton.addEventListener('click', () => {
    clearTimeout(debounceTimer);

    pendingSearchTerm = null;
    debounceTimer = null;

    input.value = '';
    clearButton.hidden = true;

    setSearchTerm('');
    input.focus();
  });

  // ==========================================================
  // STATUS FILTER
  // ==========================================================

  filter.addEventListener('change', (event) => {
    flushPendingSearch(input);
    setStatusFilter(event.target.value);
  });

  // ==========================================================
  // ADD CUSTOMER
  // ==========================================================

  addButton.addEventListener('click', () => {
    flushPendingSearch(input);
    onAddClick?.();
  });
}
