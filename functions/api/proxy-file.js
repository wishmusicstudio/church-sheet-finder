const ALLOWED_HOSTS = new Set([
  "file.izanm.org",
  "owdeuetwvtsyehjtrshn.supabase.co",
]);

const EXT_BY_CTYPE = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/webp": ".webp",
  "image/gif": ".gif",
  "application/pdf": ".pdf",
};

export async function onRequestGet({ request }) {
  const reqUrl = new URL(request.url);
  const target = (reqUrl.searchParams.get("url") || "").trim();
  const download = reqUrl.searchParams.get("download") === "1";
  const filename = (reqUrl.searchParams.get("filename") || "sheet").trim() || "sheet";

  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    return new Response(JSON.stringify({ error: "無效的網址" }), {
      status: 400,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !ALLOWED_HOSTS.has(parsed.hostname)) {
    return new Response(JSON.stringify({ error: "不允許代理此網域的檔案" }), {
      status: 403,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }

  try {
    const upstream = await fetch(target, {
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Referer": "https://www.zanmei.ai/",
      },
    });
    if (!upstream.ok) {
      return new Response(JSON.stringify({ error: `上游讀取失敗 (${upstream.status})` }), {
        status: 502,
        headers: { "Content-Type": "application/json; charset=utf-8" },
      });
    }

    const ctype = upstream.headers.get("Content-Type") || "application/octet-stream";
    const baseType = ctype.split(";")[0].trim().toLowerCase();
    let ext = EXT_BY_CTYPE[baseType] || "";
    if (!ext) {
      const m = parsed.pathname.match(/\.[a-z0-9]+$/i);
      ext = m ? m[0] : ".png";
    }

    let safeName = filename.replace(/[\\/:*?"<>|]+/g, "_");
    if (!safeName.toLowerCase().endsWith(ext.toLowerCase())) {
      safeName += ext;
    }

    const headers = new Headers({
      "Content-Type": ctype,
      "Cache-Control": "public, max-age=86400",
      "Access-Control-Allow-Origin": "*",
    });
    if (download) {
      headers.set("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(safeName)}`);
    }

    return new Response(upstream.body, { status: 200, headers });
  } catch (err) {
    return new Response(JSON.stringify({ error: `讀取譜面失敗：${err.message}` }), {
      status: 502,
      headers: { "Content-Type": "application/json; charset=utf-8" },
    });
  }
}
