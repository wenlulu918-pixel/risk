(() => {
  "use strict";
  const news = Array.isArray(window.NEWS_DATA?.items) ? window.NEWS_DATA.items : [];
  const profile = window.PROFILE_DATA || { tracks: [], scoring: [], penalties: [], keywords: [], sampleReports: [] };
  const baseSources = [...(Array.isArray(window.SOURCE_DATA) ? window.SOURCE_DATA : []), ...(Array.isArray(window.SOURCE_EXTRA) ? window.SOURCE_EXTRA : [])];
  const main = document.getElementById("mainContent");
  const drawer = document.getElementById("detailDrawer");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const modal = document.getElementById("modalBackdrop");
  const modalContent = document.getElementById("modalContent");

  const icons = {
    news: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h10M7 12h6M7 16h8"/>',
    bookmark: '<path d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18l-6-4-6 4z"/>',
    source: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
    score: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    refresh: '<path d="M20 6v5h-5M4 18v-5h5"/><path d="M18.5 9A7 7 0 0 0 6 6.5L4 11M5.5 15A7 7 0 0 0 18 17.5l2-4.5"/>',
    download: '<path d="M12 3v12m0 0 4-4m-4 4-4-4M4 17v3h16v-3"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    filter: '<path d="M4 5h16l-6 7v6l-4 2v-8z"/>',
    flag: '<path d="M5 21V4m0 1h12l-2 4 2 4H5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1 1M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1-1"/>',
    bulb: '<path d="M9 18h6M10 22h4M8.5 15.5A7 7 0 1 1 15.5 15.5C14.5 16.3 14 17 14 18h-4c0-1-.5-1.7-1.5-2.5z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    document: '<path d="M6 2h8l4 4v16H6zM14 2v5h5M9 12h6M9 16h6"/>'
  };
  const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.info}</svg>`;
  const esc = (value = "") => String(value).replace(/[&<>'"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[c]));
  const load = (key, fallback) => { try { const v = localStorage.getItem(`policyScout.${key}`); return v ? JSON.parse(v) : fallback; } catch { return fallback; } };
  const save = (key, value) => { try { localStorage.setItem(`policyScout.${key}`, JSON.stringify(value)); } catch {} };
  const state = {
    view: "daily", category: "全部", minScore: 0, search: "", sort: "score",
    saved: new Set(load("saved", [])), reported: new Set(load("reported", [])), hidden: new Set(load("hidden", [])),
    customSources: load("customSources", []), favorites: new Set(load("favorites", [])),
    topicTab: "all", sourceType: "全部", sourceCategory: "全部", sourcePriority: "全部", sourceQuery: "", selectedDate: window.NEWS_DATA?.batchDate || ""
  };
  const history = Array.isArray(window.HISTORY?.batches) ? window.HISTORY.batches : [];
  const allSources = () => [...state.customSources, ...baseSources];
  const getNews = (id) => news.find(n => n.id === id) || history.flatMap(b => b.items).find(n => n.id === id);
  const activeNews = () => state.selectedDate === window.NEWS_DATA.batchDate ? news : ((history.find(b => b.batchDate === state.selectedDate) || {}).items || news);
  const natureTier = { "事件": 0, "境外政策": 1, "中国政策": 2 };
  const natureDemotion = { "事件": 0, "境外政策": 6, "中国政策": 14 };
  const natureLabel = { "事件": "突发事件", "境外政策": "境外规则", "中国政策": "政策发布" };
  const effScore = (n) => Math.max(0, (n.score || 0) - (natureDemotion[n.nature] || 0));
  const level = (score) => score >= 85 ? "优先上报" : score >= 75 ? "重点跟踪" : score >= 65 ? "选题储备" : "一般关注";
  const displayDate = (date) => `${Number(date.slice(5, 7))}月${Number(date.slice(8, 10))}日`;
  const sortedNews = (items) => [...items].sort((a, b) => {
    if (state.sort === "latest") return `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`);
    const ta = natureTier[a.nature] ?? 1, tb = natureTier[b.nature] ?? 1;
    if (ta !== tb) return ta - tb;
    return effScore(b) - effScore(a) || (b.score || 0) - (a.score || 0);
  });
  const filteredNews = () => {
    const q = state.search.trim().toLowerCase();
    return sortedNews(activeNews().filter(n => {
      if (state.hidden.has(n.id)) return false;
      if (state.category !== "全部" && n.category !== state.category) return false;
      if (effScore(n) < state.minScore) return false;
      if (q && ![n.title, n.summary, n.source, n.category, n.region, ...(n.tags || [])].join(" ").toLowerCase().includes(q)) return false;
      return true;
    }));
  };
  const hydrateIcons = (root = document) => root.querySelectorAll("[data-icon]").forEach(el => { el.innerHTML = icon(el.dataset.icon); });
  const updateCounts = () => {
    document.getElementById("navNewsCount").textContent = activeNews().filter(n => !state.hidden.has(n.id)).length;
    document.getElementById("navTopicCount").textContent = new Set([...state.saved, ...state.reported]).size;
    document.querySelectorAll("[data-view]").forEach(btn => btn.classList.toggle("active", btn.dataset.view === state.view));
  };
  let toastTimer;
  function toast(message) {
    const el = document.getElementById("toast");
    el.textContent = message; el.classList.add("show");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
  }
  function render() {
    updateCounts();
    const views = { daily: renderDaily, topics: renderTopics, sources: renderSources, model: renderModel, profile: renderProfile };
    main.innerHTML = (views[state.view] || renderDaily)();
    hydrateIcons(main);
  }
  function pageHeading(eyebrow, title, subtitle, actions = "") {
    return `<div class="page-heading"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div><div class="heading-actions">${actions}</div></div>`;
  }
  function renderDaily() {
    const batch = state.selectedDate === window.NEWS_DATA.batchDate ? window.NEWS_DATA : (history.find(b => b.batchDate === state.selectedDate) || window.NEWS_DATA);
    const cur = activeNews();
    const items = filteredNews();
    const todayCount = cur.filter(n => n.date === batch.batchDate && !state.hidden.has(n.id)).length;
    const priorityCount = cur.filter(n => effScore(n) >= 85 && !state.hidden.has(n.id)).length;
    const categories = ["全部", ...new Set(cur.map(n => n.category))];
    const allDates = [...new Set([window.NEWS_DATA.batchDate, ...history.map(b => b.batchDate)])].sort().reverse();
    const dateAction = `<label class="date-picker"><span>${icon("calendar")}</span><input type="date" id="dateSelect" value="${state.selectedDate}" min="${allDates[allDates.length - 1]}" max="${allDates[0]}" title="选择日期查看"></label>`;
    return `
      ${pageHeading("", "今日咨政选题", "", dateAction)}
      <div class="automation-strip"><span class="pulse-dot"></span><div><b>${state.selectedDate === window.NEWS_DATA.batchDate ? "今日自动筛选已完成" : displayDate(batch.batchDate) + "归档"}</b></div><span>更新于 ${esc(batch.updatedAt || "")}</span></div>
      <section class="kpi-grid">
        ${kpi("news", "今日新增", todayCount, "条", "已去重")}
        ${kpi("flag", "优先上报", priorityCount, "条", "85分以上")}
        ${kpi("bookmark", "选题库", new Set([...state.saved, ...state.reported]).size, "个", "持续积累")}
        ${kpi("source", "重点信息源", allSources().length, "个", "网站+公众号")}
      </section>
      <div class="filter-panel">
        <span class="filter-label">主题</span>
        ${categories.map(c => `<button class="filter-chip ${state.category === c ? "active" : ""}" data-action="category" data-value="${esc(c)}">${esc(c)}</button>`).join("")}
        <span class="filter-separator"></span>
        <select class="select-control" id="scoreFilter" aria-label="分数筛选">
          <option value="0" ${state.minScore === 0 ? "selected" : ""}>全部分数</option>
          <option value="85" ${state.minScore === 85 ? "selected" : ""}>85分及以上</option>
          <option value="75" ${state.minScore === 75 ? "selected" : ""}>75分及以上</option>
        </select>
        <select class="select-control" id="sortFilter" aria-label="排序方式">
          <option value="score" ${state.sort === "score" ? "selected" : ""}>按评分排序</option>
          <option value="latest" ${state.sort === "latest" ? "selected" : ""}>按时间排序</option>
        </select>
        <span class="result-count">筛选出 ${items.length} 条</span>
      </div>
      <div class="dashboard-grid">
        <div class="horizon-column">
          ${horizonBlock("近期重点", "已发生、正在发酵的风险事件", items.filter(n => n.horizon !== "潜力"))}
          ${horizonBlock("潜力判断", "尚未发生、但有蛛丝马迹的前瞻信号", items.filter(n => n.horizon === "潜力"))}
        </div>
        ${renderRightRail()}
      </div>`;
  }
  function horizonBlock(title, desc, list) {
    return `<section class="horizon-section">
      <div class="horizon-head"><div><h2>${esc(title)}</h2><p>${esc(desc)}</p></div><span class="result-count">${list.length} 条</span></div>
      <div class="news-feed">${list.length ? list.map(newsCard).join("") : emptyState(`暂无${title}`, "调整主题或日期后再看", "info")}</div>
    </section>`;
  }
  function kpi(iconName, label, value, unit, note) {
    return `<div class="kpi-card"><div class="kpi-icon">${icon(iconName)}</div><div><small>${esc(label)}</small><strong>${value}<em>${esc(unit)}</em></strong></div><span class="kpi-note">${esc(note)}</span></div>`;
  }
  function newsCard(n) {
    const saved = state.saved.has(n.id), reported = state.reported.has(n.id), s = effScore(n), demoted = (natureDemotion[n.nature] || 0) > 0;
    return `<article class="news-card">
      <div class="score-column">
        <div class="score-ring ${s >= 85 ? "high" : ""}" style="--score-angle:${s * 3.6}deg"><strong>${s}</strong></div>
        <span class="score-label">咨政价值分</span>
        <span class="priority-flag ${s < 85 ? "normal" : ""}">${level(s)}</span>
      </div>
      <div class="news-content">
        <div class="news-meta"><span class="source-badge">${esc(n.source)}</span><span>${esc(n.sourceType)}</span><span class="meta-dot">${displayDate(n.date)} ${esc(n.time)}</span><span class="meta-dot">${esc(n.region)}</span><span class="nature-badge ${n.nature === "中国政策" ? "cn" : n.nature === "事件" ? "ev" : "intl"}">${esc(natureLabel[n.nature] || "政策")}</span>${n.horizon === "潜力" ? `<span class="horizon-badge">潜力</span>` : ""}${demoted ? `<span class="nature-note">价值下调${natureDemotion[n.nature]}分</span>` : ""}</div>
        <button class="news-title" data-action="detail" data-id="${n.id}">${esc(n.title)}</button>
        <p class="news-summary">${esc(n.summary)}</p>
        <div class="news-reason"><b>AI推荐理由：</b>${esc(n.reason)}</div>
        ${n.duplicate ? `<div class="duplicate-alert"><b>重复选题提醒：</b>${esc(n.duplicate)}</div>` : ""}
        <div class="tag-row">${n.tags.map(t => `<span class="tag">${esc(t)}</span>`).join("")}
          <div class="news-actions">
            <button class="text-button ${saved ? "saved" : ""}" data-action="save" data-id="${n.id}">${icon("bookmark")}${saved ? "已入库" : "加入选题"}</button>
            <button class="text-button ${reported ? "reported" : ""}" data-action="report" data-id="${n.id}">${icon("check")}${reported ? "已上报" : "标记上报"}</button>
            <button class="text-button" data-action="detail" data-id="${n.id}">详情${icon("arrow")}</button>
          </div>
        </div>
      </div>
    </article>`;
  }
  function renderRightRail() {
    const picks = sortedNews([...activeNews()].filter(n => !state.hidden.has(n.id))).slice(0, 3);
    return `<aside class="right-rail">
      <div class="rail-card"><div class="rail-title"><h3>今日优先研判</h3><button data-action="export-daily">导出简报</button></div>
        ${picks.map((n, i) => `<div class="top-pick"><div class="top-pick-head"><span class="rank-number">0${i + 1}</span><button data-action="detail" data-id="${n.id}">${esc(n.title)}</button></div><div class="top-pick-meta"><span>${esc(n.category)}</span><b>${effScore(n)}分</b></div></div>`).join("")}
      </div>
      <div class="rail-card"><div class="rail-title"><h3>您的优势选题赛道</h3><button data-view="profile">完整画像</button></div>
        ${profile.tracks.slice(0, 4).map(t => `<div class="mini-track"><div class="mini-track-head"><span>${esc(t.name)}</span><span>${t.value}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${t.value}%;background:${t.color}"></div></div></div>`).join("")}
        <p class="profile-note">权重来自54个独立编号选题。系统会优先识别“外部政策变动—风险传导—制度建议”型线索。</p>
      </div>
    </aside>`;
  }
  function renderTopics() {
    let ids = new Set([...state.saved, ...state.reported]);
    if (state.topicTab === "saved") ids = new Set([...state.saved].filter(id => !state.reported.has(id)));
    if (state.topicTab === "reported") ids = new Set(state.reported);
    const items = sortedNews([...ids].map(getNews).filter(Boolean));
    const actions = `<button class="button" data-action="export-topics">${icon("download")}导出选题库</button>`;
    return `${pageHeading("MY RESEARCH TOPICS", "我的选题库", "沉淀值得写、持续跟踪和已经上报的选题，形成个人研究资产", actions)}
      <div class="filter-panel">
        <button class="filter-chip ${state.topicTab === "all" ? "active" : ""}" data-action="topic-tab" data-value="all">全部选题</button>
        <button class="filter-chip ${state.topicTab === "saved" ? "active" : ""}" data-action="topic-tab" data-value="saved">待研判</button>
        <button class="filter-chip ${state.topicTab === "reported" ? "active" : ""}" data-action="topic-tab" data-value="reported">已上报</button>
        <span class="result-count">共 ${items.length} 个选题</span>
      </div>
      <section class="section-card" style="padding:8px 18px">
        ${items.length ? `<table class="topic-table"><thead><tr><th style="width:42%">选题与建议切口</th><th>主题</th><th>评分</th><th>状态</th><th>操作</th></tr></thead><tbody>
          ${items.map(n => `<tr><td><button class="topic-title-button" data-action="detail" data-id="${n.id}">${esc(n.title)}</button><div style="color:var(--muted);font-size:10px;margin-top:4px">建议：${esc(n.angle)}</div></td><td><span class="status-badge">${esc(n.category)}</span></td><td><b style="color:var(--navy-800);font-size:16px">${effScore(n)}</b></td><td><span class="status-badge ${state.reported.has(n.id) ? "reported" : ""}">${state.reported.has(n.id) ? "已上报" : "待研判"}</span></td><td><button class="text-button" data-action="detail" data-id="${n.id}">研判</button><button class="text-button" data-action="remove-topic" data-id="${n.id}" title="移出选题库">${icon("trash")}</button></td></tr>`).join("")}
        </tbody></table>` : emptyState("选题库还是空的", "在每日筛选中点击“加入选题”，即可在这里持续管理", "bookmark", "去看今日新闻", "daily")}
      </section>`;
  }
  function renderSources() {
    const q = state.sourceQuery.trim().toLowerCase();
    const items = allSources().filter(s => {
      if (state.sourceType !== "全部" && s.type !== state.sourceType) return false;
      if (state.sourceCategory !== "全部" && s.category !== state.sourceCategory) return false;
      if (state.sourcePriority !== "全部" && s.priority !== state.sourcePriority) return false;
      if (q && ![s.name, s.note, s.category, s.origin || ""].join(" ").toLowerCase().includes(q)) return false;
      return true;
    }).sort((a, b) => Number(state.favorites.has(b.id)) - Number(state.favorites.has(a.id)) || ({ 核心: 0, 重点: 1, 拓展: 2 }[a.priority] ?? 3) - ({ 核心: 0, 重点: 1, 拓展: 2 }[b.priority] ?? 3));
    const actions = `<button class="button button-primary" data-action="add-source">${icon("plus")}添加信息源</button>`;
    const categories = ["全部", ...new Set(allSources().map(s => s.category))];
    return `${pageHeading("TRUSTED SOURCE LIBRARY", "重点来源库", "优先采集官方原文，权威媒体用于发现线索，自媒体转述必须回溯核验", actions)}
      <div class="source-summary"><div class="mini-stat"><strong>${allSources().length}</strong><span>累计信息源</span></div><div class="mini-stat"><strong>${allSources().filter(s => s.priority === "核心").length}</strong><span>核心每日监测</span></div><div class="mini-stat"><strong>${allSources().filter(s => s.origin === "报告高频").length}</strong><span>既有报告高频来源</span></div></div>
      <div class="filter-panel">
        ${["全部", "网站", "公众号"].map(t => `<button class="filter-chip ${state.sourceType === t ? "active" : ""}" data-action="source-type" data-value="${t}">${t}</button>`).join("")}
        <span class="filter-separator"></span>
        <select class="select-control" id="sourceCategory">${categories.map(c => `<option ${state.sourceCategory === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>
        <select class="select-control" id="sourcePriority">${["全部", "核心", "重点", "拓展"].map(c => `<option ${state.sourcePriority === c ? "selected" : ""}>${c}</option>`).join("")}</select>
        <input class="select-control" id="sourceSearch" style="min-width:170px" value="${esc(state.sourceQuery)}" placeholder="搜索来源" aria-label="搜索来源">
        <span class="result-count">${items.length} 个来源</span>
      </div>
      <div class="source-grid">${items.length ? items.map(sourceCard).join("") : emptyState("没有匹配的信息源", "可修改筛选条件或添加新的来源", "source")}</div>`;
  }
  function sourceCard(s) {
    const fav = state.favorites.has(s.id);
    return `<article class="source-card"><div class="source-card-head"><div class="source-logo">${esc(s.name.slice(0, 1))}</div><div><h3>${esc(s.name)}</h3><p>${esc(s.category)} · ${esc(s.priority)}监测</p></div><button class="favorite-button ${fav ? "active" : ""}" data-action="favorite-source" data-id="${s.id}" title="收藏来源">${icon("star")}</button></div>
      <p class="source-card-note">${esc(s.note)}</p><div class="source-card-foot"><span class="status-badge">${esc(s.type)}</span>${s.origin ? `<span class="origin">${esc(s.origin)}</span>` : ""}${s.custom ? `<span class="custom-badge">自定义</span>` : ""}
      ${s.type === "网站" ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">访问网站 ${icon("external")}</a>` : `<button class="link-like" data-action="copy-source" data-name="${esc(s.name)}">复制名称</button>`}</div></article>`;
  }
  function renderModel() {
    return `${pageHeading("EXPLAINABLE SCORING MODEL", "咨政价值评分模型", "100分制六维评分，并对重复选题、来源不足和政策状态不确定进行扣分", `<button class="button" data-view="profile">${icon("profile")}查看画像依据</button>`)}
      <section class="section-card"><div class="section-title-row"><div><h2>六维基础分</h2><p>分数强调“能否形成您的咨政报告”，而不是新闻的一般热度</p></div><span class="status-badge">合计100分</span></div>
        <div class="model-grid">${profile.scoring.map(s => `<div class="dimension-card"><div class="dimension-weight">${s.weight}<small> 分</small></div><h3>${esc(s.name)}</h3><p>${esc(s.desc)}</p></div>`).join("")}</div>
      </section>
      <section class="section-card"><h2>每日自动筛选流程</h2><p>先核验，再评分；先排除重复，再形成选题建议</p>
        <div class="process-flow">${[["重点采集", "监测官网、权威媒体与公众号"], ["去重核验", "回溯原文并识别政策状态"], ["画像匹配", "对照54个独立编号选题"], ["六维评分", "计算基础分并执行扣分"], ["推荐上报", "生成理由、标题和报告提纲"]].map((x, i) => `<div class="process-step"><span class="step-number">${i + 1}</span><h3>${x[0]}</h3><p>${x[1]}</p></div>`).join("")}</div>
      </section>
      <section class="section-card"><h2>推荐阈值</h2><p>高分仅表示优先研判，仍需专家最终判断</p><div class="threshold-grid">
        ${[[85, "优先上报", "政策级别高、契合度强，可在24小时内形成初稿"], [75, "重点跟踪", "具有写作价值，需补充来源或等待政策落地"], [65, "选题储备", "保留线索，等待新数据和新机制"], [0, "一般关注", "仅作背景，不占用当日核心写作时间"]].map((x, i) => `<div class="threshold-card"><strong>${i === 3 ? "<65" : `≥${x[0]}`}</strong><b>${x[1]}</b><p>${x[2]}</p></div>`).join("")}</div>
      </section>
      <section class="section-card"><h2>近期重点与潜力判断</h2><p>判别模型把每日线索分为两类，先看已发生、再看能推演</p><div class="threshold-grid">
        <div class="threshold-card"><strong>近期重点</strong><b>${esc(profile.horizon.recent.name)}</b><p>${esc(profile.horizon.recent.desc)}</p></div>
        <div class="threshold-card"><strong>潜力判断</strong><b>${esc(profile.horizon.potential.name)}</b><p>${esc(profile.horizon.potential.desc)}</p></div>
      </div></section>
      <section class="section-card"><h2>扣分与拦截规则</h2><p>避免旧闻翻新、重复写作和把提案误写成已实施政策</p><div class="penalty-list">${profile.penalties.map(p => `<div class="penalty-row"><span>${esc(p.name)}</span><b>${esc(p.value)}</b><span>${esc(p.desc)}</span></div>`).join("")}</div></section>`;
  }
  function renderProfile() {
    return `${pageHeading("PERSONAL REPORT PROFILE", "我的报告画像", "基于指定文件夹中的71份报告文档、约38万字正文提取形成", `<button class="button" data-action="export-profile">${icon("download")}导出画像摘要</button>`)}
      <section class="profile-hero"><div><h2>国家安全研判与金融产业政策双主线</h2><p>核心风格是从境外政策与突发风险识别制度缺口，或将国家政策转化为天津可执行的产业、财政和金融建议。</p></div><div class="corpus-stats"><div><strong>${profile.corpus.documents}</strong><span>报告文档</span></div><div><strong>${profile.corpus.topics}</strong><span>独立编号选题</span></div><div><strong>38万</strong><span>分析字数</span></div></div></section>
      <div class="profile-layout"><div>
        <section class="section-card"><h2>五类核心选题</h2><p>按54个独立编号选题进行主主题归类</p>${profile.tracks.map(t => `<div class="track-row"><div class="track-head"><span>${esc(t.name)}</span><span>${t.count}篇 · ${t.value}%</span></div><div class="progress-track"><div class="progress-fill" style="width:${t.value * 2.6}%;background:${t.color}"></div></div><div class="track-desc">${esc(t.desc)}</div></div>`).join("")}</section>
        <section class="section-card"><h2>高频问题词</h2><p>正文词频用于辅助识别长期问题意识，不等于独立选题数量</p><div class="keyword-cloud">${profile.keywords.map(k => `<span class="keyword-pill">${esc(k.text)}<small>${k.count}</small></span>`).join("")}</div></section>
        <section class="section-card"><h2>既有代表性报告</h2><p>系统据此识别标题风格、分析框架与建议方式</p><div class="report-list">${profile.sampleReports.map(r => `<div class="report-item">${esc(r)}</div>`).join("")}</div></section>
      </div><div>
        <section class="section-card"><h2>优先采集的新闻特征</h2><p>满足以下条件越多，越容易获得高分</p><ul class="pattern-list">${profile.preferredPatterns.map(p => `<li>${esc(p)}</li>`).join("")}</ul></section>
        <section class="section-card"><h2>降权与排除特征</h2><p>减少每天无效阅读与重复写作</p><ul class="pattern-list avoid">${profile.avoidPatterns.map(p => `<li>${esc(p)}</li>`).join("")}</ul></section>
        <section class="section-card"><h2>报告常用分析链条</h2><p>与您的近期报告结构保持一致</p><div class="report-list"><div class="report-item">01　新政策、新事件或新数据</div><div class="report-item">02　战略意图与政策增量识别</div><div class="report-item">03　对我国或天津的风险传导</div><div class="report-item">04　现行制度与执行短板</div><div class="report-item">05　明确责任主体的政策组合</div></div></section>
      </div></div>`;
  }
  function emptyState(title, text, iconName, buttonText = "", view = "") {
    return `<div class="empty-state">${icon(iconName)}<h3>${esc(title)}</h3><p>${esc(text)}</p>${buttonText ? `<button class="button button-primary" style="margin-top:16px" data-view="${view}">${esc(buttonText)}</button>` : ""}</div>`;
  }
  function openDetail(id) {
    const n = getNews(id); if (!n) return;
    const saved = state.saved.has(id), reported = state.reported.has(id), s = effScore(n), demoted = (natureDemotion[n.nature] || 0) > 0;
    drawer.innerHTML = `<div class="drawer-header"><span>新闻详情 / ${esc(n.id)}</span><button class="close-button" data-action="close-drawer" aria-label="关闭">${icon("close")}</button></div>
      <div class="drawer-body"><div class="news-meta"><span class="source-badge">${esc(n.source)}</span><span>${esc(n.sourceType)}</span><span class="meta-dot">${esc(n.date)} ${esc(n.time)}</span><span class="nature-badge ${n.nature === "中国政策" ? "cn" : n.nature === "事件" ? "ev" : "intl"}">${esc(natureLabel[n.nature] || "政策")}</span></div>
      <h2 class="news-detail-title" style="margin-top:12px">${esc(n.title)}</h2>
      <div class="drawer-score-row"><span class="drawer-score">${s}</span><div><b>咨政价值分</b><p>${demoted ? `原始${n.score}分，因属于“${natureLabel[n.nature]}”下调${natureDemotion[n.nature]}分` : "六维评分与扣分修正后的结果"}</p></div><span class="status-badge">${level(s)}</span></div>
      <section class="drawer-section"><h3>${icon("document")}事件摘要</h3><p>${esc(n.summary)}</p><a class="original-link" href="${esc(n.url)}" target="_blank" rel="noopener noreferrer">查看原始来源 ${icon("external")}</a></section>
      <section class="drawer-section"><h3>${icon("score")}六维评分依据</h3>${profile.scoring.map(s => `<div class="dimension-row"><span>${esc(s.name)} · ${s.weight}%</span><div class="progress-track"><div class="progress-fill" style="width:${n.dimensions[s.key] || 0}%"></div></div><b>${n.dimensions[s.key] || 0}</b></div>`).join("")}${n.penalty ? `<div class="duplicate-alert" style="margin-top:12px">综合扣分 ${n.penalty} 分：${esc(n.duplicate || "政策状态、来源或与既有选题重合度修正")}</div>` : ""}</section>
      <section class="drawer-section"><h3>${icon("bulb")}为什么值得写</h3><p>${esc(n.reason)}</p></section>
      <section class="drawer-section"><h3>${icon("flag")}建议报告切口</h3><div class="angle-box">${esc(n.angle)}</div></section>
      <section class="drawer-section"><h3>${icon("layers")}建议报告提纲</h3><ol class="outline-list">${n.outline.map(o => `<li>${esc(o)}</li>`).join("")}</ol></section>
      <section class="drawer-section"><h3>${icon("check")}核验状态</h3><div class="verification-box">${esc(n.verification)}</div>${n.duplicate ? `<div class="duplicate-alert">${esc(n.duplicate)}</div>` : ""}</section>
      <div class="drawer-actions"><button class="button ${saved ? "button-active" : ""}" data-action="save" data-id="${n.id}">${icon("bookmark")}${saved ? "已在选题库" : "加入选题库"}</button><button class="button button-primary" data-action="report" data-id="${n.id}">${icon("check")}${reported ? "已标记上报" : "标记为上报"}</button></div>
      <button class="button button-ghost" style="width:100%;color:var(--muted)" data-action="dismiss" data-id="${n.id}">与我的方向不匹配，暂不显示</button></div>`;
    drawer.classList.add("open"); drawerBackdrop.classList.add("open"); drawer.setAttribute("aria-hidden", "false");
  }
  function closeDrawer() { drawer.classList.remove("open"); drawerBackdrop.classList.remove("open"); drawer.setAttribute("aria-hidden", "true"); }
  function openSourceModal() {
    modalContent.innerHTML = `<div class="modal-head"><h2>添加重点信息源</h2><button class="close-button" data-action="close-modal">${icon("close")}</button></div>
      <div class="modal-body"><div class="form-grid"><div class="form-row"><div class="form-group"><label>来源名称 *</label><input id="newSourceName" placeholder="例如：国务院国资委"></div><div class="form-group"><label>来源类型</label><select id="newSourceType"><option>网站</option><option>公众号</option></select></div></div>
      <div class="form-row"><div class="form-group"><label>主题分类</label><select id="newSourceCategory"><option>中央政策</option><option>天津本地</option><option>国际官方</option><option>权威媒体</option><option>数据与安全</option></select></div><div class="form-group"><label>监测优先级</label><select id="newSourcePriority"><option>核心</option><option selected>重点</option><option>拓展</option></select></div></div>
      <div class="form-group"><label>网站地址（网站必填）</label><input id="newSourceUrl" type="url" placeholder="https://"></div><div class="form-group"><label>监测说明</label><textarea id="newSourceNote" placeholder="记录重点栏目、关键词或使用场景"></textarea></div></div><p class="form-hint">自定义来源仅保存在当前浏览器；每日自动任务会优先使用核心信息源。</p></div>
      <div class="modal-foot"><button class="button" data-action="close-modal">取消</button><button class="button button-primary" data-action="save-source">保存来源</button></div>`;
    modal.classList.add("open"); modal.setAttribute("aria-hidden", "false");
  }
  function closeModal() { modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); }
  function saveSource() {
    const name = document.getElementById("newSourceName").value.trim();
    const type = document.getElementById("newSourceType").value;
    const url = document.getElementById("newSourceUrl").value.trim();
    if (!name) return toast("请填写来源名称");
    if (type === "网站" && !/^https?:\/\//i.test(url)) return toast("网站来源需填写以 http:// 或 https:// 开头的地址");
    const item = { id: `C${Date.now()}`, name, type, url, category: document.getElementById("newSourceCategory").value, priority: document.getElementById("newSourcePriority").value, note: document.getElementById("newSourceNote").value.trim() || "自定义监测信息源", origin: "", custom: true };
    state.customSources.unshift(item); save("customSources", state.customSources); closeModal(); render(); toast(`已添加来源：${name}`);
  }
  function toggleSave(id) {
    const n = getNews(id); if (!n) return;
    if (state.saved.has(id)) { state.saved.delete(id); toast("已移出待研判选题"); } else { state.saved.add(id); state.hidden.delete(id); save("hidden", [...state.hidden]); toast("已加入我的选题库"); }
    save("saved", [...state.saved]); render(); if (drawer.classList.contains("open")) openDetail(id);
  }
  function markReport(id) {
    const n = getNews(id); if (!n) return;
    state.reported.add(id); state.saved.add(id); state.hidden.delete(id);
    save("reported", [...state.reported]); save("saved", [...state.saved]); save("hidden", [...state.hidden]);
    render(); if (drawer.classList.contains("open")) openDetail(id); toast("已标记为上报，并同步保存到选题库");
  }
  function downloadFile(filename, content, type = "text/plain") {
    const blob = new Blob([content], { type: `${type};charset=utf-8` });
    const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function exportDaily() {
    const items = sortedNews([...news].filter(n => !state.hidden.has(n.id)));
    let text = `# 咨政选题每日简报\n\n日期：${window.NEWS_DATA.batchDate}\n生成时间：${window.NEWS_DATA.updatedAt}\n\n> 排序规则：突发事件优先、境外规则其次、中国政策发布最后；纯政策发布按类型下调价值分（境外-6、中国-14）。评分依据：个人选题契合度25分、政策与战略级别20分、风险外溢20分、可建言性15分、时效窗口10分、证据可得性10分。高分用于优先研判，不替代原文核验。\n\n## 一、今日优先上报\n\n`;
    items.filter(n => effScore(n) >= 85).forEach((n, i) => { text += `### ${i + 1}. ${n.title}（${effScore(n)}分）\n\n- 类型：${natureLabel[n.nature] || "政策"}｜来源：${n.source}｜${n.date}\n- 事件：${n.summary}\n- 推荐理由：${n.reason}\n- 建议切口：${n.angle}\n- 核验状态：${n.verification}\n- 原文：${n.url}\n\n`; });
    text += `## 二、重点跟踪\n\n`;
    items.filter(n => effScore(n) >= 75 && effScore(n) < 85).forEach(n => { text += `### ${n.title}（${effScore(n)}分）\n\n- 类型：${natureLabel[n.nature] || "政策"}\n- 建议切口：${n.angle}\n- 注意事项：${n.duplicate || n.verification}\n- 原文：${n.url}\n\n`; });
    downloadFile(`咨政选题每日简报_${window.NEWS_DATA.batchDate}.md`, text, "text/markdown"); toast("每日简报已导出");
  }
  function exportTopics() {
    const ids = new Set([...state.saved, ...state.reported]);
    const rows = [["标题", "类型", "建议切口", "主题", "评分", "状态", "来源", "原文链接"]];
    sortedNews([...ids].map(getNews).filter(Boolean)).forEach(n => rows.push([n.title, natureLabel[n.nature] || "政策", n.angle, n.category, effScore(n), state.reported.has(n.id) ? "已上报" : "待研判", n.source, n.url]));
    const csv = "\ufeff" + rows.map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    downloadFile(`我的咨政选题库_${window.NEWS_DATA.batchDate}.csv`, csv, "text/csv"); toast("选题库已导出");
  }
  function exportProfile() {
    let text = `# 个人咨政报告画像摘要\n\n基于${profile.corpus.documents}份报告文档、${profile.corpus.topics}个独立编号选题、约38万字正文形成。\n\n## 核心判断\n\n国家安全研判与金融产业政策双主线。偏好“境外政策或事件—风险传导—制度缺口—可执行对策”，以及“国家政策—天津资源—落地堵点—执行清单”。\n\n## 选题分布\n\n`;
    profile.tracks.forEach(t => { text += `- ${t.name}：${t.count}篇，约${t.value}%\n`; });
    text += `\n## 优先新闻特征\n\n${profile.preferredPatterns.map((p, i) => `${i + 1}. ${p}`).join("\n")}\n\n## 降权特征\n\n${profile.avoidPatterns.map((p, i) => `${i + 1}. ${p}`).join("\n")}\n`;
    downloadFile(`个人咨政报告画像_${window.NEWS_DATA.batchDate}.md`, text, "text/markdown"); toast("画像摘要已导出");
  }
  function copyText(text) {
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => toast(`已复制：${text}`)).catch(() => fallbackCopy(text)); else fallbackCopy(text);
  }
  function fallbackCopy(text) {
    const ta = document.createElement("textarea"); ta.value = text; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); toast(`已复制：${text}`); } catch { toast("请手动复制来源名称"); } ta.remove();
  }
  document.addEventListener("click", (event) => {
    const viewButton = event.target.closest("[data-view]");
    if (viewButton) { state.view = viewButton.dataset.view; closeDrawer(); render(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }
    const button = event.target.closest("[data-action]"); if (!button) return;
    const action = button.dataset.action, id = button.dataset.id, value = button.dataset.value;
    const actions = {
      "detail": () => openDetail(id), "close-drawer": closeDrawer, "close-modal": closeModal,
      "save": () => toggleSave(id), "report": () => markReport(id),
      "dismiss": () => { state.hidden.add(id); save("hidden", [...state.hidden]); closeDrawer(); render(); toast("已暂不显示，可通过清除浏览器数据恢复"); },
      "remove-topic": () => { state.saved.delete(id); state.reported.delete(id); save("saved", [...state.saved]); save("reported", [...state.reported]); render(); toast("已移出选题库"); },
      "category": () => { state.category = value; render(); },
      "topic-tab": () => { state.topicTab = value; render(); },
      "source-type": () => { state.sourceType = value; render(); },
      "favorite-source": () => { state.favorites.has(id) ? state.favorites.delete(id) : state.favorites.add(id); save("favorites", [...state.favorites]); render(); },
      "copy-source": () => copyText(button.dataset.name), "add-source": openSourceModal, "save-source": saveSource,
      "refresh": () => { render(); toast("已按当前画像和评分规则重新排序；每日新新闻由自动任务更新"); },
      "export-daily": exportDaily, "export-topics": exportTopics, "export-profile": exportProfile,
      "go-model": () => { state.view = "model"; render(); }
    };
    if (actions[action]) actions[action]();
  });
  document.addEventListener("change", (event) => {
    if (event.target.id === "scoreFilter") { state.minScore = Number(event.target.value); render(); }
    if (event.target.id === "sortFilter") { state.sort = event.target.value; render(); }
    if (event.target.id === "sourceCategory") { state.sourceCategory = event.target.value; render(); }
    if (event.target.id === "sourcePriority") { state.sourcePriority = event.target.value; render(); }
    if (event.target.id === "sourceSearch") { state.sourceQuery = event.target.value; render(); }
    if (event.target.id === "dateSelect") { state.selectedDate = event.target.value; render(); }
  });
  document.getElementById("globalSearch").addEventListener("input", (event) => { state.search = event.target.value; if (state.view !== "daily") state.view = "daily"; render(); });
  document.addEventListener("keydown", (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); document.getElementById("globalSearch").focus(); }
    if (event.key === "Escape") { closeDrawer(); closeModal(); }
    if (event.key === "Enter" && event.target.id === "sourceSearch") { state.sourceQuery = event.target.value; render(); }
  });
  hydrateIcons(); render();
})();
