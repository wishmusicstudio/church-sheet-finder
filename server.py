#!/usr/bin/env python3
"""Web server for Church Sheet Finder (教會司琴找譜工具)."""

import argparse
import json
import mimetypes
import os
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from zh_norm import normalize_key, to_traditional

APP_DIR = os.path.dirname(os.path.abspath(__file__))
STATIC_DIR = os.path.join(APP_DIR, "static")


def _load_dotenv():
    env_path = os.path.join(APP_DIR, ".env")
    if not os.path.exists(env_path):
        return
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k and k not in os.environ:
                os.environ[k] = v


_load_dotenv()

SUPABASE_URL = os.environ.get("SUPABASE_URL", "").strip().rstrip("/")
SUPABASE_KEY = (
    os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    or os.environ.get("SUPABASE_KEY", "").strip()
    or os.environ.get("SUPABASE_ANON_KEY", "").strip()
)
SUPABASE_BUCKET = os.environ.get("SUPABASE_BUCKET", "song-sheets").strip() or "song-sheets"

ALLOWED_PROXY_HOSTS = {
    "file.izanm.org",
    "owdeuetwvtsyehjtrshn.supabase.co",
}
if SUPABASE_URL:
    parsed_sb = urllib.parse.urlparse(SUPABASE_URL)
    if parsed_sb.hostname:
        ALLOWED_PROXY_HOSTS.add(parsed_sb.hostname)

CACHE_TTL_SECONDS = 300
_CACHE_LOCK = threading.Lock()
_SCORES_CACHE = {"loaded_at": 0.0, "rows": [], "refreshing": False}


def is_supabase_enabled():
    return bool(SUPABASE_URL and SUPABASE_KEY)


def supabase_request(method, path, payload=None, extra_headers=None, raw_bytes=None):
    url = f"{SUPABASE_URL}{path}"
    headers = {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
    }
    if extra_headers:
        headers.update(extra_headers)
    data = raw_bytes
    if payload is not None:
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers.setdefault("Content-Type", "application/json; charset=utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=25) as resp:
        raw = resp.read()
        return json.loads(raw.decode("utf-8")) if raw else None


_WORSHIP_GROUP_RULES = [
    ("讚美之泉", ["赞美之泉", "讚美之泉", "stream of praise"]),
    ("約書亞樂團", ["约书亚", "約書亞", "joshua band"]),
    ("小羊詩歌", ["小羊诗歌", "小羊詩歌", "小羊"]),
    ("生命河靈糧堂", ["生命河"]),
    ("以斯拉", ["以斯拉"]),
    ("泥土音樂", ["泥土音乐", "泥土音樂", "泥土"]),
    ("我心旋律", ["我心旋律"]),
    ("天韻合唱團", ["天韵", "天韻"]),
    ("新心音樂", ["新心"]),
    ("角聲使團", ["角声", "角聲"]),
    ("有情天", ["有情天"]),
    ("基恩敬拜", ["基恩"]),
    ("CHC 城市豐收", ["chc", "城市丰收", "城市豐收"]),
    ("歐美敬拜團隊", ["hillsong", "bethel", "elevation", "jesus culture", "planetshakers", "maverick city", "passion", "chris tomlin", "matt redman", "phil wickham", "kari jobe"]),
]


def _infer_worship_group(title, raw_title, artist, songbook):
    """Classify a score into a canonical worship team / group in Traditional Chinese."""
    hay = f"{artist} {title} {raw_title}".lower()
    for group_name, keywords in _WORSHIP_GROUP_RULES:
        if any(kw in hay for kw in keywords):
            return group_name
    sb_lower = (songbook or "").lower()
    if "新编赞美诗" in sb_lower or "古典赞美诗" in sb_lower or "新編讚美詩" in sb_lower or "古典讚美詩" in sb_lower:
        return "傳統聖詩／讚美詩"
    if "主日ppt" in sb_lower:
        return "主日PPT小工具"
    return "其他／綜合詩歌"


def _enrich_row(r):
    title = (r.get("title") or "").strip()
    artist = (r.get("artist") or "").strip()
    songbook = (r.get("songbook") or "").strip()
    team = (r.get("team") or "").strip()
    key_sig = (r.get("key_signature") or "").strip()
    raw_title = (r.get("raw_title") or "").strip()
    group_name = _infer_worship_group(title, raw_title, artist, songbook)
    norm = (r.get("normalized_key") or "").strip() or normalize_key(title)
    norm_extra = normalize_key(f"{title} {raw_title} {artist} {group_name} {songbook} {team} {key_sig}")
    display_title = to_traditional(title)
    return {
        "id": r.get("id"),
        "title": title,
        "display_title": display_title,
        "raw_title": raw_title,
        "normalized_key": norm,
        "_search_blob": norm_extra,
        "_search_lower": f"{title} {display_title} {raw_title} {artist} {group_name} {key_sig} {songbook} {team}".lower(),
        "artist": artist,
        "artist_trad": to_traditional(artist),
        "group_name": group_name,
        "key_signature": to_traditional(key_sig),
        "score_type": to_traditional(r.get("score_type") or "和弦簡譜"),
        "team": to_traditional(team),
        "songbook": to_traditional(songbook),
        "songbook_id": r.get("songbook_id"),
        "source_url": r.get("source_url") or "",
        "file_urls": r.get("file_urls") or [],
        "file_type": r.get("file_type") or "image",
        "priority": int(r.get("priority") if r.get("priority") is not None else 100),
    }


def _fetch_scores_from_supabase():
    if not is_supabase_enabled():
        return []
    rows = []
    offset = 0
    while True:
        batch = (
            supabase_request(
                "GET",
                f"/rest/v1/sheet_scores?select=*&order=priority.asc,title.asc&limit=1000&offset={offset}",
            )
            or []
        )
        rows.extend(_enrich_row(r) for r in batch)
        if len(batch) < 1000:
            break
        offset += 1000
    return rows


def _background_refresh():
    try:
        rows = _fetch_scores_from_supabase()
        with _CACHE_LOCK:
            _SCORES_CACHE["loaded_at"] = time.time()
            _SCORES_CACHE["rows"] = rows
    except Exception:
        pass
    finally:
        with _CACHE_LOCK:
            _SCORES_CACHE["refreshing"] = False


def load_all_scores(force=False):
    with _CACHE_LOCK:
        now = time.time()
        has_rows = bool(_SCORES_CACHE["rows"])
        is_fresh = has_rows and (now - _SCORES_CACHE["loaded_at"] < CACHE_TTL_SECONDS)
        if not force and is_fresh:
            return _SCORES_CACHE["rows"]
        if not force and has_rows:
            # Stale-while-revalidate: return cached rows immediately and refresh in background
            if not _SCORES_CACHE["refreshing"]:
                _SCORES_CACHE["refreshing"] = True
                threading.Thread(target=_background_refresh, daemon=True).start()
            return _SCORES_CACHE["rows"]

    rows = _fetch_scores_from_supabase()
    with _CACHE_LOCK:
        _SCORES_CACHE["loaded_at"] = time.time()
        _SCORES_CACHE["rows"] = rows
        _SCORES_CACHE["refreshing"] = False
    return rows


def _public_row(r):
    return {
        "id": r["id"],
        "title": r["display_title"],
        "raw_title": r["raw_title"],
        "artist": r["artist_trad"],
        "group_name": r["group_name"],
        "key_signature": r["key_signature"],
        "score_type": r["score_type"],
        "team": r["team"],
        "songbook": r["songbook"],
        "songbook_id": r["songbook_id"],
        "source_url": r["source_url"],
        "file_urls": r["file_urls"],
        "file_type": r["file_type"],
        "priority": r["priority"],
    }


def search_scores(query="", songbook="", group="", key_filter="", limit=40, offset=0):
    rows = load_all_scores()
    q_raw = (query or "").strip()
    q_norm = normalize_key(q_raw)
    q_lower = q_raw.lower()
    sb_filter = (songbook or "").strip()
    grp_filter = (group or "").strip()
    k_filter = (key_filter or "").strip().lower()

    results = []
    for r in rows:
        if sb_filter and r["songbook"] != sb_filter:
            continue
        if grp_filter and r["group_name"] != grp_filter:
            continue
        if k_filter and k_filter not in r["key_signature"].lower():
            continue

        if not q_raw:
            results.append((r["priority"], 0, r["title"], r))
            continue

        rank = None
        if q_norm:
            if r["normalized_key"] == q_norm:
                rank = 0
            elif r["normalized_key"].startswith(q_norm):
                rank = 1
            elif q_norm in r["normalized_key"]:
                rank = 2
            elif q_norm in r["_search_blob"]:
                rank = 3
        if rank is None and q_lower and q_lower in r["_search_lower"]:
            rank = 4

        if rank is not None:
            results.append((rank, r["priority"], len(r["title"]), r))

    results.sort(key=lambda item: (item[0], item[1], item[2]))
    total = len(results)
    sliced = results[offset : offset + limit]
    return [_public_row(item[3]) for item in sliced], total


_GROUP_ORDER = [
    "讚美之泉",
    "約書亞樂團",
    "小羊詩歌",
    "生命河靈糧堂",
    "以斯拉",
    "泥土音樂",
    "我心旋律",
    "天韻合唱團",
    "新心音樂",
    "角聲使團",
    "有情天",
    "基恩敬拜",
    "CHC 城市豐收",
    "歐美敬拜團隊",
    "傳統聖詩／讚美詩",
    "主日PPT小工具",
    "其他／綜合詩歌",
]


def get_stats():
    rows = load_all_scores()
    songbooks = {}
    groups = {}
    keys = {}
    for r in rows:
        sb = r["songbook"] or "其他來源"
        songbooks[sb] = songbooks.get(sb, 0) + 1
        gn = r["group_name"] or "其他／綜合詩歌"
        groups[gn] = groups.get(gn, 0) + 1
        ks = r["key_signature"]
        if ks:
            keys[ks] = keys.get(ks, 0) + 1
    top_songbooks = sorted(songbooks.items(), key=lambda x: (-x[1], x[0]))
    order_idx = {name: idx for idx, name in enumerate(_GROUP_ORDER)}
    ordered_groups = sorted(
        groups.items(),
        key=lambda x: (order_idx.get(x[0], 999), -x[1], x[0]),
    )
    top_keys = sorted(keys.items(), key=lambda x: (-x[1], x[0]))[:15]
    return {
        "total": len(rows),
        "groups": [{"name": k, "count": v} for k, v in ordered_groups],
        "songbooks": [{"name": k, "count": v} for k, v in top_songbooks],
        "keys": [{"name": k, "count": v} for k, v in top_keys],
    }


class SheetFinderHandler(BaseHTTPRequestHandler):
    server_version = "ChurchSheetFinder/1.0"

    def log_message(self, fmt, *args):
        pass

    def _send_json(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_file(self, path, content_type):
        with open(path, "rb") as f:
            data = f.read()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if path == "/api/health":
            rows = load_all_scores()
            self._send_json(
                HTTPStatus.OK,
                {"ok": True, "supabase": is_supabase_enabled(), "count": len(rows)},
            )
            return

        if path == "/api/stats":
            try:
                self._send_json(HTTPStatus.OK, get_stats())
            except Exception as exc:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(exc)})
            return

        if path == "/api/scores/search":
            q = (qs.get("q") or [""])[0]
            sb = (qs.get("songbook") or [""])[0]
            grp = (qs.get("group") or [""])[0]
            kf = (qs.get("key") or [""])[0]
            try:
                limit = min(100, max(1, int((qs.get("limit") or ["40"])[0])))
            except ValueError:
                limit = 40
            try:
                offset = max(0, int((qs.get("offset") or ["0"])[0]))
            except ValueError:
                offset = 0
            try:
                items, total_matched = search_scores(q, sb, grp, kf, limit, offset)
                self._send_json(
                    HTTPStatus.OK,
                    {
                        "items": items,
                        "total_matched": total_matched,
                        "offset": offset,
                        "has_more": (offset + len(items)) < total_matched,
                        "query": q,
                    },
                )
            except Exception as exc:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(exc)})
            return

        if path == "/api/proxy-file":
            target_url = (qs.get("url") or [""])[0].strip()
            download = (qs.get("download") or ["0"])[0] == "1"
            filename = (qs.get("filename") or ["sheet"])[0].strip() or "sheet"
            parsed_target = urllib.parse.urlparse(target_url)
            if parsed_target.scheme not in ("http", "https") or parsed_target.hostname not in ALLOWED_PROXY_HOSTS:
                self._send_json(HTTPStatus.FORBIDDEN, {"error": "不允許代理此網域的檔案"})
                return
            try:
                req = urllib.request.Request(
                    target_url,
                    headers={"User-Agent": "Mozilla/5.0", "Referer": "https://www.zanmei.ai/"},
                )
                with urllib.request.urlopen(req, timeout=25) as resp:
                    data = resp.read()
                    ctype = resp.headers.get("Content-Type") or mimetypes.guess_type(target_url)[0] or "application/octet-stream"
                ext = mimetypes.guess_extension(ctype.split(";")[0].strip()) or ""
                if ext == ".jpe":
                    ext = ".jpg"
                if not ext:
                    url_ext = os.path.splitext(parsed_target.path)[1]
                    ext = url_ext or ".png"
                safe_name = re.sub(r'[\\/:*?"<>|]+', "_", filename)
                if not safe_name.lower().endswith(ext.lower()):
                    safe_name += ext
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Cache-Control", "public, max-age=86400")
                if download:
                    encoded = urllib.parse.quote(safe_name)
                    self.send_header("Content-Disposition", f"attachment; filename*=UTF-8''{encoded}")
                self.end_headers()
                self.wfile.write(data)
            except Exception as exc:
                self._send_json(HTTPStatus.BAD_GATEWAY, {"error": f"讀取譜面失敗：{exc}"})
            return

        if path in ("/manifest.json", "/icon-180.png", "/icon-192.png", "/icon-512.png", "/sb-search.js", "/sw.js", "/analytics.html"):
            fpath = os.path.join(STATIC_DIR, path.lstrip("/"))
            if os.path.isfile(fpath):
                if path.endswith(".json"):
                    ctype = "application/manifest+json; charset=utf-8"
                elif path.endswith(".js"):
                    ctype = "application/javascript; charset=utf-8"
                elif path.endswith(".html"):
                    ctype = "text/html; charset=utf-8"
                else:
                    ctype = "image/png"
                self._send_file(fpath, ctype)
                return

        if path in ("/apple-touch-icon.png", "/apple-touch-icon-precomposed.png", "/favicon.ico"):
            icon_name = "icon-180.png" if "apple" in path else "icon-192.png"
            icon_path = os.path.join(STATIC_DIR, icon_name)
            if os.path.exists(icon_path):
                self._send_file(icon_path, "image/png")
                return

        if path.startswith("/static/"):
            rel = path[len("/static/"):].lstrip("/")
            if rel and ".." not in rel and "/" not in rel:
                fpath = os.path.join(STATIC_DIR, rel)
                if os.path.isfile(fpath):
                    if rel.endswith(".json"):
                        ctype = "application/manifest+json; charset=utf-8"
                    else:
                        ctype = mimetypes.guess_type(fpath)[0] or "application/octet-stream"
                    self._send_file(fpath, ctype)
                    return

        if path == "/" or path == "/index.html":
            index_path = os.path.join(STATIC_DIR, "index.html")
            if os.path.exists(index_path):
                self._send_file(index_path, "text/html; charset=utf-8")
                return

        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/refresh":
            try:
                rows = load_all_scores(force=True)
                self._send_json(HTTPStatus.OK, {"ok": True, "count": len(rows)})
            except Exception as exc:
                self._send_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(exc)})
            return
        self._send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})


def main():
    parser = argparse.ArgumentParser(description="Church Sheet Finder Web Server")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", "8090")))
    args = parser.parse_args()

    os.makedirs(STATIC_DIR, exist_ok=True)
    # Pre-warm Supabase cache on startup so first search/stats request is instant
    threading.Thread(target=_background_refresh, daemon=True).start()
    server = ThreadingHTTPServer((args.host, args.port), SheetFinderHandler)
    print(f"Church Sheet Finder listening on http://{args.host}:{args.port}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
