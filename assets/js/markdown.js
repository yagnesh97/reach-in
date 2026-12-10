// Minimal, dependency-free Markdown converter for email bodies.
// Supported: **bold**, *italic* / _italic_, [text](url), "- " / "* " bullet lists,
// "1. " numbered lists, "# " headings, blank-line paragraphs, single line breaks.
// Safety: all input is HTML-escaped first; links are limited to http(s) and mailto.
const Markdown = (function () {
  const LINK_RE = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;
  const UL_RE = /^\s*[-*•]\s+/;
  const OL_RE = /^\s*\d+[.)]\s+/;
  // _italic_ only at word boundaries made of whitespace/punctuation, so URLs and snake_case stay intact
  const UNDERSCORE_EM_RE = /(^|[\s(\[])_(?![\s_])([^_]+?)_(?=[\s)\].,;:!?]|$)/g;
  const HEADING_RE = /^\s{0,3}(#{1,6})\s+(.*)$/;

  function escapeHtml(text) {
    return text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isSafeUrl(url) {
    return /^(https?:\/\/|mailto:)/i.test(url);
  }

  // Replace valid links with placeholders so their URLs are not touched by
  // emphasis handling (e.g. underscores inside a URL).
  function extractLinks(text) {
    const links = [];
    const stripped = text.replace(LINK_RE, (match, label, url) => {
      if (!isSafeUrl(url)) return match;
      links.push({ label, url });
      return `\u0000${links.length - 1}\u0000`;
    });
    return { text: stripped, links };
  }

  const PLACEHOLDER_RE = /\u0000(\d+)\u0000/g;

  function emphasisToHtml(escaped) {
    return escaped
      .replace(/\*\*(?!\s)(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/__(?!\s)(.+?)__/g, "<strong>$1</strong>")
      .replace(/\*(?![\s*])([^*]+?)\*/g, "<em>$1</em>")
      .replace(UNDERSCORE_EM_RE, "$1<em>$2</em>");
  }

  function emphasisToPlain(text) {
    return text
      .replace(/\*\*(?!\s)(.+?)\*\*/g, "$1")
      .replace(/__(?!\s)(.+?)__/g, "$1")
      .replace(/\*(?![\s*])([^*]+?)\*/g, "$1")
      .replace(UNDERSCORE_EM_RE, "$1$2");
  }

  function inlineToHtml(text) {
    const { text: withoutLinks, links } = extractLinks(text);
    const html = emphasisToHtml(escapeHtml(withoutLinks));
    return html.replace(PLACEHOLDER_RE, (m, i) => {
      const link = links[Number(i)];
      return (
        `<a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer">` +
        `${emphasisToHtml(escapeHtml(link.label))}</a>`
      );
    });
  }

  function inlineToPlain(text) {
    const { text: withoutLinks, links } = extractLinks(text);
    const plain = emphasisToPlain(withoutLinks);
    return plain.replace(PLACEHOLDER_RE, (m, i) => {
      const { label, url } = links[Number(i)];
      const cleanLabel = emphasisToPlain(label);
      const bareUrl = url.replace(/^mailto:/i, "");
      return cleanLabel === url || cleanLabel === bareUrl
        ? cleanLabel
        : `${cleanLabel} (${bareUrl})`;
    });
  }

  function normalize(markdown) {
    return String(markdown || "").replace(/\r\n?/g, "\n");
  }

  function toHtml(markdown) {
    const lines = normalize(markdown).split("\n");
    const out = [];
    let paragraph = [];
    let list = null; // { tag, items }

    const flushParagraph = () => {
      if (paragraph.length) {
        out.push(`<p>${paragraph.map(inlineToHtml).join("<br>")}</p>`);
        paragraph = [];
      }
    };
    const flushList = () => {
      if (list) {
        out.push(
          `<${list.tag}>${list.items.map((i) => `<li>${inlineToHtml(i)}</li>`).join("")}</${list.tag}>`
        );
        list = null;
      }
    };

    lines.forEach((line) => {
      if (!line.trim()) {
        flushParagraph();
        flushList();
        return;
      }

      const heading = line.match(HEADING_RE);
      if (heading) {
        flushParagraph();
        flushList();
        const level = heading[1].length;
        out.push(`<h${level}>${inlineToHtml(heading[2])}</h${level}>`);
        return;
      }

      const tag = UL_RE.test(line) ? "ul" : OL_RE.test(line) ? "ol" : null;
      if (tag) {
        flushParagraph();
        if (list && list.tag !== tag) flushList();
        if (!list) list = { tag, items: [] };
        list.items.push(line.replace(tag === "ul" ? UL_RE : OL_RE, ""));
        return;
      }

      flushList();
      paragraph.push(line);
    });

    flushParagraph();
    flushList();
    return out.join("");
  }

  function toPlainText(markdown) {
    const lines = normalize(markdown).split("\n");
    let orderedCounter = 0;

    const result = lines.map((line) => {
      const heading = line.match(HEADING_RE);
      if (heading) {
        orderedCounter = 0;
        return inlineToPlain(heading[2]);
      }
      if (UL_RE.test(line)) {
        orderedCounter = 0;
        return `• ${inlineToPlain(line.replace(UL_RE, ""))}`;
      }
      if (OL_RE.test(line)) {
        orderedCounter += 1;
        return `${orderedCounter}. ${inlineToPlain(line.replace(OL_RE, ""))}`;
      }
      orderedCounter = 0;
      return inlineToPlain(line);
    });

    return result.join("\n");
  }

  // Converts pasted rich text (Gmail, web pages, Word/Docs) to Markdown.
  const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "HEAD", "META", "TITLE"]);
  const BLOCK_TAGS = new Set(["DIV", "TR", "BLOCKQUOTE", "SECTION", "ARTICLE", "PRE", "TABLE"]);

  function mark(delimiter, text) {
    const [, lead, core, trail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
    return core ? `${lead}${delimiter}${core}${delimiter}${trail}` : text;
  }

  function nodeToMarkdown(node) {
    if (node.nodeType === 3) return node.nodeValue.replace(/\s+/g, " ");
    if (node.nodeType !== 1 || SKIP_TAGS.has(node.tagName)) return "";

    const tag = node.tagName;
    if (tag === "BR") return "\n";

    const children = () => Array.from(node.childNodes).map(nodeToMarkdown).join("");

    if (tag === "UL" || tag === "OL") {
      let n = 0;
      const items = Array.from(node.children)
        .filter((child) => child.tagName === "LI")
        .map((li) => {
          const text = nodeToMarkdown(li).trim().replace(/\s*\n+\s*/g, " ");
          return `${tag === "OL" ? `${++n}.` : "-"} ${text}\n`;
        });
      return `\n${items.join("")}\n`;
    }
    if (tag === "LI") return children();

    const heading = /^H([1-6])$/.exec(tag);
    if (heading) return `\n\n${"#".repeat(Number(heading[1]))} ${children().trim()}\n\n`;

    if (tag === "A") {
      const href = node.getAttribute("href") || "";
      const text = children().trim();
      if (!isSafeUrl(href) || !text) return text;
      return text === href ? href : `[${text}](${href})`;
    }

    let out = children();
    const weight = node.style && node.style.fontWeight;
    const bold = weight
      ? weight === "bold" || parseInt(weight, 10) >= 600
      : tag === "STRONG" || tag === "B";
    const italic =
      node.style && node.style.fontStyle
        ? node.style.fontStyle === "italic"
        : tag === "EM" || tag === "I";
    if (bold) out = mark("**", out);
    if (italic) out = mark("*", out);

    if (tag === "P") return `\n\n${out}\n\n`;
    if (BLOCK_TAGS.has(tag)) return `\n${out}\n`;
    return out;
  }

  function fromHtml(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    return nodeToMarkdown(doc.body)
      .replace(/\u00a0/g, " ")
      .replace(/[ \t]*\n[ \t]*/g, "\n")
      .replace(/ {2,}/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  return { toHtml, toPlainText, fromHtml, escapeHtml };
})();
