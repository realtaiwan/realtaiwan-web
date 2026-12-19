const LEVEL_CLASS = {
  "已判決/官方文件": "level-official",
  "檢調起訴": "level-prosecution",
  "立委爆料附文件": "level-allegation",
  "媒體報導": "",
  "未證實指控": "warn",
  "當事人回應": "level-response"
};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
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
