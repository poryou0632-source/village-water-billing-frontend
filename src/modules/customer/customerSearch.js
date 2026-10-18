// src/modules/customer/customerSearch.js
// Renders the search input + status filter + "Add Customer" trigger.

import { setSearchTerm, setStatusFilter } from '../../js/services/customerService.js';
import { customerStore } from '../../js/state/store.js';

let debounceTimer = null;

/**
 * Render the toolbar into `container` and wire up events.
 * @param {HTMLElement} container
 * @param {Function} onAddClick - called when "Add Customer" is clicked
 */
export function renderCustomerToolbar(container, onAddClick) {
  const { searchTerm, statusFilter } = customerStore.getState();

  container.innerHTML = `
    <div class="toolbar">
      <div class="search-box">
        <span class="icon" aria-hidden="true">🔍</span>
        <input
          type="text"
          id="customerSearchInput"
          placeholder="Search by name, code, house no, meter no, or phone…"
          value="${searchTerm}"
          aria-label="Search customers"
        />
      </div>
      <select id="customerStatusFilter" class="select-filter" aria-label="Filter by status">
        <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All Status</option>
        <option value="active" ${statusFilter === 'active' ? 'selected' : ''}>Active</option>
        <option value="inactive" ${statusFilter === 'inactive' ? 'selected' : ''}>Inactive</option>
        <option value="suspended" ${statusFilter === 'suspended' ? 'selected' : ''}>Suspended</option>
      </select>
      <div class="toolbar-spacer"></div>
      <button class="btn btn-primary" id="addCustomerBtn">+ Add Customer</button>
    </div>
  `;

  const input = container.querySelector('#customerSearchInput');
  input.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    const value = e.target.value;
    debounceTimer = setTimeout(() => setSearchTerm(value), 250);
  });

  container.querySelector('#customerStatusFilter').addEventListener('change', (e) => {
    setStatusFilter(e.target.value);
  });

  container.querySelector('#addCustomerBtn').addEventListener('click', () => onAddClick());
}
