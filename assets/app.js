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
    const h = document.querySelector("header.site");
    if (h) document.documentElement.style.setProperty("--header-h", h.offsetHeight + "px");
  }

  function initNav() {
    const brand = document.querySelector("header.site .brand");
    const nav = document.querySelector("nav.main");
    if (!brand || !nav || brand.querySelector(".nav-toggle")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nav-toggle";
    btn.setAttribute("aria-label", "開啟選單");
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = "<span></span><span></span><span></span>";
    btn.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
      btn.setAttribute("aria-label", open ? "關閉選單" : "開啟選單");
      headerHeight();
    });
    brand.appendChild(btn);
    headerHeight();
    window.addEventListener("resize", headerHeight);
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
    btn.textContent = "展開判定口徑／方法論";
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", () => {
      const open = wrap.hidden;
      wrap.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "收合判定口徑／方法論" : "展開判定口徑／方法論";
    });
    g.append(btn, wrap);
  }

  const CARD_HOSTS = "#cards,#items,#groups,#claims,#funding,#doubles,#actors,#cases,#sections,#headlineCards,#focus,#pending";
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
    if ((card.textContent || "").trim().length < 220) return;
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
    btn.textContent = "展開詳情";
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", () => {
      const open = detail.hidden;
      detail.hidden = !open;
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "收合詳情" : "展開詳情";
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
    const header = document.querySelector("header.site");
    let top = header ? header.offsetHeight : 0;
    document.querySelectorAll("main .filters").forEach(f => {
      f.style.top = top + "px";
      top += f.offsetHeight;
    });
  }

  function init() {
    initNav();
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
