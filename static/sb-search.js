/* Client-side Supabase search engine for static hosting (Cloudflare Pages) */
(function (global) {
  const SB_URL = "https://owdeuetwvtsyehjtrshn.supabase.co";
  const SB_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im93ZGV1ZXR3dnRzeWVoanRyc2huIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgyODExMjIsImV4cCI6MjExMzg1NzEyMn0.PCCEFyAD6_-LosWKdrXcCd9A2pDEkuffZ4QU0aKHFrE";

  const S2T = {
    "赞":"讚","颂":"頌","声":"聲","灵":"靈","爱":"愛","圣":"聖","耶":"耶","稣":"穌",
    "万":"萬","国":"國","门":"門","开":"開","祷":"禱","献":"獻","荣":"榮","耀":"耀",
    "乐":"樂","欢":"歡","归":"歸","与":"與","为":"為","这":"這","里":"裡","来":"來",
    "临":"臨","从":"從","进":"進","谢":"謝","义":"義","洁":"潔","净":"淨","宝":"寶",
    "亲":"親","随":"隨","远":"遠","愿":"願","满":"滿","让":"讓","给":"給","听":"聽",
    "见":"見","说":"說","话":"話","语":"語","们":"們","你":"祢","他":"祂","书":"書",
    "亚":"亞","羊":"羊","诗":"詩","歌":"歌","约":"約","泥":"泥","土":"土","河":"河",
    "泉":"泉","团":"團","队":"隊","调":"調","级":"級","数":"數","简":"簡","谱":"譜",
    "弦":"弦","合":"合","唱":"唱","古":"古","典":"典","新":"新","编":"編","复":"復",
    "兴":"興","恩":"恩","医":"醫","治":"治","胜":"勝","战":"戰","争":"爭","救":"救",
    "赎":"贖","宝":"寶","血":"血","十":"十","架":"架","磐":"磐","石":"石","牵":"牽",
    "手":"手","互":"互","永":"永","恒":"恆","伟":"偉","大":"大","奇":"奇","妙":"妙",
    "平":"平","安":"安","喜":"喜","属":"屬","专":"專","业":"業","两":"兩","个":"個",
    "丰":"豐","举":"舉","云":"雲","产":"產","仅":"僅","仆":"僕","众":"眾","优":"優",
    "会":"會","伟":"偉","传":"傳","体":"體","余":"餘","倾":"傾","备":"備","儿":"兒",
    "关":"關","兴":"興","养":"養","内":"內","写":"寫","冲":"衝","决":"決","况":"況",
    "减":"減","几":"幾","凤":"鳳","凭":"憑","凯":"凱","击":"擊","划":"劃","别":"別",
    "删":"刪","制":"製","剑":"劍","劝":"勸","办":"辦","务":"務","动":"動","劳":"勞",
    "势":"勢","勋":"勳","医":"醫","华":"華","协":"協","单":"單","卖":"賣","卫":"衛",
    "却":"卻","历":"歷","压":"壓","厌":"厭","参":"參","双":"雙","发":"發","变":"變",
    "叠":"疊","叶":"葉","号":"號","叹":"嘆","后":"後","启":"啟","响":"響","唤":"喚",
    "围":"圍","图":"圖","圆":"圓","场":"場","坏":"壞","坚":"堅","坛":"壇","执":"執",
    "堕":"墮","报":"報","涂":"塗","增":"增","处":"處","复":"復","够":"夠","梦":"夢",
    "头":"頭","夸":"誇","夺":"奪","奋":"奮","奥":"奧","妇":"婦","妈":"媽","姐":"姊",
    "学":"學","宁":"寧","实":"實","宠":"寵","审":"審","宽":"寬","宾":"賓","对":"對",
    "寻":"尋","导":"導","寿":"壽","将":"將","尔":"爾","尘":"塵","尝":"嘗","尽":"盡",
    "层":"層","属":"屬","岁":"歲","岛":"島","币":"幣","师":"師","帐":"帳","带":"帶",
    "帮":"幫","干":"干","并":"並","广":"廣","庄":"莊","庆":"慶","废":"廢","异":"異",
    "弃":"棄","张":"張","弥":"彌","强":"強","弹":"彈","当":"當","录":"錄","彻":"徹",
    "忆":"憶","忧":"憂","怀":"懷","态":"態","总":"總","恋":"戀","恳":"懇","恶":"惡",
    "情":"情","惊":"驚","惧":"懼","惨":"慘","想":"想","愈":"癒","感":"感","愧":"愧",
    "慈":"慈","慎":"慎","怜":"憐","战":"戰","戏":"戲","户":"戶","扑":"撲","扩":"擴",
    "扫":"掃","扬":"揚","扰":"擾","担":"擔","拥":"擁","拦":"攔","择":"擇","拯":"拯",
    "挡":"擋","挤":"擠","挥":"揮","损":"損","换":"換","摇":"搖","摆":"擺","改":"改",
    "敌":"敵","数":"數","整":"整","断":"斷","无":"無","旧":"舊","时":"時","显":"顯",
    "昼":"晝","暂":"暫","暖":"暖","术":"術","机":"機","杀":"殺","杂":"雜","权":"權",
    "极":"極","构":"構","标":"標","树":"樹","样":"樣","桥":"橋","检":"檢","欢":"歡",
    "死":"死","残":"殘","毁":"毀","气":"氣","汇":"匯","汉":"漢","汤":"湯","沟":"溝",
    "没":"沒","泽":"澤","洁":"潔","洪":"洪","活":"活","流":"流","浅":"淺","济":"濟",
    "涛":"濤","涌":"湧","涵":"涵","渐":"漸","温":"溫","游":"遊","湖":"湖","湾":"灣",
    "源":"源","渔":"漁","演":"演","潜":"潛","激":"激","浓":"濃","洒":"灑","灭":"滅",
    "灯":"燈","灾":"災","点":"點","炼":"煉","烧":"燒","热":"熱","照":"照","燃":"燃",
    "爷":"爺","牺":"犧","犹":"猶","独":"獨","献":"獻","环":"環","现":"現","电":"電",
    "画":"畫","留":"留","疗":"療","痛":"痛","登":"登","盘":"盤","盛":"盛","着":"著",
    "矿":"礦","码":"碼","确":"確","礼":"禮","祈":"祈","祝":"祝","离":"離","种":"種",
    "称":"稱","稳":"穩","穷":"窮","穿":"穿","窗":"窗","竞":"競","笔":"筆","筑":"築",
    "类":"類","精":"精","系":"系","紧":"緊","繁":"繁","红":"紅","约":"約","纪":"紀",
    "纯":"純","纲":"綱","纳":"納","纵":"縱","纷":"紛","纸":"紙","线":"線","练":"練",
    "组":"組","细":"細","织":"織","终":"終","经":"經","结":"結","绕":"繞","绘":"繪",
    "绝":"絕","统":"統","继":"繼","绩":"績","绪":"緒","续":"續","维":"維","绵":"綿",
    "绿":"綠","编":"編","缘":"緣","罪":"罪","置":"置","罚":"罰","美":"美","群":"群",
    "翅":"翅","翔":"翔","翻":"翻","翼":"翼","联":"聯","闻":"聞","聪":"聰","职":"職",
    "育":"育","背":"背","脉":"脈","脚":"腳","脱":"脫","脸":"臉","舍":"舍","舞":"舞",
    "航":"航","艺":"藝","节":"節","苏":"蘇","苦":"苦","范":"範","荣":"榮","获":"獲",
    "药":"藥","萧":"蕭","落":"落","蒙":"蒙","蓝":"藍","藏":"藏","虑":"慮","虚":"虛",
    "虽":"雖","补":"補","表":"表","装":"裝","观":"觀","规":"規","视":"視","觉":"覺",
    "解":"解","计":"計","订":"訂","认":"認","讨":"討","训":"訓","议":"議","记":"記",
    "讲":"講","许":"許","论":"論","设":"設","访":"訪","证":"證","评":"評","识":"識",
    "诉":"訴","词":"詞","译":"譯","试":"試","诚":"誠","该":"該","详":"詳","误":"誤",
    "请":"請","诸":"諸","读":"讀","课":"課","谁":"誰","谓":"謂","谨":"謹","贝":"貝",
    "负":"負","贡":"貢","财":"財","责":"責","贤":"賢","败":"敗","货":"貨","质":"質",
    "贫":"貧","购":"購","贯":"貫","贴":"貼","贵":"貴","费":"費","贺":"賀","资":"資",
    "赏":"賞","赐":"賜","越":"越","跃":"躍","距":"距","车":"車","轨":"軌","转":"轉",
    "轮":"輪","软":"軟","轻":"輕","载":"載","较":"較","辅":"輔","辉":"輝","辈":"輩",
    "辞":"辭","辩":"辯","边":"邊","达":"達","迁":"遷","过":"過","迈":"邁","迎":"迎",
    "运":"運","近":"近","还":"還","远":"遠","违":"違","连":"連","追":"追","退":"退",
    "送":"送","逃":"逃","选":"選","逊":"遜","透":"透","逐":"逐","通":"通","速":"速",
    "造":"造","遍":"遍","道":"道","遗":"遺","遥":"遙","避":"避","邻":"鄰","都":"都",
    "醒":"醒","释":"釋","重":"重","量":"量","针":"針","钟":"鐘","钢":"鋼","钱":"錢",
    "铁":"鐵","银":"銀","铺":"鋪","链":"鏈","锁":"鎖","错":"錯","键":"鍵","长":"長",
    "闪":"閃","闭":"閉","问":"問","闲":"閒","间":"間","阁":"閣","阅":"閱","防":"防",
    "阳":"陽","阴":"陰","阵":"陣","阶":"階","阻":"阻","降":"降","限":"限","院":"院",
    "除":"除","险":"險","隐":"隱","难":"難","集":"集","雪":"雪","零":"零","雷":"雷",
    "需":"需","震":"震","露":"露","静":"靜","非":"非","靠":"靠","面":"麵","音":"音",
    "页":"頁","顶":"頂","项":"項","顺":"順","须":"須","预":"預","领":"領","题":"題",
    "颜":"顏","风":"風","飘":"飄","飞":"飛","饭":"飯","饮":"飲","饱":"飽","饰":"飾",
    "饼":"餅","餐":"餐","首":"首","香":"香","马":"馬","驰":"馳","驱":"驅","驾":"駕",
    "验":"驗","骑":"騎","骨":"骨","高":"高","魂":"魂","鱼":"魚","鲜":"鮮","鸟":"鳥",
    "鸣":"鳴","盐":"鹽","麦":"麥","黄":"黃","黎":"黎","黑":"黑","默":"默","鼓":"鼓",
    "齐":"齊","龙":"龍"
  };

  function toTrad(s) {
    if (!s) return "";
    let out = "";
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      out += S2T[ch] || ch;
    }
    return out;
  }

  function normKey(s) {
    const cleaned = (s || "").replace(/[\s《》「」『』()（）\[\]〔〕【】\-_·•,.，。!！?？、:：;；/\\'"]/g, "");
    return toTrad(cleaned).toLowerCase();
  }

  const GROUP_RULES = [
    ["讚美之泉", ["赞美之泉", "讚美之泉", "stream of praise"]],
    ["約書亞樂團", ["约书亚", "約書亞", "joshua band"]],
    ["小羊詩歌", ["小羊诗歌", "小羊詩歌", "小羊"]],
    ["生命河靈糧堂", ["生命河"]],
    ["以斯拉", ["以斯拉"]],
    ["泥土音樂", ["泥土音乐", "泥土音樂", "泥土"]],
    ["我心旋律", ["我心旋律"]],
    ["天韻合唱團", ["天韵", "天韻"]],
    ["新心音樂", ["新心"]],
    ["角聲使團", ["角声", "角聲"]],
    ["有情天", ["有情天"]],
    ["基恩敬拜", ["基恩"]],
    ["CHC 城市豐收", ["chc", "城市丰收", "城市豐收"]],
    ["歐美敬拜團隊", ["hillsong", "bethel", "elevation", "jesus culture", "planetshakers", "maverick city", "passion", "chris tomlin", "matt redman", "phil wickham", "kari jobe"]]
  ];

  const GROUP_ORDER = [
    "讚美之泉", "約書亞樂團", "小羊詩歌", "生命河靈糧堂", "以斯拉", "泥土音樂",
    "我心旋律", "天韻合唱團", "新心音樂", "角聲使團", "有情天", "基恩敬拜",
    "CHC 城市豐收", "歐美敬拜團隊", "傳統聖詩／讚美詩", "主日PPT小工具", "其他／綜合詩歌"
  ];

  function inferGroup(title, rawTitle, artist, songbook) {
    const hay = `${artist} ${title} ${rawTitle}`.toLowerCase();
    for (const [gname, kws] of GROUP_RULES) {
      if (kws.some(k => hay.includes(k))) return gname;
    }
    const sb = (songbook || "").toLowerCase();
    if (sb.includes("新编赞美诗") || sb.includes("古典赞美诗") || sb.includes("新編讚美詩") || sb.includes("古典讚美詩")) {
      return "傳統聖詩／讚美詩";
    }
    if (sb.includes("主日ppt")) return "主日PPT小工具";
    return "其他／綜合詩歌";
  }

  let _rowsPromise = null;
  let _cachedRows = null;

  async function fetchBatch(offset) {
    const url = `${SB_URL}/rest/v1/sheet_scores?select=id,title,raw_title,normalized_key,artist,key_signature,score_type,team,songbook,songbook_id,source_url,file_urls,file_type,priority&order=priority.asc,title.asc&limit=1000&offset=${offset}`;
    const res = await fetch(url, {
      headers: { apikey: SB_ANON, Authorization: `Bearer ${SB_ANON}` }
    });
    if (!res.ok) throw new Error(`Supabase HTTP ${res.status}`);
    return res.json();
  }

  async function loadAllRows() {
    if (_cachedRows) return _cachedRows;
    if (_rowsPromise) return _rowsPromise;

    _rowsPromise = (async () => {
      const first = await fetchBatch(0);
      let all = first.slice();
      if (first.length === 1000) {
        const offsets = [1000, 2000, 3000, 4000, 5000, 6000];
        const batches = await Promise.all(offsets.map(fetchBatch));
        for (const b of batches) {
          all = all.concat(b);
          if (b.length === 1000 && all.length === 7000) {
            let nextOff = 7000;
            while (true) {
              const extra = await fetchBatch(nextOff);
              all = all.concat(extra);
              if (extra.length < 1000) break;
              nextOff += 1000;
            }
          }
        }
      }
      _cachedRows = all.map(r => {
        const title = (r.title || "").trim();
        const rawTitle = (r.raw_title || "").trim();
        const artist = (r.artist || "").trim();
        const songbook = (r.songbook || "").trim();
        const team = (r.team || "").trim();
        const keySig = (r.key_signature || "").trim();
        const groupName = inferGroup(title, rawTitle, artist, songbook);
        const norm = (r.normalized_key || "").trim() || normKey(title);
        const displayTitle = toTrad(title);
        return {
          id: r.id,
          title: displayTitle,
          raw_title: rawTitle,
          artist: toTrad(artist),
          group_name: groupName,
          key_signature: toTrad(keySig),
          score_type: toTrad(r.score_type || "和弦簡譜"),
          team: toTrad(team),
          songbook: toTrad(songbook),
          songbook_id: r.songbook_id,
          source_url: r.source_url || "",
          file_urls: r.file_urls || [],
          file_type: r.file_type || "image",
          priority: r.priority != null ? Number(r.priority) : 100,
          _norm: norm,
          _blob: normKey(`${title} ${rawTitle} ${artist} ${groupName} ${songbook} ${team} ${keySig}`),
          _lower: `${title} ${displayTitle} ${rawTitle} ${artist} ${groupName} ${keySig} ${songbook} ${team}`.toLowerCase(),
          _rawLen: title.length
        };
      });
      return _cachedRows;
    })().catch(err => {
      _rowsPromise = null;
      throw err;
    });
    return _rowsPromise;
  }

  async function getStats() {
    const rows = await loadAllRows();
    const groups = {};
    for (const r of rows) {
      groups[r.group_name] = (groups[r.group_name] || 0) + 1;
    }
    const orderIdx = Object.fromEntries(GROUP_ORDER.map((n, i) => [n, i]));
    const ordered = Object.entries(groups)
      .sort((a, b) => (orderIdx[a[0]] ?? 999) - (orderIdx[b[0]] ?? 999) || b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count }));
    return { total: rows.length, groups: ordered };
  }

  async function searchScores({ q = "", group = "", limit = 40, offset = 0 }) {
    const rows = await loadAllRows();
    const qRaw = (q || "").trim();
    const qNorm = normKey(qRaw);
    const qLower = qRaw.toLowerCase();
    const grp = (group || "").trim();

    const matches = [];
    for (const r of rows) {
      if (grp && r.group_name !== grp) continue;
      if (!qRaw) {
        matches.push([r.priority, 0, r._rawLen, r]);
        continue;
      }
      let rank = null;
      if (qNorm) {
        if (r._norm === qNorm) rank = 0;
        else if (r._norm.startsWith(qNorm)) rank = 1;
        else if (r._norm.includes(qNorm)) rank = 2;
        else if (r._blob.includes(qNorm)) rank = 3;
      }
      if (rank === null && qLower && r._lower.includes(qLower)) {
        rank = 4;
      }
      if (rank !== null) {
        matches.push([rank, r.priority, r._rawLen, r]);
      }
    }
    matches.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
    const total = matches.length;
    const sliced = matches.slice(offset, offset + limit).map(m => m[3]);
    return {
      items: sliced,
      total_matched: total,
      offset,
      has_more: offset + sliced.length < total,
      query: q
    };
  }

  function getVisitorId() {
    try {
      let vid = localStorage.getItem("iseeu_vid");
      if (!vid) {
        vid = (crypto && crypto.randomUUID)
          ? crypto.randomUUID()
          : (Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
        localStorage.setItem("iseeu_vid", vid);
      }
      return vid;
    } catch (e) {
      return "anon_" + Math.random().toString(36).slice(2, 10);
    }
  }

  function detectDevice() {
    const w = window.innerWidth || 0;
    const ua = (navigator.userAgent || "").toLowerCase();
    if (/ipad|tablet/.test(ua) || (w >= 768 && w <= 1180 && "ontouchend" in document)) {
      return "tablet";
    }
    if (w <= 767 || /iphone|android.*mobile|mobile/.test(ua)) {
      return "mobile";
    }
    return "desktop";
  }

  function trackEvent(eventType, details = {}) {
    try {
      const payload = {
        visitor_id: getVisitorId(),
        event_type: String(eventType || "unknown"),
        query: String(details.query || "").slice(0, 120),
        group_name: String(details.group_name || "").slice(0, 80),
        song_title: String(details.song_title || "").slice(0, 160),
        device: detectDevice(),
        results_count: details.results_count !== undefined ? Number(details.results_count) : -1,
      };
      fetch(`${SB_URL}/rest/v1/usage_events`, {
        method: "POST",
        headers: {
          apikey: SB_ANON,
          Authorization: `Bearer ${SB_ANON}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    } catch (e) {}
  }

  async function submitWish(content, query = "") {
    const text = String(content || "").trim();
    if (!text) return false;
    const res = await fetch(`${SB_URL}/rest/v1/user_wishes`, {
      method: "POST",
      headers: {
        apikey: SB_ANON,
        Authorization: `Bearer ${SB_ANON}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        visitor_id: getVisitorId(),
        content: text.slice(0, 300),
        query: String(query || "").slice(0, 120),
        device: detectDevice(),
      }),
    });
    return res.ok;
  }

  async function getAnalytics(daysBack = 30) {
    const res = await fetch(`${SB_URL}/rest/v1/rpc/get_usage_analytics`, {
      method: "POST",
      headers: {
        apikey: SB_ANON,
        Authorization: `Bearer ${SB_ANON}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ days_back: daysBack }),
    });
    if (!res.ok) throw new Error(`Analytics HTTP ${res.status}`);
    return res.json();
  }

  global.IseeUStaticEngine = { loadAllRows, getStats, searchScores, trackEvent, submitWish, getAnalytics };
})(window);
