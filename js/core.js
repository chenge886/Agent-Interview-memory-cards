(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FlashcardCore = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const REVIEW_GRADES = {
    forgot: { label: "忘了", intervalDays: 0 },
    vague: { label: "模糊", intervalDays: 1 },
    remembered: { label: "记得", intervalDays: 3 },
    mastered: { label: "熟练", intervalDays: 7 }
  };

  function toDateOnly(value) {
    const date = value instanceof Date ? new Date(value) : new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function addDays(value, days) {
    const date = value instanceof Date ? new Date(value) : new Date(value);
    date.setDate(date.getDate() + days);
    return date;
  }

  function getCardText(card) {
    return `${card.question || card.q || ""} ${card.answer || card.a || ""} ${card.topic || ""} ${card.layer || ""}`.toLowerCase();
  }

  function defaultRecord() {
    return {
      reviewCount: 0,
      level: 0,
      lastReviewedAt: "",
      nextReviewAt: "",
      status: "new",
      starred: false
    };
  }

  function getRecord(records, id) {
    return Object.assign(defaultRecord(), records && records[id] ? records[id] : {});
  }

  function isDue(record, now = new Date()) {
    const today = toDateOnly(now);
    if (!record || !record.nextReviewAt) return true;
    return record.nextReviewAt <= today;
  }

  function reviewCard(record, grade, now = new Date()) {
    const config = REVIEW_GRADES[grade];
    if (!config) {
      throw new Error(`Unknown review grade: ${grade}`);
    }

    const current = Object.assign(defaultRecord(), record || {});
    let nextLevel = Number(current.level || 0);
    if (grade === "forgot") nextLevel = 0;
    if (grade === "vague") nextLevel = Math.min(5, nextLevel + 1);
    if (grade === "remembered") nextLevel = Math.min(5, nextLevel + 2);
    if (grade === "mastered") nextLevel = 5;

    const today = toDateOnly(now);
    const status = nextLevel >= 5 ? "mastered" : "learning";
    return Object.assign({}, current, {
      reviewCount: Number(current.reviewCount || 0) + 1,
      level: nextLevel,
      lastReviewedAt: today,
      nextReviewAt: toDateOnly(addDays(now, config.intervalDays)),
      status,
      updatedAt: today
    });
  }

  function filterCards(cards, records = {}, filters = {}, now = new Date()) {
    const mode = filters.mode || "all";
    const topic = filters.topic || "all";
    const layer = filters.layer || "all";
    const query = String(filters.query || "").trim().toLowerCase();

    return cards.filter((card) => {
      const record = getRecord(records, card.id);
      if (topic !== "all" && card.topic !== topic) return false;
      if (layer !== "all" && card.layer !== layer) return false;
      if (query && !getCardText(card).includes(query)) return false;
      if (mode === "due" && !isDue(record, now)) return false;
      if (mode === "unmastered" && (record.status === "mastered" || record.level >= 5)) return false;
      if (mode === "mastered" && record.status !== "mastered" && record.level < 5) return false;
      if (mode === "starred" && !record.starred) return false;
      if (mode === "custom" && !card.isCustom) return false;
      return true;
    });
  }

  function computeStreak(records, now = new Date()) {
    const days = new Set(
      Object.values(records || {})
        .map((record) => record.lastReviewedAt)
        .filter(Boolean)
    );
    let cursor = new Date(now);
    let streak = 0;
    while (days.has(toDateOnly(cursor))) {
      streak += 1;
      cursor = addDays(cursor, -1);
    }
    return streak;
  }

  function computeStats(cards, records = {}, now = new Date()) {
    const today = toDateOnly(now);
    const stats = {
      total: cards.length,
      todayReviewed: 0,
      mastered: 0,
      due: 0,
      starred: 0,
      custom: 0,
      streak: computeStreak(records, now),
      topicProgress: {}
    };

    cards.forEach((card) => {
      const record = getRecord(records, card.id);
      if (record.lastReviewedAt === today) stats.todayReviewed += 1;
      if (record.status === "mastered" || record.level >= 5) stats.mastered += 1;
      if (isDue(record, now)) stats.due += 1;
      if (record.starred) stats.starred += 1;
      if (card.isCustom) stats.custom += 1;

      if (!stats.topicProgress[card.topic]) {
        stats.topicProgress[card.topic] = { total: 0, mastered: 0, percent: 0 };
      }
      stats.topicProgress[card.topic].total += 1;
      if (record.status === "mastered" || record.level >= 5) {
        stats.topicProgress[card.topic].mastered += 1;
      }
    });

    Object.values(stats.topicProgress).forEach((item) => {
      item.percent = item.total ? Math.round((item.mastered / item.total) * 100) : 0;
    });
    return stats;
  }

  function makeCustomId(now, counter) {
    return `custom-${toDateOnly(now).replaceAll("-", "")}-${Date.now().toString(36)}-${counter}`;
  }

  function normalizeImportedCards(imported, existingIds = new Set(), now = new Date()) {
    const source = Array.isArray(imported) ? imported : [];
    const cards = [];
    const errors = [];
    let counter = 1;
    const seen = new Set(existingIds);

    source.forEach((item, index) => {
      const question = String(item.question || item.q || "").trim();
      const answer = String(item.answer || item.a || "").trim();
      const topic = String(item.topic || "custom").trim() || "custom";
      const layer = String(item.layer || "L1").trim().toUpperCase();
      if (!question || !answer || !["L1", "L2", "L3"].includes(layer)) {
        errors.push({ index, reason: "缺少题目/答案，或层级不是 L1/L2/L3" });
        return;
      }

      let id = item.id == null || seen.has(item.id) ? makeCustomId(now, counter) : item.id;
      while (seen.has(id)) {
        counter += 1;
        id = makeCustomId(now, counter);
      }
      seen.add(id);
      counter += 1;

      const date = toDateOnly(now);
      cards.push({
        id,
        topic,
        layer,
        question,
        answer,
        isCustom: true,
        createdAt: item.createdAt || date,
        updatedAt: date
      });
    });

    return { cards, errors };
  }

  function countCharacters(value) {
    return Array.from(String(value || "").replace(/<[^>]+>/g, "").trim()).length;
  }

  function clampText(value, max) {
    const chars = Array.from(String(value || ""));
    return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : value;
  }

  return {
    REVIEW_GRADES,
    toDateOnly,
    addDays,
    defaultRecord,
    getRecord,
    isDue,
    reviewCard,
    filterCards,
    computeStats,
    normalizeImportedCards,
    countCharacters,
    clampText
  };
});
