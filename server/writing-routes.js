"use strict";
const express = require("express");
const {auth: firebaseAuth, db} = require("./firebase");
const {DURATION_MS, MAX_FEEDBACK_CHARS, VALID_ATTEMPT_ID, validDraft, validAssessment, scoreAssessment, makeSession, publicSession, submissionFrom} = require("./writing-core");
const router = express.Router();
router.use((_req, res, next) => {res.set("Cache-Control", "no-store"); next();});
const active = db.collection("writingActive");
const submissions = db.collection("writingSubmissions");
const users = db.collection("users");
// Student history deliberately excludes the administrator's UID and any
// internal review metadata. Admin-only endpoints retain full audit fields.
function studentReview(review) {
  if (!review) return null;
  return {feedback:review.feedback || "", reviewedAtMs:review.reviewedAtMs || null,
    assessment:review.assessment || null};
}

async function authenticate(req, res, next) {
  const token = /^Bearer (\S+)$/.exec(req.get("authorization") || "")?.[1];
  if (!token) return res.status(401).json({error: "Authentication required"});
  try {
    req.user = await firebaseAuth.verifyIdToken(token, true);
    const profile = (await users.doc(req.user.uid).get()).data();
    req.profile = profile;
    if (!profile || profile.approvalStatus !== "approved" || profile.isActive !== true ||
      !["student", "admin"].includes(profile.role)) {
      return res.status(403).json({error: "Approved account required"});
    }
    next();
  } catch (error) {
    const invalid = /^(auth\/|Firebase ID token)/.test(error.code || "") ||
      /expired|revoked|invalid token/i.test(error.message || "");
    return res.status(invalid ? 401 : 503).json({error: invalid ? "Invalid session" : "Authentication service unavailable"});
  }
}
function studentOnly(req, res, next) {
  return req.profile.role === "student" ? next() : res.status(403).json({error: "Student access required"});
}
function adminOnly(req, res, next) {
  return req.profile.role === "admin" ? next() : res.status(403).json({error: "Admin access required"});
}

// Transactional finalization prevents duplicate submissions when the student,
// the server sweep and an admin refresh all reach an expired attempt at once.
async function finalize(uid, {reason = "expired", expectedId = null, finalDraft = null} = {}) {
  const ref = active.doc(uid);
  return db.runTransaction(async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists) return null;
    const current = snapshot.data();
    if (expectedId && current.id !== expectedId) return null;
    const now = Date.now();
    if (reason === "expired" && now < current.endsAtMs) return null;
    const last = finalDraft && validDraft(finalDraft) && finalDraft.attemptId === current.id &&
      finalDraft.revision > current.revision && now < current.endsAtMs
        ? {...current, task1Text: finalDraft.task1Text, task2Text: finalDraft.task2Text,
            revision: finalDraft.revision} : current;
    const resultRef = submissions.doc(current.id);
    const existing = await tx.get(resultRef);
    if (!existing.exists) tx.create(resultRef, submissionFrom(last, now >= current.endsAtMs ? "expired" : reason, now));
    tx.delete(ref);
    return {id: current.id, submittedAtMs: now};
  });
}
async function finalizeIfDue(uid) {
  return finalize(uid, {reason: "expired"});
}
let sweepRunning = false;
async function sweepDue() {
  if (sweepRunning) return 0;
  sweepRunning = true;
  try {
    let completed = 0;
    // Using only one indexed field avoids a composite Firestore index.
    const due = await active.where("endsAtMs", "<=", Date.now()).limit(100).get();
    for (const doc of due.docs) {
      try { if (await finalize(doc.id)) completed++; }
      catch (error) { console.error("[writing] unable to finalize expired attempt", doc.id, error.code || error.message); }
    }
    return completed;
  } finally {sweepRunning = false;}
}

router.use(authenticate);
router.get("/session", studentOnly, async (req, res, next) => {
  try {
    await finalizeIfDue(req.user.uid);
    const snapshot = await active.doc(req.user.uid).get();
    res.json({session: snapshot.exists ? publicSession(snapshot.data()) : null});
  } catch (error) {next(error);}
});
router.post("/start", studentOnly, async (req, res, next) => {
  try {
    await finalizeIfDue(req.user.uid);
    const ref = active.doc(req.user.uid);
    const result = await db.runTransaction(async tx => {
      const doc = await tx.get(ref);
      if (doc.exists) return doc.data();
      const session = makeSession(req.user.uid, req.profile);
      tx.create(ref, session);
      return session;
    });
    res.json({session: publicSession(result)});
  } catch (error) {next(error);}
});
router.patch("/draft", studentOnly, async (req, res, next) => {
  if (!validDraft(req.body)) return res.status(400).json({error: "Invalid writing draft"});
  try {
    const ref = active.doc(req.user.uid);
    const outcome = await db.runTransaction(async tx => {
      const snapshot = await tx.get(ref);
      if (!snapshot.exists || snapshot.data().id !== req.body.attemptId) return "not_found";
      const data = snapshot.data();
      if (Date.now() >= data.endsAtMs) return "expired";
      if (req.body.revision <= data.revision) return data.revision;
      tx.update(ref, {task1Text: req.body.task1Text, task2Text: req.body.task2Text,
        revision: req.body.revision});
      return req.body.revision;
    });
    if (outcome === "not_found") return res.status(409).json({error: "No active writing attempt"});
    if (outcome === "expired") {
      await finalizeIfDue(req.user.uid);
      return res.status(409).json({error: "Writing time has expired"});
    }
    res.json({ok: true, revision: outcome});
  } catch (error) {next(error);}
});
router.post("/submit", studentOnly, async (req, res, next) => {
  const {attemptId, draft} = req.body || {};
  if (typeof attemptId !== "string" || !VALID_ATTEMPT_ID.test(attemptId) || (draft != null && !validDraft(draft)))
    return res.status(400).json({error: "Invalid attempt"});
  try {
    const result = await finalize(req.user.uid, {reason: "manual", expectedId: attemptId, finalDraft: draft});
    if (result) return res.json({ok: true, submission: result});
    const existing = await submissions.doc(attemptId).get();
    if (existing.exists && existing.data().uid === req.user.uid)
      return res.json({ok: true, submission: {id: attemptId}, alreadySubmitted: true});
    res.status(409).json({error: "Active attempt not found"});
  } catch (error) {next(error);}
});
router.get("/mine", studentOnly, async (req, res, next) => {
  try {
    await finalizeIfDue(req.user.uid);
    const rows = await submissions.where("uid", "==", req.user.uid).limit(100).get();
    const items = rows.docs.map(doc => {
      const {id, task1Prompt, task2Prompt, task1Words, task2Words, submittedAtMs,
        status, review, submissionReason, mode, liveRoomPin} = doc.data();
      return {id, task1Prompt, task2Prompt, task1Words, task2Words,
        submittedAtMs, status, review: studentReview(review), submissionReason, mode:mode || "individual",liveRoomPin};
    }).sort((a,b)=>b.submittedAtMs - a.submittedAtMs);
    res.json({submissions: items});
  } catch (error) {next(error);}
});
router.get("/admin/submissions", adminOnly, async (_req, res, next) => {
  try {
    // Catch up after Render has been asleep; the periodic sweep works while it is awake.
    await sweepDue();
    try {await require("./live-writing-routes")._test.sweepExpired();}
    catch (error) {console.warn("[writing] live archive pending", error.code || error.message);}
    const rows = await submissions.orderBy("submittedAtMs", "desc").limit(100).get();
    res.json({submissions: rows.docs.map(doc => {
      const {id, studentName, studentEmail, groupName, task1Prompt, task1Image,
        task2Prompt, task1Text, task2Text, task1Words, task2Words, submittedAtMs,
        status, review, submissionReason, mode, liveRoomPin} = doc.data();
      return {id, studentName, studentEmail, groupName, task1Prompt, task1Image,
        task2Prompt, task1Text, task2Text, task1Words, task2Words, submittedAtMs,
        status, review: review || null, submissionReason, mode:mode || "individual",liveRoomPin};
    })});
  } catch (error) {next(error);}
});
router.patch("/admin/submissions/:id/review", adminOnly, async (req, res, next) => {
  const feedback = req.body?.feedback;
  const assessment = req.body?.assessment;
  if (!VALID_ATTEMPT_ID.test(req.params.id || "")) return res.status(400).json({error: "Invalid submission ID"});
  if (typeof feedback !== "string" || feedback.length > MAX_FEEDBACK_CHARS || !feedback.trim())
    return res.status(400).json({error: "A review comment is required"});
  // Legacy feedback-only updates stay compatible, but cannot clear an existing
  // graded assessment. New clients supply all eight marks together.
  if (assessment !== undefined && !validAssessment(assessment))
    return res.status(400).json({error: "Complete all Writing criteria with bands from 0 to 9 in 0.5 steps"});
  try {
    const ref = submissions.doc(req.params.id);
    const review = await db.runTransaction(async tx => {
      const doc = await tx.get(ref);
      if (!doc.exists) return null;
      const existing = doc.data().review || {};
      const nextReview = { ...existing, feedback:feedback.trim(), reviewerUid:req.user.uid,
        reviewedAtMs:Date.now(),
        ...(assessment === undefined ? {} : {assessment:scoreAssessment(assessment)})};
      tx.update(ref, {status:"reviewed", review:nextReview});
      return nextReview;
    });
    if (!review) return res.status(404).json({error:"Submission not found"});
    res.json({ok:true, review});
  } catch (error) {next(error);}
});

// No paid scheduler is required for the best-effort sweep. It runs only while
// Render is awake. GET requests also finalize overdue attempts on demand.
const sweepTimer = setInterval(() => {
  sweepDue().catch(error => console.error("[writing] sweep failed", error.code || error.message));
}, 60 * 1000);
sweepTimer.unref?.();
module.exports = router;
module.exports._test = {finalize, sweepDue};
