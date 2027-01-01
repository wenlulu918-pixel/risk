// 每日自动抓取与规则评分（在 GitHub Actions 云端运行，不依赖本机）
import fs from "node:fs";
import vm from "node:vm";

const ROOT = process.cwd();
const QUERIES = [
  "对华 出口管制", "美国 关税 中国", "金融风险 债券 违约", "地方债 专项债",
  "AI 网络攻击 金融", "稀土 关键矿产 供应链", "数据安全 泄露", "欧盟 贸易 制裁",
  "供应链 断供 风险", "证监会 央行 金融监管"
];
const CATS = {
  "国际经贸": /关税|贸易|出口管制|制裁|欧盟|美国|301|反倾销/,
  "金融财政": /金融|银行|债券|违约|地方债|专项债|证监会|央行|利率|汇率/,
  "科技安全": /芯片|半导体|AI|人工智能|数据|网络攻击|泄露|算力|大模型/,
  "资源安全": /稀土|矿产|能源|供应链|断供|锂|钴|镍/,
  "天津发展": /天津|京津冀|滨海新区/,
  "数据与安全": /数据安全|个人信息|漏洞|勒索/
};
const EVENT_WORDS = ["制裁", "出口管制", "断供", "违约", "爆雷", "攻击", "泄露", "禁令", "关税", "清单", "打击", "立案", "限制", "预警", "风险提示", "到期"];
const FUTURE_WORDS = ["拟", "将", "预计", "窗口", "到期", "征求意见", "预警", "风险提示", "计划", "筹备", "或于", "有望"];
const CN_POLICY = /国务院|发改委|财政部|央行|人民银行|证监会|金融监管总局|工信部|商务部|海关总署|印发|通知|办法|方案|若干措施|指导意见/;

function classify(title) {
  let nature = "境外政策";
  if (CN_POLICY.test(title)) nature = "中国政策";
  else if (EVENT_WORDS.some(w => title.includes(w))) nature = "事件";
  const horizon = FUTURE_WORDS.some(w => title.includes(w)) ? "潜力" : "近期";
  let category = "国际经贸";
  for (const [k, re] of Object.entries(CATS)) if (re.test(title)) { category = k; break; }
  return { nature, horizon, category };
}
function scoreOf(title, nature, horizon) {
  let s = 62;
  for (const w of EVENT_WORDS) if (title.includes(w)) s += 2;
  if (/美国|欧盟|制裁|出口管制|攻击|违约|爆雷/.test(title)) s += 6;
  if (nature === "事件") s += 8;
  if (nature === "中国政策") s -= 8;
  if (horizon === "潜力") s -= 2;
  return Math.max(55, Math.min(92, s));
}
function stripTags(s = "") { return s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim(); }
function pick(block, re) { const m = block.match(re); return m ? stripTags(m[1]) : ""; }

async function fetchRss(q) {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q + " when:2d")}&hl=zh-CN&gl=CN&ceid=CN:zh-Hans`;
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 PolicyScoutBot/1.0" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error("HTTP " + res.status);
  return await res.text();
}
function parse(xml) {
  const out = [];
  const blocks = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const b of blocks) {
    const rawTitle = pick(b, /<title>([\s\S]*?)<\/title>/);
    const source = pick(b, /<source[^>]*>([\s\S]*?)<\/source>/);
    const title = rawTitle.replace(/\s+-\s+[^-]{2,20}$/, "") || rawTitle;
    const link = pick(b, /<link>([\s\S]*?)<\/link>/);
    const pub = pick(b, /<pubDate>([\s\S]*?)<\/pubDate>/);
    const d = pub ? new Date(pub) : new Date();
    const date = isNaN(d) ? new Date().toISOString().slice(0, 10) : new Date(d.getTime() + 8 * 3600e3).toISOString().slice(0, 10);
    if (title && link) out.push({ title, source: source || "公开新闻", link, date });
  }
  return out;
}

const collected = [];
const seen = new Set();
for (const q of QUERIES) {
  try {
    const xml = await fetchRss(q);
    for (const a of parse(xml)) {
      const key = a.title.replace(/\s/g, "").slice(0, 40);
      if (seen.has(key)) continue;
      seen.add(key); collected.push(a);
    }
    console.log("ok", q, collected.length);
  } catch (e) { console.warn("fail", q, String(e)); }
}
if (!collected.length) { console.log("no items fetched; keep existing data"); process.exit(0); }

const today = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const items = collected.slice(0, 40).map((a, i) => {
  const c = classify(a.title);
  const score = scoreOf(a.title, c.nature, c.horizon);
  return {
    id: "A" + today.replace(/-/g, "") + String(i + 1).padStart(2, "0"),
    title: a.title, nature: c.nature, horizon: c.horizon,
    date: a.date, time: "07:30", source: a.source, sourceType: "自动聚合（待回溯原文）",
    category: c.category, region: c.nature === "中国政策" ? "全国" : (/欧盟/.test(a.title) ? "欧盟" : "全球"),
    tags: ["自动抓取", c.nature, c.horizon],
    score, dimensions: { fit: 78, policy: 80, risk: 82, action: 74, time: 86, evidence: 62 }, penalty: 0,
    summary: a.title + "（云端自动抓取，正文与数据待回溯原始出处核验）",
    reason: `规则模型识别为“${c.nature}·${c.horizon}”线索，命中关键词后进入初筛；需人工或AI复核后再作为咨政选题。`,
    angle: "待结合原始出处补充建议切口",
    outline: ["事件事实与官方原文核验", "风险传导链条梳理", "对我国或天津的影响", "可执行的政策建议"],
    url: a.link, verification: "Google News RSS 自动抓取，尚未回溯原文，须二次核验", status: score >= 80 ? "重点跟踪" : "选题储备"
  };
}).sort((x, y) => y.score - x.score).slice(0, 18);

// 读取现有 news / history
function loadWindow(file, key) {
  try {
    const code = fs.readFileSync(file, "utf8");
    const ctx = { window: {} }; vm.createContext(ctx); vm.runInContext(code, ctx);
    return ctx.window[key];
  } catch { return null; }
}
const oldNews = loadWindow(ROOT + "/data/news.js", "NEWS_DATA");
const oldHistory = loadWindow(ROOT + "/data/history.js", "HISTORY") || { batches: [] };
const batches = Array.isArray(oldHistory.batches) ? oldHistory.batches : [];
if (oldNews?.batchDate && oldNews.batchDate !== today) {
  batches.unshift({ batchDate: oldNews.batchDate, updatedAt: oldNews.updatedAt, items: oldNews.items });
}
const filtered = batches.filter(b => b.batchDate !== today);
const dedup = [];
for (const b of filtered) if (!dedup.some(x => x.batchDate === b.batchDate)) dedup.push(b);
const history = { batches: [{ batchDate: today, updatedAt: today + " 07:30", items }, ...dedup].slice(0, 60) };
const newsData = { batchDate: today, updatedAt: today + " 07:30", note: "每日07:30云端自动抓取，规则初筛；权威原文核验与AI深度研判由补充任务完成。", items };
fs.writeFileSync(ROOT + "/data/news.js", "window.NEWS_DATA = " + JSON.stringify(newsData, null, 2) + ";\n");
fs.writeFileSync(ROOT + "/data/history.js", "window.HISTORY = " + JSON.stringify(history, null, 2) + ";\n");
console.log("updated", today, items.length, "items; history batches:", history.batches.length);
