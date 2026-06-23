(function () {
  const Core = window.FlashcardCore;
  const DEFAULT_CARDS = window.DEFAULT_CARDS || [];
  const TOPIC_NAMES = window.TOPIC_NAMES || {};

  const STORAGE_KEYS = {
    records: "ai-agent-flashcards.records.v1",
    customCards: "ai-agent-flashcards.custom.v1"
  };

  const modeLabels = {
    all: "全部",
    due: "待复习",
    unmastered: "未掌握",
    mastered: "已掌握",
    starred: "收藏",
    custom: "自定义"
  };

  const layerLabels = {
    all: "全层",
    L1: "L1 记忆",
    L2: "L2 理解",
    L3: "L3 边界"
  };

  const els = {};
  let records = loadJSON(STORAGE_KEYS.records, {});
  let customCards = loadJSON(STORAGE_KEYS.customCards, []);
  let filters = { mode: "all", topic: "all", layer: "all", query: "" };
  let order = [];
  let position = 0;
  let shuffled = false;
  let flipped = false;
  let topicMenuOpen = false;
  let lastTopicToggleAt = 0;
  let touchStartX = 0;

  document.addEventListener("DOMContentLoaded", init);

  function init() {
    bindElements();
    fillCustomTopicOptions();
    bindEvents();
    refresh(true);
  }

  function bindElements() {
    [
      "statsGrid", "topicProgress", "modeBar", "topicBar", "layerBar", "searchInput",
      "cardHost", "progressFill", "counter", "currentMode", "filterMeta", "shuffleBtn",
      "resetOrderBtn", "clearProgressBtn", "prevBtn", "nextBtn", "addCardBtn",
      "exportBtn", "importFile", "customDialog", "customForm", "customId",
      "customQuestion", "customAnswer", "customTopic", "customLayer", "dialogTitle",
      "closeDialogBtn", "cancelDialogBtn", "mobileTopicToggle", "toast"
    ].forEach((id) => {
      els[id] = document.getElementById(id);
    });
  }

  function bindEvents() {
    els.searchInput.addEventListener("input", () => {
      filters.query = els.searchInput.value;
      refresh(true);
    });
    els.shuffleBtn.addEventListener("click", () => {
      shuffled = !shuffled;
      refresh(true);
    });
    els.resetOrderBtn.addEventListener("click", () => {
      shuffled = false;
      refresh(true);
      showToast("已恢复默认顺序");
    });
    els.clearProgressBtn.addEventListener("click", clearProgress);
    els.prevBtn.addEventListener("click", prevCard);
    els.nextBtn.addEventListener("click", nextCard);
    els.addCardBtn.addEventListener("click", () => openCustomDialog());
    els.exportBtn.addEventListener("click", exportCustomCards);
    els.importFile.addEventListener("change", importCustomCards);
    els.customForm.addEventListener("submit", saveCustomCard);
    els.closeDialogBtn.addEventListener("click", closeCustomDialog);
    els.cancelDialogBtn.addEventListener("click", closeCustomDialog);
    els.mobileTopicToggle.addEventListener("click", toggleTopicMenu);
    els.mobileTopicToggle.addEventListener("pointerdown", toggleTopicMenu);
    els.mobileTopicToggle.addEventListener("touchstart", toggleTopicMenu, { passive: false });
    els.topicBar.addEventListener("click", (event) => {
      event.stopPropagation();
    });
    document.addEventListener("click", (event) => {
      if (!topicMenuOpen) return;
      if (event.target.closest("#mobileTopicToggle") || event.target.closest(".topic-section")) return;
      setTopicMenuOpen(false);
    });
    els.cardHost.addEventListener("touchstart", (event) => {
      touchStartX = event.changedTouches[0].clientX;
    }, { passive: true });
    els.cardHost.addEventListener("touchend", (event) => {
      const delta = event.changedTouches[0].clientX - touchStartX;
      if (Math.abs(delta) > 60) {
        delta < 0 ? nextCard() : prevCard();
      }
    }, { passive: true });
    document.addEventListener("keydown", handleKeydown);
  }

  function allCards() {
    return DEFAULT_CARDS.concat(customCards);
  }

  function currentCards() {
    return Core.filterCards(allCards(), records, filters, new Date());
  }

  function refresh(resetPosition) {
    const cards = currentCards();
    order = cards.map((card) => card.id);
    if (shuffled) shuffle(order);
    if (resetPosition || position >= order.length) {
      position = 0;
      flipped = false;
    }
    render();
  }

  function render() {
    renderStats();
    renderBars();
    renderCard();
    els.shuffleBtn.classList.toggle("is-active", shuffled);
  }

  function renderStats() {
    const cards = allCards();
    const stats = Core.computeStats(cards, records, new Date());
    const masteredPercent = stats.total ? Math.round((stats.mastered / stats.total) * 100) : 0;
    const items = [
      ["总卡片", stats.total],
      ["今日学习", stats.todayReviewed],
      ["已掌握", `${stats.mastered} / ${masteredPercent}%`],
      ["待复习", stats.due],
      ["收藏", stats.starred],
      ["连续天数", stats.streak]
    ];
    els.statsGrid.innerHTML = items.map(([label, value]) => `
      <article class="stat-card">
        <span>${escapeHTML(label)}</span>
        <strong>${escapeHTML(value)}</strong>
      </article>
    `).join("");

    els.topicProgress.innerHTML = Object.keys(TOPIC_NAMES).map((topic) => {
      const item = stats.topicProgress[topic] || { total: 0, mastered: 0, percent: 0 };
      return `
        <div class="topic-line">
          <header><span>${escapeHTML(TOPIC_NAMES[topic])}</span><span>${item.mastered}/${item.total}</span></header>
          <div class="mini-bar"><i style="width:${item.percent}%"></i></div>
        </div>
      `;
    }).join("");
  }

  function renderBars() {
    const cards = allCards();
    const counts = countBy(cards);
    renderChipBar(els.modeBar, modeLabels, filters.mode, (mode) => {
      filters.mode = mode;
      refresh(true);
    }, {
      all: cards.length,
      due: Core.computeStats(cards, records, new Date()).due,
      unmastered: cards.length - Core.computeStats(cards, records, new Date()).mastered,
      mastered: Core.computeStats(cards, records, new Date()).mastered,
      starred: Core.computeStats(cards, records, new Date()).starred,
      custom: Core.computeStats(cards, records, new Date()).custom
    });

    const topicLabels = Object.assign({ all: "全部主题" }, TOPIC_NAMES);
    const topicCounts = Object.assign({ all: cards.length }, counts.topic);
    renderChipBar(els.topicBar, topicLabels, filters.topic, (topic) => {
      filters.topic = topic;
      setTopicMenuOpen(false);
      refresh(true);
    }, topicCounts);
    updateMobileTopicToggle(topicLabels, topicCounts);

    renderChipBar(els.layerBar, layerLabels, filters.layer, (layer) => {
      filters.layer = layer;
      refresh(true);
    }, Object.assign({ all: cards.length }, counts.layer));

    const filteredCount = order.length;
    els.currentMode.textContent = modeLabels[filters.mode] || "全部";
    els.filterMeta.textContent = `当前筛选 ${filteredCount} 张`;
  }

  function renderChipBar(host, labels, active, onClick, counts) {
    host.innerHTML = Object.entries(labels).map(([key, label]) => `
      <button class="chip ${key === active ? "is-active" : ""}" type="button" data-key="${escapeHTML(key)}">
        ${escapeHTML(label)} <small>${counts && counts[key] != null ? counts[key] : 0}</small>
      </button>
    `).join("");
    host.querySelectorAll(".chip").forEach((button) => {
      button.addEventListener("click", () => onClick(button.dataset.key));
    });
  }

  function updateMobileTopicToggle(labels, counts) {
    const label = labels[filters.topic] || "全部主题";
    const count = counts && counts[filters.topic] != null ? counts[filters.topic] : 0;
    els.mobileTopicToggle.innerHTML = `${escapeHTML(label)} <small>${count}</small>`;
    els.mobileTopicToggle.setAttribute("aria-expanded", String(topicMenuOpen));
    els.topicBar.classList.toggle("is-open", topicMenuOpen);
  }

  function setTopicMenuOpen(open) {
    topicMenuOpen = open;
    els.mobileTopicToggle.setAttribute("aria-expanded", String(topicMenuOpen));
    els.topicBar.classList.toggle("is-open", topicMenuOpen);
  }

  function toggleTopicMenu(event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    const now = Date.now();
    if (now - lastTopicToggleAt < 220) return;
    lastTopicToggleAt = now;
    setTopicMenuOpen(!topicMenuOpen);
  }

  function renderCard() {
    if (!order.length) {
      els.cardHost.innerHTML = `
        <div class="empty-state">
          <div>
            <h2>没有符合条件的卡片</h2>
            <p>换个筛选条件，或新增一张自定义卡片。</p>
          </div>
        </div>
      `;
      els.counter.textContent = "0 / 0";
      els.progressFill.style.width = "0%";
      return;
    }

    const card = allCards().find((item) => String(item.id) === String(order[position]));
    const record = Core.getRecord(records, card.id);
    const progress = Math.round(((position + 1) / order.length) * 100);
    els.counter.textContent = `${position + 1} / ${order.length}`;
    els.progressFill.style.width = `${progress}%`;
    els.cardHost.innerHTML = cardTemplate(card, record);

    const flashcard = els.cardHost.querySelector(".flashcard");
    flashcard.classList.toggle("is-flipped", flipped);
    flashcard.addEventListener("click", (event) => {
      if (event.target.closest("button")) return;
      flipped = !flipped;
      flashcard.classList.toggle("is-flipped", flipped);
    });

    els.cardHost.querySelectorAll("[data-star]").forEach((button) => {
      button.addEventListener("click", () => toggleStar(card.id));
    });
    els.cardHost.querySelectorAll("[data-grade]").forEach((button) => {
      button.addEventListener("click", () => applyReview(card.id, button.dataset.grade));
    });
    const editButton = els.cardHost.querySelector("[data-edit]");
    if (editButton) editButton.addEventListener("click", () => openCustomDialog(card));
    const deleteButton = els.cardHost.querySelector("[data-delete]");
    if (deleteButton) deleteButton.addEventListener("click", () => deleteCustomCard(card.id));
  }

  function cardTemplate(card, record) {
    const topicName = TOPIC_NAMES[card.topic] || card.topic || "自定义";
    const star = record.starred ? "★" : "☆";
    const next = record.nextReviewAt || "现在";
    const customTools = card.isCustom ? `
      <div class="card-tools">
        <button type="button" data-edit>编辑</button>
        <button type="button" data-delete>删除</button>
      </div>
    ` : "";
    return `
      <div class="card-scene">
        <article class="flashcard" aria-label="记忆卡片">
          <section class="card-face card-front">
            ${tagRow(card, topicName, star, record.starred)}
            <h2 class="question">${escapeHTML(card.question)}</h2>
            <p class="hint">点击卡片或按空格查看答案；左右键切换，S 收藏。</p>
          </section>
          <section class="card-face card-back">
            ${tagRow(card, topicName, star, record.starred)}
            <div class="back-question">${escapeHTML(card.question)}</div>
            <div class="answer">${escapeHTML(card.answer)}</div>
            <p class="hint">复习次数 ${record.reviewCount || 0} · 熟练度 ${record.level || 0}/5 · 下次复习 ${escapeHTML(next)}</p>
            <div class="review-actions" aria-label="复习反馈">
              <button type="button" data-grade="forgot">忘了</button>
              <button type="button" data-grade="vague">模糊</button>
              <button type="button" data-grade="remembered">记得</button>
              <button type="button" data-grade="mastered">熟练</button>
            </div>
            ${customTools}
          </section>
        </article>
      </div>
    `;
  }

  function tagRow(card, topicName, star, starred) {
    return `
      <div class="tag-row">
        <span class="level ${escapeHTML(card.layer)}">${escapeHTML(card.layer)}</span>
        <span class="tag">${escapeHTML(topicName)}</span>
        ${card.isCustom ? '<span class="tag">自定义</span>' : ""}
        <span class="spacer"></span>
        <button class="star-btn ${starred ? "is-active" : ""}" type="button" data-star title="收藏">${star}</button>
      </div>
    `;
  }

  function applyReview(cardId, grade) {
    const current = Core.getRecord(records, cardId);
    const next = Core.reviewCard(current, grade, new Date());
    next.starred = current.starred;
    records[cardId] = next;
    saveJSON(STORAGE_KEYS.records, records);
    showToast(`已标记：${Core.REVIEW_GRADES[grade].label}`);
    if (filters.mode === "due" || filters.mode === "unmastered" || filters.mode === "mastered") {
      refresh(true);
    } else {
      render();
    }
  }

  function toggleStar(cardId) {
    const record = Core.getRecord(records, cardId);
    records[cardId] = Object.assign({}, record, { starred: !record.starred });
    saveJSON(STORAGE_KEYS.records, records);
    if (filters.mode === "starred") {
      refresh(true);
    } else {
      render();
    }
  }

  function nextCard() {
    if (!order.length) return;
    position = (position + 1) % order.length;
    flipped = false;
    renderCard();
  }

  function prevCard() {
    if (!order.length) return;
    position = (position - 1 + order.length) % order.length;
    flipped = false;
    renderCard();
  }

  function handleKeydown(event) {
    const tag = event.target && event.target.tagName;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
    if (event.key === "Escape" && topicMenuOpen) {
      setTopicMenuOpen(false);
    } else if (event.code === "Space") {
      event.preventDefault();
      flipped = !flipped;
      renderCard();
    } else if (event.code === "ArrowRight") {
      nextCard();
    } else if (event.code === "ArrowLeft") {
      prevCard();
    } else if (event.key === "s" || event.key === "S") {
      if (order.length) toggleStar(order[position]);
    }
  }

  function openCustomDialog(card) {
    fillCustomTopicOptions();
    els.customId.value = card ? card.id : "";
    els.dialogTitle.textContent = card ? "编辑自定义卡片" : "新增自定义卡片";
    els.customQuestion.value = card ? card.question : "";
    els.customAnswer.value = card ? card.answer : "";
    els.customTopic.value = card ? card.topic : "agent";
    els.customLayer.value = card ? card.layer : "L1";
    if (typeof els.customDialog.showModal === "function") {
      els.customDialog.showModal();
    } else {
      els.customDialog.setAttribute("open", "");
    }
  }

  function closeCustomDialog() {
    els.customDialog.close();
  }

  function saveCustomCard(event) {
    event.preventDefault();
    const id = els.customId.value;
    const payload = {
      id: id || undefined,
      topic: els.customTopic.value,
      layer: els.customLayer.value,
      question: els.customQuestion.value,
      answer: Core.clampText(els.customAnswer.value, 500)
    };

    if (id) {
      customCards = customCards.map((card) => String(card.id) === String(id)
        ? Object.assign({}, card, payload, { isCustom: true, updatedAt: Core.toDateOnly(new Date()) })
        : card
      );
      showToast("自定义卡片已更新");
    } else {
      const existingIds = new Set(allCards().map((card) => card.id));
      const result = Core.normalizeImportedCards([payload], existingIds, new Date());
      if (result.errors.length) {
        showToast(result.errors[0].reason);
        return;
      }
      customCards = customCards.concat(result.cards);
      showToast("自定义卡片已新增");
    }

    saveJSON(STORAGE_KEYS.customCards, customCards);
    closeCustomDialog();
    refresh(true);
  }

  function deleteCustomCard(cardId) {
    if (!window.confirm("确定删除这张自定义卡片吗？")) return;
    customCards = customCards.filter((card) => String(card.id) !== String(cardId));
    delete records[cardId];
    saveJSON(STORAGE_KEYS.customCards, customCards);
    saveJSON(STORAGE_KEYS.records, records);
    showToast("自定义卡片已删除");
    refresh(true);
  }

  function exportCustomCards() {
    const payload = JSON.stringify(customCards, null, 2);
    const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `ai-agent-custom-cards-${Core.toDateOnly(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${customCards.length} 张自定义卡片`);
  }

  function importCustomCards(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const source = Array.isArray(parsed) ? parsed : parsed.cards;
        const result = Core.normalizeImportedCards(source, new Set(allCards().map((card) => card.id)), new Date());
        customCards = customCards.concat(result.cards);
        saveJSON(STORAGE_KEYS.customCards, customCards);
        refresh(true);
        showToast(`导入 ${result.cards.length} 张，跳过 ${result.errors.length} 张`);
      } catch (error) {
        showToast("导入失败：JSON 格式不正确");
      } finally {
        els.importFile.value = "";
      }
    };
    reader.readAsText(file, "utf-8");
  }

  function clearProgress() {
    if (!window.confirm("确定清空学习记录和收藏吗？自定义卡片会保留。")) return;
    records = {};
    saveJSON(STORAGE_KEYS.records, records);
    showToast("学习记录已清空");
    refresh(true);
  }

  function fillCustomTopicOptions() {
    els.customTopic.innerHTML = Object.entries(TOPIC_NAMES).map(([key, label]) => (
      `<option value="${escapeHTML(key)}">${escapeHTML(label)}</option>`
    )).join("");
  }

  function countBy(cards) {
    const result = { topic: {}, layer: {} };
    cards.forEach((card) => {
      result.topic[card.topic] = (result.topic[card.topic] || 0) + 1;
      result.layer[card.layer] = (result.layer[card.layer] || 0) + 1;
    });
    return result;
  }

  function shuffle(items) {
    for (let index = items.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
    }
  }

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function escapeHTML(value) {
    return String(value == null ? "" : value)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => {
      els.toast.classList.remove("show");
    }, 1800);
  }
})();
