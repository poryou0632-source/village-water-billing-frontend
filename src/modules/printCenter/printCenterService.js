
import { fetchBillingWorkspace } from "../../api/billingApi.js";
import { printCenterStore } from "./printCenterStore.js";

// ======================================
// Normalize Response
// ======================================

function unwrapResponse(response) {
    let body = response;

    if (
        response?.data &&
        typeof response.data === "object" &&
        !Array.isArray(response.data)
    ) {
        body = response.data;
    }

    if (body?.success === false) {
        throw new Error(
            body.message || "ไม่สามารถโหลดรายการบิลได้"
        );
    }

    return body;
}

// ======================================
// Normalize Bill
// ======================================

function normalizeBill(raw) {
    if (!raw) return null;

    return {
        BillID: raw.BillID ?? null,
        CustomerID: raw.CustomerID ?? null,
        CustomerCode: raw.CustomerCode ?? "",
        CustomerName: raw.CustomerName ?? "",
        HouseNo: raw.HouseNo ?? "-",

        // ใช้เดือนรอบบิลเป็นหลัก
        // ไม่ใช้ ReadingMonth แทน BillingMonth
        BillingMonth: raw.BillingMonth ?? null,

        UsageUnit: Number(raw.UsageUnit ?? 0),
        Amount: Number(raw.Amount ?? raw.TotalAmount ?? 0),

        IssueDate: raw.IssueDate ?? null,
        DueDate: raw.DueDate ?? null,

        Status: raw.Status ?? raw.BillStatus ?? "Unpaid"
    };
}

// ======================================
// Filter Bills
// ======================================

function applyFilters(bills, searchTerm, statusFilter) {
    const keyword = String(searchTerm ?? "")
        .trim()
        .toLowerCase();

    return bills.filter((bill) => {
        const matchSearch =
            !keyword ||
            String(bill.BillID).toLowerCase().includes(keyword) ||
            String(bill.CustomerCode).toLowerCase().includes(keyword) ||
            String(bill.CustomerName).toLowerCase().includes(keyword) ||
            String(bill.HouseNo).toLowerCase().includes(keyword);

        const matchStatus =
            statusFilter === "all" ||
            bill.Status === statusFilter;

        return matchSearch && matchStatus;
    });
}

// ======================================
// Load Bills
// ======================================

export async function loadPrintCenterBills(month = null) {
    printCenterStore.setState({
        loading: true,
        error: null
    });

    try {
        const response = await fetchBillingWorkspace(month);
        const body = unwrapResponse(response);

        if (!Array.isArray(body.data)) {
            throw new Error("รูปแบบข้อมูลรายการบิลไม่ถูกต้อง");
        }

        const bills = body.data
            .map(normalizeBill)
            .filter(bill => bill?.BillID !== null);

        printCenterStore.setState({
            bills,
            months: Array.isArray(body.months) ? body.months : [],
            monthFilter: body.currentMonth ?? month ?? "",
            filteredBills: bills,
            loading: false,
            lastFetchedAt: new Date().toISOString()
        });

        applyPrintCenterFilters();

        return bills;

    } catch (error) {
        printCenterStore.setState({
            loading: false,
            error: error.message || "โหลดรายการบิลไม่สำเร็จ"
        });

        throw error;
    }
}

// ======================================
// Apply Filters
// ======================================

export function applyPrintCenterFilters() {
    const state = printCenterStore.getState();

    printCenterStore.setState({
        filteredBills: applyFilters(
            state.bills ?? [],
            state.searchTerm,
            state.statusFilter
        )
    });
}

// ======================================
// Search
// ======================================

export function setPrintCenterSearch(term) {
    printCenterStore.setState({
        searchTerm: String(term ?? "")
    });

    applyPrintCenterFilters();
}

// ======================================
// Status Filter
// ======================================

export function setPrintCenterStatus(status) {
    printCenterStore.setState({
        statusFilter: status || "all"
    });

    applyPrintCenterFilters();
}

// ======================================
// Month Filter
// ======================================

export async function setPrintCenterMonth(month) {
    printCenterStore.setState({
        monthFilter: month || ""
    });

    return loadPrintCenterBills(month || null);
}
