import { MONTH_NAMES, WEEKDAY_NAMES } from "./cron.mjs?v=2";

const presets = [
  ["Minute", 0, 59, ["*/5", "*/10", "*/15", "*/20", "*/30"]],
  ["Hour", 0, 23, ["*/2", "*/3", "*/4", "*/6", "*/12", "9-17"]],
  ["Day of month", 1, 31, ["1,15", "*/2"]],
  ["Month", 1, 12, ["JAN-MAR", "APR-JUN", "JUL-SEP", "OCT-DEC"]],
  ["Weekday", 0, 6, ["MON-FRI", "SAT,SUN", "MON,WED,FRI"]],
];

export function createBuilder(container, onChange) {
  const selects = presets.map(([label, min, max, choices], index) => {
    const row = document.createElement("label");
    row.append(label);
    const select = document.createElement("select");
    select.add(new Option("Any (*)", "*"));
    for (const choice of choices) {
      select.add(new Option(choice, choice));
    }
    for (let n = min; n <= max; n++) {
      let text = String(n);
      if (index === 3) text = MONTH_NAMES[n - 1];
      if (index === 4) text = WEEKDAY_NAMES[n];
      select.add(new Option(text, String(n)));
    }
    select.addEventListener("change", () => onChange(selects.map(field => field.value).join(" ")));
    row.append(select);
    container.append(row);
    return select;
  });

  return (state) => {
    const values = state.normalized?.split(" ");
    selects.forEach((select, index) => {
      select.disabled = !values && Boolean(state.expression);
      select.querySelector("[data-custom]")?.remove();
      const value = values?.[index] ?? "*";
      select.value = value;
      if (select.selectedIndex === -1) {
        const custom = new Option(value, value, false, true);
        custom.dataset.custom = "";
        select.add(custom);
      }
    });
  };
}

export function scheduleLink(url, expression, timeZone) {
  const link = new URL(url);
  link.search = "";
  link.hash = new URLSearchParams({ cron: expression.trim(), tz: timeZone });
  return link.href;
}

export function readSchedule(hash) {
  const params = new URLSearchParams(hash.slice(1));
  if (!params.has("cron")) return null;
  const timeZone = params.get("tz");
  if (!timeZone) return { expression: params.get("cron"), timeZone: null };
  try {
    const zone = new Intl.DateTimeFormat("en", { timeZone }).resolvedOptions().timeZone;
    return { expression: params.get("cron"), timeZone: zone };
  } catch {
    return { expression: params.get("cron"), timeZone: "UTC", warning: true };
  }
}
