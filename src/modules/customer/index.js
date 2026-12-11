
// src/modules/customer/index.js
// Customer Management module entry point.

import { customerStore } from '../../js/state/store.js';
import { loadCustomers } from '../../js/services/customerService.js';
import { toast } from '../../js/ui/toast.js';

import { renderCustomerToolbar } from './customerSearch.js';

import {
  renderCustomerTable,
  resetCustomerTablePage
} from './customerTable.js';

import { openAddCustomerModal } from './customerAdd.js';
import { openEditCustomerModal } from './customerEdit.js';
import { openDeleteCustomerDialog } from './customerDelete.js';
import { openViewCustomerModal } from './customerView.js';

let unsubscribe = null;

export function mountCustomerModule(root) {
  if (!root) {
    console.error('Customer module: root element was not found.');
    return () => {};
  }

  // Remove previous subscription before mounting again.
  unsubscribe?.();
  unsubscribe = null;

  root.innerHTML = `
    <div id="customerToolbar"></div>
    <div id="customerTableWrap"></div>
  `;

  const toolbarEl = root.querySelector('#customerToolbar');
  const tableEl = root.querySelector('#customerTableWrap');

  if (!toolbarEl || !tableEl) {
    console.error('Customer module: required elements were not found.');
    return () => {};
  }

  let isMounted = true;

  const handlers = {
    onView: (customer) => {
      openViewCustomerModal(customer);
    },

    onEdit: (customer) => {
      openEditCustomerModal(customer, refresh);
    },

    onDelete: (customer) => {
      openDeleteCustomerDialog(customer, refresh);
    }
  };

  function renderToolbar() {
    if (!isMounted) return;

    renderCustomerToolbar(
      toolbarEl,
      () => openAddCustomerModal(refresh)
    );
  }

  function renderTable() {
    if (!isMounted) return;

    const state = customerStore.getState();

    renderCustomerTable(
      tableEl,
      {
        customers: state.filteredCustomers,
        loading: state.loading,
        error: state.error
      },
      handlers
    );
  }

  async function refresh() {
    if (!isMounted) return;

    resetCustomerTablePage();

    try {
      await loadCustomers();
    } catch (err) {
      if (!isMounted) return;

      toast.error(
        err?.message || 'ไม่สามารถโหลดข้อมูลลูกบ้านจากเซิร์ฟเวอร์ได้'
      );
    }
  }

  unsubscribe = customerStore.subscribe(
    (state, previousState) => {
      if (!isMounted) return;

      const customerDataChanged =
        state.customers !== previousState.customers ||
        state.loading !== previousState.loading ||
        state.error !== previousState.error;

      const filteredDataChanged =
        state.filteredCustomers !== previousState.filteredCustomers;

      if (customerDataChanged) {
        renderToolbar();
        renderTable();
        return;
      }

      if (filteredDataChanged) {
        // Reset pagination when search or status filter changes.
        resetCustomerTablePage();
        renderTable();
      }
    }
  );

  // Initial rendering.
  renderToolbar();
  renderTable();

  // Load customer data from backend.
  refresh();

  // Cleanup function.
  return () => {
    isMounted = false;

    unsubscribe?.();
    unsubscribe = null;
  };
}
