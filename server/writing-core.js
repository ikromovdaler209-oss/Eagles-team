"use strict";
const crypto = require("crypto");
const prompts = require("./writing-prompts.json");
const DURATION_MS = 60 * 60 * 1000;
const MAX_TASK_CHARS = 20000;
const MAX_FEEDBACK_CHARS = 3000;
// IELTS-style practice assessment. Each task uses four equally-weighted
// criteria; Task 2 carries twice the weight of Task 1. The resulting band
// is an educational estimate, not an official IELTS examiner score.
const TASK1_CRITERIA = Object.freeze(["achievement", "coherence", "lexical", "grammar"]);
const TASK2_CRITERIA = Object.freeze(["response", "coherence", "lexical", "grammar"]);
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
function validBand(value) {
  return typeof value === "number" && Number.isFinite(value) &&
    value >= 0 && value <= 9 && Number.isInteger(value * 2);
}
function validAssessment(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return [["task1", TASK1_CRITERIA], ["task2", TASK2_CRITERIA]].every(([task, fields]) => {
    const marks = value[task];
    return marks && typeof marks === "object" && !Array.isArray(marks) &&
      fields.every(field => validBand(marks[field]));
  });
}
function roundHalf(value) { return Math.round((value + Number.EPSILON) * 2) / 2; }
function scoreAssessment(value) {
  if (!validAssessment(value)) throw new TypeError("Invalid IELTS Writing criteria");
  const task1Band = roundHalf(TASK1_CRITERIA.reduce((sum, field) => sum + value.task1[field], 0) / 4);
  const task2Band = roundHalf(TASK2_CRITERIA.reduce((sum, field) => sum + value.task2[field], 0) / 4);
  const overallBand = roundHalf((task1Band + 2 * task2Band) / 3);
  return {scoringVersion:1, task1: Object.fromEntries(TASK1_CRITERIA.map(key => [key, value.task1[key]])),
    task2: Object.fromEntries(TASK2_CRITERIA.map(key => [key, value.task2[key]])),
    task1Band, task2Band, overallBand};
}
module.exports = {TASK1_CRITERIA, TASK2_CRITERIA, validBand, validAssessment, scoreAssessment, DURATION_MS, MAX_TASK_CHARS, MAX_FEEDBACK_CHARS, VALID_ATTEMPT_ID, wordCount, validDraft,
  makeSession, publicSession, submissionFrom};
