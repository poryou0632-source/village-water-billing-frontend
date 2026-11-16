// src/modules/meter/workspace/searchEvents.js

import { setSearchTerm } from "../../../js/services/meterService.js";

export function bindSearchEvents() {
    const input = document.getElementById("meterSearch");
    const customerSelect = document.getElementById("meterCustomerSelect");
    if (!input || !customerSelect) return;

    input.addEventListener("input", () => {
        customerSelect.value = "";
        setSearchTerm(input.value);
    });

    customerSelect.addEventListener("change", () => {
        const readingKey = customerSelect.value;
        if (!readingKey) return;

        input.value = "";
        setSearchTerm("");

        document.dispatchEvent(new CustomEvent("meter:select-customer", {
            detail: { readingKey }
        }));
    });
}