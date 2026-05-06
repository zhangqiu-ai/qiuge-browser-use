const downloadBaseUrl = "http://47.116.21.233:9000/qiuge-helper";

function installerName(version) {
  return `QiuGe-Helper-Setup-${version}.exe`;
}

export async function onRequest(context) {
  const requestUrl = new URL(context.request.url);
  const version = requestUrl.searchParams.get("version") || "";

  if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) {
    return new Response("Invalid installer version.", { status: 400 });
  }

  const fileName = installerName(version);
  const upstreamUrl = `${downloadBaseUrl}/${fileName}`;
  const upstreamHeaders = new Headers();
  const range = context.request.headers.get("range");

  if (range) {
    upstreamHeaders.set("range", range);
  }

  const upstream = await fetch(upstreamUrl, {
    headers: upstreamHeaders,
    method: context.request.method === "HEAD" ? "HEAD" : "GET",
  });

  if (!upstream.ok && upstream.status !== 206) {
    return new Response(
      `Installer proxy failed. Open the direct URL instead: ${upstreamUrl}`,
      {
        headers: {
          "content-type": "text/plain; charset=utf-8",
        },
        status: 502,
      },
    );
  }

  const headers = new Headers(upstream.headers);
  headers.set("content-disposition", `attachment; filename="${fileName}"`);
  headers.set("content-type", "application/vnd.microsoft.portable-executable");
  headers.set("cache-control", "public, max-age=300");

  return new Response(
    context.request.method === "HEAD" ? null : upstream.body,
    {
      headers,
      status: upstream.status,
      statusText: upstream.statusText,
    },
  );
}
