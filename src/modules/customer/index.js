// src/modules/customer/index.js
// Customer Management module entry point. Wires the toolbar, table, and
// modals together, subscribing to customerStore so the UI stays in sync.

import { customerStore } from '../../js/state/store.js';
import { loadCustomers } from '../../js/services/customerService.js';
import { toast } from '../../js/ui/toast.js';
import { renderCustomerToolbar } from './customerSearch.js';
import { renderCustomerTable, resetCustomerTablePage } from './customerTable.js';
import { openAddCustomerModal } from './customerAdd.js';
import { openEditCustomerModal } from './customerEdit.js';
import { openDeleteCustomerDialog } from './customerDelete.js';
import { openViewCustomerModal } from './customerView.js';

let unsubscribe = null;

/**
 * Mount the Customer Management module into `root`.
 * Returns a cleanup function to be called when navigating away.
 */
export function mountCustomerModule(root) {
  root.innerHTML = `
    <div class="module-header">
      <div>
        <h2>Customer Management</h2>
        <p>View, add, edit, and remove registered water customers.</p>
      </div>
    </div>
    <div id="customerToolbar"></div>
    <div id="customerTableWrap"></div>
  `;

  const toolbarEl = root.querySelector('#customerToolbar');
  const tableEl = root.querySelector('#customerTableWrap');

  const handlers = {
    onView: (customer) => openViewCustomerModal(customer),
    onEdit: (customer) => openEditCustomerModal(customer, refresh),
    onDelete: (customer) => openDeleteCustomerDialog(customer, refresh)
  };

  function renderToolbar() {

    renderCustomerToolbar(

        toolbarEl,

        () => openAddCustomerModal(refresh)

    );

}

function renderTable() {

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
    resetCustomerTablePage();
    try {
      await loadCustomers();
    } catch (err) {
      toast.error(err.message || 'Failed to load customers from the server.');
    }
  }

  unsubscribe = customerStore.subscribe(

    (state, previousState) => {

        // โหลดข้อมูลใหม่
       if (

    state.customers !== previousState.customers ||

    state.loading !== previousState.loading ||

    state.error !== previousState.error

) {

    renderToolbar();

    renderTable();

    return;

}

        // Search / Filter
        if (

            state.filteredCustomers !== previousState.filteredCustomers

        ) {

            renderTable();

        }

    }

);
  
  renderToolbar();

  renderTable();

  refresh();

  return () => {
    unsubscribe?.();
    unsubscribe = null;
  };
}
