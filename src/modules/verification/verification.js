
import {
    fetchGroundTruthImages,
    saveGroundTruth,
    fetchOcrEvaluation,
    fetchVerificationImage
} from "../../api/verificationApi.js";

import "./verification.css";

// ========================================
// STATE
// ========================================

let containerRef = null;

let imageObjectUrls = new Set();

let groundTruthRecords = [];

let selectedMonth = "";
let selectedCustomer = "";

let currentImageIndex = 0;

let isLoadingGroundTruth = false;
let isLoadingEvaluation = false;

const groundTruthDrafts = new Map();

const MONTH_NAMES = [
    "01_January",
    "02_February",
    "03_March",
    "04_April",
    "05_May",
    "06_June",
    "07_July",
    "08_August",
    "09_September",
    "10_October",
    "11_November",
    "12_December"
];

const MONTH_LABELS = {
    "01_January": "มกราคม",
    "02_February": "กุมภาพันธ์",
    "03_March": "มีนาคม",
    "04_April": "เมษายน",
    "05_May": "พฤษภาคม",
    "06_June": "มิถุนายน",
    "07_July": "กรกฎาคม",
    "08_August": "สิงหาคม",
    "09_September": "กันยายน",
    "10_October": "ตุลาคม",
    "11_November": "พฤศจิกายน",
    "12_December": "ธันวาคม"
};


// ========================================
// HELPERS
// ========================================

function escapeHTML(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]
    );
}


function unwrapResponse(response) {
    if (response?.data !== undefined) {
        return response.data;
    }

    return response;
}


function formatNumber(value, digits = 3) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return "-";
    }

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return "-";
    }

    return number.toLocaleString("th-TH", {
        maximumFractionDigits: digits
    });
}


function formatDate(value) {
    if (!value) return "-";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "-";
    }

    return date.toLocaleString("th-TH");
}


// ========================================
// MONTH HELPERS
//
// ใช้ข้อมูลจาก Google Drive:
// Year = 2026
// Month = 11_November
//
// ไม่ใช้ CreatedAt
// ========================================

function getMonthKey(item) {
    const year = String(item?.Year || "").trim();
    const month = String(item?.Month || "").trim();

    if (
        !/^\d{4}$/.test(year) ||
        !MONTH_NAMES.includes(month)
    ) {
        return "";
    }

    return `${year}/${month}`;
}


function parseMonthKey(monthKey) {
    const parts = String(monthKey || "").split("/");

    if (parts.length !== 2) {
        return null;
    }

    const [year, month] = parts;

    if (
        !/^\d{4}$/.test(year) ||
        !MONTH_NAMES.includes(month)
    ) {
        return null;
    }

    return {
        year,
        month
    };
}


function formatMonthLabel(monthKey) {
    const parsed = parseMonthKey(monthKey);

    if (!parsed) return monthKey;

    const monthLabel =
        MONTH_LABELS[parsed.month] || parsed.month;

    const buddhistYear =
        Number(parsed.year) + 543;

    return `${monthLabel} ${buddhistYear}`;
}


function compareMonthKeys(a, b) {
    const first = parseMonthKey(a);
    const second = parseMonthKey(b);

    if (!first || !second) {
        return String(a).localeCompare(String(b));
    }

    const yearCompare =
        Number(first.year) - Number(second.year);

    if (yearCompare !== 0) {
        return yearCompare;
    }

    return MONTH_NAMES.indexOf(first.month) -
        MONTH_NAMES.indexOf(second.month);
}


function showMessage(message, type = "success") {
    const element = containerRef?.querySelector(
        "#verificationMessage"
    );

    if (!element) return;

    element.textContent = message;

    element.className = type === "error"
        ? "verification-message error"
        : "verification-message success";
}


function releaseImageUrls() {
    imageObjectUrls.forEach(url => {
        URL.revokeObjectURL(url);
    });

    imageObjectUrls.clear();
}


function getGroundTruthData(response) {
    const result = unwrapResponse(response);

    if (Array.isArray(result?.data)) {
        return result.data;
    }

    if (Array.isArray(result?.data?.data)) {
        return result.data.data;
    }

    if (Array.isArray(result?.rows)) {
        return result.rows;
    }

    if (Array.isArray(result)) {
        return result;
    }

    console.error(
        "Unexpected Ground Truth API response:",
        response
    );

    return [];
}


function getEvaluationData(response) {
    const result = unwrapResponse(response);

    return {
        metrics: result?.metrics || {},
        data: Array.isArray(result?.data)
            ? result.data
            : []
    };
}


// ========================================
// DATA GROUPING
// ========================================

// เดือนที่มีอยู่จริงจาก Google Drive
function getAvailableMonths() {
    const months = [
        ...new Set(
            groundTruthRecords
                .map(item => getMonthKey(item))
                .filter(Boolean)
        )
    ];

    return months.sort((a, b) => compareMonthKeys(b, a));
}


// ภาพทั้งหมดในเดือนที่เลือก
function getMonthRecords() {
    return groundTruthRecords.filter(
        item => getMonthKey(item) === selectedMonth
    );
}


// รวมภาพตามลูกบ้าน
function getCustomers() {
    const map = new Map();

    getMonthRecords().forEach(item => {
        const key = String(
            item.CustomerID ??
            item.CustomerCode ??
            item.CustomerFolder ??
            item.ReadingID
        );

        if (!map.has(key)) {
            map.set(key, {
                key,
                CustomerID: item.CustomerID,
                CustomerCode: item.CustomerCode,
                CustomerName: item.CustomerName,
                HouseNo: item.HouseNo,
                CustomerFolder: item.CustomerFolder,
                attempts: []
            });
        }

        map.get(key).attempts.push(item);
    });

    return Array.from(map.values()).sort((a, b) => {
        return String(a.CustomerCode || a.CustomerFolder || "")
            .localeCompare(
                String(b.CustomerCode || b.CustomerFolder || ""),
                "th",
                { numeric: true }
            );
    });
}


function getSelectedCustomer() {
    return getCustomers().find(
        customer => customer.key === selectedCustomer
    ) || null;
}


// เรียงภาพตาม ReadingID และ AttemptNo
// ไม่ใช้ CreatedAt
function getSelectedAttempts() {
    const customer = getSelectedCustomer();

    if (!customer) return [];

    return [...customer.attempts].sort((a, b) => {
        const readingCompare =
            Number(a.ReadingID || 0) -
            Number(b.ReadingID || 0);

        if (readingCompare !== 0) {
            return readingCompare;
        }

        const attemptCompare =
            Number(a.AttemptNo || 0) -
            Number(b.AttemptNo || 0);

        if (attemptCompare !== 0) {
            return attemptCompare;
        }

        return Number(a.AttemptID || 0) -
            Number(b.AttemptID || 0);
    });
}


function getSelectedAttempt() {
    const attempts = getSelectedAttempts();

    return attempts[currentImageIndex] || null;
}


function isGroundTruthSaved(item) {
    return item?.GroundTruthValue !== null &&
        item?.GroundTruthValue !== undefined;
}


// ========================================
// MAIN LAYOUT
// ========================================

function renderLayout() {
    containerRef.innerHTML = `
        <div class="verification-page">

            <div class="verification-header">

                <div>
                    <h2>ประเมินความแม่นยำของระบบ OCR</h2>

                    <p>
                        ตรวจสอบภาพมิเตอร์และบันทึกค่ามิเตอร์จริง
                        (Ground Truth) เพื่อใช้เปรียบเทียบกับ OCR
                    </p>
                </div>

                <button
                    type="button"
                    id="verificationRefresh"
                >
                    รีเฟรชข้อมูล
                </button>

            </div>


            <div class="verification-tabs">

                <button
                    type="button"
                    class="verification-tab active"
                    data-tab="ground-truth"
                >
                    บันทึก Ground Truth
                </button>

                <button
                    type="button"
                    class="verification-tab"
                    data-tab="evaluation"
                >
                    ผลประเมิน OCR
                </button>

            </div>


            <div
                id="verificationMessage"
                role="status"
                aria-live="polite"
            ></div>


            <section id="verificationGroundTruthSection">

                <div id="verificationGroundTruthContent">
                    <div class="verification-empty">
                        กำลังโหลดภาพมิเตอร์...
                    </div>
                </div>

            </section>


            <section
                id="verificationEvaluationSection"
                hidden
            >

                <div id="verificationEvaluationContent">
                    <div class="verification-empty">
                        กำลังโหลดผลประเมิน...
                    </div>
                </div>

            </section>

        </div>
    `;

    bindLayoutEvents();
}


// ========================================
// EVENTS
// ========================================

function bindLayoutEvents() {
    containerRef
        .querySelectorAll(".verification-tab")
        .forEach(button => {

            button.addEventListener("click", async () => {
                const tab = button.dataset.tab;

                containerRef
                    .querySelectorAll(".verification-tab")
                    .forEach(item => {
                        item.classList.toggle(
                            "active",
                            item === button
                        );
                    });

                containerRef.querySelector(
                    "#verificationGroundTruthSection"
                ).hidden = tab !== "ground-truth";

                containerRef.querySelector(
                    "#verificationEvaluationSection"
                ).hidden = tab !== "evaluation";

                if (tab === "evaluation") {
                    await loadEvaluation();
                }
            });
        });


    containerRef
        .querySelector("#verificationRefresh")
        ?.addEventListener("click", async () => {

            const evaluationVisible =
                !containerRef.querySelector(
                    "#verificationEvaluationSection"
                ).hidden;

            if (evaluationVisible) {
                await loadEvaluation();
            } else {
                await loadGroundTruth();
            }
        });
}


// ========================================
// LOAD GROUND TRUTH
// ========================================

async function loadGroundTruth() {
    if (isLoadingGroundTruth) return;

    isLoadingGroundTruth = true;

    const content = containerRef?.querySelector(
        "#verificationGroundTruthContent"
    );

    if (!content) {
        isLoadingGroundTruth = false;
        return;
    }

    content.innerHTML = `
        <div class="verification-empty">
            กำลังโหลดภาพมิเตอร์จาก Google Drive...
        </div>
    `;

    try {
        const response = await fetchGroundTruthImages();

        const result = unwrapResponse(response);

        groundTruthRecords = getGroundTruthData(response);

        if (!groundTruthRecords.length) {
            selectedMonth = "";
            selectedCustomer = "";
            currentImageIndex = 0;

            content.innerHTML = `
                <div class="verification-empty">
                    <h3>ยังไม่มีภาพมิเตอร์สำหรับประเมิน</h3>
                    <p>
                        ไม่พบภาพที่จับคู่กับ GoogleDriveFileID
                        ในฐานข้อมูล
                    </p>
                </div>
            `;

            return;
        }

        // ตรวจสอบว่าข้อมูลเดือนมาจากโฟลเดอร์ Google Drive
        const validRecords = groundTruthRecords.filter(
            item => getMonthKey(item)
        );

        groundTruthRecords = validRecords;

        if (!groundTruthRecords.length) {
            content.innerHTML = `
                <div class="verification-empty">
                    <h3>ไม่พบข้อมูลปีและเดือนจาก Google Drive</h3>
                    <p>
                        กรุณาตรวจสอบ Year และ Month
                        ที่ Backend ส่งกลับมา
                    </p>
                </div>
            `;

            return;
        }

        const months = getAvailableMonths();

        if (!months.includes(selectedMonth)) {
            selectedMonth = months[0] || "";
            selectedCustomer = "";
            currentImageIndex = 0;
        }

        const customers = getCustomers();

        if (
            !customers.some(
                customer => customer.key === selectedCustomer
            )
        ) {
            selectedCustomer = customers[0]?.key || "";
            currentImageIndex = 0;
        }

        renderGroundTruth();

        if (result?.unmatchedCount > 0) {
            showMessage(
                `พบภาพใน Google Drive ${result.unmatchedCount} ภาพที่ยังจับคู่กับข้อมูลในฐานข้อมูลไม่ได้`,
                "error"
            );
        }

    } catch (error) {
        console.error(
            "Load Ground Truth error:",
            error
        );

        content.innerHTML = `
            <div class="verification-error">
                ไม่สามารถโหลดภาพมิเตอร์ได้:
                ${escapeHTML(error.message)}
            </div>
        `;

    } finally {
        isLoadingGroundTruth = false;
    }
}


// ========================================
// RENDER MONTH AND CUSTOMER SELECTORS
// ========================================

function renderGroundTruth() {
    const content = containerRef?.querySelector(
        "#verificationGroundTruthContent"
    );

    if (!content) return;

    releaseImageUrls();

    const months = getAvailableMonths();
    const customers = getCustomers();
    const monthRecords = getMonthRecords();

    const savedCount = monthRecords.filter(
        isGroundTruthSaved
    ).length;

    const pendingCount = monthRecords.length - savedCount;

    content.innerHTML = `

        <div class="verification-summary">

            <div>
                ภาพทั้งหมดในเดือนนี้:
                ${monthRecords.length.toLocaleString("th-TH")} ภาพ
            </div>

            <div>
                ตรวจแล้ว ${savedCount.toLocaleString("th-TH")} ภาพ
                · คงเหลือ ${pendingCount.toLocaleString("th-TH")} ภาพ
            </div>

        </div>


        <div class="ground-truth-filters">

            <label>
                <span>เลือกเดือนจาก Google Drive</span>

                <select id="groundTruthMonth">

                    ${months.map(month => `
                        <option
                            value="${escapeHTML(month)}"
                            ${month === selectedMonth ? "selected" : ""}
                        >
                            ${escapeHTML(formatMonthLabel(month))}
                        </option>
                    `).join("")}

                </select>
            </label>


            <label>
                <span>เลือกลูกบ้าน (เรียงตามรหัสลูกบ้าน)</span>

                <select id="groundTruthCustomer">

                    ${customers.map(customer => `
                        <option
                            value="${escapeHTML(customer.key)}"
                            ${customer.key === selectedCustomer ? "selected" : ""}
                        >
                            ${escapeHTML(customer.CustomerCode || customer.CustomerFolder || "-")}
                            -
                            ${escapeHTML(customer.CustomerName || "-")}
                            ${customer.HouseNo
                                ? `(${escapeHTML(customer.HouseNo)})`
                                : ""
                            }
                        </option>
                    `).join("")}

                </select>
            </label>

        </div>


        <div id="groundTruthCustomerContent"></div>

    `;

    bindFilterEvents();

    renderCustomerGallery();
}


// ========================================
// FILTER EVENTS
// ========================================

function bindFilterEvents() {
    const monthSelect = containerRef.querySelector(
        "#groundTruthMonth"
    );

    monthSelect?.addEventListener("change", () => {
        selectedMonth = monthSelect.value;

        const customers = getCustomers();

        selectedCustomer = customers[0]?.key || "";

        currentImageIndex = 0;

        renderGroundTruth();
    });


    const customerSelect = containerRef.querySelector(
        "#groundTruthCustomer"
    );

    customerSelect?.addEventListener("change", () => {
        saveCurrentDraft();

        selectedCustomer = customerSelect.value;

        currentImageIndex = 0;

        releaseImageUrls();

        renderCustomerGallery();
    });
}


// ========================================
// RENDER CUSTOMER GALLERY
// ========================================

function renderCustomerGallery() {
    const target = containerRef.querySelector(
        "#groundTruthCustomerContent"
    );

    if (!target) return;

    const customer = getSelectedCustomer();

    const attempts = getSelectedAttempts();

    if (!customer || attempts.length === 0) {
        target.innerHTML = `
            <div class="verification-empty">
                ไม่พบภาพของลูกบ้านในเดือนนี้
            </div>
        `;

        return;
    }

    if (currentImageIndex >= attempts.length) {
        currentImageIndex = attempts.length - 1;
    }

    const savedCount = attempts.filter(
        isGroundTruthSaved
    ).length;

    target.innerHTML = `

        <article class="verification-card ground-truth-customer-card">

            <div class="verification-card-header">

                <div>
                    <h3>
                        ${escapeHTML(customer.CustomerCode || customer.CustomerFolder || "-")}
                        ·
                        ${escapeHTML(customer.CustomerName || "-")}
                    </h3>

                    <p>
                        <strong>บ้านเลขที่:</strong>
                        ${escapeHTML(customer.HouseNo || "-")}
                    </p>

                    <p>
                        <strong>จำนวนภาพ:</strong>
                        ${attempts.length} ภาพ
                    </p>
                </div>

                <span class="verification-badge">
                    ตรวจแล้ว ${savedCount}/${attempts.length}
                </span>

            </div>


            <div id="groundTruthCarousel"></div>

        </article>

    `;

    renderCurrentImage();
}


// ========================================
// RENDER CURRENT IMAGE
// ========================================

function renderCurrentImage() {
    const target = containerRef.querySelector(
        "#groundTruthCarousel"
    );

    if (!target) return;

    const attempts = getSelectedAttempts();
    const item = getSelectedAttempt();

    if (!item) return;

    const attemptId = String(item.AttemptID);

    const saved = isGroundTruthSaved(item);

    const draft = groundTruthDrafts.get(attemptId);

    const inputValue = draft?.value !== undefined
        ? draft.value
        : saved
            ? item.GroundTruthValue
            : "";

    const noteValue = draft?.note !== undefined
        ? draft.note
        : item.GroundTruthNote || "";

    target.innerHTML = `

        <div class="ground-truth-image-header">

            <div>
                <strong>
                    Reading ID: ${escapeHTML(item.ReadingID)}
                </strong>

                <p>
                    Attempt ID: ${escapeHTML(item.AttemptID)}
                </p>

                <p>
                    เดือนที่จัดเก็บ:
                    ${escapeHTML(formatMonthLabel(getMonthKey(item)))}
                </p>

                <p>
                    ภาพที่:
                    ${currentImageIndex + 1} / ${attempts.length}
                </p>
            </div>

            <span class="ground-truth-status ${
                saved ? "saved" : "pending"
            }">
                ${saved ? "ตรวจแล้ว" : "รอตรวจสอบ"}
            </span>

        </div>


        <div class="ground-truth-carousel">

            <div
                class="ground-truth-swipe-area"
                id="groundTruthSwipeArea"
            >

                <div
                    class="verification-image-area"
                    id="groundTruthImageArea"
                >
                    <div class="verification-empty">
                        กำลังโหลดภาพมิเตอร์...
                    </div>
                </div>

            </div>


            <div class="ground-truth-carousel-controls">

                <button
                    type="button"
                    id="groundTruthPrevious"
                    ${currentImageIndex === 0 ? "disabled" : ""}
                    aria-label="ภาพก่อนหน้า"
                >
                    &#8592;
                </button>

                <div class="ground-truth-image-counter">
                    <strong>
                        ภาพ ${currentImageIndex + 1}
                        / ${attempts.length}
                    </strong>

                    <div class="ground-truth-progress">
                        <div
                            style="width:${
                                ((currentImageIndex + 1) / attempts.length) * 100
                            }%"
                        ></div>
                    </div>
                </div>

                <button
                    type="button"
                    id="groundTruthNext"
                    ${currentImageIndex >= attempts.length - 1 ? "disabled" : ""}
                    aria-label="ภาพถัดไป"
                >
                    &#8594;
                </button>

            </div>


            <p class="ground-truth-swipe-hint">
                ปัดไปทางซ้ายเพื่อดูภาพถัดไป
                หรือปัดไปทางขวาเพื่อย้อนกลับ
            </p>

        </div>


        <div class="ground-truth-form-section">

            <form
                id="groundTruthForm"
                class="verification-form"
            >

                <label>
                    ค่ามิเตอร์จริง (Ground Truth)

                    <input
                        type="number"
                        name="groundTruthValue"
                        min="0"
                        step="0.001"
                        value="${escapeHTML(inputValue)}"
                        placeholder="กรอกตัวเลขที่อ่านได้จากภาพ"
                        required
                    />
                </label>


                <label>
                    หมายเหตุ (ถ้ามี)

                    <textarea
                        name="groundTruthNote"
                        rows="2"
                        maxlength="500"
                        placeholder="เช่น ภาพไม่ชัด หรือตัวเลขบางหลักอ่านยาก"
                    >${escapeHTML(noteValue)}</textarea>
                </label>


                <div class="ground-truth-save-info">
                    ${
                        saved
                            ? `บันทึกล่าสุด: ${escapeHTML(formatDate(item.GroundTruthAt))}`
                            : "ภาพนี้ยังไม่ได้บันทึก Ground Truth"
                    }
                </div>


                <button
                    type="submit"
                    class="verification-submit"
                    id="groundTruthSaveButton"
                >
                    ${saved ? "บันทึกแก้ไข Ground Truth" : "บันทึก Ground Truth"}
                </button>

            </form>

        </div>

    `;

    bindCarouselEvents(item);

    loadCurrentImage(item);
}


// ========================================
// IMAGE LOADER
// ========================================

async function loadCurrentImage(item) {
    const area = containerRef?.querySelector(
        "#groundTruthImageArea"
    );

    if (!area) return;

    const attemptId = item.AttemptID;

    try {
        const imageUrl = await fetchVerificationImage(
            attemptId
        );

        // ป้องกันภาพเก่าทับภาพใหม่หลังจากเปลี่ยนหน้า
        if (
            !area.isConnected ||
            !containerRef?.querySelector("#groundTruthImageArea")
                ?.isSameNode(area)
        ) {
            URL.revokeObjectURL(imageUrl);
            return;
        }

        imageObjectUrls.add(imageUrl);

        const image = document.createElement("img");

        image.src = imageUrl;

        image.alt = `ภาพมิเตอร์ Attempt ${attemptId}`;

        image.className = "verification-meter-image";

        image.draggable = false;

        area.replaceChildren(image);

    } catch (error) {
        console.error(
            "Load meter image error:",
            error
        );

        if (!area.isConnected) return;

        area.innerHTML = `
            <div class="verification-error">
                ไม่สามารถโหลดภาพมิเตอร์ได้:
                ${escapeHTML(error.message)}
            </div>
        `;
    }
}


// ========================================
// CAROUSEL NAVIGATION
// ========================================

function goToImage(index) {
    const attempts = getSelectedAttempts();

    if (
        index < 0 ||
        index >= attempts.length ||
        index === currentImageIndex
    ) {
        return;
    }

    saveCurrentDraft();

    currentImageIndex = index;

    releaseImageUrls();

    renderCurrentImage();
}


function saveCurrentDraft() {
    const form = containerRef?.querySelector(
        "#groundTruthForm"
    );

    const item = getSelectedAttempt();

    if (!form || !item) return;

    groundTruthDrafts.set(
        String(item.AttemptID),
        {
            value: form.elements.groundTruthValue.value,
            note: form.elements.groundTruthNote.value
        }
    );
}


function bindCarouselEvents(item) {
    containerRef
        .querySelector("#groundTruthPrevious")
        ?.addEventListener("click", () => {
            goToImage(currentImageIndex - 1);
        });

    containerRef
        .querySelector("#groundTruthNext")
        ?.addEventListener("click", () => {
            goToImage(currentImageIndex + 1);
        });


    const swipeArea = containerRef.querySelector(
        "#groundTruthSwipeArea"
    );

    let startX = 0;
    let startY = 0;
    let pointerActive = false;

    swipeArea?.addEventListener("pointerdown", event => {
        if (event.pointerType === "mouse" && event.button !== 0) {
            return;
        }

        startX = event.clientX;
        startY = event.clientY;
        pointerActive = true;
    });

    swipeArea?.addEventListener("pointerup", event => {
        if (!pointerActive) return;

        pointerActive = false;

        const deltaX = event.clientX - startX;
        const deltaY = event.clientY - startY;

        if (Math.abs(deltaX) < 50) return;

        if (Math.abs(deltaX) < Math.abs(deltaY)) return;

        if (deltaX < 0) {
            goToImage(currentImageIndex + 1);
        } else {
            goToImage(currentImageIndex - 1);
        }
    });

    swipeArea?.addEventListener("pointercancel", () => {
        pointerActive = false;
    });


    const form = containerRef.querySelector(
        "#groundTruthForm"
    );

    form?.elements.groundTruthValue?.addEventListener(
        "input",
        saveCurrentDraft
    );

    form?.elements.groundTruthNote?.addEventListener(
        "input",
        saveCurrentDraft
    );

    form?.addEventListener("submit", saveCurrentGroundTruth);
}


// ========================================
// SAVE GROUND TRUTH
// ========================================

async function saveCurrentGroundTruth(event) {
    event.preventDefault();

    const form = event.currentTarget;

    const item = getSelectedAttempt();

    if (!item) return;

    const attemptId = String(item.AttemptID);

    const value = form.elements.groundTruthValue.value.trim();

    const note = form.elements.groundTruthNote.value;

    if (
        value === "" ||
        !Number.isFinite(Number(value)) ||
        Number(value) < 0
    ) {
        showMessage(
            "กรุณากรอกค่ามิเตอร์จริงให้ถูกต้อง",
            "error"
        );

        return;
    }

    const confirmed = window.confirm(
        "ยืนยันการบันทึก Ground Truth หรือไม่?\n\n" +
        "ระบบจะบันทึกเฉพาะค่ามิเตอร์จริงของภาพนี้ " +
        "โดยไม่แก้ไข VerifiedValue หรือสถานะการตรวจสอบเดิม"
    );

    if (!confirmed) return;

    const button = form.querySelector(
        "#groundTruthSaveButton"
    );

    button.disabled = true;
    button.textContent = "กำลังบันทึก...";

    try {
        await saveGroundTruth(
            attemptId,
            value,
            note
        );

        const record = groundTruthRecords.find(
            row => String(row.AttemptID) === attemptId
        );

        if (record) {
            record.GroundTruthValue = Number(value);
            record.GroundTruthNote = note.trim() || null;
            record.GroundTruthAt = new Date().toISOString();
            record.GroundTruthStatus = "Reviewed";
        }

        groundTruthDrafts.delete(attemptId);

        showMessage(
            `บันทึก Ground Truth ของภาพ Attempt ${attemptId} สำเร็จ`
        );

        renderGroundTruth();

    } catch (error) {
        console.error(
            "Save Ground Truth error:",
            error
        );

        showMessage(
            error.message || "ไม่สามารถบันทึก Ground Truth ได้",
            "error"
        );

        button.disabled = false;
        button.textContent = "บันทึก Ground Truth";
    }
}


// ========================================
// OCR EVALUATION
// ========================================

async function loadEvaluation() {
    if (isLoadingEvaluation) return;

    isLoadingEvaluation = true;

    const content = containerRef?.querySelector(
        "#verificationEvaluationContent"
    );

    if (!content) {
        isLoadingEvaluation = false;
        return;
    }

    content.innerHTML = `
        <div class="verification-empty">
            กำลังโหลดผลประเมิน OCR...
        </div>
    `;

    try {
        const response = await fetchOcrEvaluation();

        const result = getEvaluationData(response);

        renderEvaluation(
            result.metrics,
            result.data
        );

    } catch (error) {
        console.error(
            "Load OCR evaluation error:",
            error
        );

        content.innerHTML = `
            <div class="verification-error">
                ไม่สามารถโหลดผลประเมิน OCR ได้:
                ${escapeHTML(error.message)}
            </div>
        `;

    } finally {
        isLoadingEvaluation = false;
    }
}


// ========================================
// RENDER EVALUATION
// ========================================

function renderEvaluation(metrics, records) {
    const content = containerRef.querySelector(
        "#verificationEvaluationContent"
    );

    const metricCards = [
        {
            label: "จำนวนภาพที่มี Ground Truth",
            value: metrics.totalVerifiedAttempts ?? 0
        },
        {
            label: "OCR อ่านค่าได้",
            value: metrics.ocrSuccessCount ?? 0
        },
        {
            label: "OCR อ่านตรงค่าจริง",
            value: metrics.exactMatchCount ?? 0
        },
        {
            label: "OCR Success Rate",
            value: metrics.ocrSuccessRate == null
                ? "-"
                : `${formatNumber(metrics.ocrSuccessRate, 2)}%`
        },
        {
            label: "Exact Match Rate",
            value: metrics.exactMatchRate == null
                ? "-"
                : `${formatNumber(metrics.exactMatchRate, 2)}%`
        },
        {
            label: "Accuracy เมื่อ OCR อ่านสำเร็จ",
            value: metrics.accuracyWhenSuccess == null
                ? "-"
                : `${formatNumber(metrics.accuracyWhenSuccess, 2)}%`
        },
        {
            label: "Character Error Rate (CER)",
            value: metrics.CER == null
                ? "-"
                : `${formatNumber(metrics.CER, 2)}%`
        }
    ];

    content.innerHTML = `

        <div class="verification-summary">
            ผลการประเมินประสิทธิภาพ OCR
            โดยใช้ Ground Truth เป็นค่าอ้างอิง
        </div>


        <div class="verification-metrics">

            ${metricCards.map(item => `
                <div class="verification-metric-card">

                    <div class="verification-metric-label">
                        ${escapeHTML(item.label)}
                    </div>

                    <div class="verification-metric-value">
                        ${escapeHTML(item.value)}
                    </div>

                </div>
            `).join("")}

        </div>


        <div class="verification-card">

            <h3>รายละเอียดผลการประเมินรายภาพ</h3>

            ${
                records.length
                    ? renderEvaluationTable(records)
                    : `
                        <div class="verification-empty">
                            ยังไม่มีข้อมูล Ground Truth สำหรับประเมิน
                        </div>
                    `
            }

        </div>

    `;
}


// ========================================
// EVALUATION TABLE
// ========================================

function renderEvaluationTable(records) {
    return `
        <div style="overflow-x:auto;">

            <table class="verification-evaluation-table">

                <thead>
                    <tr>
                        <th>Attempt ID</th>
                        <th>Reading ID</th>
                        <th>OCR Value</th>
                        <th>Ground Truth</th>
                        <th>OCR Confidence</th>
                        <th>ผลการอ่าน</th>
                        <th>Character Errors</th>
                        <th>CER</th>
                    </tr>
                </thead>

                <tbody>

                    ${records.map(item => `
                        <tr>

                            <td>${escapeHTML(item.AttemptID)}</td>

                            <td>${escapeHTML(item.ReadingID)}</td>

                            <td>${formatNumber(item.OCRValue)}</td>

                            <td>${formatNumber(item.GroundTruthValue)}</td>

                            <td>
                                ${
                                    item.OCRConfidence == null
                                        ? "-"
                                        : `${formatNumber(item.OCRConfidence, 2)}%`
                                }
                            </td>

                            <td>
                                <span class="${
                                    item.IsExactMatch
                                        ? "ground-truth-match"
                                        : "ground-truth-mismatch"
                                }">
                                    ${
                                        item.IsExactMatch
                                            ? "ตรงกัน"
                                            : item.IsOcrSuccess
                                                ? "ไม่ตรงกัน"
                                                : "อ่านไม่สำเร็จ"
                                    }
                                </span>
                            </td>

                            <td>
                                ${escapeHTML(item.CharacterErrors ?? "-")}
                            </td>

                            <td>
                                ${
                                    item.CER == null
                                        ? "-"
                                        : `${formatNumber(item.CER * 100, 2)}%`
                                }
                            </td>

                        </tr>
                    `).join("")}

                </tbody>

            </table>

        </div>
    `;
}


// ========================================
// MOUNT MODULE
// ========================================

export async function mountVerificationModule(container) {
    if (!container) {
        console.error(
            "Verification container not found"
        );

        return;
    }

    containerRef = container;

    releaseImageUrls();

    groundTruthDrafts.clear();

    renderLayout();

    await loadGroundTruth();

    return () => {
        releaseImageUrls();

        if (containerRef === container) {
            containerRef = null;
        }

        isLoadingGroundTruth = false;
        isLoadingEvaluation = false;
    };
}
