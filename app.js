const STORAGE_KEY = "apple_tv_threads_watchlist_v1";
const THEME_KEY = "apple_tv_threads_theme_v1";

let activeFilter = "all";
let searchQuery = "";
let watchlist = new Set(JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"));

const cardsGrid = document.getElementById("cardsGrid");
const searchInput = document.getElementById("searchInput");
const resultsCountText = document.getElementById("resultsCountText");
const sortHintText = document.getElementById("sortHintText");
const watchlistCountTop = document.getElementById("watchlistCountTop");
const copyWatchlistBtn = document.getElementById("copyWatchlistBtn");
const themeToggle = document.getElementById("themeToggle");
const toast = document.getElementById("toast");

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

function syncWatchlistCounts() {
  watchlistCountTop.textContent = watchlist.size;
}

function saveWatchlist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...watchlist]));
  syncWatchlistCounts();
}

function isInEbyy(item) {
  return item.ebyyRankSeries !== null || item.ebyyRankMovie !== null;
}

function isInTotoro(item) {
  return item.totoroSection !== null;
}

function matchesFilter(item) {
  if (activeFilter === "consensus" && !item.consensus) return false;
  if (activeFilter === "totoro" && !isInTotoro(item)) return false;
  if (activeFilter === "psjxmi" && item.psjxmiRank === null) return false;
  if (activeFilter === "ebyy" && !isInEbyy(item)) return false;
  if (activeFilter === "series" && item.type !== "series") return false;
  if (activeFilter === "movie" && item.type !== "movie") return false;
  if (activeFilter === "doc" && item.type !== "doc") return false;
  if (activeFilter === "caveat" && !item.hasCaveat) return false;
  if (activeFilter === "watchlist" && !watchlist.has(item.id)) return false;

  if (!searchQuery.trim()) return true;
  const q = searchQuery.trim().toLowerCase();
  const haystack = [
    item.title,
    item.altTitle || "",
    item.enTitle,
    item.meta,
    item.summary,
    item.threadNote,
    ...item.genres,
    ...item.recommenders
  ].join(" ").toLowerCase();
  return haystack.includes(q);
}

function getSortedItems(list) {
  if (activeFilter === "psjxmi") {
    return [...list].sort((a, b) => a.psjxmiRank - b.psjxmiRank);
  }
  if (activeFilter === "ebyy") {
    return [...list].sort((a, b) => {
      const groupA = a.ebyyRankSeries !== null ? 0 : 1;
      const groupB = b.ebyyRankSeries !== null ? 0 : 1;
      if (groupA !== groupB) return groupA - groupB;
      const rankA = a.ebyyRankSeries ?? a.ebyyRankMovie;
      const rankB = b.ebyyRankSeries ?? b.ebyyRankMovie;
      return rankA - rankB;
    });
  }
  if (activeFilter === "totoro") {
    const order = { doc: 0, series: 1, movie: 2 };
    return [...list].sort((a, b) => {
      const ga = order[a.totoroSection];
      const gb = order[b.totoroSection];
      if (ga !== gb) return ga - gb;
      return a.totoroRank - b.totoroRank;
    });
  }
  return list;
}

function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getTypeInfo(type) {
  if (type === "series") return { label: "影集", cls: "badge-series" };
  if (type === "movie") return { label: "電影", cls: "badge-movie" };
  return { label: "紀錄片", cls: "badge-doc" };
}

function getTotoroLabel(item) {
  if (!item.totoroSection) return "";
  const sec = item.totoroSection === "doc" ? "紀錄片" : (item.totoroSection === "series" ? "影集" : "電影");
  return `<span class="badge badge-totoro">龍貓大王 ${sec}#${item.totoroRank}</span>`;
}

function render() {
  const filtered = getSortedItems(ITEMS.filter(matchesFilter));
  resultsCountText.textContent = `顯示 ${filtered.length} / ${ITEMS.length} 部作品`;
  if (activeFilter === "psjxmi") {
    sortHintText.textContent = "排序：依 @psjxmi 原圖卡 #1 ～ #13 順序";
  } else if (activeFilter === "ebyy") {
    sortHintText.textContent = "排序：依 @ebyyebebya_w_ 圖表（影集 #1–#10，接續電影 #1–#10）";
  } else if (activeFilter === "totoro") {
    sortHintText.textContent = "排序：依 @totorojackfanta（龍貓大王）紀錄片 8 部 → 影集 18 部 → 電影 3 部";
  } else {
    sortHintText.textContent = "排序：跨串多人激推優先，接續排行與其他推薦";
  }

  if (filtered.length === 0) {
    cardsGrid.innerHTML = `
      <div class="empty-state">
        <p style="font-size: 1.05rem; margin: 0 0 8px;">沒有符合條件的作品</p>
        <p style="margin: 0; font-size: 0.9rem;">試試清除搜尋關鍵字，或切換其他篩選分類。</p>
      </div>
    `;
    return;
  }

  const isBriefMode = window.PAGE_MODE === "brief";
  cardsGrid.innerHTML = filtered.map((item) => {
    const isSaved = watchlist.has(item.id);
    const typeInfo = getTypeInfo(item.type);
    const briefBlock = isBriefMode ? `
      <div class="card-brief">
        <h3>${escapeHtml(item.title)}</h3>
        <div class="brief-sub">
          <span class="badge ${typeInfo.cls}">${typeInfo.label}</span>
          ${item.consensus ? `<span class="badge badge-hot">多人激推</span>` : ""}
          ${item.hasCaveat ? `<span class="badge badge-warn">季數提醒</span>` : ""}
        </div>
        <p class="brief-summary">${escapeHtml(item.summary)}</p>
        <div class="brief-foot">${escapeHtml(item.recommenders.slice(0, 2).join(" · "))}${item.recommenders.length > 2 ? ` 等 ${item.recommenders.length} 則推薦` : ""}</div>
      </div>
    ` : `
      <div class="card-title-only">
        <h3>${escapeHtml(item.title)}</h3>
      </div>
    `;

    return `
      <article class="media-card ${isSaved ? "in-watchlist" : ""}" data-preview-id="${item.id}">
        <div class="poster-wrap">
          <img class="poster-img" src="${escapeHtml(item.poster || "")}" alt="${escapeHtml(item.title)} 海報" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('.poster-wrap').classList.add('poster-fallback')" />
          <button class="watch-fab ${isSaved ? "saved" : ""}" data-id="${item.id}" type="button" title="${isSaved ? "已加待看（點擊移除）" : "加入待看清單"}">
            ${isSaved ? "✓" : "+"}
          </button>
          <span class="poster-overlay-hint">點擊查看詳細介紹</span>
          <div class="poster-fallback-box">
            <span>Apple TV+</span>
            <span style="margin-top:6px;font-weight:600;color:var(--muted);">${escapeHtml(item.title)}</span>
          </div>
        </div>
        ${briefBlock}
      </article>
    `;
  }).join("");
}

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeFilter = btn.dataset.filter;
    render();
  });
});

searchInput.addEventListener("input", (e) => {
  searchQuery = e.target.value;
  render();
});

const posterModal = document.getElementById("posterModal");
const modalPosterImg = document.getElementById("modalPosterImg");
const modalBody = document.getElementById("modalBody");
const modalCloseBtn = document.getElementById("modalCloseBtn");

function openPosterModal(id) {
  const item = ITEMS.find((x) => x.id === id);
  if (!item) return;
  const isSaved = watchlist.has(item.id);
  modalPosterImg.src = item.poster || "";
  modalPosterImg.alt = `${item.title} 海報`;
  const typeInfo = getTypeInfo(item.type);
  const ebyyBadge = item.ebyyRankSeries !== null
    ? `<span class="badge badge-ebyy">圖表影集 #${item.ebyyRankSeries}</span>`
    : (item.ebyyRankMovie !== null ? `<span class="badge badge-ebyy">圖表電影 #${item.ebyyRankMovie}</span>` : "");

  modalBody.innerHTML = `
    <div class="badges">
      ${getTotoroLabel(item)}
      ${item.psjxmiRank !== null ? `<span class="badge badge-rank">@psjxmi #${item.psjxmiRank}</span>` : ""}
      ${ebyyBadge}
      <span class="badge ${typeInfo.cls}">${typeInfo.label}</span>
      ${item.consensus ? `<span class="badge badge-hot">多人激推</span>` : ""}
      ${item.hasCaveat ? `<span class="badge badge-warn">有追劇提醒</span>` : ""}
    </div>
    <h2 id="modalTitle" style="margin:4px 0 0;font-size:1.45rem;">《${escapeHtml(item.title)}》</h2>
    <div class="en-title" style="margin-top:0;">${escapeHtml(item.enTitle)}${item.altTitle ? ` · 又譯：${escapeHtml(item.altTitle)}` : ""}</div>
    <div class="meta-line">${escapeHtml(item.genres.join("・"))} · ${escapeHtml(item.meta)}</div>
    <p class="desc" style="font-size:0.96rem;">${escapeHtml(item.summary)}</p>
    <div class="thread-note ${item.hasCaveat ? "has-caveat" : ""}">${escapeHtml(item.threadNote)}</div>
    <div class="recommenders" style="border-top:none;padding-top:2px;">
      <span>推薦來源：</span>
      ${item.recommenders.map((r) => `<span class="rec-handle">${escapeHtml(r)}</span>`).join("")}
    </div>
    <div class="modal-actions">
      <button class="watch-toggle ${isSaved ? "saved" : ""}" id="modalWatchBtn" data-id="${item.id}" type="button" style="padding:8px 16px;font-size:0.86rem;">
        ${isSaved ? "✓ 已在待看清單（點擊移除）" : "+ 加入我的待看清單"}
      </button>
    </div>
  `;
  posterModal.classList.add("open");
}

function toggleWatchlist(id) {
  if (watchlist.has(id)) {
    watchlist.delete(id);
    showToast("已從待看清單移除");
  } else {
    watchlist.add(id);
    showToast("已加入我的待看清單！");
  }
  saveWatchlist();
  render();
}

modalBody.addEventListener("click", (e) => {
  const btn = e.target.closest("#modalWatchBtn");
  if (!btn) return;
  const id = btn.dataset.id;
  toggleWatchlist(id);
  openPosterModal(id);
});

const infoModal = document.getElementById("infoModal");
const infoModalContent = document.getElementById("infoModalContent");
const infoCloseBtn = document.getElementById("infoCloseBtn");

const INFO_SECTIONS = {
  why: `
    <h2 id="infoModalTitle">🧭 為什麼感覺片少、還一直導流外平台？</h2>
    <ul>
      <li><strong>App 首頁是「跨平台聚合」：</strong>Apple TV App 會混入 Disney+、HBO 與單片租購內容；訂閱（或 iCloud+ 附贈）僅涵蓋標示 <strong>Apple Original（原創）</strong> 的作品（<code>@violet181013</code>、<code>@meta.ai</code>）。</li>
      <li><strong>名字為什麼那麼亂：</strong><code>@tikkwai</code> 分享新聞指出 Apple 把串流服務「+」拿掉統一叫 Apple TV，導致機上盒、App、租片平台與訂閱服務全都同名。</li>
      <li><strong>量少但質感極高：</strong><code>@kuok.oo</code> 形容「30 塊看這種品質真的賺到」；<code>@inkcares</code> 則補充若當作 iCloud+ 附贈體驗很划算（Music 每天更常聽）。</li>
      <li><strong>給前幾集一點耐心：</strong><code>@sunicer</code> 提醒 Apple 原創劇題材偏深或慢熱，多給一點時間會越看越入迷。</li>
    </ul>
  `,
  caveats: `
    <h2 id="infoModalTitle">⚠️ 網友提醒的「追劇季數停損點」</h2>
    <ul>
      <li><strong>《晨間直播秀》（The Morning Show）</strong> <span class="caveat-pill">看第 1 季就好</span><br /><code>@psjxmi</code> 與 <code>@yen1204jin</code> 一致建議；另 <code>@abedefuyaya</code> 推爆劇中翻唱〈Creep〉。</li>
      <li><strong>《德黑蘭行動》（Tehran）</strong> <span class="caveat-pill">看前 2 季就好</span><br /><code>@psjxmi</code> 排在個人榜第 3 名，但建議追到第 2 季即可。</li>
      <li><strong>《劫持驚魂錄》（Hijack）</strong> <span class="caveat-pill">看第 1 季就好</span><br /><code>@psjxmi</code> 提醒第 1 季最精彩（貼文寫作「劫持驚魂路」）。</li>
      <li><strong>《誠實診療室》（Shrinking）</strong> <span class="caveat-pill">前 2 季佳</span><br /><code>@peaceminusttwo</code> 分享：「前兩季不錯，但第 3 季開始覺得有點拖沓」。</li>
    </ul>
  `,
  tips: `
    <h2 id="infoModalTitle">🛠️ 留言區實測「Apple TV 實用小撇步」</h2>
    <ul>
      <li><strong>消滅「黑底白字」醜字幕：</strong>經 <code>@simonkwok99</code> 與 <code>@ian_._life1219</code> 解答：到裝置「<strong>設定 → 輔助使用 → 字幕與隱藏式字幕 → 樣式</strong>」（或 Apple TV 機上盒設定）改透明背景即可。</li>
      <li><strong>有買 iCloud+ 卻沒權限看 Apple TV？：</strong><code>@gideon.choo</code> 回覆 <code>@sakawong0124</code> 建議嘗試退訂／重新加入訂閱狀態。</li>
      <li><strong>「稍後觀看／待看清單」在哪找？：</strong><code>@tinana_master</code> 解答：回到 App 首頁往下滑，就能找到「待看清單」區塊。</li>
      <li><strong>電視觀影加成：</strong><code>@wooqoo.fun</code> 與 <code>@kuok.oo</code> 建議有電視可搭配 Apple TV 4K 機上盒（或收二手三代）。</li>
    </ul>
  `,
  sources: `
    <h2 id="infoModalTitle">🔗 Threads 資料來源（8 篇）與統計</h2>
    <p style="margin:0 0 12px;color:var(--soft);font-size:0.92rem;">
      共收錄 <strong>${ITEMS.length} 部</strong>作品（其中 <strong>${ITEMS.filter((i) => i.consensus).length} 部</strong>為跨串多人激推），含龍貓大王 29 部專題、<code>@psjxmi</code> 13 部排行與 <code>@ebyyebebya_w_</code> 雙 Top 10 圖表。
    </p>
    <div class="source-pills" style="margin-bottom:16px;">
      <a class="source-pill" href="https://www.threads.com/@allure_1988/post/Dg84w-lDpZj?hl=zh-tw" target="_blank" rel="noopener noreferrer">1. @allure_1988 原始求解串 ↗</a>
      <a class="source-pill" href="https://www.threads.com/@psjxmi/post/Dg9On6wktNN?hl=zh-tw" target="_blank" rel="noopener noreferrer">2. @psjxmi 13 部排行 ↗</a>
      <a class="source-pill" href="https://www.threads.com/share/DphPt7sB8" target="_blank" rel="noopener noreferrer">3. @624443__nov 問片串 ↗</a>
      <a class="source-pill" href="https://www.threads.com/share/ESKD9THr6" target="_blank" rel="noopener noreferrer">4. @kuok.oo iCloud+ 推薦 ↗</a>
      <a class="source-pill" href="https://www.threads.com/share/JN-hUXPIY" target="_blank" rel="noopener noreferrer">5. @606tailin &amp; Top 10 ↗</a>
      <a class="source-pill" href="https://www.threads.com/share/GbU47xLt1" target="_blank" rel="noopener noreferrer">6. @sherrykhc 追劇與字幕 ↗</a>
      <a class="source-pill" href="https://www.threads.com/share/BBL2joOBnc" target="_blank" rel="noopener noreferrer">7. @gideon.choo 電影推坑 ↗</a>
      <a class="source-pill" href="https://www.threads.com/share/BAbixRlkuy" target="_blank" rel="noopener noreferrer">8. 龍貓大王 29 部精選 ↗</a>
    </div>
    <h3 style="margin:0 0 8px;font-size:1rem;">📱 原貼文 App 截圖榜單對照</h3>
    <ul>
      <li><strong>@allure_1988 熱門榜：</strong>電視 Top 3 為《12 12 12》、《賈斯汀》、《外放特務組》；電影 Top 3 為《F1》、《一級玩家》（非原創）、《蜘蛛人：離家日》（非原創）。</li>
      <li><strong>@sherrykhc 繼續觀看：</strong>《F1 電影》、《寡婦灣》、《厭世機器人》、《人生切割術》。</li>
    </ul>
    <p style="margin:12px 0 0;color:var(--muted);font-size:0.84rem;">
      註：因 Threads 未登入瀏覽對長串回覆設有顯示上限，本頁僅收錄無須登入即可公開查看之貼文、圖卡與公開留言；各作品中英文片名與海報經公開資料核對。
    </p>
  `
};

document.addEventListener("click", (e) => {
  const trigger = e.target.closest("[data-info-key]");
  if (!trigger) return;
  const html = INFO_SECTIONS[trigger.dataset.infoKey];
  if (!html) return;
  infoModalContent.innerHTML = html;
  infoModal.classList.add("open");
});

infoCloseBtn.addEventListener("click", () => infoModal.classList.remove("open"));
infoModal.addEventListener("click", (e) => {
  if (e.target === infoModal) infoModal.classList.remove("open");
});

modalCloseBtn.addEventListener("click", () => posterModal.classList.remove("open"));
posterModal.addEventListener("click", (e) => {
  if (e.target === posterModal) posterModal.classList.remove("open");
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    posterModal.classList.remove("open");
    infoModal.classList.remove("open");
  }
});

cardsGrid.addEventListener("click", (e) => {
  const btn = e.target.closest(".watch-fab");
  if (btn) {
    e.stopPropagation();
    toggleWatchlist(btn.dataset.id);
    return;
  }
  const card = e.target.closest("[data-preview-id]");
  if (card) {
    openPosterModal(card.dataset.previewId);
  }
});

copyWatchlistBtn.addEventListener("click", async () => {
  const savedItems = ITEMS.filter((i) => watchlist.has(i.id));
  if (savedItems.length === 0) {
    showToast("待看清單目前是空的，先點卡片上的「+ 待看」吧！");
    return;
  }
  const text = "我的 Apple TV+ 待看清單：\n" + savedItems
    .map((i, idx) => `${idx + 1}. 《${i.title}》（${i.enTitle}）`)
    .join("\n");
  try {
    await navigator.clipboard.writeText(text);
    showToast(`已複製 ${savedItems.length} 部待看片單到剪貼簿！`);
  } catch {
    showToast("瀏覽器不支援自動複製，請從「我的待看清單」分頁查看");
  }
});

function applyTheme(mode) {
  if (mode === "light") {
    document.body.classList.add("light");
    themeToggle.textContent = "🌙 切換深色";
  } else {
    document.body.classList.remove("light");
    themeToggle.textContent = "☀️ 切換淺色";
  }
}

themeToggle.addEventListener("click", () => {
  const next = document.body.classList.contains("light") ? "dark" : "light";
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
});

applyTheme(localStorage.getItem(THEME_KEY) || "dark");
syncWatchlistCounts();
render();
