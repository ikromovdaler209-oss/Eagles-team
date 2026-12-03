"use strict";
const crypto = require("node:crypto");
const {DURATION_MS, MAX_TASK_CHARS, wordCount} = require("./writing-core");
const ROOM_LIFETIME_MS = 3 * 60 * 60 * 1000;
const MAX_PARTICIPANTS = 80;
const validId = value => typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const validPin = value => typeof value === "string" && /^\d{6}$/.test(value);
const approved = p => p?.approvalStatus === "approved" && p.isActive === true && ["admin", "student"].includes(p.role);
const canHost = p => approved(p) && (p.role === "admin" || p.canCreateTests === true);
const canJoin = p => approved(p) && p.role === "student";
const pin = () => String(crypto.randomInt(100000, 1000000));
const alias = () => `Writer-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
const validEssay = value => typeof value === "string" && value.length <= MAX_TASK_CHARS;
function validDraft(body) {
  return body && typeof body === "object" && !Array.isArray(body) &&
    Number.isSafeInteger(body.revision) && body.revision >= 1 && body.revision < 1000000 &&
    validEssay(body.task1Text) && validEssay(body.task2Text);
}
function publicRoom(room, isHost, now = Date.now()) {
  const status = room.status === "active" && now >= room.endsAtMs ? "finished" :
    room.status === "lobby" && room.expiresAtMs <= now ? "expired" : room.status;
  return {id:room.id,pin:room.pin,status,isHost,participantCount:room.participantCount || 0,
    ...((isHost || status === "active" || status === "finished") ? {task1Prompt:room.task1Prompt,task1Image:room.task1Image,task2Prompt:room.task2Prompt} : {}),
    startedAtMs:room.startedAtMs || null,endsAtMs:room.endsAtMs || null,durationMs:DURATION_MS,
    archived:!!room.archivedAtMs};
}
function submission(room, participant, now = Date.now(), reason = "expired") {
  return {id: participant.attemptId, uid:participant.uid,studentName:participant.studentName || "",
    studentEmail:participant.studentEmail || "",groupName:participant.groupName || "",
    task1Prompt:room.task1Prompt, task1Image:room.task1Image,task2Prompt:room.task2Prompt,
    task1Text:participant.task1Text || "",task2Text:participant.task2Text || "",
    task1Words:wordCount(participant.task1Text || ""),task2Words:wordCount(participant.task2Text || ""),
    startedAtMs:room.startedAtMs,endsAtMs:room.endsAtMs,submittedAtMs:now,submissionReason:reason,
    status:"pending_review",mode:"live",liveRoomId:room.id,liveRoomPin:room.pin};
}
module.exports = {ROOM_LIFETIME_MS,MAX_PARTICIPANTS,validId,validPin,approved,canHost,canJoin,pin,alias,validDraft,publicRoom,submission};
