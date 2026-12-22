import { parseBillDate } from "./billDate.js";

const SERVICE_UUID = "49535343-fe7d-4ae5-8fa9-9fafd205e455";
const WRITE_UUID = "49535343-8841-43f4-a8d4-ecbe34729bb3";
const WIDTH = 384;
const WIDTH_BYTES = 48;
const WRITE_LIMIT = 56;
const ROW_DELAY_MS = 180;  // Modest reduction; verify on a 3-part receipt before production.
const COMMAND_DELAY_MS = 150;
const QR_CHUNK_BYTES = 40;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

let cachedDevice = null;
let cachedCharacteristic = null;

export function hasDirectBleSupport() {
    return Boolean(navigator.bluetooth?.requestDevice);
}

// MUST be invoked in the synchronous click handler: requestDevice needs a user gesture.
export async function connectMP210Direct() {
    if (cachedDevice?.gatt?.connected && cachedCharacteristic) {
        return cachedCharacteristic;
    }

    if (!hasDirectBleSupport()) {
        throw new Error("เบราว์เซอร์นี้ใช้ Bluetooth จากเว็บไม่ได้: iPhone ให้เปิดเว็บไซต์ผ่าน Bluefy");
    }

    const device = await navigator.bluetooth.requestDevice({
        filters: [{ namePrefix: "MP210" }],
        optionalServices: [SERVICE_UUID]
    });

    device.addEventListener("gattserverdisconnected", () => {
        cachedCharacteristic = null;
    });

    const server = await device.gatt.connect();
    const service = await server.getPrimaryService(SERVICE_UUID);
    const characteristic = await service.getCharacteristic(WRITE_UUID);

    if (!characteristic.properties.write) {
        throw new Error("MP210 ไม่เปิดรับ Write with Response");
    }

    cachedDevice = device;
    cachedCharacteristic = characteristic;
    return characteristic;
}

async function write(characteristic, bytes, band19 = false) {
    if (!cachedDevice?.gatt?.connected) {
        throw new Error("เครื่อง MP210 หลุดการเชื่อมต่อ");
    }

    if (!(bytes instanceof Uint8Array) || bytes.length > (band19 ? 152 : WRITE_LIMIT) || bytes.length < 1) {
        throw new Error("คำสั่ง Bluetooth มีขนาดไม่ถูกต้อง");
    }
    // Tested V4/V5 with response; do not change to writeWithoutResponse.
    if (typeof characteristic.writeValueWithResponse === "function") {
        await characteristic.writeValueWithResponse(bytes);
    } else {
        await characteristic.writeValue(bytes);
    }
}

async function cmd(characteristic, ...bytes) {
    await write(characteristic, Uint8Array.from(bytes));
    await sleep(COMMAND_DELAY_MS);
}

function rasterRows(canvas) {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const pixels = context.getImageData(0, 0, WIDTH, canvas.height).data;
    const rows = [];

    for (let y = 0; y < canvas.height; y++) {
        const bytes = new Uint8Array(8 + WIDTH_BYTES);
        bytes.set([0x1d, 0x76, 0x30, 0x00, WIDTH_BYTES, 0x00, 0x01, 0x00]);

        let ink = false;
        for (let x = 0; x < WIDTH; x++) {
            const p = (y * WIDTH + x) * 4;
            const gray = (pixels[p] * 299 + pixels[p + 1] * 587 + pixels[p + 2] * 114) / 1000;
            if (pixels[p + 3] > 127 && gray < 145) {
                bytes[8 + (x >>> 3)] |= 0x80 >> (x & 7);
                ink = true;
            }
        }
        rows.push(ink ? bytes : null);
    }
    return rows;
}

function numberLabel(value) {
    if (value === null || value === undefined || value === "") return "-";
    const n = Number(value);
    return Number.isFinite(n)
        ? n.toLocaleString("th-TH", { maximumFractionDigits: 3 })
        : "-";
}

async function nativeQrGeneral(characteristic, dataText, fast = false) {
    const qrCommand = fast ? async (device, ...bytes) => {
        await write(device, Uint8Array.from(bytes));
        await sleep(60);
    } : cmd;
    const bytes = new TextEncoder().encode(dataText);
    const size = bytes.length + 3;
    if (!bytes.length || bytes.length > 350) {
        throw new Error("ข้อมูล QR บิล ยาวเกินกว่าคำสั่งรองรับ");
    }
    await qrCommand(characteristic, 0x1b, 0x61, 0x01);
    await qrCommand(characteristic, 0x1d, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00);
    await qrCommand(characteristic, 0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 0x05);
    await qrCommand(characteristic, 0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31);

    const store = new Uint8Array(8 + bytes.length);
    store.set([0x1d, 0x28, 0x6b, size & 255, size >> 8, 0x31, 0x50, 0x30]);
    store.set(bytes, 8);
    for (let i = 0; i < store.length; i += QR_CHUNK_BYTES) {
        await write(characteristic, store.slice(i, i + QR_CHUNK_BYTES));
        await sleep(fast ? 80 : 220);
    }
    await sleep(fast ? 200 : 500);
    await qrCommand(characteristic, 0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30);
    await sleep(fast ? 600 : 850);
    await qrCommand(characteristic, 0x1b, 0x61, 0x00);
}

const INVOICE58_MARGIN = 19;

function invoice58QrUrl(bill) {
    const token = String(bill?.PublicToken ?? "").trim();

    if (!/^[a-f0-9]{64}$/i.test(token)) {
        throw new Error(
            "ไม่สามารถสร้าง QR เปิดบิล: PublicToken ไม่ถูกต้อง"
        );
    }

    const configured = String(
        import.meta.env?.VITE_RESIDENT_BASE_URL || ""
    ).trim();

    if (!configured) {
        throw new Error(
            "กรุณาตั้งค่า VITE_RESIDENT_BASE_URL สำหรับสร้าง QR"
        );
    }

    const url = new URL(configured);

    if (
        !["https:", "http:"].includes(url.protocol) ||
        url.username ||
        url.password
    ) {
        throw new Error(
            "URL เว็บไซต์ลูกบ้านไม่ถูกต้อง"
        );
    }

    url.searchParams.set("page", "public-bill");
    url.searchParams.set("token", token);

    return url.toString();
}

function invoice58Text(value, fallback = "-") {
    return value === null || value === undefined || String(value).trim() === ""
        ? fallback : String(value);
}

function invoice58MeterNumber(value) {
    return numberLabel(value);
}

function invoice58Rate(bill) {
    const defined = bill.PricePerUnit ?? bill.RatePerUnit;
    if (defined !== null && defined !== undefined && defined !== "" && Number.isFinite(Number(defined))) {
        return { value: numberLabel(defined) + " บาท/หน่วย", inferred: false };
    }
    // This field is display-only. Never change the bill amount or bill calculation.
    const usage = Number(bill.UsageUnit);
    const amount = Number(bill.Amount);
    if (Number.isFinite(usage) && usage > 0 && Number.isFinite(amount)) {
        const rate = amount / usage;
        // The current village tariff is 6 THB/unit. Only label it as such
        // when the confirmed bill arithmetic supports that exact rate.
        if (Math.abs(rate - 6) < 0.000001) {
            return { value: "6 บาท/หน่วย", inferred: false };
        }
        return { value: rate.toLocaleString("th-TH", { maximumFractionDigits: 2 }) + " บาท/หน่วย", inferred: true };
    }
    return { value: "-", inferred: false };
}

function invoice58Canvas(bill, part) {
    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = part === "header" ? 3200 : 650; // Capacity for wrapped labels and names.
    const c = canvas.getContext("2d", { willReadFrequently: true });
    if (!c) throw new Error("ไม่สามารถสร้างภาพใบแจ้งค่าน้ำได้");
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, canvas.width, canvas.height);
    let y = 12;

    // iOS Bluefy/WebKit was visibly clipping *right/center aligned Thai*.
    // Draw every string LEFT aligned into a transparent offscreen canvas;
    // measure its actual ink pixels, then stamp them into the required position.
    // Do not rely on textAlign=right/center or fillText's maxWidth on iOS.
    function stamp(value, x, centerY, size, bold = false, align = "left", maxWidth = 340) {
        const source = invoice58Text(value, "");
        if (!source) return;
        const tmp = document.createElement("canvas");
        tmp.width = 1100;
        tmp.height = 104; // Preserve tall Thai vowels and tone marks in the source bitmap.
        const t = tmp.getContext("2d", { willReadFrequently: true });
        if (!t) throw new Error("ไม่สามารถสร้างภาพข้อความสำหรับพิมพ์ได้");
        t.clearRect(0, 0, tmp.width, tmp.height);
        t.font = `${bold ? "700 " : ""}${size}px "Thonburi", "Noto Sans Thai", Tahoma, sans-serif`;
        t.textAlign = "left";
        t.textBaseline = "middle";
        t.fillStyle = "#000000";
        t.fillText(source, 20, tmp.height / 2);
        const pix = t.getImageData(0, 0, tmp.width, tmp.height);
        let minX = tmp.width, maxX = -1, minY = tmp.height, maxY = -1;
        for (let py = 0; py < pix.height; py++) {
            for (let px = 0; px < pix.width; px++) {
                if (pix.data[(py * pix.width + px) * 4 + 3] > 55) {
                    if (px < minX) minX = px;
                    if (px > maxX) maxX = px;
                    if (py < minY) minY = py;
                    if (py > maxY) maxY = py;
                }
            }
        }
        if (maxX < minX || maxY < minY) return;
        const srcW = maxX - minX + 1;
        const srcH = maxY - minY + 1;
        const factor = Math.min(1, maxWidth / srcW);
        const dstW = srcW * factor;
        const dstH = srcH * factor;
        const dx = align === "right" ? x - dstW : align === "center" ? x - dstW / 2 : x;
        c.drawImage(tmp, minX, minY, srcW, srcH, dx, centerY - dstH / 2, dstW, dstH);
    }
    function rule(gap = 9, thickness = 2) {
        y += gap;
        c.fillStyle = "#000";
        c.fillRect(INVOICE58_MARGIN, Math.round(y), WIDTH - 2 * INVOICE58_MARGIN, thickness);
        y += gap + thickness;
    }
    function centered(text, size = 22, bold = false, h = 38) {
        stamp(text, WIDTH / 2, y + h / 2, size, bold, "center", WIDTH - INVOICE58_MARGIN * 2);
        y += h;
    }
    function fragments(value, width, size = 22, bold = true) {
        const source = invoice58Text(value);
        // Prefer Thai word boundaries for orderly layout; use graphemes only
        // when a single word is wider than the available column.
        const words = typeof Intl.Segmenter === "function"
            ? Array.from(new Intl.Segmenter("th", { granularity: "word" }).segment(source), v => v.segment)
            : source.split(/(\s+|-)/u);
        const tmp = document.createElement("canvas").getContext("2d");
        if (!tmp) throw new Error("ไม่สามารถวัดข้อความบนใบแจ้งค่าน้ำได้");
        tmp.font = `${bold ? "700 " : ""}${size}px "Thonburi", "Noto Sans Thai", Tahoma, sans-serif`;
        const lines = [];
        let run = "";
        // A small safety margin accounts for font rasterization differences on iOS.
        const limit = width - 5;
        const append = (unit) => {
            if (run && tmp.measureText(run + unit).width > limit) {
                lines.push(run.trimEnd());
                run = unit.trimStart();
            } else {
                run += unit;
            }
            if (tmp.measureText(run).width > limit) {
                throw new Error("ข้อความหนึ่งตัวกว้างเกินพื้นที่ใบแจ้งค่าน้ำ");
            }
        };
        for (const word of words) {
            if (tmp.measureText(word).width <= limit) {
                append(word);
            } else {
                const units = typeof Intl.Segmenter === "function"
                    ? Array.from(new Intl.Segmenter("th", { granularity: "grapheme" }).segment(word), v => v.segment)
                    : Array.from(word);
                for (const unit of units) append(unit);
            }
        }
        if (run) lines.push(run.trimEnd());
        return lines.length ? lines : ["-"];
    }
    function pair(label, value, options = {}) {
        // 44 dots leaves room for Thai vowel/tone stacking and a clear row gap.
        const h = 44;
        const labelBold = Boolean(options.labelBold);
        const valueBold = options.bold !== false;
        const labelLines = fragments(label, 158, 21, labelBold);
        const valueLines = fragments(value, 166, 22, valueBold);
        // Long names/codes are given the full width rather than squeezed into
        // a narrow right column with unnatural mid-word breaks.
        if (labelLines.length > 2 || valueLines.length > 2) {
            const whole = WIDTH - 2 * INVOICE58_MARGIN;
            const fullLabel = fragments(label, whole, 21, labelBold);
            const fullValue = fragments(value, whole, 22, valueBold);
            fullLabel.forEach((t, i) => {
                stamp(t, INVOICE58_MARGIN, y + i * h + h / 2, 21, labelBold, "left", whole);
            });
            y += fullLabel.length * h;
            fullValue.forEach((t, i) => {
                stamp(t, INVOICE58_MARGIN, y + i * h + h / 2, 22, valueBold, "left", whole);
            });
            y += fullValue.length * h;
            return;
        }
        const count = Math.max(labelLines.length, valueLines.length);
        // No character or line is suppressed. The page grows to fit real data.
        labelLines.forEach((t, i) => {
            stamp(t, INVOICE58_MARGIN, y + i * h + h / 2, 21, labelBold, "left", 158);
        });
        valueLines.forEach((t, i) => {
            stamp(t, WIDTH - INVOICE58_MARGIN, y + i * h + h / 2, 22, valueBold, "right", 166);
        });
        y += count * h;
    }
    function heading(label) {
        // The V7 solid black bar printed with severe banding on the MP210.
        // Use a high-contrast text heading with rules instead; far less ink.
        rule(4, 2);
        centered(label, 25, true, 35);
        rule(2, 2);
    }
    if (part === "header") {
        // Lightweight water-drop outline (avoids a thick black thermal block).
        c.strokeStyle = "#000";
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(50, 29);
        c.bezierCurveTo(40, 48, 25, 70, 25, 83);
        c.bezierCurveTo(25, 115, 76, 115, 76, 83);
        c.bezierCurveTo(76, 69, 59, 44, 50, 29);
        c.stroke();
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(93, 24); c.lineTo(93, 112); c.stroke();
        stamp("ใบแจ้งค่าน้ำประปา", 241, 57, 27, true, "center", 270);
        stamp("ประปาหมู่บ้านโสกเดื่อ", 241, 91, 19, true, "center", 270);
        y = 116;
        if (bill.PrintTest) centered("ทดสอบพิมพ์ - ห้ามใช้ชำระเงิน", 19, true, 31);
        rule(3, 2);
        pair("เลขที่บิล", invoice58Text(bill.BillID));
        pair("รอบบิล", monthLabel(bill.BillingMonth));
        pair("รหัสลูกบ้าน", invoice58Text(bill.CustomerCode));
        pair("ผู้ใช้น้ำ", invoice58Text(bill.CustomerName));
        heading("รายละเอียดการใช้น้ำ");
        const replaced = bill.IsMeterReplacement === true || Number(bill.IsMeterReplacement) === 1;
        if (replaced) {
            centered("มิเตอร์เก่า", 21, true, 35);
            pair("เลขมิเตอร์ก่อน", invoice58MeterNumber(bill.OldPreviousReading));
            pair("เลขสุดท้าย", invoice58MeterNumber(bill.OldFinalReading));
            pair("ใช้น้ำ (เก่า)", invoice58MeterNumber(bill.OldMeterUsage) + " หน่วย");
            centered("มิเตอร์ใหม่", 21, true, 35);
            pair("เลขเริ่มต้น", invoice58MeterNumber(bill.NewInitialReading));
            pair("เลขมิเตอร์ล่าสุด", invoice58MeterNumber(bill.CurrentReading));
            pair("ใช้น้ำ (ใหม่)", invoice58MeterNumber(bill.NewMeterUsage) + " หน่วย");
        } else {
            pair("เลขมิเตอร์ก่อน", invoice58MeterNumber(bill.PreviousReading));
            pair("เลขมิเตอร์ปัจจุบัน", invoice58MeterNumber(bill.CurrentReading));
        }
        pair("ปริมาณน้ำที่ใช้", invoice58MeterNumber(bill.UsageUnit) + " หน่วย");
        const rate = invoice58Rate(bill);
        pair(rate.inferred ? "เฉลี่ยต่อหน่วย" : "อัตราค่าน้ำ", rate.value);
        rule(6, 2);
        stamp(bill.Status === "Paid" ? "ชำระแล้ว" : "ยอดชำระ", INVOICE58_MARGIN, y + 24, 26, true, "left", 149);
        stamp(money(bill.Amount) + " บาท", WIDTH - INVOICE58_MARGIN, y + 24, 26, true, "right", 180);
        y += 44;
        rule(6, 2);
        if (bill.Status === "Paid") {
            centered("สถานะ: ชำระแล้ว", 22, true, 36);
        } else if (bill.Status === "PendingVerification") {
            centered("สถานะ: รอตรวจสอบการชำระเงิน", 21, true, 36);
        } else {
            centered("ครบกำหนด " + dateLabel(bill.DueDate), 21, true, 36);
        }
        rule(4, 2);
    } else {
        centered(bill.PrintTest ? "QR ทดสอบ - ไม่ใช่ลิงก์ชำระเงิน" : bill.Status === "Paid" ? "สแกนเพื่อดูบิลที่ชำระแล้ว" : "สแกนเพื่อดูบิลและชำระเงิน", 22, true, 39);
        rule(6, 2);
        centered("สแกนแล้วไม่พบบิล?", 21, true, 35);
        centered("กรุณาเข้าสู่ระบบ", 19, false, 31);
        centered("หรือสมัครสมาชิกผ่าน LINE", 19, false, 31);
        centered("และเชื่อมบัญชีผู้ใช้น้ำกับบ้านของท่าน", 19, false, 33);
        centered("หากยังไม่พบบิล โปรดติดต่อเจ้าหน้าที่", 19, false, 32);
        const contactPhone = invoice58Text(bill.SupportPhone, "0659648637");
        if (/^[0-9+\-\s]{7,18}$/.test(contactPhone)) {
            centered("โทร. " + contactPhone, 24, true, 44);
        }
    }
    if (y > canvas.height - 16) throw new Error("ข้อมูลใบแจ้งค่าน้ำยาวเกินพื้นที่ภาพ: ยกเลิกก่อนส่ง Bluetooth");
    const clipped = document.createElement("canvas");
    clipped.width = WIDTH;
    // Retain the same initial top trim. The footer and QR feed remain unchanged.
    const topTrim = part === "header" ? 14 : 0;
    clipped.height = Math.ceil(y + 10 - topTrim);
    const dest = clipped.getContext("2d", { willReadFrequently: true });
    dest.fillStyle = "#fff";
    dest.fillRect(0, 0, clipped.width, clipped.height);
    dest.drawImage(canvas, 0, -topTrim);
    return clipped;
}

async function invoice58Feed(characteristic, dots) {
    let remaining = dots;
    while (remaining > 0) {
        const count = Math.min(remaining, 180);
        await write(characteristic, Uint8Array.from([0x1b, 0x4a, count]));
        await sleep(50);
        remaining -= count;
    }
}

// V19: up to three ink rows in one write.
async function sendBand19(characteristic, canvas) {
    const rows = rasterRows(canvas);
    let sent = 0;
    for (let y = 0; y < rows.length;) {
        const ink = Boolean(rows[y]);
        let count = 1;
        while (count < (ink ? 3 : 12) && y + count < rows.length &&
               Boolean(rows[y + count]) === ink) count++;
        const width = ink ? WIDTH_BYTES : 4;
        const packet = new Uint8Array(8 + width * count);
        packet.set([29,118,48,0,width,0,count,0]);
        if (ink) for (let i = 0; i < count; i++) {
            const row = rows[y+i];
            if (row.length !== 56 || ![29,118,48,0,48,0,1,0].every((n,k)=>row[k]===n))
                throw new Error("รูปแบบแถวภาพผิด");
            packet.set(row.subarray(8),8+i*width);
        }
        await write(characteristic, packet, true);
        y += count;
        sent++;
        let delay = ink ? 62 : 65;
        if (sent % 16 === 0) {
            delay += 180;
        }
        if (y === rows.length) delay += 180;
        await sleep(delay);
    }
}

const money = n => Number(n).toLocaleString("th-TH",{minimumFractionDigits:2,maximumFractionDigits:2});
function localDate(value, options) {
    const d = parseBillDate(value);
    if (!Number.isFinite(d.getTime())) throw new Error("วันที่ในบิลไม่ถูกต้อง");
    return d.toLocaleDateString("th-TH-u-ca-buddhist",{timeZone:"Asia/Bangkok", ...options});
}
const monthLabel = v => localDate(v,{month:"long",year:"numeric"});
const dateLabel = v => localDate(v,{day:"numeric",month:"short",year:"numeric"});

function validate(bill, report) {
    if (!bill || !bill.BillID || !String(bill.Amount ?? "").trim() || !Number.isFinite(Number(bill.Amount)) || Number(bill.Amount)<0) {
        throw new Error("ข้อมูลบิลสำหรับพิมพ์ไม่ครบ");
    }
    const allowedStatuses = [
        "Paid",
        "Unpaid",
        "Overdue",
        "PendingVerification"
    ];

    if (!allowedStatuses.includes(bill.Status)) {
        throw new Error("สถานะบิลไม่พร้อมพิมพ์: " + bill.Status);
    }
    // Never print an incomplete invoice with hidden/placeholder customer fields.
    const required = [
        ["รหัสลูกบ้าน", bill.CustomerCode],
        ["ชื่อผู้ใช้น้ำ", bill.CustomerName],
        ["รอบบิล", bill.BillingMonth],
        ["ปริมาณน้ำที่ใช้", bill.UsageUnit]
    ];
    const replaced = bill.IsMeterReplacement === true || Number(bill.IsMeterReplacement) === 1;
    if (replaced) {
        required.push(
            ["เลขมิเตอร์ก่อนเปลี่ยน", bill.OldPreviousReading],
            ["เลขสุดท้ายมิเตอร์เก่า", bill.OldFinalReading],
            ["หน่วยน้ำมิเตอร์เก่า", bill.OldMeterUsage],
            ["เลขเริ่มต้นมิเตอร์ใหม่", bill.NewInitialReading],
            ["เลขมิเตอร์ล่าสุด", bill.CurrentReading],
            ["หน่วยน้ำมิเตอร์ใหม่", bill.NewMeterUsage]
        );
    } else {
        required.push(["เลขมิเตอร์ก่อน", bill.PreviousReading], ["เลขมิเตอร์ปัจจุบัน", bill.CurrentReading]);
    }
    if (bill.Status !== "Paid") required.push(["วันครบกำหนด", bill.DueDate]);
    for (const [name, value] of required) {
        if (value === null || value === undefined || String(value).trim() === "") {
            throw new Error("ยกเลิกการพิมพ์: ขาดข้อมูล " + name);
        }
    }
    report("ตรวจข้อมูลบิลและลิงก์ QR...");
    const contactPhone = invoice58Text(bill.SupportPhone, "");
    if (contactPhone && !/^[0-9+\-\s]{7,18}$/.test(contactPhone)) {
        throw new Error("ยกเลิกการพิมพ์: เบอร์ติดต่อไม่ถูกต้อง");
    }
    for (const [key, value] of required) {
        if (/มิเตอร์|หน่วยน้ำ|ปริมาณน้ำ|เลขสุดท้าย/.test(key) && !Number.isFinite(Number(value))) throw new Error("ตรวจสอบ " + key);
    }
    monthLabel(bill.BillingMonth);
    if (bill.Status !== "Paid") dateLabel(bill.DueDate);
    return invoice58QrUrl(bill);
}

let printing = false;
export async function outputBill(data, pdf, report = () => {}) {
    if (printing) throw new Error("กำลังส่งงานพิมพ์ กรุณารอ");
    printing = true;
    try {
        // A direct click must request Bluetooth before awaiting the detail API.
        const deferred = typeof data === "function";
        const earlyCharacteristic = deferred && !pdf ? await connectMP210Direct() : null;
        if (deferred) data = await data();
        const bill = {...data, BillingMonth:data.BillingMonth ?? data.BillMonth,
            Amount:data.Amount ?? data.TotalAmount, PricePerUnit:data.PricePerUnit ?? data.RatePerUnit,
            PrintTest:!String(import.meta.env?.VITE_RESIDENT_BASE_URL || "").trim(),
            SupportPhone:String(import.meta.env?.VITE_MP210_PHONE || "0659648637").trim()};
        const link = validate(bill, report);
        const characteristic = pdf ? null : (earlyCharacteristic || await connectMP210Direct());
        return await renderOutput(bill, link, characteristic, report);
    } finally { printing = false; }
}

async function renderOutput(bill, link, characteristic, report) {
    if (document.fonts?.ready) await document.fonts.ready;

    // Pre-render both canvas sections before the printer starts printing.
    const upper = invoice58Canvas(bill, "header");
    const lower = invoice58Canvas(bill, "footer");
    if (!characteristic) {
        const [{jsPDF}, {default:qr}] = await Promise.all([import("jspdf"), import("qrcode")]);
        const page = await makePdfPage(upper, lower, link, qr);
        const file = new jsPDF({unit:"mm",format:[58,page.height],orientation:"portrait"});
        addPdfPage(file,page,bill,link);
        file.save("bill-"+bill.BillID+".pdf");
        report("สร้าง PDF แล้ว");
        return;
    }
    report("กำลังพิมพ์ใบแจ้งค่าน้ำ...");
    await cmd(characteristic, 0x1b, 0x40);
    await sendBand19(characteristic, upper);
    await invoice58Feed(characteristic, 22);
    await nativeQrGeneral(characteristic, link, true);
    await invoice58Feed(characteristic, 15);
    await sendBand19(characteristic, lower);
    await invoice58Feed(characteristic, 180);
    report("ส่งงานพิมพ์แล้ว กรุณาตรวจใบแจ้งค่าน้ำ");
    return { billId: String(bill.BillID), qrUrl: link, amount: Number(bill.Amount), parts: 1 };
}

async function makePdfPage(upper, lower, link, qr) {
    return {upper, lower, qrImage: await qr.toDataURL(link,{scale:8,margin:4}), height:(upper.height+lower.height)/8+40};
}
function addPdfPage(file,page,bill,link) {
    const {upper,lower,qrImage}=page;
    const y=upper.height/8+6;
    file.addImage(upper.toDataURL("image/png"),"PNG",5,4,48,upper.height/8);
    file.addImage(qrImage,"PNG",16,y,26,26);
    if (!bill.PrintTest) file.link(16,y,26,26,{url:link});
    file.addImage(lower.toDataURL("image/png"),"PNG",5,y+28,48,lower.height/8);
}
export async function exportMonth58(ids, fetchDetail, month, report=()=>{}) {
    if (printing) throw new Error("กำลังส่งงานพิมพ์ กรุณารอ");
    if (!ids.length) throw new Error("ไม่มีบิลที่พร้อมพิมพ์ในเดือนนี้");
    printing=true;
    try {
        const [{jsPDF},{default:qr}]=await Promise.all([import("jspdf"),import("qrcode")]);
        if(document.fonts?.ready) await document.fonts.ready;
        let file;
        for (const [i,id] of ids.entries()) {
            report(`กำลังสร้าง PDF ${i+1}/${ids.length}`);
            const data=await fetchDetail(id);
            const bill={...data,BillingMonth:data.BillingMonth??data.BillMonth,Amount:data.Amount??data.TotalAmount,PricePerUnit:data.PricePerUnit??data.RatePerUnit,PrintTest:!String(import.meta.env?.VITE_RESIDENT_BASE_URL||"").trim(),SupportPhone:String(import.meta.env?.VITE_MP210_PHONE||"0659648637").trim()};
            const link=validate(bill,()=>{});
            const page=await makePdfPage(invoice58Canvas(bill,"header"),invoice58Canvas(bill,"footer"),link,qr);
            if(!file) file=new jsPDF({unit:"mm",format:[58,page.height],orientation:"portrait"});
            else file.addPage([58,page.height],"portrait");
            addPdfPage(file,page,bill,link);
        }
        file.save(`billing-58mm-${month}.pdf`);
    } finally {printing=false;}
}
