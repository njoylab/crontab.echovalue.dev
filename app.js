import { parseExpression } from "./cron.mjs?v=2";
import { createBuilder, readSchedule, scheduleLink } from "./editor.mjs?v=1";

const input = document.querySelector("#cron-input");
const analysisList = document.querySelector("#analysis-list");
const sampleButton = document.querySelector("#load-sample");
const exampleButtons = document.querySelectorAll(".example-chip");
const copyButton = document.querySelector("#copy-input");
const fieldButtons = document.querySelectorAll("button[data-field]");
const fieldDialog = document.querySelector("#field-dialog");
const closeFieldDialogButton = document.querySelector("#close-field-dialog");
const fieldDialogLabel = document.querySelector("#field-dialog-label");
const fieldDialogTitle = document.querySelector("#field-dialog-title");
const fieldDialogCopy = document.querySelector("#field-dialog-copy");
const fieldDialogBody = document.querySelector("#field-dialog-body");

const SAMPLE_EXPRESSIONS = [
  "*/5 * * * *",
  "*/15 * * * *",
  "0 */2 * * *",
  "0 9 * * MON-FRI",
  "15 14 1 * *",
  "0 18 * * 1,3,5",
  "30 6 1,15 * *",
  "0 12 * JAN-MAR MON-FRI",
  "@daily",
  "@hourly",
];

const FIELD_HELP = {
  minute: {
    label: "Minute",
    copy: "Accepted values: 0-59",
    html: `
      <p>Controls the minute within the hour.</p>
      <ul>
        <li><code>*</code> every minute</li>
        <li><code>0</code> exactly at minute 0</li>
        <li><code>*/15</code> every 15 minutes</li>
        <li><code>5,20,35,50</code> specific minutes</li>
        <li><code>10-30</code> a minute range</li>
      </ul>
    `,
  },
  hour: {
    label: "Hour",
    copy: "Accepted values: 0-23",
    html: `
      <p>Controls the hour of the day in 24-hour format.</p>
      <ul>
        <li><code>*</code> every hour</li>
        <li><code>0</code> midnight</li>
        <li><code>9</code> 09:00</li>
        <li><code>*/2</code> every 2 hours</li>
        <li><code>9-17</code> business-hour range</li>
      </ul>
    `,
  },
  dayOfMonth: {
    label: "Day of month",
    copy: "Accepted values: 1-31",
    html: `
      <p>Controls the day number within the month.</p>
      <ul>
        <li><code>*</code> every day of the month</li>
        <li><code>1</code> first day of the month</li>
        <li><code>1,15</code> first and fifteenth</li>
        <li><code>1-7</code> first week of the month</li>
      </ul>
    `,
  },
  month: {
    label: "Month",
    copy: "Accepted values: 1-12 or JAN-DEC",
    html: `
      <p>Controls the month of the year.</p>
      <ul>
        <li><code>*</code> every month</li>
        <li><code>1</code> January</li>
        <li><code>JAN,MAR,JUN</code> specific named months</li>
        <li><code>JAN-MAR</code> a month range</li>
      </ul>
    `,
  },
  weekday: {
    label: "Weekday",
    copy: "Accepted values: 0-7 or SUN-SAT, where 0 and 7 are Sunday",
    html: `
      <p>Controls the day of the week.</p>
      <ul>
        <li><code>*</code> every weekday value</li>
        <li><code>1</code> Monday</li>
        <li><code>MON-FRI</code> weekdays</li>
        <li><code>1,3,5</code> Monday, Wednesday, Friday</li>
      </ul>
    `,
  },
};

function debounce(fn, wait) {
  let timeoutId;
  return (...args) => {
    window.clearTimeout(timeoutId);
    timeoutId = window.setTimeout(() => fn(...args), wait);
  };
}

function getRandomSampleExpression() {
  const index = Math.floor(Math.random() * SAMPLE_EXPRESSIONS.length);
  return SAMPLE_EXPRESSIONS[index];
}

const zoneSelect = document.querySelector("#time-zone");
const zoneWarning = document.querySelector("#zone-warning");
const linkButton = document.querySelector("#copy-link");
const countdown = document.querySelector("#countdown");
const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const syncBuilder = createBuilder(document.querySelector("#builder-fields"), setExpression);
let nextRun;

zoneSelect.add(new Option(`Local · ${localZone}`, localZone));
for (const zone of Intl.supportedValuesOf?.("timeZone") ?? ["Europe/Rome", "America/New_York", "Asia/Tokyo"]) {
  if (zone !== localZone && zone !== "UTC") zoneSelect.add(new Option(zone, zone));
}
if (localZone !== "UTC") zoneSelect.add(new Option("UTC", "UTC"), 1);

function render() {
  const timeZone = zoneSelect.value;
  const state = parseExpression(input.value, timeZone);
  syncBuilder(state);
  linkButton.disabled = !state.valid;
  nextRun = state.nextRuns?.[0];
  countdown.hidden = !nextRun;
  if (nextRun) updateCountdown();
  input.setAttribute("aria-invalid", String(!state.valid && Boolean(input.value.trim())));

  if (!input.value.trim()) {
    analysisList.innerHTML = `<p class="analysis-empty">Enter a cron expression like <code>*/15 * * * *</code> or <code>@daily</code>.</p>`;
    return;
  }

  if (!state.valid) {
    analysisList.innerHTML = `
      <article class="analysis-card">
        <div class="analysis-top">
          <span class="line-number">Expression</span>
          <span class="status-pill invalid">Invalid</span>
        </div>
        <div class="cron-expression">${escapeHtml(state.expression || input.value.trim())}</div>
        <h3>Needs attention</h3>
        <p class="explanation">${escapeHtml(state.error)}</p>
      </article>
    `;
    return;
  }

  const formatter = new Intl.DateTimeFormat(undefined, {
    timeZone, weekday: "short", month: "short", day: "numeric", year: "numeric",
    hour: "2-digit", minute: "2-digit", timeZoneName: "shortOffset",
  });
  const nextRuns = state.nextRuns
    .map((run) => `<time class="next-run" datetime="${run.toISOString()}">${escapeHtml(formatter.format(run))}</time>`)
    .join("");

  analysisList.innerHTML = `
    <article class="analysis-card">
      <div class="analysis-top">
        <span class="line-number">Expression</span>
        ${nextRun ? '<span class="status-pill valid">Valid</span>' : '<span class="status-pill invalid">No runs</span>'}
      </div>
      <div class="cron-expression">${escapeHtml(state.expression)}</div>
      <h3>${escapeHtml(state.explanation)}</h3>
      ${state.macro ? `<p class="explanation">Expands to <code>${escapeHtml(state.normalized)}</code></p>` : ""}
      <p class="explanation">${nextRun ? "Upcoming runs in" : "Time zone:"} ${escapeHtml(timeZone)}.</p>
      ${state.previewNotice ? `<p class="explanation">${escapeHtml(state.previewNotice)}</p>` : ""}
      <div class="runs-list">${nextRuns}</div>
    </article>
  `;
}

function escapeHtml(text) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function bindCopy(button, getText) {
  const label = button.textContent;
  let timeout;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(getText());
      button.textContent = "Copied";
    } catch {
      button.textContent = "Failed";
    }
    window.clearTimeout(timeout);
    timeout = window.setTimeout(() => { button.textContent = label; }, 1200);
  });
}

function updateCountdown() {
  if (!nextRun) return;
  const seconds = Math.ceil((nextRun.getTime() - Date.now()) / 1000);
  if (seconds <= 0) {
    render();
    return;
  }
  const days = Math.floor(seconds / 86400);
  const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, "0")).join(":");
  countdown.textContent = `Next run in ${days ? days + "d " : ""}${clock}`;
}

function highlightField() {
  const value = input.value;
  const caret = input.selectionStart;
  const current = value.slice(0, caret).trimStart().split(/\s+/).length - 1;
  fieldButtons.forEach((button, index) => {
    button.classList.toggle("current", document.activeElement === input &&
      !value.trim().startsWith("@") && index === current);
  });
}

function setExpression(expression) {
  input.value = expression;
  clearSharedLink();
  render();
}

function clearSharedLink() {
  if (location.hash.startsWith("#cron=")) {
    history.replaceState(null, "", location.pathname + location.search);
  }
}

function loadSharedLink() {
  const shared = readSchedule(location.hash);
  if (shared) {
    input.value = shared.expression;
    const zone = shared.timeZone || localZone;
    zoneSelect.value = zone;
    if (!zoneSelect.value) {
      zoneSelect.add(new Option(zone, zone, false, true));
    }
    zoneWarning.hidden = !shared.warning;
    zoneWarning.textContent = shared.warning ? "Unknown time zone in this link. Showing UTC." : "";
  }
  render();
}

function openFieldDialog(fieldName) {
  const config = FIELD_HELP[fieldName];
  if (!config) {
    return;
  }

  fieldDialogLabel.textContent = "Field";
  fieldDialogTitle.textContent = config.label;
  fieldDialogCopy.textContent = config.copy;
  fieldDialogBody.innerHTML = config.html;
  fieldDialog.showModal();
}

const debouncedRender = debounce(render, 120);

input.addEventListener("input", () => {
  clearSharedLink();
  linkButton.disabled = true;
  highlightField();
  debouncedRender();
});
document.addEventListener("selectionchange", highlightField);
for (const event of ["focus", "blur", "click", "keyup"]) {
  input.addEventListener(event, highlightField);
}
zoneSelect.addEventListener("change", () => {
  zoneWarning.hidden = true;
  clearSharedLink();
  render();
});
bindCopy(copyButton, () => input.value);
bindCopy(linkButton, () => scheduleLink(location.href, input.value, zoneSelect.value));

sampleButton.addEventListener("click", () => setExpression(getRandomSampleExpression()));
exampleButtons.forEach((button) => {
  button.addEventListener("click", () => setExpression(button.dataset.example));
});

fieldButtons.forEach((button) => {
  button.addEventListener("click", () => {
    openFieldDialog(button.dataset.field || "");
  });
});

closeFieldDialogButton.addEventListener("click", () => {
  fieldDialog.close();
});

fieldDialog.addEventListener("click", (event) => {
  const bounds = fieldDialog.getBoundingClientRect();
  const clickedOutside =
    event.clientX < bounds.left ||
    event.clientX > bounds.right ||
    event.clientY < bounds.top ||
    event.clientY > bounds.bottom;

  if (clickedOutside) {
    fieldDialog.close();
  }
});

window.addEventListener("hashchange", loadSharedLink);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) render();
});
window.setInterval(updateCountdown, 1000);
loadSharedLink();
