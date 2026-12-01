"use strict";
const crypto = require("crypto");
const prompts = require("./writing-prompts.json");
const DURATION_MS = 60 * 60 * 1000;
const MAX_TASK_CHARS = 20000;
const MAX_FEEDBACK_CHARS = 3000;
const VALID_ATTEMPT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function wordCount(value) {
  return typeof value === "string" ? (value.trim().match(/\S+/g) || []).length : 0;
}
function validDraft(body) {
  return body && typeof body === "object" && !Array.isArray(body) &&
    typeof body.attemptId === "string" && VALID_ATTEMPT_ID.test(body.attemptId) &&
    Number.isSafeInteger(body.revision) && body.revision > 0 && body.revision < 1000000 &&
    typeof body.task1Text === "string" && body.task1Text.length <= MAX_TASK_CHARS &&
    typeof body.task2Text === "string" && body.task2Text.length <= MAX_TASK_CHARS;
}
function makeSession(uid, profile, now = Date.now()) {
  const one = prompts.task1[crypto.randomInt(prompts.task1.length)];
  const two = prompts.task2[crypto.randomInt(prompts.task2.length)];
  return {
    id: crypto.randomUUID(), uid, startedAtMs: now, endsAtMs: now + DURATION_MS,
    task1Prompt: one.text, task1Image: one.image, task2Prompt: two,
    task1Text: "", task2Text: "", revision: 0,
    studentName: [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim(),
    studentEmail: profile.email || "", groupName: profile.groupName || ""
  };
}
function publicSession(session) {
  const { id, startedAtMs, endsAtMs, task1Prompt, task1Image, task2Prompt,
    task1Text, task2Text, revision } = session;
  return {id, startedAtMs, endsAtMs, task1Prompt, task1Image, task2Prompt,
    task1Text, task2Text, revision};
}
function submissionFrom(active, reason, now) {
  return {
    ...active, status: "pending_review", submittedAtMs: now,
    submissionReason: reason,
    task1Words: wordCount(active.task1Text), task2Words: wordCount(active.task2Text)
  };
}
module.exports = {DURATION_MS, MAX_TASK_CHARS, MAX_FEEDBACK_CHARS, VALID_ATTEMPT_ID, wordCount, validDraft,
  makeSession, publicSession, submissionFrom};
