export const access = "admin";
export const methods = ["GET"];
export default async function (req, res) {
  res.setHeader("Content-Type","text/html; charset=utf-8");
  res.setHeader("Cache-Control","private, no-store");
  res.setHeader("X-Robots-Tag","noindex");
  res.send('<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>MURDILIMAX · Панель владельца</title><link rel="stylesheet" href="/style.css"><script defer src="/owner.js"></script><main><p><a href="/">← MURDILIMAX</a></p><h1>Панель владельца</h1><h2>Источники данных</h2><p id="ownerStatus" role="status">Проверяем API…</p><ul id="checks"></ul><h2>Регистрации</h2><ul id="registrations"></ul><h2>Режим платформы</h2><p>Информационный. Оборот, начисленные комиссии и выплаты появятся после активации торговли и сверки с Polymarket.</p><p><a href="https://hatchable.com/console/projects/murdilimax-28jk">Пользователи и журналы в Hatchable ↗</a></p></main></html>');
}
