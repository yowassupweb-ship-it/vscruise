/* Экранирование пользовательских данных для конкретного контекста вывода.
   Данные заявок хранятся в JSONL как есть — это источник правды. Экранируем не на входе,
   а каждый раз при выводе: HTML-письмо, тема письма, CSV, Telegram, ссылки.
   Для полей заявки запрещено dangerouslySetInnerHTML и склейка HTML-строк без escapeHtml. */

const HTML_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/* Текст для HTML-узла или значения атрибута в двойных кавычках.
   Не подходит для href/src, <style>, комментариев и имён тегов. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => HTML_MAP[c]);
}

/* Управляющие и невидимые символы: C0/C1, zero-width, bidi-override, BOM.
   Табуляция, перевод строки и возврат каретки остаются — они нужны в комментариях. */
export function clean(value: string): string {
  return value.replace(
    /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g,
    "",
  );
}

/* Строка для заголовка письма (Subject, From, Reply-To): без CR/LF,
   иначе возможна инъекция дополнительных заголовков. Отдавать nodemailer:
   RFC 2047 он закодирует сам. */
export function headerSafe(value: string, max = 200): string {
  return value
    .replace(/[\r\n\u0000-\u001F\u007F]+/g, " ")
    .trim()
    .slice(0, max);
}

/* Ссылка для href: пускаем только http/https, остальное (javascript:, data:) — null. */
export function safeHref(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/* Ячейка CSV/Excel. Значения с =, +, -, @, табуляцией или CR в начале
   Excel и Google Sheets считают формулой — гасим апострофом. */
export function csvCell(value: string): string {
  let s = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
}

/* Telegram с parse_mode=HTML: достаточно &, <, >. Без parse_mode
   экранирование не нужно вовсе — это предпочтительный вариант. */
export function tgHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
