#!/usr/bin/env python3
"""Crawl Lingxi Qingquan (靈栖清泉制譜團隊) songbooks from zanmei.ai and export JSON/SQL."""

import concurrent.futures
import html as html_lib
import json
import os
import re
import sys
import urllib.request

from zh_norm import normalize_key

SONGBOOKS = [
    (46, "和弦简谱（当代诗歌合集）", "和弦簡譜"),
    (47, "和弦简谱（古典赞美诗新唱）", "古典讚美詩新唱"),
    (48, "和弦简谱（合唱谱）", "合唱譜"),
    (49, "和弦简谱（新编赞美诗）", "新編讚美詩"),
]

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"
}


def fetch_text(url, timeout=15):
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", "ignore")


def parse_songbook_page(sb_id, page):
    url = f"https://www.zanmei.ai/songbook/{sb_id}.html" + (f"?page={page}" if page > 1 else "")
    html = fetch_text(url)
    max_page = 1
    if page == 1:
        pages = re.findall(rf"songbook/{sb_id}\.html\?page=(\d+)", html)
        max_page = max([int(p) for p in pages], default=1)
    tabs = re.findall(
        r'<a\s+href="/tab/(\d+)\.html[^"]*"[^>]*>(.*?)</a>',
        html,
        re.S | re.I,
    )
    items = []
    seen = set()
    for tid, raw in tabs:
        if tid in seen:
            continue
        seen.add(tid)
        title_txt = html_lib.unescape(re.sub(r"<[^>]+>", "", raw)).strip()
        title_txt = re.sub(r"\s+", " ", title_txt)
        items.append((int(tid), title_txt))
    return items, max_page


def parse_title_fields(raw_title):
    s = raw_title.strip()
    # Remove trailing "和弦简谱" / "简谱" / "和弦"
    s_clean = re.sub(r"\s*(?:官方)?(?:和弦简谱|和弦簡譜|简谱|簡譜)\s*$", "", s).strip()
    # Extract key signature like （G调）, (A原调), （级数）, （C调）
    key_sig = ""
    key_matches = re.findall(r"[（(]([^（）()]*?(?:调|調|级数|級數|原调|原調)[^（）()]*?)[）)]", s_clean)
    if key_matches:
        key_sig = key_matches[-1].strip()
    # Extract artist/team in parentheses if not key (e.g. （约书亚）, （赞美之泉）)
    artist = ""
    parens = re.findall(r"[（(]([^（）()]+)[）)]", s_clean)
    for p in parens:
        p = p.strip()
        if p == key_sig:
            continue
        if any(k in p for k in ["调", "調", "级数", "級數"]):
            continue
        artist = p
        break
    return s_clean or raw_title, artist, key_sig


def fetch_tab_detail(task):
    tid, raw_title, sb_id, sb_name, score_type = task
    url = f"https://www.zanmei.ai/tab/{tid}.html"
    try:
        html = fetch_text(url, timeout=15)
    except Exception:
        return None

    imgs = re.findall(r"https?://file\.izanm\.org/[^\s\"'<>]+", html)
    unique_imgs = []
    seen = set()
    for img in imgs:
        if img not in seen:
            seen.add(img)
            unique_imgs.append(img)
    if not unique_imgs:
        return None

    clean_title, artist, key_sig = parse_title_fields(raw_title)
    return {
        "title": clean_title,
        "raw_title": raw_title,
        "normalized_key": normalize_key(clean_title),
        "artist": artist,
        "key_signature": key_sig,
        "score_type": score_type,
        "team": "灵栖清泉制谱团队",
        "songbook": sb_name,
        "songbook_id": sb_id,
        "source_url": url,
        "external_id": f"zanmei:{tid}",
        "file_urls": unique_imgs,
        "file_type": "image",
        "priority": 10,
    }


def main():
    out_path = sys.argv[1] if len(sys.argv) > 1 else "lingxi_scores.json"
    all_tasks = []
    seen_tids = set()

    for sb_id, sb_name, score_type in SONGBOOKS:
        first_items, max_page = parse_songbook_page(sb_id, 1)
        print(f"[SB {sb_id}] {sb_name}: page 1/{max_page} -> {len(first_items)} items", flush=True)
        for tid, raw_title in first_items:
            if tid not in seen_tids:
                seen_tids.add(tid)
                all_tasks.append((tid, raw_title, sb_id, sb_name, score_type))

        if max_page > 1:
            with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
                futs = {ex.submit(parse_songbook_page, sb_id, p): p for p in range(2, max_page + 1)}
                for fut in concurrent.futures.as_completed(futs):
                    items, _ = fut.result()
                    for tid, raw_title in items:
                        if tid not in seen_tids:
                            seen_tids.add(tid)
                            all_tasks.append((tid, raw_title, sb_id, sb_name, score_type))

    print(f"Total unique tabs discovered: {len(all_tasks)}. Fetching sheet image URLs...", flush=True)
    records = []
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as ex:
        for res in ex.map(fetch_tab_detail, all_tasks):
            done += 1
            if res:
                records.append(res)
            if done % 250 == 0 or done == len(all_tasks):
                print(f"  Progress: {done}/{len(all_tasks)} (valid: {len(records)})", flush=True)

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(records, f, ensure_ascii=False)
    print(f"Saved {len(records)} records to {out_path}")


if __name__ == "__main__":
    main()
