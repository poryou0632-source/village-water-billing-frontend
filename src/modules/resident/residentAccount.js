import { API_BASE_URL } from "../../api/config.js";

const TOKEN_KEY = "smart-village-auth-token";
const USER_KEY = "smart-village-auth-user";

let accountRequestId = 0;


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


function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}


function showAccountMessage(message) {
    alert(message || "เกิดข้อผิดพลาด กรุณาลองใหม่");
}


// ========================================
// API: GET PROFILE
// ========================================

async function fetchResidentProfile() {
    const token = getToken();

    if (!token) {
        throw new Error("ไม่พบ Token กรุณาเข้าสู่ระบบใหม่");
    }

    const response = await fetch(
        `${API_BASE_URL}/resident/profile`,
        {
            method: "GET",
            headers: {
                Authorization: `Bearer ${token}`
            }
        }
    );

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            result.message || "ไม่สามารถโหลดข้อมูลบัญชีได้"
        );
    }

    if (!result.data) {
        throw new Error("ไม่พบข้อมูลบัญชีลูกบ้าน");
    }

    return result.data;
}


// ========================================
// API: UPDATE PROFILE
// ========================================

async function updateResidentProfile(data) {
    const token = getToken();

    if (!token) {
        throw new Error("ไม่พบ Token กรุณาเข้าสู่ระบบใหม่");
    }

    const response = await fetch(
        `${API_BASE_URL}/resident/profile`,
        {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
                CustomerName: data.CustomerName,
                HouseNo: data.HouseNo,
                Phone: data.Phone
            })
        }
    );

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(
            result.message || "ไม่สามารถบันทึกข้อมูลได้"
        );
    }

    if (!result.data) {
        throw new Error("ไม่พบข้อมูลที่บันทึกกลับมาจากระบบ");
    }

    return result.data;
}


// ========================================
// STYLE
// ========================================

function addAccountStyles() {
    if (document.getElementById("residentAccountStyles")) {
        return;
    }

    const style = document.createElement("style");

    style.id = "residentAccountStyles";

    style.textContent = `
        .resident-account-page {
            max-width: 850px;
            margin: 0 auto;
            padding: 8px 0 32px;
        }

        .resident-account-header {
            margin-bottom: 22px;
        }

        .resident-account-header h2 {
            margin: 0 0 8px;
            font-size: 24px;
            font-weight: 700;
            color: #0f172a;
        }

        .resident-account-header p {
            margin: 0;
            color: #64748b;
            font-size: 14px;
        }

        .account-profile-card {
            padding: 24px;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 16px;
            box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
        }

        .account-profile-heading {
            display: flex;
            align-items: center;
            gap: 14px;
            margin-bottom: 22px;
        }

        .account-avatar {
            width: 58px;
            height: 58px;
            display: flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
            border-radius: 50%;
            background: #eff6ff;
            color: #2563eb;
            font-size: 27px;
        }

        .account-profile-heading h3 {
            margin: 0 0 5px;
            color: #0f172a;
            font-size: 18px;
        }

        .account-profile-heading p {
            margin: 0;
            color: #64748b;
            font-size: 13px;
        }

        .account-info-list {
            display: grid;
            gap: 0;
        }

        .account-info-item {
            padding: 16px 0;
            border-top: 1px solid #f1f5f9;
        }

        .account-info-label {
            margin-bottom: 7px;
            color: #64748b;
            font-size: 13px;
        }

        .account-info-value {
            color: #0f172a;
            font-size: 15px;
            font-weight: 600;
            overflow-wrap: anywhere;
        }

        .account-actions {
            display: grid;
            gap: 12px;
            margin-top: 24px;
        }

        .account-button {
            width: 100%;
            min-height: 46px;
            padding: 11px 16px;
            border: 0;
            border-radius: 10px;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
            transition: background 0.2s;
        }

        .account-button:disabled {
            opacity: 0.6;
            cursor: wait;
        }

        .account-edit-button {
            color: #ffffff;
            background: #2563eb;
        }

        .account-edit-button:hover {
            background: #1d4ed8;
        }

        .account-logout-button {
            color: #dc2626;
            background: #fff;
            border: 1px solid #fecaca;
        }

        .account-logout-button:hover {
            background: #fef2f2;
        }

        .account-form {
            display: grid;
            gap: 17px;
        }

        .account-form-group {
            display: grid;
            gap: 7px;
        }

        .account-form-group label {
            color: #334155;
            font-size: 13px;
            font-weight: 600;
        }

        .account-form-group input {
            width: 100%;
            min-height: 45px;
            padding: 11px 13px;
            border: 1px solid #cbd5e1;
            border-radius: 9px;
            outline: none;
            color: #0f172a;
            background: #ffffff;
            font-size: 14px;
            box-sizing: border-box;
        }

        .account-form-group input:focus {
            border-color: #2563eb;
            box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
        }

        .account-form-group input[readonly] {
            color: #64748b;
            background: #f8fafc;
            cursor: not-allowed;
        }

        .account-field-note {
            color: #94a3b8;
            font-size: 12px;
        }

        .account-form-actions {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 10px;
            margin-top: 8px;
        }

        .account-cancel-button {
            color: #334155;
            background: #f1f5f9;
        }

        .account-cancel-button:hover {
            background: #e2e8f0;
        }

        .account-save-button {
            color: #ffffff;
            background: #2563eb;
        }

        .account-save-button:hover {
            background: #1d4ed8;
        }

        .account-loading,
        .account-empty {
            padding: 40px 20px;
            text-align: center;
            color: #64748b;
            background: #ffffff;
            border: 1px solid #e2e8f0;
            border-radius: 14px;
        }

        .account-error {
            padding: 14px;
            margin-bottom: 16px;
            color: #991b1b;
            background: #fee2e2;
            border-radius: 10px;
            font-size: 14px;
        }

        .account-retry-button {
            margin-top: 12px;
            padding: 10px 16px;
            border: 0;
            border-radius: 9px;
            color: #ffffff;
            background: #2563eb;
            font-weight: 600;
            cursor: pointer;
        }

        @media (max-width: 600px) {
            .resident-account-page {
                padding: 4px 0 24px;
            }

            .resident-account-header h2 {
                font-size: 21px;
            }

            .account-profile-card {
                padding: 17px;
            }

            .account-form-actions {
                grid-template-columns: 1fr;
            }
        }
    `;

    document.head.appendChild(style);
}


// ========================================
// RENDER PROFILE
// ========================================

function renderProfile(container, profile) {
    container.innerHTML = `
        <div class="resident-account-page">

            <div class="resident-account-header">
                <p>ข้อมูลส่วนตัวและรายละเอียดบัญชีลูกบ้าน</p>
            </div>

            <section class="account-profile-card">

                <div class="account-profile-heading">

                    <div class="account-avatar">
                        👤
                    </div>

                    <div>
                        <h3>ข้อมูลส่วนตัว</h3>
                        <p>รายละเอียดบัญชีของคุณ</p>
                    </div>

                </div>

                <div class="account-info-list">

                    <div class="account-info-item">
                        <div class="account-info-label">
                            รหัสลูกบ้าน
                        </div>
                        <div class="account-info-value">
                            ${escapeHTML(profile.CustomerCode || "-")}
                        </div>
                    </div>

                    <div class="account-info-item">
                        <div class="account-info-label">
                            ชื่อ-นามสกุล
                        </div>
                        <div class="account-info-value">
                            ${escapeHTML(profile.CustomerName || "-")}
                        </div>
                    </div>

                    <div class="account-info-item">
                        <div class="account-info-label">
                            บ้านเลขที่
                        </div>
                        <div class="account-info-value">
                            ${escapeHTML(profile.HouseNo || "-")}
                        </div>
                    </div>

                    <div class="account-info-item">
                        <div class="account-info-label">
                            เบอร์โทรศัพท์
                        </div>
                        <div class="account-info-value">
                            ${escapeHTML(profile.Phone || "-")}
                        </div>
                    </div>

                </div>

                <div class="account-actions">

                    <button
                        type="button"
                        class="account-button account-edit-button"
                        id="editResidentProfile"
                    >
                        ✏️ แก้ไขข้อมูลส่วนตัว
                    </button>

                    <button
                        type="button"
                        class="account-button account-logout-button"
                        id="logoutResident"
                    >
                        ↪ ออกจากระบบ
                    </button>

                </div>

            </section>

        </div>
    `;

    container
        .querySelector("#editResidentProfile")
        ?.addEventListener("click", () => {
            renderEditForm(container, profile);
        });

    container
        .querySelector("#logoutResident")
        ?.addEventListener("click", logoutResident);
}

// ========================================
// RENDER EDIT FORM
// ========================================

function renderEditForm(container, profile) {
    container.innerHTML = `
        <div class="resident-account-page">

            <div class="resident-account-header">
                <p>แก้ไขข้อมูลส่วนตัวของคุณ</p>
            </div>

            <section class="account-profile-card">

                <div class="account-profile-heading">

                    <div class="account-avatar">
                        ✏️
                    </div>

                    <div>
                        <h3>แก้ไขข้อมูลส่วนตัว</h3>
                        <p>กรุณาตรวจสอบข้อมูลก่อนบันทึก</p>
                    </div>

                </div>

                <form id="residentAccountForm" class="account-form">

                    <div class="account-form-group">
                        <label for="accountCustomerCode">
                            รหัสลูกบ้าน
                        </label>

                        <input
                            type="text"
                            id="accountCustomerCode"
                            value="${escapeHTML(profile.CustomerCode || "")}"
                            readonly
                        />

                        <span class="account-field-note">
                            รหัสลูกบ้านไม่สามารถแก้ไขได้
                        </span>
                    </div>

                    <div class="account-form-group">
                        <label for="accountCustomerName">
                            ชื่อ-นามสกุล
                        </label>

                        <input
                            type="text"
                            id="accountCustomerName"
                            value="${escapeHTML(profile.CustomerName || "")}"
                            maxlength="150"
                            required
                        />
                    </div>

                    <div class="account-form-group">
                        <label for="accountHouseNo">
                            บ้านเลขที่
                        </label>

                        <input
                            type="text"
                            id="accountHouseNo"
                            value="${escapeHTML(profile.HouseNo || "")}"
                            maxlength="50"
                            required
                        />
                    </div>

                    <div class="account-form-group">
                        <label for="accountPhone">
                            เบอร์โทรศัพท์
                        </label>

                        <input
                            type="tel"
                            id="accountPhone"
                            value="${escapeHTML(profile.Phone || "")}"
                            maxlength="20"
                            required
                        />
                    </div>

                    <div class="account-form-actions">

                        <button
                            type="button"
                            class="account-button account-cancel-button"
                            id="cancelResidentEdit"
                        >
                            ยกเลิก
                        </button>

                        <button
                            type="submit"
                            class="account-button account-save-button"
                            id="saveResidentProfile"
                        >
                            บันทึกข้อมูล
                        </button>

                    </div>

                </form>

            </section>

        </div>
    `;

    container
        .querySelector("#cancelResidentEdit")
        ?.addEventListener("click", () => {
            renderProfile(container, profile);
        });

    container
        .querySelector("#residentAccountForm")
        ?.addEventListener("submit", async event => {
            event.preventDefault();

            await handleSaveProfile(container, profile);
        });
}


// ========================================
// SAVE PROFILE
// ========================================

async function handleSaveProfile(container, oldProfile) {
    const nameInput = container.querySelector("#accountCustomerName");
    const houseInput = container.querySelector("#accountHouseNo");
    const phoneInput = container.querySelector("#accountPhone");
    const saveButton = container.querySelector("#saveResidentProfile");

    if (!nameInput || !houseInput || !phoneInput || !saveButton) {
        return;
    }

    const data = {
        CustomerName: nameInput.value.trim(),
        HouseNo: houseInput.value.trim(),
        Phone: phoneInput.value.trim()
    };

    if (!data.CustomerName) {
        showAccountMessage("กรุณากรอกชื่อ-นามสกุล");
        nameInput.focus();
        return;
    }

    if (!data.HouseNo) {
        showAccountMessage("กรุณากรอกบ้านเลขที่");
        houseInput.focus();
        return;
    }

    if (!data.Phone) {
        showAccountMessage("กรุณากรอกเบอร์โทรศัพท์");
        phoneInput.focus();
        return;
    }

    const phoneDigits = data.Phone.replace(/\D/g, "");

    if (
        !/^[0-9+\-()\s]+$/.test(data.Phone) ||
        phoneDigits.length < 9 ||
        phoneDigits.length > 15
    ) {
        showAccountMessage("รูปแบบเบอร์โทรศัพท์ไม่ถูกต้อง");
        phoneInput.focus();
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "กำลังบันทึก...";

    try {
        const updatedProfile = await updateResidentProfile(data);

        showAccountMessage("บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว");

        renderProfile(container, updatedProfile);

    } catch (error) {
        console.error("Update resident profile error:", error);

        showAccountMessage(error.message);

        saveButton.disabled = false;
        saveButton.textContent = "บันทึกข้อมูล";
    }
}


// ========================================
// LOGOUT
// ========================================

function logoutResident() {
    const confirmed = window.confirm(
        "คุณต้องการออกจากระบบใช่หรือไม่?"
    );

    if (!confirmed) {
        return;
    }

    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);

    // โหลดแอปใหม่เพื่อให้ระบบตรวจสอบสถานะการเข้าสู่ระบบ
    window.location.reload();
}


// ========================================
// ERROR STATE
// ========================================

function renderErrorState(container, message) {
    container.innerHTML = `
        <div class="resident-account-page">

            <div class="resident-account-header">
                <h2>บัญชีของฉัน</h2>
                <p>ข้อมูลส่วนตัวและรายละเอียดบัญชีลูกบ้าน</p>
            </div>

            <div class="account-error">
                ${escapeHTML(message)}
            </div>

            <button
                type="button"
                class="account-retry-button"
                id="retryResidentAccount"
            >
                ลองโหลดอีกครั้ง
            </button>

        </div>
    `;

    container
        .querySelector("#retryResidentAccount")
        ?.addEventListener("click", () => {
            mountResidentAccountModule(container);
        });
}


// ========================================
// MOUNT MODULE
// ========================================

export async function mountResidentAccountModule(container) {
    if (!container) {
        console.error("Resident account container not found");
        return;
    }

    const currentRequestId = ++accountRequestId;

    addAccountStyles();

    container.innerHTML = `
        <div class="resident-account-page">

            <div class="resident-account-header">
                <h2>บัญชีของฉัน</h2>
                <p>ข้อมูลส่วนตัวและรายละเอียดบัญชีลูกบ้าน</p>
            </div>

            <div class="account-loading">
                กำลังโหลดข้อมูลบัญชี...
            </div>

        </div>
    `;

    try {
        const profile = await fetchResidentProfile();

        if (currentRequestId !== accountRequestId) {
            return;
        }

        if (
            !container.isConnected ||
            !container.querySelector(".account-loading")
        ) {
            return;
        }

        renderProfile(container, profile);

    } catch (error) {
        if (currentRequestId !== accountRequestId) {
            return;
        }

        console.error("Load resident account error:", error);

        renderErrorState(
            container,
            error.message || "ไม่สามารถโหลดข้อมูลบัญชีได้"
        );
    }

    return () => {
        if (currentRequestId === accountRequestId) {
            accountRequestId++;
        }
    };
}