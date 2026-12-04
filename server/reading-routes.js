"use strict";
const router = require("express").Router();
const rateLimit = require("express-rate-limit");
const {db} = require("./firebase");
const authorize = require("./live-lobby-routes").authorize;
const {canHost, validId} = require("./live-lobby-core");
const {cleanTest, publicSections, grade, fail} = require("./reading-core");
const {builtIns, getBuiltIn} = require("./reading-practice-content");
const tests = db.collection("readingTests"), attempts = db.collection("readingAttempts");
const {isLevel} = require("./cefr");
const listFields = ["level","title","mode","minutes","count","status","version"];
async function builtInRows() {
  const refs = [...builtIns.keys()].map(id => tests.doc(id));
  const overrides = await db.getAll(...refs, {fieldMask:listFields});
  return overrides.map(d => meta(d.id, d.data() || getBuiltIn(d.id)))
    .filter(row => row.status !== "deleted");
}
const LIST_LIMIT = 500;
const HISTORY_LIMIT = 1000;
router.use((_req,res,next) => { res.set("Cache-Control","no-store"); next(); });
router.use(authorize, rateLimit({windowMs:900000, limit:900, keyGenerator:req => req.user.uid}));
router.param("id", (req,res,next,id) => validId(id) ? next() : res.status(400).json({error:"Invalid ID"}));
function editor(req) { if (!canHost(req.profile)) fail(403,"Access denied"); }
function own(req,test) {
  editor(req);
  if (req.profile.role !== "admin" && test.owner !== req.user.uid) fail(403,"Access denied");
}
const meta = (id,t) => ({id,level:t.level || null,title:t.title,mode:t.mode,minutes:t.minutes,count:t.count,status:t.status,version:t.version});
router.get("/catalog", async (req,res) => {
  const level = req.query?.level;
  if (level !== undefined && !isLevel(level)) fail(400,"Choose a CEFR level");
  let published = tests.where("status","==","published");
  if (level) published = published.where("level","==",level);
  const [defaults, snap] = await Promise.all([builtInRows(),
    published.select(...listFields).limit(LIST_LIMIT+1).get()]);
  res.json({tests:[...defaults.filter(t => t.status === "published" && (!level || t.level === level)), ...snap.docs.filter(d => !builtIns.has(d.id)).slice(0,LIST_LIMIT).map(d => meta(d.id,d.data()))], editor:canHost(req.profile), limited:snap.docs.length>LIST_LIMIT});
});
router.get("/manage", async (req,res) => {
  editor(req);
  const query = req.profile.role === "admin" ? tests : tests.where("owner","==",req.user.uid);
  const live = req.query?.live === "1";
  const [defaults, rows] = await Promise.all([
    live || req.profile.role === "admin" ? builtInRows() : [],
    query.select(...listFields).limit(LIST_LIMIT+1).get()
  ]);
  const list = [...defaults, ...rows.docs.filter(d => !builtIns.has(d.id)).slice(0,LIST_LIMIT).map(d => meta(d.id,d.data()))];
  if (rows.docs.length>LIST_LIMIT) res.set("X-Results-Limited","true");
  res.json(live ? list.filter(t => t.status === "published") : list);
});
router.get("/manage/:id", async (req,res) => {
  editor(req);
  if (builtIns.has(req.params.id) && req.profile.role !== "admin") fail(403,"Access denied");
  const t = (await tests.doc(req.params.id).get()).data() || getBuiltIn(req.params.id);
  if (!t || t.status === "deleted") fail(404,"Test not found");
  own(req,t); res.json(t);
});
router.put("/manage/:id", async (req,res) => {
  editor(req);
  const id = req.params.id;
  if (getBuiltIn(id) && req.profile.role !== "admin") fail(403,"Access denied");
  const test = cleanTest(req.body), ref = tests.doc(id);
  await db.runTransaction(async tx => {
    const current = (await tx.get(ref)).data() || getBuiltIn(id);
    if (current?.status === "deleted") fail(404,"Test not found");
    if (current) own(req,current);
    const version = current?.version || 0;
    if (version !== req.body.version) fail(409,"Test changed. Reopen the editor.");
    const level = req.body.level === undefined ? current?.level : req.body.level;
    if ((!current || level != null) && !isLevel(level)) fail(400,"Choose a CEFR level");
    if (current?.level && !level) fail(400,"Choose a CEFR level");
    tx.set(ref,{...test,...(level ? {level} : {}),owner:current?.owner || req.user.uid,version:version+1});
  });
  res.json({version:req.body.version+1});
});
router.delete("/manage/:id", async (req,res) => {
  editor(req);
  const id = req.params.id, ref = tests.doc(id);
  await db.runTransaction(async tx => {
    const builtin = getBuiltIn(id);
    const test = (await tx.get(ref)).data() || builtin;
    if (!test || test.status === "deleted") fail(404,"Test not found");
    own(req,test);
    if (builtin && req.profile.role !== "admin") fail(403,"Access denied");
    if (req.body?.version !== test.version) fail(409,"Test changed. Reopen the editor.");
    // A marker prevents bundled content from returning on the next deployment.
    if (builtin) tx.set(ref,{owner:"system",status:"deleted",version:test.version+1});
    else tx.delete(ref);
  });
  res.json({ok:true});
});
function summary(a) {
  return {title:a.title,testId:a.testId,completed:a.completed,correct:a.result.correct,
    total:a.result.total,wrong:a.result.wrong,skipped:a.result.skipped,accuracy:a.result.accuracy};
}
function finish(tx,ref,a,now) {
  if (a.completed) return;
  a.completed = Math.min(now,a.deadline);
  a.result = grade(a.sections,a.answers);
  a.result.prompts = a.sections.flatMap(s => s.questions.map(q => q.prompt));
  tx.update(ref,{completed:a.completed,result:a.result});
}
function view(id,a) {
  return a.completed ? {id,result:summary(a)} : {id,title:a.title,sections:publicSections(a.sections),
    answers:a.answers,revision:a.revision,deadline:a.deadline,now:Date.now()};
}
router.post("/start/:id", async (req,res) => {
  const id = req.params.id, uid = req.user.uid;
  const pointer = db.collection("users").doc(uid).collection("readingCurrent").doc(id);
  const fresh = attempts.doc();
  const result = await db.runTransaction(async tx => {
    const current = (await tx.get(pointer)).data();
    if (current) {
      const ref = attempts.doc(current.id), a = (await tx.get(ref)).data();
      if (a && !a.completed) { if (Date.now() >= a.deadline) finish(tx,ref,a,Date.now()); return view(ref.id,a); }
    }
    const t = (await tx.get(tests.doc(id))).data() || getBuiltIn(id);
    if (!t || t.status !== "published") fail(404,"Test not found");
    const a = {uid,owner:t.owner,testId:id,version:t.version,title:t.title,sections:t.sections,
      deadline:Date.now()+t.minutes*60000,answers:Array(t.count).fill(""),revision:0,completed:null};
    tx.create(fresh,a); tx.set(pointer,{id:fresh.id}); return view(fresh.id,a);
  });
  res.json(result);
});
async function attempt(req,res) {
  const ref = attempts.doc(req.params.id);
  const data = await db.runTransaction(async tx => {
    const a = (await tx.get(ref)).data();
    if (!a || a.uid !== req.user.uid) fail(404,"Attempt not found");
    const now = Date.now();
    if (!a.completed && now >= a.deadline) finish(tx,ref,a,now);
    if (!a.completed && req.method === "PUT") {
      const {answers,revision,submit} = req.body || {};
      if (revision !== a.revision) fail(409,"Attempt changed in another tab. Reload.");
      if (typeof submit !== "boolean" || !Array.isArray(answers) || answers.length !== a.answers.length) fail(400,"Invalid answers");
      const questions = a.sections.flatMap(s => s.questions);
      if (answers.some((v,i) => typeof v !== "string" || v.length > 300 || (v && questions[i].options.length && !questions[i].options.includes(v)))) fail(400,"Invalid answers");
      a.answers = answers; a.revision++;
      tx.update(ref,{answers,revision:a.revision});
      if (submit) finish(tx,ref,a,now);
    }
    return req.method === "PUT" && !a.completed ? {revision:a.revision} : view(ref.id,a);
  });
  res.json(data);
}
router.get("/attempt/:id",attempt);
router.put("/attempt/:id",attempt);
async function completedRows(query) {
  const snap = await query.select("title","owner","uid","testId","version","deadline","completed","result").limit(HISTORY_LIMIT+1).get();
  const rows = [];
  for (const doc of snap.docs.slice(0,HISTORY_LIMIT)) {
    let a = doc.data();
    if (!a.completed && a.deadline <= Date.now()) {
      a = await db.runTransaction(async tx => {
        const latest = (await tx.get(doc.ref)).data();
        finish(tx,doc.ref,latest,Date.now()); return latest;
      });
    }
    if (a.completed) rows.push(a);
  }
  rows.sort((a,b) => b.completed-a.completed);
  // A bounded sample is not a complete historical aggregate. Let the caller
  // disclose this instead of presenting truncated statistics as final.
  rows.limited = snap.docs.length>HISTORY_LIMIT;
  return rows;
}
router.get("/mine",async (req,res) => {
  const rows = await completedRows(attempts.where("uid","==",req.user.uid));
  if (rows.limited) res.set("X-Results-Limited","true");
  res.json(rows.map(summary));
});
router.get("/statistics",async (req,res) => {
  editor(req);
  const admin = req.profile.role === "admin";
  const rows = await completedRows(admin ? attempts : attempts.where("owner","==",req.user.uid));
  const groups = new Map();
  for (const a of rows) {
    const key = a.testId + ":" + a.version;
    const g = groups.get(key) || {title:a.title,version:a.version,count:0,sum:0,students:new Set(),prompts:a.result.prompts,misses:Array(a.result.total).fill(0)};
    g.students.add(a.uid);
    g.count++; g.sum += a.result.accuracy;
    a.result.marks.forEach((m,i) => { if (m !== "correct") g.misses[i]++; });
    groups.set(key,g);
  }
  const groupsView = [...groups.values()].map(({sum,students,...g}) => {
    if (!admin && students.size < 3)
      return {title:g.title, version:g.version, count:g.count, privacyLimited:true};
    return {...g,average:Math.round(sum/g.count)};
  });
  const people = [];
  if (admin) {
    const ids = [...new Set(rows.map(a => a.uid))], names = new Map();
    for (let i=0;i<ids.length;i+=100) {
      const docs = await db.getAll(...ids.slice(i,i+100).map(id => db.collection("users").doc(id)));
      for (const d of docs) names.set(d.id,d.get("email") || d.id);
    }
    for (const a of rows) people.push({...summary(a),student:names.get(a.uid)});
  }
  res.json({groups:groupsView,people,limited:rows.limited});
});
router.use((err,req,res,next) => {
  if (res.headersSent) return next(err);
  if ([400,403,404,409].includes(err.status)) return res.status(err.status).json({error:err.message});
  console.error("[reading]",req.method,req.route?.path,err.code || "unknown");
  res.status(503).json({error:"Reading service unavailable"});
});
module.exports = router;
