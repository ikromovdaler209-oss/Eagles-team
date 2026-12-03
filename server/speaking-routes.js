"use strict";
const express = require("express");
const rateLimit = require("express-rate-limit");
const {FieldValue} = require("firebase-admin/firestore");
const {db} = require("./firebase");
const {authorize} = require("./live-lobby-routes");
const {ID_RE, MAX_AUDIO_BYTES, privateDownloadUrl, publicSubmission} = require("./speaking-core");
const router = express.Router();
const submissions = db.collection("speakingSubmissions");
router.use((req,res,next) => {res.set("Cache-Control","no-store");next();});
router.use(authorize,rateLimit({windowMs:15*60*1000,limit:130,keyGenerator:req=>req.user.uid}));
function isAdmin(req) { return req.profile?.role === "admin"; }
function isStudent(req) { return req.profile?.role === "student"; }
function fail(res, status, error) {return res.status(status).json({error});}
router.param("id", (req,res,next,id) => ID_RE.test(id) ? next() : fail(res,400,"Invalid recording ID"));
router.get("/config",(req,res)=>res.json({recordingAvailable:false,maxSeconds:180,maxBytes:MAX_AUDIO_BYTES}));
// Existing projects keep their bounded legacy view while the optional indexes build.
async function orderedPage(query, legacyQuery) {
  try { return await query.limit(100).get(); }
  catch(err) {
    if (err.code!==9 && err.code!=="failed-precondition") throw err;
    return legacyQuery.limit(100).get();
  }
}
router.get("/mine",async(req,res,next)=>{
  if(!isStudent(req)) return fail(res,403,"Student account required");
  try {
    const owned = submissions.where("uid","==",req.user.uid);
    const docs = await orderedPage(owned.where("status","in",["pending_review","reviewed"]).orderBy("createdAt","desc"),owned);
    const rows = docs.docs.map(d=>publicSubmission(d.id,d.data())).filter(d=>d.status!=="uploading");
    rows.sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
    res.json({submissions:rows});
  } catch(err){next(err);}
});
function recordingRetired(_req, res) {
  return fail(res, 410, "Speaking recordings are no longer collected");
}
router.post("/submissions", recordingRetired);
router.put("/submissions/:id/audio", recordingRetired);
router.get("/review-queue",async(req,res,next)=>{
  if(!isAdmin(req)) return fail(res,403,"Admin access required");
  try {
    const pending=submissions.where("status","==","pending_review");
    const docs=await orderedPage(pending.orderBy("createdAt","asc"),pending);
    const rows=docs.docs.map(d=>publicSubmission(d.id,d.data(),"admin"));
    rows.sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt)));
    res.json({submissions:rows});
  }catch(err){next(err);}
});
router.get("/submissions/:id/audio",async(req,res,next)=>{
  try {
    const snap=await submissions.doc(req.params.id).get();
    if(!snap.exists) return fail(res,404,"Submission not found");
    const entry=snap.data();
    if(!isAdmin(req) && entry.uid!==req.user.uid) return fail(res,403,"Access denied");
    if(entry.audioDeletedAt) return fail(res,410,"Audio is no longer available");
    if(!entry.asset || !["pending_review","reviewed"].includes(entry.status)) return fail(res,409,"Audio is not ready");
    res.json({url:privateDownloadUrl(entry.asset),expiresIn:300});
  } catch(err){next(err);}
});
router.patch("/submissions/:id/review",async(req,res,next)=>{
  if(!isAdmin(req)) return fail(res,403,"Admin access required");
  const input=req.body||{};
  if(Object.keys(input).some(k=>!["feedback","criteria"].includes(k)) || typeof input.feedback!=="string" || input.feedback.trim().length>2000) return fail(res,400,"Invalid review");
  const c=input.criteria;
  if(!c||typeof c!=="object"||Array.isArray(c)||Object.keys(c).sort().join()!==["fluency","grammar","lexical","pronunciation"].sort().join()) return fail(res,400,"Invalid Speaking criteria");
  const validBand=n=>typeof n==="number"&&n>=0&&n<=9&&Number.isInteger(n*2);
  if(!Object.values(c).every(validBand)) return fail(res,400,"Criteria must be between 0 and 9 in 0.5 increments");
  const overall=Math.round(Object.values(c).reduce((a,b)=>a+b,0)/4*2)/2;
  try {
    const ref=submissions.doc(req.params.id);
    const result=await db.runTransaction(async tx=>{
      const snap=await tx.get(ref);
      if(!snap.exists)return 404;
      if(snap.get("status")==="reviewed")return 409;
      if(snap.get("status")!=="pending_review")return 409;
      tx.update(ref,{status:"reviewed",review:{feedback:input.feedback.trim(),criteria:c,overall,reviewerUid:req.user.uid},reviewedAt:FieldValue.serverTimestamp()});
      return 200;
    });
    if(result!==200)return fail(res,result,result===404?"Submission not found":"Already reviewed or not ready");
    res.json({ok:true,overall});
  } catch(err){next(err);}
});
module.exports=router;
