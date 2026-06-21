const test = require("node:test");
const assert = require("node:assert/strict");

const Core = require("../js/core.js");
const { DEFAULT_CARDS } = require("../data/cards.js");

test("reviewCard applies four review grades and schedules next review", () => {
  const now = new Date("2026-06-21T10:00:00+08:00");
  const initial = { level: 2, reviewCount: 4, status: "learning" };

  const forgot = Core.reviewCard(initial, "forgot", now);
  assert.equal(forgot.level, 0);
  assert.equal(forgot.reviewCount, 5);
  assert.equal(forgot.status, "learning");
  assert.equal(forgot.nextReviewAt, "2026-06-21");

  const vague = Core.reviewCard(initial, "vague", now);
  assert.equal(vague.level, 3);
  assert.equal(vague.nextReviewAt, "2026-06-22");

  const remembered = Core.reviewCard(initial, "remembered", now);
  assert.equal(remembered.level, 4);
  assert.equal(remembered.nextReviewAt, "2026-06-24");

  const mastered = Core.reviewCard(initial, "mastered", now);
  assert.equal(mastered.level, 5);
  assert.equal(mastered.status, "mastered");
  assert.equal(mastered.nextReviewAt, "2026-06-28");
});

test("filterCards combines search, status, topic, layer, starred and custom filters", () => {
  const cards = [
    { id: 1, topic: "agent", layer: "L1", question: "Agent 是什么", answer: "工具调用", isCustom: false },
    { id: "custom-1", topic: "rag", layer: "L2", question: "自定义 RAG", answer: "检索增强生成", isCustom: true }
  ];
  const records = {
    1: { starred: true, status: "learning", nextReviewAt: "2026-06-20" },
    "custom-1": { starred: false, status: "mastered", nextReviewAt: "2026-06-30" }
  };
  const now = new Date("2026-06-21T10:00:00+08:00");

  assert.deepEqual(Core.filterCards(cards, records, { mode: "due" }, now).map((c) => c.id), [1]);
  assert.deepEqual(Core.filterCards(cards, records, { mode: "mastered" }, now).map((c) => c.id), ["custom-1"]);
  assert.deepEqual(Core.filterCards(cards, records, { mode: "starred" }, now).map((c) => c.id), [1]);
  assert.deepEqual(Core.filterCards(cards, records, { mode: "custom" }, now).map((c) => c.id), ["custom-1"]);
  assert.deepEqual(Core.filterCards(cards, records, { topic: "rag", layer: "L2", query: "检索" }, now).map((c) => c.id), ["custom-1"]);
});

test("computeStats reports daily progress, due cards, mastered cards and streak", () => {
  const cards = [
    { id: 1, topic: "agent", layer: "L1", isCustom: false },
    { id: 2, topic: "rag", layer: "L2", isCustom: false },
    { id: "custom-1", topic: "prompt", layer: "L3", isCustom: true }
  ];
  const records = {
    1: { starred: true, status: "mastered", level: 5, reviewCount: 3, lastReviewedAt: "2026-06-21", nextReviewAt: "2026-06-28" },
    2: { starred: false, status: "learning", level: 1, reviewCount: 1, lastReviewedAt: "2026-06-20", nextReviewAt: "2026-06-21" },
    "custom-1": { starred: true, status: "learning", level: 0, reviewCount: 0, nextReviewAt: "2026-06-19" }
  };

  const stats = Core.computeStats(cards, records, new Date("2026-06-21T10:00:00+08:00"));
  assert.equal(stats.total, 3);
  assert.equal(stats.todayReviewed, 1);
  assert.equal(stats.mastered, 1);
  assert.equal(stats.due, 2);
  assert.equal(stats.starred, 2);
  assert.equal(stats.custom, 1);
  assert.equal(stats.streak, 2);
  assert.equal(stats.topicProgress.agent.mastered, 1);
});

test("normalizeImportedCards validates required fields and avoids id collisions", () => {
  const existingIds = new Set([1, "custom-1"]);
  const imported = [
    { id: 1, topic: "agent", layer: "L1", question: "新题", answer: "新答案" },
    { topic: "rag", layer: "L2", question: "无 id 题", answer: "无 id 答案" },
    { topic: "bad", layer: "L4", question: "", answer: "" }
  ];

  const result = Core.normalizeImportedCards(imported, existingIds, new Date("2026-06-21T10:00:00+08:00"));
  assert.equal(result.cards.length, 2);
  assert.equal(result.errors.length, 1);
  assert.notEqual(result.cards[0].id, 1);
  assert.equal(result.cards[0].isCustom, true);
  assert.equal(result.cards[1].layer, "L2");
});

test("default card bank contains 87 cards and every answer is within 500 Chinese characters", () => {
  assert.equal(DEFAULT_CARDS.length, 87);
  const tooLong = DEFAULT_CARDS.filter((card) => Core.countCharacters(card.answer) > 500);
  assert.deepEqual(tooLong.map((card) => card.id), []);
});
