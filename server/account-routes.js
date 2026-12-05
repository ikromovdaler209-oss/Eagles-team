const express = require("express");
const { auth: firebaseAuth, db } = require("./firebase");
const { FieldValue } = require("firebase-admin/firestore");
const writingProfile = require("./writing-profile");
const router = express.Router();
router.use((req, res, next) => { res.set("Cache-Control", "no-store"); next(); });
const valid = (s, max = 80) => typeof s === "string" && s.trim().length > 0 && s.trim().length <= max;
const internalMail = email => typeof email === "string" && email.endsWith("@students.eagles.invalid");
const nameKey = value => String(value || "").normalize("NFKC").trim().replace(/\s+/gu," ").toLowerCase();
const duplicateName = "This name is already used in this group. Add a middle name to First name.";
async function matchingStudents(profile, tx) {
  if (!profile.groupName || !profile.firstName || !profile.lastName) return [];
  const query = db.collection("users").where("groupName","==",profile.groupName)
    .select("role","archivedAt","firstName","lastName");
  const rows = tx ? await tx.get(query) : await query.get();
  return rows.docs.filter(doc => doc.get("role")==="student" && !doc.get("archivedAt") &&
    nameKey(doc.get("firstName"))===nameKey(profile.firstName) && nameKey(doc.get("lastName"))===nameKey(profile.lastName));
}
function loginRef(profile) {
  const key=[profile.groupName,nameKey(profile.firstName),nameKey(profile.lastName)];
  const id=require("node:crypto").createHash("sha256").update(JSON.stringify(key)).digest("hex");
  return db.collection("studentLoginNames").doc(id);
}
async function claimName(tx,profile,uid) {
  if (!profile.firstName || !profile.lastName || !profile.groupName) return true;
  const ref=loginRef(profile);
  // Read the same document for competing registrations even when the group is empty.
  await tx.get(ref);
  const matches=await matchingStudents(profile,tx);
  if(matches.some(doc=>doc.id!==uid))return false;
  tx.set(ref,{uid});
  return true;
}
async function studentUid(profile) {
  const uid=(await loginRef(profile).get()).get("uid");
  if(uid){
    const current=(await db.collection("users").doc(uid).get()).data();
    if(current?.role==="student" && !current.archivedAt && current.groupName===profile.groupName &&
      nameKey(current.firstName)===nameKey(profile.firstName) && nameKey(current.lastName)===nameKey(profile.lastName))return uid;
  }
  // Legacy users and stale entries after a rename or transfer resolve through the current profile.
  const matches=await matchingStudents(profile);
  return matches.length===1 ? matches[0].id : null;
}
router.post("/student-login", async (req,res,next)=>{
  const {firstName,lastName,groupName,password}=req.body || {};
  const denied=()=>res.status(401).json({error:"Check your name, group and password."});
  if(!valid(firstName,70) || !valid(lastName,70) || !valid(groupName,70) ||
      typeof password!=="string" || !password.length || password.length>4096)return denied();
  try {
    const typed=canonicalGroupName(groupName);
    const group=await db.collection("studyGroups").doc(groupIdForName(typed)).get();
    const uid=await studentUid({firstName,lastName,groupName:group.get("name") || typed});
    if(!uid)return denied();
    const identity=await firebaseAuth.getUser(uid);
    if(!identity.email || identity.disabled)return denied();
    const key=process.env.FIREBASE_WEB_API_KEY || "AIzaSyBy_OdMjVSNgUnCwH5B0frP2OL1R1st_eM";
    const response=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key="+encodeURIComponent(key),{
      method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(10000),
      body:JSON.stringify({email:identity.email,password,returnSecureToken:true})
    });
    const data=await response.json();
    if(!response.ok){
      if(response.status>=500)return res.status(503).json({error:"Authentication service unavailable"});
      if(response.status===429 || data.error?.message==="TOO_MANY_ATTEMPTS_TRY_LATER")
        return res.status(429).json({error:"Too many attempts. Please try again later."});
      return denied();
    }
    if(data.localId!==identity.uid || !data.idToken || !data.refreshToken)return denied();
    res.json({idToken:data.idToken,refreshToken:data.refreshToken,expiresIn:data.expiresIn});
  }catch(error){
    if(error.code==="auth/user-not-found")return denied();
    next(error);
  }
});
async function auth(req, res, next) {
  const match = /^Bearer (\S+)$/.exec(req.get("authorization") || "");
  if (!match) return res.status(401).json({ error: "Authentication required" });
  try {
    req.user = await firebaseAuth.verifyIdToken(match[1], true);
  } catch (error) {
    const code = /^[a-z]+\/[a-z-]+$/.test(error.code) ? error.code : "unknown";
    const projectMismatch = /incorrect "(aud|iss)" claim/i.test(error.message || "");
    const reason = projectMismatch ? "project-mismatch" : code;
    console.warn("[firebase-auth]", req.method, req.path, reason);
    const invalid = ["auth/id-token-expired", "auth/id-token-revoked", "auth/user-disabled",
      "auth/user-not-found", "auth/invalid-id-token", "auth/argument-error"].includes(code);
    if (invalid || projectMismatch) return res.status(401).json({error: "Invalid session"});
    return res.status(503).json({error: "Authentication service unavailable"});
  }
  next();
}
async function adminOnly(req, res, next) {
  try {
    const doc = await db.collection("users").doc(req.user.uid).get();
    const p = doc.data();
    if (!p || p.role !== "admin" || p.approvalStatus !== "approved" || p.isActive !== true)
      return res.status(403).json({ error: "Admin access required" });
    next();
  } catch (e) { next(e); }
}
function state(profile) {
  if (!profile) return "missing";
  if (profile.isActive !== true) return "inactive";
  if (profile.approvalStatus === "pending") return "pending";
  if (profile.approvalStatus !== "approved") return "rejected";
  if (profile.role === "admin") return "admin";
  return profile.role === "student" ? "approved" : "inactive";
}
function profileView(p) {
  if (!p) return null;
  const {firstName, lastName, email, groupName, approvalStatus, isActive, role} = p;
  return {firstName, lastName, email, groupName, groupId: p.groupId || null,
    approvalStatus, isActive, role, canCreateTests: p.canCreateTests === true};
}
function learningSummary(p) {
  // Registration and profile edits are the dated events currently recorded by this service.
  const activity = [];
  for (const [type, time] of [["profileUpdated", p.profileUpdatedAt], ["registered", p.createdAt]]) {
    if (time?.toDate) activity.push({type, date: time.toDate().toISOString()});
  }
  return {activity, results: [], progress: null};
}
router.get("/dashboard", auth, async (req, res, next) => {
  try {
    const ref = db.collection("users").doc(req.user.uid);
    const p = (await ref.get()).data();
    const status = state(p);
    if (status !== "approved") return res.status(403).json({status});
    // After a verified Firebase email change, a newly issued ID token carries
    // the updated email. Confirm it with Auth before syncing the Firestore mirror.
    if (!internalMail(req.user.email) && req.user.email && req.user.email !== p.email) {
      const authUser = await firebaseAuth.getUser(req.user.uid);
      if (authUser.email && authUser.email !== p.email) {
        await ref.update({email: authUser.email, profileUpdatedAt: FieldValue.serverTimestamp()});
        p.email = authUser.email;
      }
    }
    res.json({status, uid: req.user.uid, passwordLoginEmail:req.user.email, profile: profileView(p), ...learningSummary(p)});
  } catch (e) { next(e); }
});
router.patch("/profile", auth, async (req, res, next) => {
  try {
    const input = req.body || {};
    const keys = Object.keys(input);
    if (!keys.length || keys.some(k => !["firstName", "lastName"].includes(k) || !valid(input[k], 70)))
      return res.status(400).json({error: "Invalid profile fields"});
    const ref = db.collection("users").doc(req.user.uid);
    const status = await db.runTransaction(async tx => {
      const current = (await tx.get(ref)).data();
      const access = state(current);
      if (access === "approved" || access === "admin") {
        const fields = Object.fromEntries(keys.map(k => [k, input[k].trim()]));
        if(access==="approved" && !await claimName(tx,{...current,...fields},req.user.uid))return "duplicate";
        tx.update(ref, {...fields, profileUpdatedAt: FieldValue.serverTimestamp()});
      }
      return access;
    });
    if (status === "duplicate") return res.status(409).json({error:duplicateName});
    if (!["approved","admin"].includes(status)) return res.status(403).json({status});
    res.json({ok: true});
  } catch (e) { next(e); }
});
// Keep the database email aligned only with the authoritative Auth account,
// never with a client-submitted email address. The verification link must be
// confirmed before Firebase updates Auth's email.
router.post("/profile/sync-email", auth, async (req, res, next) => {
  try {
    const ref = db.collection("users").doc(req.user.uid);
    const doc = await ref.get();
    if (state(doc.data()) !== "approved") return res.status(403).json({error: "Access denied"});
    const user = await firebaseAuth.getUser(req.user.uid);
    if (!user.email || internalMail(user.email)) return res.status(409).json({error: "No account email found"});
    const updated = doc.data().email !== user.email;
    if (updated) {
      // Never overwrite other account fields: roles, group and permissions are
      // exclusively admin-controlled and remain untouched.
      await ref.update({email: user.email, profileUpdatedAt: FieldValue.serverTimestamp()});
    }
    res.json({email: user.email, updated});
  } catch (error) { next(error); }
});
// Group names are managed by administrators. A deterministic, URL-safe document
// ID prevents duplicate names even when two admins create a group simultaneously.
function canonicalGroupName(name) {
  if (typeof name !== "string") return "";
  return name.normalize("NFKC").trim().replace(/\s+/g, " ");
}
function groupIdForName(name) {
  return "g_" + encodeURIComponent(name.toLocaleLowerCase("en-US"));
}
function validGroupName(name) {
  return typeof name === "string" && name === canonicalGroupName(name) &&
    name.length >= 2 && name.length <= 70 && !/[\p{Cc}\p{Cf}]/u.test(name);
}
function validGroupId(id) {
  return typeof id === "string" && /^g_[A-Za-z0-9_.!~*'()%-]{1,750}$/.test(id);
}
async function getPublicGroups(req, res, next) {
  try {
    const docs = await db.collection("studyGroups").limit(501).get();
    const groups = docs.docs.slice(0, 500).map(doc => ({id: doc.id, name: doc.get("name")}))
      .filter(group => validGroupName(group.name))
      .sort((a, b) => a.name.localeCompare(b.name, "en", {sensitivity: "base"}));
    res.json({groups, limited: docs.docs.length > 500});
  } catch (error) { next(error); }
}
// Group names are not confidential, so registration can load the list without a session.
router.get("/groups", getPublicGroups);
router.post("/admin/groups", auth, adminOnly, async (req, res, next) => {
  try {
    if (Object.keys(req.body || {}).some(k => k !== "name"))
      return res.status(400).json({error: "Invalid group fields"});
    const name = canonicalGroupName(req.body?.name);
    if (!validGroupName(name)) return res.status(400).json({error: "Group name must be 2–70 characters"});
    const id = groupIdForName(name);
    const ref = db.collection("studyGroups").doc(id);
    const result = await db.runTransaction(async tx => {
      const actor = await tx.get(db.collection("users").doc(req.user.uid));
      if (state(actor.data()) !== "admin") return 403;
      const previous = await tx.get(ref);
      if (previous.exists) return 409;
      tx.create(ref, {name, createdAt: FieldValue.serverTimestamp(), createdBy: req.user.uid});
      return 201;
    });
    if (result !== 201) return res.status(result).json({error: result === 409 ? "Group already exists" : "Admin access required"});
    res.status(201).json({id, name});
  } catch (error) { next(error); }
});
router.delete("/admin/groups/:id", auth, adminOnly, async (req, res, next) => {
  try {
    const id = req.params.id;
    if (!validGroupId(id)) return res.status(400).json({error: "Invalid group ID"});
    const ref = db.collection("studyGroups").doc(id);
    const result = await db.runTransaction(async tx => {
      const actor = await tx.get(db.collection("users").doc(req.user.uid));
      if (state(actor.data()) !== "admin") return 403;
      const oldGroup = await tx.get(ref);
      if (!oldGroup.exists) return 404;
      tx.delete(ref);
      return 200;
    });
    if (result !== 200) return res.status(result).json({error: result === 404 ? "Group not found" : "Admin access required"});
    // Existing student profiles retain their groupName for historical continuity.
    res.json({ok: true});
  } catch (error) { next(error); }
});
router.post("/profile", auth, async (req, res, next) => {
  try {
    const {firstName, lastName, groupId} = req.body || {};
    if (Object.keys(req.body || {}).some(k => !["firstName", "lastName", "groupId"].includes(k)) ||
        !valid(firstName, 70) || !valid(lastName, 70) || !validGroupId(groupId))
      return res.status(400).json({error: "Invalid profile fields"});
    const ref = db.collection("users").doc(req.user.uid);
    const result = await db.runTransaction(async tx => {
      const existing = await tx.get(ref);
      if (existing.exists) return 200;
      const group = await tx.get(db.collection("studyGroups").doc(groupId));
      if (!group.exists) return 409;
      if (!await claimName(tx,{firstName,lastName,groupName:group.get("name")},req.user.uid))return "duplicate";
      tx.create(ref, {
        firstName: firstName.trim(), lastName: lastName.trim(), groupId, groupName: group.get("name"),
        email: internalMail(req.user.email) ? "" : req.user.email || "", role: "student", approvalStatus: "pending",
        isActive: true, canCreateTests: false, canWriteReviews: false,
        createdAt: FieldValue.serverTimestamp()
      });
      return 201;
    });
    if (result === "duplicate") return res.status(409).json({error:duplicateName});
    if (result === 409) return res.status(409).json({error: "Selected group is no longer available"});
    const doc = await ref.get();
    res.json({ok: true, profile: profileView(doc.data())});
  } catch (error) { next(error); }
});
router.get("/me", auth, async (req, res, next) => {
  try {
    const doc = await db.collection("users").doc(req.user.uid).get();
    res.json({ profile: profileView(doc.data()), status: state(doc.data()) });
  } catch (e) { next(e); }
});
router.get("/admin/students", auth, adminOnly, async (req, res, next) => {
  try {
    // Bound reads for large centres. Return a truncation marker instead of
    // silently presenting a partial roster as the full student population.
    const rosterLimit = 1000;
    const snapshot = await db.collection("users").where("role", "==", "student").limit(rosterLimit + 1).get();
    res.json({ students: snapshot.docs.slice(0, rosterLimit).filter(doc => !doc.get("archivedAt")).map(d => ({ ...profileView(d.data()), uid: d.id, canCreateTests: d.get("canCreateTests") === true, ...learningSummary(d.data()) })), limited: snapshot.docs.length > rosterLimit });
  } catch (e) { next(e); }
});
// An administrator-only read model. Individual results remain unavailable to
// test creators and never enter public student endpoints.
router.get("/admin/students/:uid/profile", auth, adminOnly, async (req, res, next) => {
  try {
    const uid = req.params.uid;
    if (!/^[A-Za-z0-9_-]{6,128}$/.test(uid))
      return res.status(400).json({error: "Invalid student ID"});
    const document = await db.collection("users").doc(uid).get();
    const student = document.data();
    if (!student || student.role !== "student" || student.archivedAt)
      return res.status(404).json({error: "Student not found"});

    // Single-field equality queries require no composite index. Limit responses
    // to prevent an old account from loading an unlimited number of records.
    const pageSize = 200;
    const [quizSnap, readingSnap, speakingSnap, writing] = await Promise.all([
      db.collection("quizResults").where("uid", "==", uid).select(
        "sessionId", "quizTitle", "total", "correct", "wrong", "skipped", "accuracy", "completedAt").limit(pageSize + 1).get(),
      db.collection("readingAttempts").where("uid", "==", uid).select(
        "title", "testId", "completed", "result").limit(pageSize + 1).get(),
      db.collection("speakingSubmissions").where("uid", "==", uid).select(
        "part", "prompt", "durationSeconds", "status", "asset", "audioDeletedAt", "createdAt", "reviewedAt", "review").limit(pageSize + 1).get(),
      writingProfile.loadWritingProfile(db, uid)
    ]);
    const iso = value => {
      const date = value?.toDate?.() || (typeof value === "number" || typeof value === "string" ? new Date(value) : null);
      return date instanceof Date && Number.isFinite(date.getTime()) ? date.toISOString() : null;
    };
    const number = value => Number.isFinite(value) ? value : 0;
    const recent = rows => rows.sort((a,b) => (b.completedAt || b.createdAt || "").localeCompare(a.completedAt || a.createdAt || ""));
    const completeQuiz = quizSnap.docs.slice(0, pageSize).map(d => {
      const x = d.data();
      return {sessionId: x.sessionId || "", title: x.quizTitle || "Untitled test",
        correct: number(x.correct), wrong: number(x.wrong), skipped: number(x.skipped),
        total: number(x.total), accuracy: number(x.accuracy), completedAt: iso(x.completedAt)};
    });
    const reading = readingSnap.docs.slice(0, pageSize).map(d => {
      const x = d.data();
      if (!x.completed || !x.result) return null;
      return {title: x.title || "Reading practice", testId: x.testId || "",
        correct: number(x.result.correct), wrong: number(x.result.wrong), skipped: number(x.result.skipped),
        total: number(x.result.total), accuracy: number(x.result.accuracy), completedAt: iso(x.completed)};
    }).filter(Boolean);
    const speaking = speakingSnap.docs.slice(0, pageSize).map(d => {
      const x = d.data();
      if (!["pending_review", "reviewed"].includes(x.status)) return null;
      return {id: d.id, part: x.part, prompt: x.prompt || "", status: x.status,
        durationSeconds: number(x.durationSeconds), createdAt: iso(x.createdAt),
        reviewedAt: iso(x.reviewedAt), audioAvailable: Boolean(x.asset && !x.audioDeletedAt),
        review: x.status === "reviewed" && x.review ? {
          overall: x.review.overall, feedback: x.review.feedback || "", criteria: x.review.criteria || null
        } : null};
    }).filter(Boolean);
    const summary = rows => ({count: rows.length,
      average: rows.length ? Math.round(rows.reduce((sum,r) => sum + r.accuracy, 0) / rows.length * 100) / 100 : null,
      best: rows.length ? Math.max(...rows.map(r=>r.accuracy)) : null});
    const activity = [["Registered", student.createdAt], ["Profile updated", student.profileUpdatedAt]]
      .map(([type,value]) => ({type, date: iso(value)})).filter(row => row.date);
    res.json({
      student: {uid, firstName: student.firstName || "", lastName: student.lastName || "",
        email: student.email || "", groupName: student.groupName || "", role: student.role,
        approvalStatus: student.approvalStatus || "pending", isActive: student.isActive === true,
        canCreateTests: student.canCreateTests === true,
        registeredAt: iso(student.createdAt), updatedAt: iso(student.profileUpdatedAt)},
      writing: {items: writing.items},
      overview: {writing: writing.summary, quiz: summary(completeQuiz), reading: summary(reading),
        speaking: {submitted: speaking.length, reviewed: speaking.filter(x => x.status === "reviewed").length}},
      quiz: {items: recent(completeQuiz).slice(0, 50), limited: quizSnap.docs.length > pageSize},
      reading: {items: recent(reading).slice(0, 50), limited: readingSnap.docs.length > pageSize},
      speaking: {items: recent(speaking).slice(0, 50), limited: speakingSnap.docs.length > pageSize},
      activity: activity.sort((a,b) => b.date.localeCompare(a.date))
    });
  } catch (error) {next(error);}
});

async function updateStudent(req, res, next) {
  try {
    if (req.params.uid === req.user.uid) return res.status(400).json({ error: "Cannot edit own admin account" });
    const archive = req.method === "DELETE";
    // Public teacher/center reviews were retired. Do not let old clients reactivate this legacy permission.
    const allowed = ["groupId", "approvalStatus", "isActive", "canCreateTests"];
    const input = req.body || {};
    if ((!archive && !Object.keys(input).length) || Object.keys(input).some(k => archive || !allowed.includes(k)))
      return res.status(400).json({ error: "Invalid fields" });
    if ("groupId" in input && !validGroupId(input.groupId))
      return res.status(400).json({error: "Invalid group"});
    if ("approvalStatus" in input && !["pending", "approved", "rejected"].includes(input.approvalStatus))
      return res.status(400).json({ error: "Invalid approval status" });
    if (["isActive", "canCreateTests"].some(k => k in input && typeof input[k] !== "boolean"))
      return res.status(400).json({ error: "Invalid permissions" });
    const ref = db.collection("users").doc(req.params.uid);
    const result = await db.runTransaction(async tx => {
      const actor = await tx.get(db.collection("users").doc(req.user.uid));
      if (state(actor.data()) !== "admin") return 403;
      const student = await tx.get(ref);
      if (!student.exists) return 404;
      if (student.data().role !== "student") return 403;
      if (student.get("archivedAt")) return archive ? 200 : 404;
      let updates = input;
      if (!archive && "groupId" in input) {
        const group = await tx.get(db.collection("studyGroups").doc(input.groupId));
        if (!group.exists) return 409;
        updates = {...input, groupName: group.get("name")};
        if(!await claimName(tx,{...student.data(),...updates},req.params.uid))return "duplicate";
      }
      tx.update(ref, archive ? {archivedAt: FieldValue.serverTimestamp(), isActive: false,
        canCreateTests: false, canWriteReviews: false} : updates);
      return 200;
    });
    if (result === "duplicate")return res.status(409).json({error:duplicateName});
    if (result !== 200) return res.status(result).json({error: result === 404 ? "Student not found" : result === 409 ? "Selected group is no longer available" : "Access denied"});
    res.json({ ok: true });
  } catch (e) { next(e); }
}
router.patch("/admin/students/:uid", auth, adminOnly, updateStudent);
router.delete("/admin/students/:uid", auth, adminOnly, updateStudent);
module.exports = router;
