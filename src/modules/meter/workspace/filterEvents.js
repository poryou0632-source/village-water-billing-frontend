// src/modules/meter/workspace/filterEvents.js

import {
    setStatusFilter,
    setPendingOnly
} from "../../../js/services/meterService.js";

export function bindFilterEvents() {

    document
        .getElementById("statusFilter")
        ?.addEventListener("change", e => {

            setStatusFilter(e.target.value);

        });

    document
        .getElementById("pendingOnly")
        ?.addEventListener("change", e => {

            setPendingOnly(e.target.checked);

        });

}