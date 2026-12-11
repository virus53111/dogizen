(async () => {
  const status = document.getElementById("ownerStatus");
  try {
    const response = await fetch("/api/admin/status", {cache:"no-store"});
    if (!response.ok) throw Error();
    const data = await response.json();
    status.textContent = "Проверено " + new Date(data.checkedAt).toLocaleString("ru-RU");
    const registrations = document.getElementById("registrations");
    for (const [label, key] of [["Всего","total"],["За сутки","day"],["За 7 дней","week"],["За 30 дней","month"]]) {
      const row = document.createElement("li");
      row.textContent = label + " · " + (data.registrations?.[key] ?? "нет данных");
      registrations.append(row);
    }
    for (const check of data.checks) {
      const row = document.createElement("li");
      row.textContent = check.name + " · " + (check.ok ? "Доступен" : "Недоступен") + " · " + check.ms + " мс";
      document.getElementById("checks").append(row);
    }
  } catch { status.textContent = "Не удалось получить состояние API."; }
})();
