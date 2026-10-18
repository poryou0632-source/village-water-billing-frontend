// src/modules/meter/workspace/readingEvents.js

import { validateMeterReading } from "../../../utils/validator.js";

import { toast }
    from "../../../js/ui/toast.js";

import {
    addMeterReading,
    editMeterReading
} from "../../../js/services/meterService.js";

import { meterStore }
    from "../../../js/state/store.js";


// =====================================================
// Constants
// =====================================================

const FIRST_LIVE_MONTH = "2026-10";


// =====================================================
// Bind Events
// =====================================================

export function bindReadingEvents() {

    document.removeEventListener(
        "click",
        handleClick
    );

    document.removeEventListener(
        "input",
        handleInputChange
    );

    document.addEventListener(
        "click",
        handleClick
    );

    document.addEventListener(
        "input",
        handleInputChange
    );

}


// =====================================================
// Global Click Handler
// =====================================================

function handleClick(event) {

    const saveButton =
        event.target.closest(
            ".save-reading"
        );

    if (saveButton) {

        handleSave(
            saveButton
        );

        return;

    }


    const editButton =
        event.target.closest(
            ".edit-reading"
        );

    if (editButton) {

        handleEdit(
            editButton
        );

    }

}


// =====================================================
// Input Change
// =====================================================

function handleInputChange(event) {

    const input =
        event.target.closest(
            ".current-reading"
        );

    if (!input) {
        return;
    }


    const usageElement =
        document.getElementById(
            `usage-${input.dataset.id}`
        );

    if (!usageElement) {
        return;
    }


    const previous =
        input.dataset.previous === "" ||
        input.dataset.previous === undefined
            ? null
            : Number(
                input.dataset.previous
            );


    const current =
        input.value === ""
            ? null
            : Number(
                input.value
            );


    // ---------------------------------------------
    // ยังไม่กรอก
    // ---------------------------------------------

    if (current === null) {

        usageElement.textContent =
            "-";

        return;

    }


    // ---------------------------------------------
    // October Baseline
    // ---------------------------------------------

    if (previous === null) {

        usageElement.textContent =
            "ค่าเริ่มต้น";

        return;

    }


    // ---------------------------------------------
    // เดือนที่มี Previous Reading
    // ---------------------------------------------

    const result =
        validateMeterReading({

            previousReading:
                previous,

            currentReading:
                current

        });


    usageElement.textContent =
        result.usage;


    if (
        result.warnings.length > 0
    ) {

        usageElement.innerHTML = `

            <div>

                <div>
                    ${result.usage}
                </div>

                <small
                    style="
                        color:#dc2626;
                        display:block;
                        margin-top:4px;
                        font-size:11px;
                        font-weight:600;
                    "
                >
                    ⚠
                    ${result.warnings[0].message}
                </small>

            </div>

        `;

    }

}


// =====================================================
// Save Reading
// =====================================================

async function handleSave(button) {

    const id =
        button.dataset.id;

    const meterId =
        button.dataset.meterId;


    const input =
        document.querySelector(
            `.current-reading[data-id="${id}"]`
        );


    if (!input) {
        return;
    }


    // =================================================
    // Validate Current Reading
    // =================================================

    if (
        input.value === "" ||
        input.value === null
    ) {

        toast.warning(
            "กรุณากรอกเลขมิเตอร์"
        );

        input.focus();

        return;

    }


    const current =
        Number(
            input.value
        );


    if (
        !Number.isInteger(current) ||
        current < 0
    ) {

        toast.warning(
            "กรุณากรอกเลขมิเตอร์เป็นจำนวนเต็มที่ถูกต้อง"
        );

        input.focus();

        return;

    }


    // =================================================
    // Previous Reading
    // =================================================

    const previous =
        input.dataset.previous === "" ||
        input.dataset.previous === undefined
            ? null
            : Number(
                input.dataset.previous
            );


    // =================================================
    // Current Month
    // =================================================

    const state =
        meterStore.getState();

    const month =
        state.monthFilter ||
        FIRST_LIVE_MONTH;


    // =================================================
    // October
    // =================================================

    const isFirstLiveMonth =
        month === FIRST_LIVE_MONTH;


    // =================================================
    // Validate Previous / Current
    // =================================================

    if (!isFirstLiveMonth) {

        if (previous === null) {

            toast.warning(
                "ไม่พบเลขมิเตอร์ครั้งก่อน"
            );

            return;

        }


        const result =
            validateMeterReading({

                previousReading:
                    previous,

                currentReading:
                    current

            });


        if (!result.valid) {

            toast.error(
                result.warnings[0]?.message ||
                "เลขมิเตอร์ไม่ถูกต้อง"
            );

            input.focus();

            return;

        }

    }


    // =================================================
    // ต้องมี MeterID สำหรับการสร้าง Reading ใหม่
    // =================================================

    if (
        !id &&
        !meterId
    ) {

        toast.error(
            "ไม่พบ MeterID ของลูกบ้านรายนี้"
        );

        return;

    }


    // =================================================
    // Disable UI
    // =================================================

    try {

        button.disabled =
            true;

        input.disabled =
            true;

        const aiButton =
            document.querySelector(
                `.ai-reading-btn[data-id="${id}"]`
            );

        if (aiButton) {

            aiButton.disabled =
                true;

        }


        button.textContent =
            "กำลังบันทึก...";


        // =================================================
        // CASE 1
        // ยังไม่มี ReadingID
        //
        // = สร้าง Reading ใหม่
        // =================================================

        if (!id) {

            const payload = {

                MeterID:
                    Number(meterId),

                ReadingMonth:
                    month,

                PreviousReading:
                    isFirstLiveMonth
                        ? null
                        : previous,

                CurrentReading:
                    current,

                ReadingDate:
                    new Date().toISOString(),

                ReaderID:
                    null,

                Status:
                    "Verified"

            };


            await addMeterReading(
                payload
            );


            toast.success(
                isFirstLiveMonth
                    ? "บันทึกค่าเริ่มต้นมิเตอร์เดือนตุลาคมเรียบร้อย"
                    : "บันทึกเลขมิเตอร์เรียบร้อย"
            );


            return;

        }


        // =================================================
        // CASE 2
        // มี ReadingID แล้ว
        //
        // = Update Reading
        // =================================================

        await editMeterReading(

            id,

            {

                CurrentReading:
                    current,

                Status:
                    "Verified",

                ReadingDate:
                    new Date().toISOString()

            }

        );


        // =================================================
        // Update Usage UI
        // =================================================

        const usageElement =
            document.getElementById(
                `usage-${id}`
            );


        if (usageElement) {

            if (previous === null) {

                usageElement.textContent =
                    "ค่าเริ่มต้น";

            }

            else {

                usageElement.textContent =
                    current - previous;

            }

        }


        toast.success(
            "บันทึกข้อมูลสำเร็จ"
        );


        // =================================================
        // Change Button → Edit
        // =================================================

        button.disabled =
            false;

        button.classList.remove(
            "save-reading",
            "btn-primary"
        );

        button.classList.add(
            "edit-reading",
            "btn-warning"
        );

        button.innerHTML =
            "✏️ แก้ไข";


    }

    catch (err) {

        console.error(
            "Save meter reading error:",
            err
        );


        input.disabled =
            false;

        button.disabled =
            false;

        button.innerHTML =
            "💾 บันทึก";


        const aiButton =
            document.querySelector(
                `.ai-reading-btn[data-id="${id}"]`
            );

        if (aiButton) {

            aiButton.disabled =
                false;

        }


        toast.error(

            err?.message ||
            "บันทึกข้อมูลไม่สำเร็จ"

        );

    }

}


// =====================================================
// Edit Reading
// =====================================================

function handleEdit(button) {

    const id =
        button.dataset.id;


    const input =
        document.querySelector(
            `.current-reading[data-id="${id}"]`
        );


    if (!input) {
        return;
    }


    input.disabled =
        false;


    const aiButton =
        document.querySelector(
            `.ai-reading-btn[data-id="${id}"]`
        );


    if (aiButton) {

        aiButton.disabled =
            false;

    }


    input.focus();

    input.select();


    button.classList.remove(
        "edit-reading",
        "btn-warning"
    );


    button.classList.add(
        "save-reading",
        "btn-primary"
    );


    button.innerHTML =
        "💾 บันทึก";

}