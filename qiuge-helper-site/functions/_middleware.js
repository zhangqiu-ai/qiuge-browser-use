const PUBLIC_MARKDOWN_BLOCKED_PATHS = [
  "/admin",
  "/download/windows",
  "/en/admin",
  "/en/download/windows",
];

function wantsMarkdown(request) {
  const accept = request.headers.get("accept") || "";
  return accept.toLowerCase().includes("text/markdown");
}

function isMarkdownEligiblePath(pathname) {
  return !PUBLIC_MARKDOWN_BLOCKED_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

function appendVary(headers, value) {
  const current = headers.get("vary");
  if (!current) {
    headers.set("vary", value);
    return;
  }
  const parts = current
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  if (!parts.includes(value.toLowerCase())) {
    headers.set("vary", `${current}, ${value}`);
  }
}

function extractMeta(html, key) {
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:name|property)=["']${key}["'][^>]+content=["']([^"']*)["'][^>]*>`,
      "i",
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["']${key}["'][^>]*>`,
      "i",
    ),
  ];

  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) {
      return decodeEntities(match[1].trim());
    }
  }

  return "";
}

function extractTitle(html) {
  return (
    extractMeta(html, "title") ||
    extractMeta(html, "og:title") ||
    decodeEntities(
      html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "",
    ).trim()
  );
}

function decodeEntities(value) {
  return value
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#x2F;/gi, "/");
}

function stripTags(value) {
  return decodeEntities(value.replace(/<[^>]+>/g, " "));
}

function resolveUrl(target, requestUrl) {
  try {
    return new URL(target, requestUrl).href;
  } catch {
    return target;
  }
}

function extractMainHtml(html) {
  const match =
    html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ||
    html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  return match?.[1] || html;
}

function htmlToMarkdown(html, requestUrl) {
  const title = extractTitle(html);
  const description =
    extractMeta(html, "description") || extractMeta(html, "og:description");
  const image = extractMeta(html, "og:image");
  let body = extractMainHtml(html);

  body = body.replace(
    /<(script|style|svg|noscript|template)[^>]*>[\s\S]*?<\/\1>/gi,
    "",
  );
  body = body.replace(/<(header|footer|nav|aside)[^>]*>[\s\S]*?<\/\1>/gi, "");
  body = body.replace(
    /<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/gi,
    (_, code) => `\n\n\`\`\`\n${stripTags(code).trim()}\n\`\`\`\n\n`,
  );
  body = body.replace(
    /<img[^>]*alt=["']([^"']*)["'][^>]*src=["']([^"']*)["'][^>]*>/gi,
    (_, alt, src) =>
      `\n\n![${decodeEntities(alt)}](${resolveUrl(src, requestUrl)})\n\n`,
  );
  body = body.replace(
    /<a[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi,
    (_, href, text) => {
      const label = stripTags(text).replace(/\s+/g, " ").trim();
      return `[${label || resolveUrl(href, requestUrl)}](${resolveUrl(href, requestUrl)})`;
    },
  );
  body = body.replace(
    /<code[^>]*>([\s\S]*?)<\/code>/gi,
    (_, text) => `\`${stripTags(text).replace(/\s+/g, " ").trim()}\``,
  );
  body = body.replace(
    /<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi,
    (_, _tag, text) => `**${stripTags(text).replace(/\s+/g, " ").trim()}**`,
  );
  body = body.replace(
    /<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi,
    (_, _tag, text) => `*${stripTags(text).replace(/\s+/g, " ").trim()}*`,
  );
  body = body.replace(/<br\s*\/?>/gi, "\n");
  body = body.replace(
    /<(h[1-6])[^>]*>([\s\S]*?)<\/\1>/gi,
    (_, tag, text) =>
      `\n\n${"#".repeat(Number(tag[1]))} ${stripTags(text).replace(/\s+/g, " ").trim()}\n\n`,
  );
  body = body.replace(
    /<li[^>]*>([\s\S]*?)<\/li>/gi,
    (_, text) => `- ${stripTags(text).replace(/\s+/g, " ").trim()}\n`,
  );
  body = body.replace(/<\/?(ul|ol)[^>]*>/gi, "\n");
  body = body.replace(
    /<p[^>]*>([\s\S]*?)<\/p>/gi,
    (_, text) => `\n\n${stripTags(text).replace(/\s+/g, " ").trim()}\n\n`,
  );
  body = stripTags(body)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  const frontmatter = [];
  if (title) frontmatter.push(`title: ${JSON.stringify(title)}`);
  if (description)
    frontmatter.push(`description: ${JSON.stringify(description)}`);
  if (image) frontmatter.push(`image: ${JSON.stringify(image)}`);

  if (!body) {
    body = title || requestUrl;
  }

  if (!frontmatter.length) {
    return `${body}\n`;
  }

  return `---\n${frontmatter.join("\n")}\n---\n\n${body}\n`;
}

function estimateTokens(markdown) {
  return String(
    Math.max(1, Math.ceil(markdown.replace(/\s+/g, " ").trim().length / 4)),
  );
}

export async function onRequest(context) {
  const { request } = context;
  const { pathname } = new URL(request.url);
  const response = await context.next();

  if (!["GET", "HEAD"].includes(request.method)) {
    return response;
  }

  const headers = new Headers(response.headers);
  const contentType = headers.get("content-type") || "";

  if (!contentType.includes("text/html") || !isMarkdownEligiblePath(pathname)) {
    return response;
  }

  appendVary(headers, "Accept");

  if (!wantsMarkdown(request) || request.method === "HEAD" || !response.ok) {
    return new Response(response.body, {
      headers,
      status: response.status,
      statusText: response.statusText,
    });
  }

  const html = await response.text();
  const markdown = htmlToMarkdown(html, request.url);

  headers.set("content-type", "text/markdown; charset=utf-8");
  headers.set("content-signal", "ai-train=no, search=yes, ai-input=yes");
  headers.set("x-markdown-tokens", estimateTokens(markdown));
  headers.delete("content-length");

  return new Response(markdown, {
    headers,
    status: response.status,
    statusText: response.statusText,
  });
}
