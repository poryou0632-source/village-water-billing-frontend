// src/js/services/customerService.js
// Sits between the API layer and the state/UI layers.
// Normalizes server records, applies filtering, and centralizes error handling.

import {
  fetchCustomers,
  fetchCustomerById,
  createCustomer as apiCreateCustomer,
  updateCustomer as apiUpdateCustomer,
  deleteCustomer as apiDeleteCustomer
} from '../../api/customerApi.js';
import { customerStore } from '../state/store.js';
import { validateCustomer } from '../../utils/validator.js';

/**
 * Defensively normalize a customer record coming from the API.
 * Accepts either PascalCase (CustomerID) or snake_case (customer_id)
 * so the frontend keeps working regardless of the exact DB column casing.
 */
function normalizeCustomer(raw) {
  if (!raw) return null;
  return {
    CustomerID: raw.CustomerID ?? raw.customer_id ?? raw.id ?? null,
    CustomerCode: raw.CustomerCode ?? raw.customer_code ?? '',
    CustomerName: raw.CustomerName ?? raw.customer_name ?? '',
    HouseNo: raw.HouseNo ?? raw.house_no ?? '',
    MeterNo: raw.MeterNo ?? raw.meter_no ?? '',
    Phone: raw.Phone ?? raw.phone ?? '',
    Status: raw.Status ?? raw.status ?? 'Active',
    CreatedAt: raw.CreatedAt ?? raw.created_at ?? null,
    UpdatedAt: raw.UpdatedAt ?? raw.updated_at ?? null
  };
}

// ช่องที่ไม่บังคับ หากไม่มีข้อมูลให้ส่ง NULL
function normalizeOptional(value) {
  if (
    value === undefined ||
    value === null ||
    String(value).trim() === ''
  ) {
    return null;
  }

  return String(value).trim();
}

function applyFilters(customers, searchTerm, statusFilter) {
  const term = searchTerm.trim().toLowerCase();
  return customers.filter((c) => {
    const matchesStatus =
      statusFilter === 'all' || String(c.Status).toLowerCase() === statusFilter.toLowerCase();
    if (!matchesStatus) return false;
    if (!term) return true;
    return (
      c.CustomerCode.toLowerCase().includes(term) ||
      c.CustomerName.toLowerCase().includes(term) ||
      c.HouseNo.toLowerCase().includes(term) ||
      c.MeterNo.toLowerCase().includes(term) ||
      c.Phone.toLowerCase().includes(term)
    );
  });
}

function recomputeFiltered() {
  const { customers, searchTerm, statusFilter } = customerStore.getState();
  customerStore.setState({
    filteredCustomers: applyFilters(customers, searchTerm, statusFilter)
  });
}

/** Load all customers from the API into the store. */
export async function loadCustomers() {
  customerStore.setState({ loading: true, error: null });
  try {
    const data = await fetchCustomers();
    const list = Array.isArray(data) ? data : data?.data || [];
    const customers = list.map(normalizeCustomer);
    customerStore.setState({
      customers,
      loading: false,
      lastFetchedAt: new Date().toISOString()
    });
    recomputeFiltered();
    return customers;
  } catch (err) {
    customerStore.setState({ loading: false, error: err.message });
    throw err;
  }
}

/** Fetch a single customer fresh from the API (used by the View modal). */
export async function getCustomer(id) {
  const raw = await fetchCustomerById(id);
  return normalizeCustomer(raw?.data || raw);
}
/** Create a new customer. */
export async function addCustomer(payload) {
  const normalizedPayload = {
    ...payload,
    CustomerCode: String(payload.CustomerCode ?? '').trim(),
    CustomerName: String(payload.CustomerName ?? '').trim(),
    HouseNo: normalizeOptional(payload.HouseNo),
    MeterNo: normalizeOptional(payload.MeterNo),
    Phone: normalizeOptional(payload.Phone),
    Status: String(payload.Status ?? '').trim()
  };

  const { valid, errors } = validateCustomer(normalizedPayload);

  if (!valid) {
    const error = new Error('Please fix the highlighted fields.');
    error.fieldErrors = errors;
    throw error;
  }

  const created = await apiCreateCustomer(normalizedPayload);

  await loadCustomers();

  return normalizeCustomer(created?.data || created);
}

/** Update an existing customer. */
export async function editCustomer(id, payload) {
  const { valid, errors } = validateCustomer(payload);
  if (!valid) {
    const error = new Error('Please fix the highlighted fields.');
    error.fieldErrors = errors;
    throw error;
  }
  const updated = await apiUpdateCustomer(id, payload);
  await loadCustomers();
  return normalizeCustomer(updated?.data || updated);
}

/** Delete a customer by id. */
export async function removeCustomer(id) {
  await apiDeleteCustomer(id);
  await loadCustomers();
}

/** Update the search term filter and recompute the visible list. */
export function setSearchTerm(term) {
  customerStore.setState({ searchTerm: term });
  recomputeFiltered();
}

/** Update the status filter and recompute the visible list. */
export function setStatusFilter(status) {
  customerStore.setState({ statusFilter: status });
  recomputeFiltered();
}
