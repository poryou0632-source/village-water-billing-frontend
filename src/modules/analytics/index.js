
// src/modules/analytics/index.js
import "./analytics.css";
import { fetchOcrEvaluation } from "../../api/verificationApi.js";
import Chart from "chart.js/auto";

export function mountAnalyticsModule(root) {
  let disposed = false;
  let evaluationChart = null;
  let comparisonChart = null;
  let requestId = 0;

  root.innerHTML = `
    <div class="module-header">
      <div>
        <h2>รายงานและวิเคราะห์ข้อมูล</h2>
        <p>ผลการประเมินความถูกต้องของระบบ OCR</p>
      </div>
      <button type="button" id="refreshOcrEvaluation">
        รีเฟรชข้อมูล
      </button>
    </div>

    <div id="ocrEvaluationMessage" class="card" role="status">
      กำลังโหลดข้อมูล...
    </div>

    <section id="ocrEvaluationContent" hidden>
      <div class="analytics-summary">
        <div class="card analytics-metric">
          <span>รายการที่ตรวจสอบแล้ว</span>
          <strong id="totalVerified">-</strong>
          <small>รายการที่มีค่าจริงสำหรับประเมิน</small>
        </div>

        <div class="card analytics-metric">
          <span>OCR อ่านสำเร็จ</span>
          <strong id="ocrSuccessCount">-</strong>
          <small id="ocrSuccessRate">-</small>
        </div>

        <div class="card analytics-metric">
          <span>อ่านตรงกับค่าจริง</span>
          <strong id="exactMatchCount">-</strong>
          <small id="exactMatchRate">-</small>
        </div>

        <div class="card analytics-metric">
          <span>Accuracy เมื่อ OCR อ่านสำเร็จ</span>
          <strong id="accuracyWhenSuccess">-</strong>
          <small>ความถูกต้องเฉพาะรายการที่อ่านสำเร็จ</small>
        </div>

        <div class="card analytics-metric">
          <span>CER</span>
          <strong id="cerRate">-</strong>
          <small>อัตราความคลาดเคลื่อนระดับตัวอักษร</small>
        </div>
      </div>

      <div class="analytics-chart-grid">
        <div class="card analytics-chart-card">
          <h3>ภาพรวมผล OCR</h3>
          <p>จำนวนรายการที่อ่านสำเร็จและไม่สำเร็จ</p>
          <div class="analytics-chart-container">
            <canvas
              id="ocrEvaluationChart"
              role="img"
              aria-label="กราฟวงกลมแสดงผล OCR"
            ></canvas>
          </div>
        </div>

        <div class="card analytics-chart-card">
          <h3>ผลการเปรียบเทียบค่ามิเตอร์</h3>
          <p>เปรียบเทียบค่าที่ AI อ่านกับค่าที่เจ้าหน้าที่ยืนยัน</p>
          <div class="analytics-chart-container">
            <canvas
              id="ocrComparisonChart"
              role="img"
              aria-label="กราฟแท่งแสดงผลเปรียบเทียบ OCR"
            ></canvas>
          </div>
        </div>
      </div>

      <div class="card analytics-table-card">
        <h3>รายละเอียดผลการประเมิน OCR</h3>
        <p>เปรียบเทียบค่าที่ AI อ่านกับค่าที่เจ้าหน้าที่ยืนยัน</p>

        <div class="analytics-table-wrap">
          <table class="analytics-table">
            <thead>
              <tr>
                <th>Attempt ID</th>
                <th>Reading ID</th>
                <th>ค่า OCR</th>
                <th>ค่าที่ตรวจสอบ</th>
                <th>ผลเปรียบเทียบ</th>
                <th>ความมั่นใจ</th>
              </tr>
            </thead>
            <tbody id="ocrEvaluationRows"></tbody>
          </table>
        </div>
      </div>
    </section>
  `;

  const message = root.querySelector("#ocrEvaluationMessage");
  const content = root.querySelector("#ocrEvaluationContent");
  const refreshButton = root.querySelector("#refreshOcrEvaluation");

  const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);

  const formatNumber = (value, digits = 2) => {
    if (
      value === null ||
      value === undefined ||
      value === "" ||
      !Number.isFinite(Number(value))
    ) {
      return "-";
    }

    return Number(value).toLocaleString("th-TH", {
      maximumFractionDigits: digits
    });
  };

  const formatPercent = (value) => {
    if (value === null || value === undefined || value === "") {
      return "-";
    }

    return `${formatNumber(value)}%`;
  };

  function destroyCharts() {
    if (evaluationChart) {
      evaluationChart.destroy();
      evaluationChart = null;
    }

    if (comparisonChart) {
      comparisonChart.destroy();
      comparisonChart = null;
    }
  }

  function renderCharts(metrics) {
    destroyCharts();

    const successCount = Number(metrics.ocrSuccessCount) || 0;
    const failureCount = Number(metrics.ocrFailureCount) || 0;
    const exactCount = Number(metrics.exactMatchCount) || 0;
    const mismatchCount = Math.max(0, successCount - exactCount);

    const evaluationCanvas = root.querySelector("#ocrEvaluationChart");
    const comparisonCanvas = root.querySelector("#ocrComparisonChart");

    evaluationChart = new Chart(evaluationCanvas, {
      type: "doughnut",
      data: {
        labels: ["อ่านสำเร็จ", "อ่านไม่สำเร็จ"],
        datasets: [{
          data: [successCount, failureCount],
          backgroundColor: ["#10b981", "#f59e0b"],
          borderColor: ["#ffffff", "#ffffff"],
          borderWidth: 4,
          hoverOffset: 7
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "72%",
        plugins: {
          legend: {
            position: window.innerWidth <= 520 ? "bottom" : "bottom",
            labels: {
              usePointStyle: true,
              pointStyle: "circle",
              boxWidth: 8,
              boxHeight: 8,
              padding: 8,
              font: {
                size: window.innerWidth <= 520 ? 9 : 11
              }
            }
          },
          tooltip: {
            callbacks: {
              label(context) {
                return `${context.label}: ${context.parsed} รายการ`;
              }
            }
          }
        }
      }
    });

    comparisonChart = new Chart(comparisonCanvas, {
      type: "bar",
      data: {
        labels: ["อ่านตรงกับค่าจริง", "อ่านไม่ตรงกับค่าจริง"],
        datasets: [{
          label: "จำนวนรายการ",
          data: [exactCount, mismatchCount],
          backgroundColor: ["#315efb", "#f87171"],
          borderRadius: 8,
          maxBarThickness: 64
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: "y",
        scales: {
          x: {
            beginAtZero: true,
            ticks: {
              precision: 0,
              stepSize: 1
            },
            grid: {
              color: "#e9eef5"
            }
          },
          y: {
            grid: {
              display: false
            }
          }
        },
        plugins: {
          legend: {
            display: false
          },
          tooltip: {
            callbacks: {
              label(context) {
                return `${context.parsed.x} รายการ`;
              }
            }
          }
        }
      }
    });
  }

  function renderTable(rows) {
    const tbody = root.querySelector("#ocrEvaluationRows");

    if (rows.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6">ยังไม่มีข้อมูลสำหรับประเมิน OCR</td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = rows.map((item) => {
      let comparison = "อ่านไม่สำเร็จ";
      let comparisonClass = "ocr-result-failed";

      if (item.IsOcrSuccess) {
        if (item.IsExactMatch) {
          comparison = "ตรงกับค่าจริง";
          comparisonClass = "ocr-result-match";
        } else {
          comparison = "ไม่ตรงกับค่าจริง";
          comparisonClass = "ocr-result-mismatch";
        }
      }

      return `
        <tr>
          <td>${escapeHtml(item.AttemptID)}</td>
          <td>${escapeHtml(item.ReadingID)}</td>
          <td>${escapeHtml(item.OCRValue ?? "-")}</td>
          <td>${escapeHtml(item.VerifiedValue ?? "-")}</td>
          <td>
            <span class="${comparisonClass}">
              ${comparison}
            </span>
          </td>
          <td>${formatPercent(item.OCRConfidence)}</td>
        </tr>
      `;
    }).join("");
  }

  async function loadEvaluation() {
    if (disposed) return;

    const currentRequestId = ++requestId;

    refreshButton.disabled = true;
    message.hidden = false;
    message.textContent = "กำลังโหลดข้อมูลประเมิน OCR...";
    content.hidden = true;

    try {
      const result = await fetchOcrEvaluation();

      if (disposed || currentRequestId !== requestId) return;

      if (!result?.success) {
        throw new Error(
          result?.message || "ไม่สามารถโหลดผลประเมิน OCR ได้"
        );
      }

      const metrics = result.metrics || {};
      const rows = Array.isArray(result.data) ? result.data : [];

      root.querySelector("#totalVerified").textContent =
        formatNumber(metrics.totalVerifiedAttempts, 0);

      root.querySelector("#ocrSuccessCount").textContent =
        formatNumber(metrics.ocrSuccessCount, 0);

      root.querySelector("#ocrSuccessRate").textContent =
        `อัตราอ่านสำเร็จ ${formatPercent(metrics.ocrSuccessRate)}`;

      root.querySelector("#exactMatchCount").textContent =
        formatNumber(metrics.exactMatchCount, 0);

      root.querySelector("#exactMatchRate").textContent =
        `เทียบกับรายการที่ตรวจสอบแล้ว ${formatPercent(metrics.exactMatchRate)}`;

      root.querySelector("#accuracyWhenSuccess").textContent =
        formatPercent(metrics.accuracyWhenSuccess);

      root.querySelector("#cerRate").textContent =
        formatPercent(metrics.CER);

      renderTable(rows);
      renderCharts(metrics);

      message.hidden = true;
      content.hidden = false;
    } catch (error) {
      if (disposed || currentRequestId !== requestId) return;

      message.textContent =
        `โหลดข้อมูลไม่สำเร็จ: ${error.message || "เกิดข้อผิดพลาด"}`;
      content.hidden = true;
      destroyCharts();
    } finally {
      if (!disposed && currentRequestId === requestId) {
        refreshButton.disabled = false;
      }
    }
  }

  refreshButton.addEventListener("click", loadEvaluation);
  loadEvaluation();

  return () => {
    disposed = true;
    requestId++;
    refreshButton.removeEventListener("click", loadEvaluation);
    destroyCharts();
  };
}
