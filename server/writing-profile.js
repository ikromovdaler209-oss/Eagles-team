"use strict";
const {validBand} = require("./writing-core");

async function loadWritingProfile(db, uid, studentHistory = false) {
  const fields = ["status", "mode", "submittedAtMs", "task1Words", "task2Words"];
  if (studentHistory) {
    fields.push("task1Prompt", "task2Prompt", "submissionReason", "liveRoomPin",
      "review.feedback", "review.assessment", "review.reviewedAtMs");
  } else {
    fields.push("review.assessment.overallBand");
  }
  const snapshot = await db.collection("writingSubmissions").where("uid", "==", uid).select(...fields).get();
  const summary = {submitted: 0, reviewed: 0, assessed: 0, average: null, best: null};
  let totalBand = 0;
  const items = snapshot.docs.map(doc => {
    const row = doc.data();
    const reviewed = row.status === "reviewed";
    const band = reviewed && validBand(row.review?.assessment?.overallBand) ? row.review.assessment.overallBand : null;
    summary.submitted++;
    if (reviewed) summary.reviewed++;
    if (band !== null) {
      summary.assessed++;
      totalBand += band;
      summary.best = summary.best === null ? band : Math.max(summary.best, band);
    }
    const item = {id: doc.id, mode: row.mode || "individual", status: row.status, submittedAtMs: row.submittedAtMs,
      task1Words: row.task1Words, task2Words: row.task2Words, band};
    if (studentHistory) {
      const review = reviewed && row.review;
      Object.assign(item, {task1Prompt: row.task1Prompt, task2Prompt: row.task2Prompt,
        submissionReason: row.submissionReason, liveRoomPin: row.liveRoomPin,
        review: review ? {feedback: review.feedback || "", reviewedAtMs: review.reviewedAtMs || null,
          assessment: band !== null ? review.assessment : null} : null});
    }
    return item;
  });
  if (summary.assessed) summary.average = Number((totalBand / summary.assessed).toFixed(1));
  items.sort((a, b) => b.submittedAtMs - a.submittedAtMs || a.id.localeCompare(b.id));
  return {summary, items: items.slice(0, studentHistory ? 100 : 50)};
}
module.exports = {loadWritingProfile};
