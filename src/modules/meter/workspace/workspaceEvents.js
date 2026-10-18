// src/modules/meter/workspace/workspaceEvents.js

// ============================================================

// IMPORTS

// ============================================================

import {

    uploadMeterImage,

    createMeterReadingDraft,

    updateMeterReading

} from "../../../api/meterApi.js";

import {

    openModal,

    closeModal

} from "../../../js/ui/modal.js";

import { toast } from "../../../js/ui/toast.js";

// ============================================================

// GLOBAL STATE

// ============================================================

let activeCameraStream = null;

// ============================================================

// AI METER READING EVENTS

// ============================================================

export function bindAIReadingEvents() {

    document

        .querySelectorAll(".ai-reading-btn")

        .forEach(button => {

            button.addEventListener(

                "click",

                () => {

                    const readingId =

                        button.dataset.id || "";

                    const meterId =

                        button.dataset.meterId || "";

                    const readingMonth =

                        button.dataset.month ||

                        "2026-10";

                    console.log(

                        "================================"

                    );

                    console.log(

                        "📌 AI METER BUTTON CLICK"

                    );

                    console.log(

                        "ReadingID:",

                        readingId

                    );

                    console.log(

                        "MeterID:",

                        meterId

                    );

                    console.log(

                        "ReadingMonth:",

                        readingMonth

                    );

                    console.log(

                        "================================"

                    );

                    // =================================================

                    // Validate MeterID

                    // =================================================

                    if (

                        !meterId ||

                        meterId === "undefined" ||

                        meterId === "null"

                    ) {

                        toast.error(

                            "ไม่พบ MeterID ของมิเตอร์นี้"

                        );

                        console.error(

                            "❌ MeterID ไม่ถูกต้อง:",

                            meterId

                        );

                        return;

                    }

                    // =================================================

                    // ยังไม่มี ReadingID

                    //

                    // ตุลาคม 2569:

                    // ยังไม่มี meter_readings

                    // จนกว่าจะเริ่มจดจริง

                    // =================================================

                    if (

                        !readingId ||

                        readingId === "undefined" ||

                        readingId === "null"

                    ) {

                        console.log(

                            "🟡 ยังไม่มี ReadingID"

                        );

                        console.log(

                            "➡️ MeterID:",

                            meterId

                        );

                        console.log(

                            "➡️ ReadingMonth:",

                            readingMonth

                        );

                        openCameraDialog(

                            null,

                            meterId,

                            readingMonth

                        );

                        return;

                    }

                    // =================================================

                    // มี ReadingID อยู่แล้ว

                    // =================================================

                    console.log(

                        "🟢 มี ReadingID แล้ว:",

                        readingId

                    );

                    openCameraDialog(

                        readingId,

                        meterId,

                        readingMonth

                    );

                }

            );

        });

}

// ============================================================

// CAMERA DIALOG

// ============================================================

function openCameraDialog(

    readingId,

    meterId,

    readingMonth

) {

    console.log(

        "================================"

    );

    console.log(

        "📷 OPEN CAMERA DIALOG"

    );

    console.log(

        "ReadingID:",

        readingId

    );

    console.log(

        "MeterID:",

        meterId

    );

    console.log(

        "ReadingMonth:",

        readingMonth

    );

    console.log(

        "================================"

    );

    // =========================================================

    // Save current meter information

    // =========================================================

    window.__activeMeterReadingId =

        readingId || null;

    window.__activeMeterId =

        meterId;

    window.__activeMeterReadingMonth =

        readingMonth;

    // =========================================================

    // Camera Modal

    // =========================================================

    openModal({

        title:

            "📷 ถ่ายรูปมิเตอร์",

        size:

            "lg",

        bodyHtml: `

            <div class="meter-camera">

                <div

                    class="meter-camera-frame"

                    id="meterCameraFrame"

                >

                    <video

                        id="meterCameraVideo"

                        autoplay

                        playsinline

                        muted

                    ></video>

                    <div

                        class="meter-guide-frame"

                        id="meterGuideFrame"

                    >

                        <div

                            class="guide-corner top-left"

                        ></div>

                        <div

                            class="guide-corner top-right"

                        ></div>

                        <div

                            class="guide-corner bottom-left"

                        ></div>

                        <div

                            class="guide-corner bottom-right"

                        ></div>

                        <div

                            class="meter-guide-text"

                        >

                            วางเลขมิเตอร์ให้อยู่ในกรอบ

                        </div>

                    </div>

                    <div

                        id="meterCameraStatus"

                        class="meter-camera-status"

                    >

                        กำลังเปิดกล้อง...

                    </div>

                </div>

                <div

                    style="

                        text-align:center;

                        margin-top:12px;

                        color:#64748b;

                        font-size:14px;

                    "

                >

                    จัดเลขมิเตอร์ให้อยู่ในกรอบ

                    แล้วกดปุ่มถ่ายภาพ

                </div>

                <div

                    style="

                        display:flex;

                        justify-content:center;

                        gap:10px;

                        margin-top:16px;

                    "

                >

                    <button

                        type="button"

                        id="captureMeterBtn"

                        class="btn btn-primary"

                    >

                        📷 ถ่ายภาพ

                    </button>

                </div>

                <canvas

                    id="meterCaptureCanvas"

                    style="display:none;"

                ></canvas>

            </div>

        `,

        buttons: [

            {

                label:

                    "ยกเลิก",

                className:

                    "btn-outline",

                onClick() {

                    stopCamera();

                }

            }

        ]

    });

    startCamera();

}

// ============================================================

// START CAMERA

// ============================================================

async function startCamera() {

    const video =

        document.querySelector(

            "#meterCameraVideo"

        );

    const status =

        document.querySelector(

            "#meterCameraStatus"

        );

    if (!video) {

        console.error(

            "❌ ไม่พบ video element"

        );

        return;

    }

    try {

        if (

            !navigator.mediaDevices ||

            !navigator.mediaDevices.getUserMedia

        ) {

            throw new Error(

                "เบราว์เซอร์ไม่รองรับการเปิดกล้อง"

            );

        }

        activeCameraStream =

            await navigator.mediaDevices.getUserMedia({

                video: {

                    facingMode: {

                        ideal: "environment"

                    },

                    width: {

                        ideal: 1280

                    },

                    height: {

                        ideal: 720

                    }

                },

                audio: false

            });

        video.srcObject =

            activeCameraStream;

        await video.play();

        if (status) {

            status.textContent =

                "พร้อมถ่ายภาพ";

            status.style.background =

                "rgba(22,163,74,0.85)";

        }

        bindCaptureButton();

    }

    catch (error) {

        console.error(

            "❌ Camera error:",

            error

        );

        if (status) {

            status.textContent =

                "ไม่สามารถเปิดกล้องได้";

            status.style.background =

                "rgba(220,38,38,0.9)";

        }

        toast.error(

            "ไม่สามารถเปิดกล้องได้ กรุณาอนุญาตการใช้กล้อง"

        );

    }

}

// ============================================================

// CAPTURE BUTTON

// ============================================================

function bindCaptureButton() {

    const button =

        document.querySelector(

            "#captureMeterBtn"

        );

    if (!button) {

        console.error(

            "❌ ไม่พบปุ่ม captureMeterBtn"

        );

        return;

    }

    button.addEventListener(

        "click",

        captureMeterImage

    );

}

// ============================================================

// CAPTURE IMAGE

// ============================================================

async function captureMeterImage() {

    const originalReadingId =

        window.__activeMeterReadingId;

    const meterId =

        window.__activeMeterId;

    const readingMonth =

        window.__activeMeterReadingMonth;

    console.log(

        "================================"

    );

    console.log(

        "📷 CAPTURE METER IMAGE"

    );

    console.log(

        "ReadingID:",

        originalReadingId

    );

    console.log(

        "MeterID:",

        meterId

    );

    console.log(

        "ReadingMonth:",

        readingMonth

    );

    console.log(

        "================================"

    );

    // ========================================================

    // Validate MeterID + Month

    // ========================================================

    if (

        !meterId ||

        !readingMonth

    ) {

        toast.error(

            "ไม่พบข้อมูลมิเตอร์หรือเดือน"

        );

        return;

    }

    // ========================================================

    // DOM

    // ========================================================

    const video =

        document.querySelector(

            "#meterCameraVideo"

        );

    const canvas =

        document.querySelector(

            "#meterCaptureCanvas"

        );

    const guide =

        document.querySelector(

            "#meterGuideFrame"

        );

    if (

        !video ||

        !canvas ||

        !guide

    ) {

        toast.error(

            "ไม่พบกล้องหรือกรอบถ่ายภาพ"

        );

        return;

    }

    if (

        !video.videoWidth ||

        !video.videoHeight

    ) {

        toast.error(

            "กล้องยังไม่พร้อม"

        );

        return;

    }

    // ========================================================

    // Calculate Crop Area

    // ========================================================

    const videoRect =

        video.getBoundingClientRect();

    const guideRect =

        guide.getBoundingClientRect();

    const scaleX =

        video.videoWidth /

        videoRect.width;

    const scaleY =

        video.videoHeight /

        videoRect.height;

    let cropX =

        (

            guideRect.left -

            videoRect.left

        ) * scaleX;

    let cropY =

        (

            guideRect.top -

            videoRect.top

        ) * scaleY;

    let cropWidth =

        guideRect.width *

        scaleX;

    let cropHeight =

        guideRect.height *

        scaleY;

    cropX =

        Math.max(

            0,

            Math.min(

                cropX,

                video.videoWidth

            )

        );

    cropY =

        Math.max(

            0,

            Math.min(

                cropY,

                video.videoHeight

            )

        );

    cropWidth =

        Math.min(

            cropWidth,

            video.videoWidth - cropX

        );

    cropHeight =

        Math.min(

            cropHeight,

            video.videoHeight - cropY

        );

    // ========================================================

    // Canvas

    // ========================================================

    canvas.width =

        Math.round(cropWidth);

    canvas.height =

        Math.round(cropHeight);

    const ctx =

        canvas.getContext("2d");

    ctx.drawImage(

        video,

        cropX,

        cropY,

        cropWidth,

        cropHeight,

        0,

        0,

        canvas.width,

        canvas.height

    );

    // ========================================================

    // Create Image File

    // ========================================================

    canvas.toBlob(

        async blob => {

            if (!blob) {

                toast.error(

                    "ไม่สามารถสร้างรูปภาพได้"

                );

                return;

            }

            const file =

                new File(

                    [blob],

                    `meter-${Date.now()}.jpg`,

                    {

                        type:

                            "image/jpeg"

                    }

                );

            console.log(

                "================================"

            );

            console.log(

                "📷 METER IMAGE CAPTURED"

            );

            console.log(

                "Original ReadingID:",

                originalReadingId

            );

            console.log(

                "MeterID:",

                meterId

            );

            console.log(

                "ReadingMonth:",

                readingMonth

            );

            console.log(

                "File:",

                file.name

            );

            console.log(

                "File size:",

                file.size

            );

            console.log(

                "================================"

            );

            // ==================================================

            // Stop Camera

            // ==================================================

            stopCamera();

            closeModal();

            // ==================================================

            // ถ้ายังไม่มี ReadingID

            // สร้าง Draft ก่อน

            // ==================================================

            let readingId =

                originalReadingId;

            if (

                !readingId ||

                readingId === "undefined" ||

                readingId === "null"

            ) {

                console.log(

                    "================================"

                );

                console.log(

                    "🟡 NO READING ID"

                );

                console.log(

                    "➡️ Creating draft reading..."

                );

                console.log(

                    "MeterID:",

                    meterId

                );

                console.log(

                    "ReadingMonth:",

                    readingMonth

                );

                console.log(

                    "================================"

                );

                try {

                    showLoadingDialog();

                    const draftResponse =

                        await createMeterReadingDraft({

                            MeterID:

                                Number(meterId),

                            ReadingMonth:

                                readingMonth

                        });

                    console.log(

                        "================================"

                    );

                    console.log(

                        "✅ DRAFT READING RESPONSE"

                    );

                    console.log(

                        "Response:",

                        draftResponse

                    );

                    console.log(

                        "================================"

                    );

                    // ==================================================

                    // รองรับ HTTP wrapper หลายรูปแบบ

                    // ==================================================

                    const draftData =

                        draftResponse?.data ??

                        draftResponse;

                    const createdReading =

                        draftData?.data ??

                        draftData;

                    if (

                        !createdReading

                    ) {

                        throw new Error(

                            draftData?.message ||

                            "ไม่สามารถสร้าง Reading ได้"

                        );

                    }

                    readingId =

                        createdReading.ReadingID;

                    if (!readingId) {

                        throw new Error(

                            "Backend ไม่ได้ส่ง ReadingID กลับมา"

                        );

                    }

                    // ==================================================

                    // เก็บ ReadingID ใหม่

                    // ==================================================

                    window.__activeMeterReadingId =

                        readingId;

                    console.log(

                        "🟢 NEW READING ID:",

                        readingId

                    );

                    closeModal();

                    toast.success(

                        `สร้างรายการจดมิเตอร์แล้ว (ReadingID: ${readingId})`

                    );

                }

                catch (error) {

                    closeModal();

                    console.error(

                        "❌ CREATE DRAFT READING ERROR:",

                        error

                    );

                    toast.error(

                        error?.message ||

                        "ไม่สามารถสร้างรายการจดมิเตอร์ได้"

                    );

                    return;

                }

            }

            // ==================================================

            // ต้องมี ReadingID ก่อน OCR

            // ==================================================

            if (!readingId) {

                toast.error(

                    "ไม่พบ ReadingID หลังจากสร้างรายการ"

                );

                return;

            }

            console.log(

                "================================"

            );

            console.log(

                "🟢 READY FOR OCR"

            );

            console.log(

                "ReadingID:",

                readingId

            );

            console.log(

                "MeterID:",

                meterId

            );

            console.log(

                "ReadingMonth:",

                readingMonth

            );

            console.log(

                "================================"

            );

            // ==================================================

            // OCR

            // ==================================================

            showLoadingDialog();

            try {

                console.log(

                    "📤 Sending OCR request..."

                );

                console.log(

                    "ReadingID:",

                    readingId

                );

                const response =

                    await uploadMeterImage(

                        file,

                        readingId

                    );

                console.log(

                    "================================"

                );

                console.log(

                    "✅ OCR RESPONSE RECEIVED"

                );

                console.log(

                    "Response:",

                    response

                );

                console.log(

                    "================================"

                );

                closeModal();

                showResultDialog(

                    readingId,

                    response.data

                );

            }

            catch (error) {

                closeModal();

                console.error(

                    "❌ OCR ERROR:",

                    error

                );

                toast.error(

                    error?.message ||

                    "AI อ่านภาพไม่สำเร็จ"

                );

            }

        },

        "image/jpeg",

        0.95

    );

}

// ============================================================

// STOP CAMERA

// ============================================================

function stopCamera() {

    if (!activeCameraStream) {

        return;

    }

    activeCameraStream

        .getTracks()

        .forEach(track => {

            track.stop();

        });

    activeCameraStream =

        null;

    console.log(

        "📷 Camera stopped"

    );

}

// ============================================================

// LOADING

// ============================================================

function showLoadingDialog() {

    openModal({

        title:

            "AI กำลังอ่านเลขมิเตอร์",

        size:

            "sm",

        bodyHtml: `

            <div

                style="

                    text-align:center;

                    padding:20px;

                "

            >

                <div class="spinner"></div>

                <p

                    style="

                        margin-top:15px;

                    "

                >

                    AI กำลังดำเนินการ

                    <br>

                    กรุณารอสักครู่...

                </p>

            </div>

        `

    });

}



// ============================================================

// RESULT DIALOG

// ============================================================



function showResultDialog(
    readingId,
    result
) {
    if (!readingId) {
        toast.error("ไม่พบ ReadingID");
        return;
    }

    if (!result) {
        toast.error("ไม่พบผลลัพธ์จาก AI");
        return;
    }

    console.log("================================");
    console.log("🤖 SHOW OCR RESULT");
    console.log("ReadingID:", readingId);
    console.log("OCR Result:", result);
    console.log("================================");

    const status = String(result.status || "").toUpperCase();
    const isSuccess = status === "SUCCESS";
    const isIncomplete =
        status === "UNCERTAIN" &&
        String(result.uncertainReason || "").toUpperCase() === "OCR_INCOMPLETE";

    const confidence =
        result.confidence !== null && result.confidence !== undefined
            ? Math.round(Number(result.confidence) * 100)
            : 0;

    const minimumConfidence =
        result.minimumConfidence !== null && result.minimumConfidence !== undefined
            ? Math.round(Number(result.minimumConfidence) * 100)
            : 0;

    const isEstimated =
        result.status === "AI_ESTIMATED" ||
        result.requiresConfirmation === true;

    const estimatedDigits = Array.isArray(result.digits)
        ? result.digits.filter(
              item =>
                  item.estimated === true ||
                  item.source === "AI_ESTIMATED"
          )
        : [];

    const estimatedText =
        estimatedDigits.length > 0
            ? estimatedDigits
                  .map(
                      item =>
                          `หลักที่ ${item.position}: ${item.digit} ` +
                          `(AI ประเมินจาก "${item.rawText || "-"}")`
                  )
                  .join("<br>")
            : "";

    const manualValue =
        result.meterReading !== null && result.meterReading !== undefined
            ? String(result.meterReading)
            : "";

    // =========================================================
    // OCR INCOMPLETE
    // =========================================================
    if (isIncomplete) {
        openModal({
            title: "⚠️ อ่านเลขมิเตอร์ไม่ครบ",
            size: "sm",
            bodyHtml: `
                <div style="text-align:center;padding:12px;">
                    <div style="font-size:52px;margin-bottom:10px;">⚠️</div>

                    <div style="
                        font-size:20px;
                        font-weight:700;
                        color:#dc2626;
                        margin-bottom:10px;
                    ">
                        AI อ่านเลขมิเตอร์ไม่ครบ
                    </div>

                    <div style="
                        font-size:14px;
                        color:#64748b;
                        line-height:1.7;
                        margin-bottom:16px;
                    ">
                        ระบบไม่สามารถอ่านเลขมิเตอร์ครบทั้ง 4 หลักได้
                        <br>
                        กรุณาถ่ายภาพใหม่ให้เห็นตัวเลขทั้งหมดชัดเจน
                    </div>

                    <div style="
                        background:#f8fafc;
                        border:1px solid #e2e8f0;
                        border-radius:10px;
                        padding:12px;
                        text-align:left;
                        font-size:13px;
                        color:#475569;
                        line-height:1.7;
                    ">
                        <strong>📷 คำแนะนำในการถ่ายภาพ</strong>
                        <br>• วางเลขมิเตอร์ให้อยู่ตรงกลางกรอบ
                        <br>• ให้เห็นตัวเลขครบทั้ง 4 หลัก
                        <br>• ถือโทรศัพท์ให้นิ่ง
                        <br>• หลีกเลี่ยงภาพเบลอและแสงสะท้อน
                    </div>
                </div>
            `,
            buttons: [
                {
                    label: "✏️ กรอกเลขเอง",
                    className: "btn-outline",
                    onClick() {
                        showManualMeterEntryDialog(readingId);
                    }
                },
                {
                    label: "📷 ถ่ายใหม่",
                    className: "btn-primary",
                    onClick() {
                        setTimeout(() => {
                            openCameraDialog(
                                readingId,
                                window.__activeMeterId,
                                window.__activeMeterReadingMonth
                            );
                        }, 100);
                    }
                }
            ]
        });

        return;
    }

    // =========================================================
    // OTHER NON-SUCCESS RESULT
    // =========================================================
    if (!isSuccess) {
        openModal({
            title: "⚠️ AI อ่านเลขมิเตอร์ไม่สำเร็จ",
            size: "sm",
            bodyHtml: `
                <div style="text-align:center;padding:12px;">
                    <div style="font-size:48px;margin-bottom:10px;">⚠️</div>

                    <div style="
                        font-size:18px;
                        font-weight:700;
                        color:#dc2626;
                        margin-bottom:10px;
                    ">
                        ไม่สามารถอ่านเลขมิเตอร์ได้
                    </div>

                    <div style="
                        font-size:14px;
                        color:#64748b;
                        line-height:1.7;
                    ">
                        กรุณาถ่ายภาพใหม่ หรือกรอกเลขมิเตอร์ด้วยตนเอง
                    </div>
                </div>
            `,
            buttons: [
                {
                    label: "✏️ กรอกเลขเอง",
                    className: "btn-outline",
                    onClick() {
                        showManualMeterEntryDialog(readingId);
                    }
                },
                {
                    label: "📷 ถ่ายใหม่",
                    className: "btn-primary",
                    onClick() {
                        setTimeout(() => {
                            openCameraDialog(
                                readingId,
                                window.__activeMeterId,
                                window.__activeMeterReadingMonth
                            );
                        }, 100);
                    }
                }
            ]
        });

        return;
    }

    // =========================================================
    // SUCCESS RESULT
    // =========================================================
    const confidenceColor =
        isEstimated
            ? "#d97706"
            : confidence >= 95
                ? "#16a34a"
                : confidence >= 80
                    ? "#f59e0b"
                    : "#dc2626";

    openModal({
        title:
            isEstimated
                ? "⚠️ AI ประเมินเลขมิเตอร์"
                : "AI อ่านเลขมิเตอร์",

        bodyHtml: `
            <div style="text-align:center;padding:10px;">
                <div style="
                    font-size:15px;
                    color:#64748b;
                    margin-bottom:10px;
                ">
                    AI วิเคราะห์ภาพเสร็จแล้ว
                </div>

                <div style="
                    font-size:52px;
                    font-weight:700;
                    color:#2563eb;
                    margin-bottom:8px;
                    letter-spacing:3px;
                ">
                    ${result.blackDigits ?? "-"}
                </div>

                <div style="
                    font-size:15px;
                    color:${confidenceColor};
                    font-weight:600;
                    margin-bottom:8px;
                ">
                    ค่าเลขมิเตอร์ :
                    ${result.meterReading ?? "-"}
                    หน่วย
                </div>

                <div style="
                    font-size:14px;
                    color:#64748b;
                    margin-bottom:12px;
                ">
                    ความมั่นใจเฉลี่ย : ${confidence}%
                    <br>
                    ความมั่นใจต่ำสุด : ${minimumConfidence}%
                </div>

                ${
                    isEstimated
                        ? `
                            <div style="
                                background:#fff7ed;
                                border:1px solid #fdba74;
                                border-radius:10px;
                                padding:12px;
                                margin:12px 0;
                                text-align:left;
                                color:#9a3412;
                                font-size:14px;
                                line-height:1.6;
                            ">
                                <strong>⚠️ มีตัวเลขที่ AI ประเมิน</strong>
                                <br><br>
                                ${estimatedText}
                                <br><br>
                                กรุณาตรวจสอบตัวเลขก่อนยืนยัน
                            </div>
                        `
                        : ""
                }

                <div style="margin-top:16px;text-align:left;">
                    <label
                        for="aiMeterManualValue"
                        style="
                            display:block;
                            font-size:14px;
                            font-weight:600;
                            color:#334155;
                            margin-bottom:6px;
                        "
                    >
                        ค่ามิเตอร์ที่ต้องการบันทึก
                    </label>

                    <input
                        id="aiMeterManualValue"
                        type="number"
                        inputmode="numeric"
                        min="0"
                        step="1"
                        value="${manualValue}"
                        style="
                            width:100%;
                            box-sizing:border-box;
                            padding:12px;
                            border:1px solid #cbd5e1;
                            border-radius:8px;
                            font-size:20px;
                            text-align:center;
                        "
                    />
                </div>

                <div style="
                    margin-top:10px;
                    font-size:12px;
                    color:#64748b;
                ">
                    กด “ยืนยัน” เพื่อบันทึกค่าลงระบบ
                </div>
            </div>
        `,

        buttons: [
            {
                label: "📷 ถ่ายใหม่",
                className: "btn-outline",
                onClick() {
                    setTimeout(() => {
                        openCameraDialog(
                            readingId,
                            window.__activeMeterId,
                            window.__activeMeterReadingMonth
                        );
                    }, 100);
                }
            },

            {
                label: "✓ ยืนยันค่าที่ตรวจสอบแล้ว",
                className: "btn-primary",
                async onClick() {
                    const input = document.querySelector(
                        "#aiMeterManualValue"
                    );

                    const value = input?.value?.trim();

                    if (!value || !/^\d+$/.test(value)) {
                        toast.error(
                            "กรุณาตรวจสอบและกรอกค่ามิเตอร์ให้ถูกต้อง"
                        );
                        return;
                    }

                    await applyReading(
                        readingId,
                        Number(value),
                        result.attemptId
                    );
                }
            }
        ]
    });
}


// ============================================================
// MANUAL METER ENTRY
// ============================================================

function showManualMeterEntryDialog(readingId) {
    openModal({
        title: "✏️ กรอกเลขมิเตอร์",
        size: "sm",

        bodyHtml: `
            <div style="padding:10px;">
                <div style="
                    text-align:center;
                    font-size:14px;
                    color:#64748b;
                    line-height:1.6;
                    margin-bottom:14px;
                ">
                    กรุณากรอกเลขมิเตอร์ที่เห็นจากมิเตอร์จริง
                    <br>
                    ระบบจะบันทึกเป็นค่าที่ผู้ใช้ยืนยัน
                </div>

                <label
                    for="manualMeterValue"
                    style="
                        display:block;
                        font-size:14px;
                        font-weight:600;
                        color:#334155;
                        margin-bottom:6px;
                    "
                >
                    เลขมิเตอร์
                </label>

                <input
                    id="manualMeterValue"
                    type="number"
                    inputmode="numeric"
                    min="0"
                    step="1"
                    placeholder="เช่น 179"
                    style="
                        width:100%;
                        box-sizing:border-box;
                        padding:13px;
                        border:1px solid #cbd5e1;
                        border-radius:8px;
                        font-size:22px;
                        text-align:center;
                    "
                />
            </div>
        `,

        buttons: [
            {
                label: "ยกเลิก",
                className: "btn-outline",
                onClick() {}
            },

            {
                label: "✓ บันทึกเลขนี้",
                className: "btn-primary",
                async onClick() {
                    const input = document.querySelector(
                        "#manualMeterValue"
                    );

                    const value = input?.value?.trim();

                    if (!value || !/^\d+$/.test(value)) {
                        toast.error(
                            "กรุณากรอกเลขมิเตอร์ให้ถูกต้อง"
                        );
                        return;
                    }

                    await applyReading(
                        readingId,
                        Number(value),
                        null
                    );
                }
            }
        ]
    });
}


// ============================================================
// APPLY READING
// ============================================================


async function applyReading(

    readingId,

    value,

    attemptId = null

) {



    console.log(

        "================================"

    );



    console.log(

        "📝 APPLY AI READING"

    );



    console.log(

        "ReadingID:",

        readingId

    );



    console.log(

        "Value:",

        value

    );



    console.log(

        "AttemptID:",

        attemptId

    );



    console.log(

        "================================"

    );





    // ==========================================================

    // Validate ReadingID

    // ==========================================================



    if (

        readingId === undefined ||

        readingId === null ||

        readingId === ""

    ) {



        toast.error(

            "ไม่พบ ReadingID"

        );



        return;

    }





    // ==========================================================

    // Validate Value

    // ==========================================================



    const numericValue =

        Number(value);





    if (

        !Number.isFinite(numericValue) ||

        numericValue < 0 ||

        !Number.isInteger(numericValue)

    ) {



        toast.error(

            "ค่ามิเตอร์ไม่ถูกต้อง"

        );



        return;

    }





    // ==========================================================

    // Validate AttemptID

    // ==========================================================



    if (

        attemptId !== null &&

        attemptId !== undefined &&

        (

            !Number.isInteger(

                Number(attemptId)

            ) ||

            Number(attemptId) <= 0

        )

    ) {



        console.warn(

            "⚠️ AttemptID ไม่ถูกต้อง:",

            attemptId

        );



        attemptId = null;

    }





    // ==========================================================

    // STEP 1

    // บันทึก CurrentReading + AttemptID ลง Backend / TiDB

    // ==========================================================



    try {



        console.log(

            "💾 กำลังบันทึก CurrentReading ลงระบบ..."

        );



        console.log(

            "💾 AttemptID ที่ยืนยัน:",

            attemptId

        );





        const updateResponse =

            await updateMeterReading(



                readingId,



                {



                    CurrentReading:

                        numericValue,



                    Status:

                        "Verified",



                    AttemptID:

                        attemptId !== null

                            ? Number(attemptId)

                            : null



                }



            );





        console.log(

            "================================"

        );



        console.log(

            "✅ METER READING UPDATED"

        );



        console.log(

            "Response:",

            updateResponse

        );



        console.log(

            "================================"

        );





        // ======================================================

        // STEP 2

        // อัปเดตค่าบนหน้าเว็บหลังจาก Backend สำเร็จเท่านั้น

        // ======================================================



        const input =

            document.querySelector(

                `.current-reading[data-id="${readingId}"]`

            );





        if (!input) {



            console.warn(

                "⚠️ ไม่พบ Current Reading Input ในหน้าเว็บ:",

                readingId

            );



        }



        else {



            input.value =

                numericValue;





            input.dispatchEvent(



                new Event(

                    "input",

                    {

                        bubbles: true

                    }

                )



            );



        }





        // ======================================================

        // STEP 3

        // แจ้งผู้ใช้

        // ======================================================



        toast.success(

            `บันทึกเลขมิเตอร์ ${numericValue} เรียบร้อยแล้ว`

        );





        // ======================================================

        // STEP 4

        // ปิด Result Modal

        // ======================================================



        closeModal();





        console.log(

            "🟢 บันทึกเลขมิเตอร์สำเร็จ"

        );





        console.log(

            "🟢 Attempt ที่เลือก:",

            attemptId

        );



    }





    catch (error) {



        console.error(

            "❌ UPDATE METER READING ERROR:",

            error

        );





        // สำคัญ:

        // ถ้า Backend บันทึกไม่สำเร็จ

        // ห้ามหลอกผู้ใช้ว่าแก้ไขสำเร็จ



        toast.error(

            error?.message ||

            "ไม่สามารถบันทึกเลขมิเตอร์ได้"

        );



    }



}