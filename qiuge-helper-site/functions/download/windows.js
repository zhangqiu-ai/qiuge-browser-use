const downloadBaseUrl = "https://download.qiugeapp.zhangqiu.pro";

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function installerName(version) {
  return `QiuGe-Helper-Setup-${version}.exe`;
}

export async function onRequest(context) {
  const requestUrl = new URL(context.request.url);
  const version = requestUrl.searchParams.get("version") || "";

  if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) {
    return new Response("Invalid installer version.", { status: 400 });
  }

  const directUrl = `${downloadBaseUrl}/${installerName(version)}`;
  const htmlDirectUrl = escapeHtml(directUrl);
  const scriptDirectUrl = JSON.stringify(directUrl);

  return new Response(
    `<!doctype html>
<html lang="zh-Hans">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>正在下载 QiuGe Helper</title>
  <meta name="robots" content="noindex, nofollow, noarchive">
  <meta name="googlebot" content="noindex, nofollow, noarchive">
  <style>
    :root {
      color-scheme: light;
      --canvas: #f5f5f4;
      --surface: #fff;
      --blue: #0b64e9;
      --text: #0c0a09;
      --muted: #57534d;
      --border: #f0efef;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--canvas);
      color: var(--text);
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    main {
      display: grid;
      min-height: 100vh;
      place-items: center;
      padding: 24px;
    }
    section {
      width: min(680px, 100%);
      padding: 24px;
      border: 1px solid var(--border);
      border-radius: 12px;
      background: var(--surface);
      box-shadow: rgba(0, 0, 0, 0.06) 0 2px 4px;
    }
    h1 {
      margin: 0 0 12px;
      font-size: 28px;
      line-height: 1.2;
      letter-spacing: -0.02px;
    }
    p {
      margin: 0 0 16px;
      color: var(--muted);
      font-size: 14px;
      line-height: 1.45;
    }
    code {
      display: block;
      overflow-wrap: anywhere;
      margin: 16px 0;
      padding: 12px;
      border: 1px solid var(--border);
      border-radius: 6px;
      background: var(--canvas);
      color: var(--text);
      font-size: 12px;
      line-height: 1.35;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
    a,
    button {
      appearance: none;
      border: 1px solid var(--blue);
      border-radius: 8px;
      cursor: pointer;
      font: inherit;
      font-size: 14px;
      line-height: 1.2;
      padding: 10px 14px;
      text-decoration: none;
    }
    a {
      background: var(--blue);
      color: #fff;
    }
    button {
      background: #fff;
      color: var(--blue);
    }
  </style>
</head>
<body>
  <main>
    <section>
      <h1>正在准备下载</h1>
      <p>如果浏览器没有自动开始下载，请复制下面的原始链接到地址栏打开。If the download does not start, copy the direct link below into your address bar.</p>
      <code>${htmlDirectUrl}</code>
      <div class="actions">
        <a href="${htmlDirectUrl}" target="_self">手动打开直链</a>
        <button id="copy" type="button">复制下载链接</button>
      </div>
    </section>
  </main>
  <script>
    var directUrl = ${scriptDirectUrl};
    document.getElementById("copy").addEventListener("click", function () {
      if (!navigator.clipboard || !navigator.clipboard.writeText) {
        window.prompt("复制下载链接", directUrl);
        return;
      }

      navigator.clipboard.writeText(directUrl).catch(function () {
        window.prompt("复制下载链接", directUrl);
      });
    });
    window.setTimeout(function () {
      window.location.replace(directUrl);
    }, 350);
  </script>
</body>
</html>`,
    {
      headers: {
        "cache-control": "public, max-age=300",
        "content-type": "text/html; charset=utf-8",
        "x-robots-tag": "noindex, nofollow, noarchive",
      },
    },
  );
}
