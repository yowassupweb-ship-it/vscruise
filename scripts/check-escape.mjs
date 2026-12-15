import { escapeHtml, headerSafe, safeHref, csvCell, tgHtml, clean } from "../lib/escape.ts";

const lead = {
  name: "<script>alert(1)</script>",
  phone: "+79990000000",
  email: "t@t.co",
  comment: "<img src=x onerror=alert(1)>",
};

console.log("html name:   ", escapeHtml(clean(lead.name)));
console.log("html comment:", escapeHtml(clean(lead.comment)));
console.log("header:      ", headerSafe(`${lead.name}\r\nBcc: evil@example.com`));
console.log("href js:     ", safeHref("javascript:alert(1)"));
console.log("href https:  ", safeHref("https://cruise.shar-os.ru/kruiz/466356"));
console.log("csv formula: ", csvCell("=HYPERLINK(\"http://evil\")"));
console.log("csv lead4:   ", csvCell(lead.name));
console.log("tg:          ", tgHtml(lead.comment));
console.log("bidi/ctrl:   ", JSON.stringify(clean("Ан\u202Eон\u200B\u0007")));

const raw = escapeHtml(clean(lead.name));
if (raw.includes("<script>")) throw new Error("не экранировано: " + raw);
console.log("OK: <script> в письме не остаётся сырым");
