const LEVEL_CLASS = {
  "已判決/官方文件": "level-official",
  "檢調起訴": "level-prosecution",
  "立委爆料附文件": "level-allegation",
  "媒體報導": "",
  "未證實指控": "warn",
  "當事人回應": "level-response"
};
const esc = s => {
  if (s && typeof s === "object") s = s.text ?? s.name ?? "";
  return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
};
function officialHtml(o) {
  if (!o) return "";
  if (typeof o === "string") return `<p style="margin:0">${esc(o)}</p>`;
  return `<p style="margin:0">${esc(o.text)}</p>` +
    (o.source_url || o.source_name
      ? `<p class="muted" style="margin:6px 0 0">來源：${sourceLink(o.source_url, o.source_name)}</p>` : "");
}
async function loadCases() {
  const res = await fetch("data/cases.json");
  if (!res.ok) throw new Error("cases.json 載入失敗");
  return res.json();
}
function sourceLink(url, name) {
  if (!url) return `<span class="badge warn">待查證</span>`;
  return `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name || "來源")}</a>`;
}
function levelBadge(level) {
  return `<span class="badge ${LEVEL_CLASS[level] || ""}">${esc(level)}</span>`;
}

/* ===== 版面修正：漢堡選單、卡片摘要展開、口徑收合、回頂部 ===== */
(function () {
  function headerHeight() {
    const h = document.querySelector("header.site-header");
    if (h) document.documentElement.style.setProperty("--header-h", h.offsetHeight + "px");
  }

  function initBackTop() {
    if (document.querySelector(".back-top")) return;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "back-top";
    b.textContent = "↑ 回頂部";
    b.setAttribute("aria-label", "回到頁面頂部");
    b.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));
    document.body.appendChild(b);
    const onScroll = () => b.classList.toggle("show", window.scrollY > 600);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  function collapseGuide(g) {
    if (g.dataset.enhanced) return;
    const label = (g.getAttribute("aria-label") || "") + g.id;
    if (!/方法|判定|判讀|口徑|method/.test(label)) return;
    const kids = [...g.children];
    const body = kids.filter(el => !el.matches("strong"));
    if (!body.length) return;
    g.dataset.enhanced = "1";
    const wrap = document.createElement("div");
    wrap.className = "guide-body";
    wrap.hidden = true;
    body.forEach(el => wrap.appendChild(el));
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "guide-toggle";
    btn.textContent = "顯示判定口徑／方法論";
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", () => {
      const open = wrap.hidden;
      wrap.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "收合判定口徑／方法論" : "顯示判定口徑／方法論";
    });
    g.append(btn, wrap);
  }

  const CARD_HOSTS = "#cards,#items,#groups,#claims,#funding,#doubles,#actors,#cases,#sections,#headlineCards,#focus,#pending,#glossary";
  function summaryOf(card) {
    const heads = [...card.querySelectorAll("h4,dt")];
    const key = heads.find(h => /判定依據|判定|查核結果|結論|差異點/.test(h.textContent));
    if (key) {
      const next = key.nextElementSibling;
      if (next && next.textContent.trim()) return next;
    }
    const ps = [...card.querySelectorAll(":scope > p, :scope > .spin-sec > p")];
    return ps.find(p => !p.classList.contains("muted") && !p.classList.contains("meta") && !p.classList.contains("srcs"))
        || ps[0] || card.querySelector("blockquote, dl dd");
  }

  function enhanceCard(card) {
    if (card.dataset.enhanced) return;
    if (card.querySelector(".card, .panel")) return; // 容器卡不收合，內層葉卡各自處理
    if ((card.textContent || "").trim().length < 160) return;
    const h3 = card.querySelector(":scope > h3");
    if (!h3) return;
    card.dataset.enhanced = "1";
    const keep = new Set([h3]);
    const badges = card.querySelector(":scope > .badges");
    if (badges) keep.add(badges);
    const detail = document.createElement("div");
    detail.className = "card-detail";
    detail.hidden = true;
    [...card.children].forEach(el => { if (!keep.has(el)) detail.appendChild(el); });
    const src = summaryOf(detail) || summaryOf(card);
    let summary = null;
    if (src && src.textContent.trim()) {
      summary = document.createElement("p");
      summary.className = "card-summary";
      summary.textContent = src.textContent.trim().replace(/\s+/g, " ");
    }
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "card-toggle";
    btn.textContent = "顯示全文";
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", () => {
      const open = detail.hidden;
      detail.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "收合" : "顯示全文";
    });
    if (summary) card.appendChild(summary);
    card.append(btn, detail);
  }

  function enhanceAll() {
    document.querySelectorAll(".guide").forEach(collapseGuide);
    document.querySelectorAll(CARD_HOSTS).forEach(host => {
      host.querySelectorAll("article.card, article.panel, article").forEach(enhanceCard);
    });
    // 篩選列 sticky 位置：導覽列下方，多列依序疊
    const header = document.querySelector("header.site-header");
    let top = header ? header.offsetHeight : 0;
    document.querySelectorAll("main .filters").forEach(f => {
      f.style.top = top + "px";
      top += f.offsetHeight;
    });
  }

  function init() {
    headerHeight(); window.addEventListener("resize", headerHeight);
    initBackTop();
    enhanceAll();
    let queued = false;
    const obs = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; obs.disconnect(); enhanceAll(); obs.observe(document.body, { childList: true, subtree: true }); });
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

/* ===== 術語白話解釋：第一次出現加註，點按看說明 ===== */
(function () {
  const TERMS = {
    "定讞": "法院判決確定、不能再上訴了，才叫定讞。還沒定讞之前，判決都可能翻盤。",
    "起訴": "檢察官認為證據夠了，把人送進法院審判。起訴只是檢方主張，不等於有罪。",
    "不起訴": "檢察官查完認為證據不足或不構成犯罪，不送法院。這不等於法院判無罪。",
    "簽結": "檢方查完覺得沒犯罪嫌疑，直接結案，連不起訴書都不用寫。",
    "不副署": "行政院長拒絕在立法院通過的法律上簽名，法律就無法公布施行。在野黨批評這是行政權架空立法權。",
    "釋憲": "請憲法法庭判斷一條法律或作法有沒有違反憲法。",
    "統籌分配稅款": "中央收的稅分一部分給地方政府的錢，怎麼分由財劃法規定。",
    "護病比": "一個護理師平均要照顧幾個病人。數字越高，護理師越累、病人越危險。",
    "認知作戰": "用假訊息、帶風向等手法影響大眾想法，達成政治目的。詳見網軍風向專區詞彙庫。",
    "稻草人論證": "先把對方主張扭曲成一個很蠢的版本，再攻擊那個假版本。詳見網軍風向專區詞彙庫。",
    "偷渡概念": "把沒證明的前提藏進話裡，讓你不知不覺接受。詳見網軍風向專區詞彙庫。",
    "政治獻金": "捐給候選人或政黨的錢，依法要申報公開，監察院網站查得到。",
    "圖利": "公務員違法讓自己或別人得到不該得的利益。",
    "求刑": "檢察官在法庭上建議法官判多重。最後判多少由法官決定。",
    "交保": "繳一筆錢保證隨傳隨到，換取不用被關著等審判。不等於無罪。",
    "羈押": "法院認為有逃亡或串證疑慮，先把人關起來等審判。羈押不等於定罪。",
    "緩起訴": "檢察官先不告，觀察一段時間，期間沒再犯就結案。",
    "監察院糾正": "監察院調查後認定政府機關做錯事，正式要求改善。不是法院判決，但屬官方文件。",
    "口徑": "數字是用什麼範圍算的。例如「八年總額」和「一年花費」是不同口徑，混著比就會誤導人。"
  };
  const done = new Set();
  function annotate(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.textContent.trim()) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p || p.closest("a,button,script,style,h1,h2,h3,.term,.badge,nav,header,footer")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      for (const term of Object.keys(TERMS)) {
        if (done.has(term)) continue;
        const idx = node.textContent.indexOf(term);
        if (idx < 0) continue;
        const after = node.splitText(idx);
        after.splitText(term.length);
        const span = document.createElement("span");
        span.className = "term";
        span.textContent = term;
        span.title = TERMS[term];
        span.setAttribute("role", "button");
        span.setAttribute("tabindex", "0");
        span.addEventListener("click", () => {
          let tip = span.nextElementSibling;
          if (tip && tip.classList.contains("term-tip")) { tip.remove(); return; }
          tip = document.createElement("div");
          tip.className = "term-tip";
          tip.textContent = term + "：" + TERMS[term];
          span.after(tip);
        });
        after.replaceWith(span);
        done.add(term);
        break;
      }
    }
  }
  function init() {
    const main = document.querySelector("main");
    if (!main) return;
    annotate(main);
    let queued = false;
    const obs = new MutationObserver(() => {
      if (queued || done.size >= Object.keys(TERMS).length) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; obs.disconnect(); annotate(main); obs.observe(main, { childList: true, subtree: true }); });
    });
    obs.observe(main, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
