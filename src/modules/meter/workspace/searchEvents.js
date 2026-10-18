import { setSearchTerm } from "../../../js/services/meterService.js";

export function bindSearchEvents() {

    document
        .getElementById("meterSearch")
        ?.addEventListener("input", e => {

            setSearchTerm(e.target.value);

        });

}