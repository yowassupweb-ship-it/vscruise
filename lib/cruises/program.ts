import { DomUtils, parseDocument } from "htmlparser2";

export type ProgramBlock =
  | { kind: "paragraph" | "heading" | "address"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "details"; title: string; blocks: ProgramBlock[] };

type Node = ReturnType<typeof parseDocument>["children"][number];

const isElement = (node: Node) => "attribs" in node;
const isText = (node: Node) => node.type === "text";

const containers = new Set(["article", "blockquote", "div", "p", "section", "table", "tr", "td", "th"]);
const ignored = new Set(["script", "style", "svg", "iframe", "template", "noscript"]);
const normalize = (text: string) => text.replace(/&nbsp;/gi, " ").replace(/&bull;/gi, "•").replace(/\s+/gu, " ").trim();
const hasClass = (node: Node, name: string) => isElement(node) && node.attribs.class?.split(/\s+/).includes(name);
const textOf = (node: Node) => normalize(DomUtils.innerText(node));

function formatAddress(text: string) {
  const [city, venue, ...address] = text.split(/\s*,\s*/);
  const key = (value: string) => value.toLocaleLowerCase("ru").replace(/^г\.\s*/u, "");
  const repeated = venue && address.some((part) => key(part) === key(city)) && address.some((part) => key(part) === key(venue));
  return (repeated ? address.join(", ") : text).replace(/(^|\s)(г|д|ул|пр)\.(?=[\p{L}\p{N}])/gu, "$1$2. ");
}

function appendText(blocks: ProgramBlock[], text: string) {
  const items = text.split(/•\s*/u).map(normalize);
  const intro = items.shift();
  if (intro) blocks.push({ kind: "paragraph", text: intro });
  const bullets = items.filter(Boolean);
  if (bullets.length) blocks.push({ kind: "list", ordered: false, items: bullets });
}

function restoreLists(blocks: ProgramBlock[]): ProgramBlock[] {
  const result: ProgramBlock[] = [];
  for (let index = 0; index < blocks.length; index++) {
    const block = blocks[index];
    result.push(block);
    if (block.kind !== "paragraph" || !block.text.endsWith(":")) continue;
    const items: string[] = [];
    let cursor = index + 1;
    while (true) {
      const item = blocks[cursor];
      if (item?.kind !== "paragraph" || !/[,;]$/.test(item.text)) break;
      items.push(item.text);
      cursor++;
    }
    if (items.length < 2) continue;
    const last = blocks[cursor];
    if (last?.kind === "paragraph" && /^\p{Ll}.*\.$/u.test(last.text)) {
      items.push(last.text);
      cursor++;
    }
    result.push({ kind: "list", ordered: false, items });
    index = cursor - 1;
  }
  return result;
}

function readBlocks(nodes: Node[]): ProgramBlock[] {
  const blocks: ProgramBlock[] = [];
  let buffer = "";
  const flush = () => {
    appendText(blocks, buffer);
    buffer = "";
  };

  function visit(node: Node) {
    if (isText(node)) { buffer += node.data; return; }
    if (!isElement(node) || ignored.has(node.name) || hasClass(node, "excursion-more")) return;
    if (hasClass(node, "excursion-more-description")) {
      const previous = DomUtils.prevElementSibling(node);
      const heading = previous && hasClass(previous, "excursion-more") ? DomUtils.prevElementSibling(previous) : previous;
      const title = heading && ["b", "strong"].includes(heading.name) ? textOf(heading) : "";
      if (normalize(buffer) === title) buffer = "";
      flush();
      const body = readBlocks(node.children);
      if (body.length) blocks.push({ kind: "details", title: title.replace(/"([^"\n]+)"/g, "«$1»") || "Подробнее", blocks: body });
      else if (title) blocks.push({ kind: "paragraph", text: title });
      return;
    }
    if (node.name === "details") {
      flush();
      const summary = node.children.find((child) => isElement(child) && child.name === "summary");
      const body = readBlocks(node.children.filter((child) => child !== summary));
      if (body.length) blocks.push({ kind: "details", title: (summary && textOf(summary)) || "Подробнее", blocks: body });
      return;
    }
    if (node.name === "ul" || node.name === "ol") {
      flush();
      const items = node.children.filter((child) => isElement(child) && child.name === "li").map(textOf).filter(Boolean);
      if (items.length) blocks.push({ kind: "list", ordered: node.name === "ol", items });
      return;
    }
    if (/^h[1-6]$/.test(node.name)) {
      flush();
      const text = textOf(node);
      if (text) blocks.push({ kind: "heading", text });
      return;
    }
    const boundary = containers.has(node.name) || node.name === "br" || node.name === "hr";
    if (boundary) flush();
    node.children.forEach(visit);
    if (boundary) flush();
  }

  nodes.forEach(visit);
  flush();
  return restoreLists(blocks);
}

export function parsePortProgram(description: string | null | undefined, place: string): ProgramBlock[] {
  if (!description) return [];
  const document = parseDocument(description);
  const blocks = readBlocks(document.children);
  const firstNode = document.children.find((node) => isText(node) ? node.data.trim() : isElement(node));
  const first = blocks[0];
  if (place && firstNode && isText(firstNode) && first?.kind === "paragraph" &&
      first.text.toLocaleLowerCase("ru").startsWith(`${place.toLocaleLowerCase("ru")},`)) {
    blocks[0] = { kind: "address", text: formatAddress(first.text) };
  }
  return blocks;
}
