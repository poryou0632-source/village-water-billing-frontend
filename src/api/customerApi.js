// src/api/customerApi.js
// Direct mapping to the Express REST endpoints for customers.
// No business logic here — that belongs in js/services/customerService.js

import { http } from './config.js';

const RESOURCE = '/customers';

/** GET /customers */
export function fetchCustomers() {
  return http.get(RESOURCE);
}

/** GET /customers/:id */
export function fetchCustomerById(id) {
  return http.get(`${RESOURCE}/${id}`);
}

/** POST /customers */
export function createCustomer(payload) {
  return http.post(RESOURCE, payload);
}

/** PUT /customers/:id */
export function updateCustomer(id, payload) {
  return http.put(`${RESOURCE}/${id}`, payload);
}

/** DELETE /customers/:id */
export function deleteCustomer(id) {
  return http.delete(`${RESOURCE}/${id}`);
}
