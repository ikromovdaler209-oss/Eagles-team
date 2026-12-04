"use strict";
const express = require("express");
const crypto = require("node:crypto");
const rateLimit = require("express-rate-limit");
const {auth,db} = require("./firebase");
const prompts = require("./writing-prompts.json");
const {DURATION_MS} = require("./writing-core");
const {ROOM_LIFETIME_MS,MAX_PARTICIPANTS,validId,validPin,approved,canHost,canJoin,pin,alias,validDraft,publicRoom,submission} = require("./live-writing-core");
const router = express.Router();
router.use((_req,res,next)=>{res.set("Cache-Control","no-store");next();});
const rooms=db.collection("liveWritingRooms");
const pins=db.collection("liveWritingPins");
const submissions=db.collection("writingSubmissions");
const NEVER=Number.MAX_SAFE_INTEGER;

async function authorize(req,res,next){
  const token=/^Bearer (\S+)$/.exec(req.get("authorization")||"")?.[1];
  if(!token)return res.status(401).json({error:"Authentication required"});
  try {req.user=await auth.verifyIdToken(token,true);}
  catch(error){
    const invalid=/^auth\//.test(error.code||"");
    return res.status(invalid?401:503).json({error:invalid?"Invalid session":"Authentication service unavailable"});
  }
  try{
    req.profile=(await db.collection("users").doc(req.user.uid).get()).data();
    if(!approved(req.profile))return res.status(403).json({error:"Approved account required"});
    next();
  }catch(error){next(error);}
}
router.use(authorize,rateLimit({windowMs:15*60*1000,limit:1200,
  standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.user.uid}));
const fail=(res,code,message)=>res.status(code).json({error:message});
const roomId=(req,res,next)=>validId(req.params.id)?next():fail(res,400,"Invalid room ID");
const roomRef=id=>rooms.doc(id);
const participantRef=(ref,uid)=>ref.collection("participants").doc(uid);
const validKeys=(body,keys)=>body&&typeof body==="object"&&!Array.isArray(body)&&Object.keys(body).every(key=>keys.includes(key));

// Each participant is archived in their own transaction. A restart between two
// participants cannot produce duplicate essays; later polls retry the remainder.
async function archiveParticipant(roomRef_,uid,reason="expired"){
  const ref=participantRef(roomRef_,uid);
  return db.runTransaction(async tx=>{
    const [roomSnap,memberSnap]=await Promise.all([tx.get(roomRef_),tx.get(ref)]);
    if(!roomSnap.exists||!memberSnap.exists)return false;
    const room=roomSnap.data(),member=memberSnap.data();
    if(room.status!=="finished"&&room.status!=="active")return false;
    if(member.submitted)return true;
    if(room.status==="active" && Date.now()<room.endsAtMs && reason!=="manual")return false;
    const dest=submissions.doc(member.attemptId);
    const exists=await tx.get(dest);
    if(!exists.exists)tx.create(dest,submission(room,member,Date.now(),reason));
    tx.update(ref,{submitted:true,submittedAtMs:Date.now()});
    return true;
  });
}
async function settleRoom(id){
  const ref=roomRef(id);
  const state=await db.runTransaction(async tx=>{
    const snap=await tx.get(ref);
    if(!snap.exists)return null;
    const room=snap.data();
    if(room.status==="active" && Date.now()>=room.endsAtMs){
      tx.update(ref,{status:"finished",settlementDueAtMs:Date.now()});
      return {...room,status:"finished"};
    }
    return room;
  });
  if(!state || state.status!=="finished" || state.archivedAtMs)return state;
  const docs=await ref.collection("participants").limit(MAX_PARTICIPANTS+1).get();
  if(docs.docs.length>MAX_PARTICIPANTS)throw new Error("Room capacity exceeded");
  let allSaved=true;
  for(let i=0;i<docs.docs.length;i+=8){
    const batch=await Promise.allSettled(docs.docs.slice(i,i+8).map(member=>archiveParticipant(ref,member.id,"expired")));
    for(const outcome of batch){
      if(outcome.status==="rejected" || outcome.value!==true){
        allSaved=false;console.error("[live-writing] archive retry",outcome.reason?.code||outcome.reason?.message||"not archived");
      }
    }
  }
  if(allSaved)await ref.update({archivedAtMs:Date.now(),settlementDueAtMs:NEVER});
  return (await ref.get()).data();
}
let sweepActive=false;
async function sweepExpired(){
  if(sweepActive)return;
  sweepActive=true;
  try{
    const due=await rooms.where("settlementDueAtMs","<=",Date.now()).limit(8).get();
    for(const room of due.docs){try{await settleRoom(room.id);}catch(error){console.error("[live-writing] settle",error.code||error.message);}}
  }finally{sweepActive=false;}
}

router.get("/topics", (req,res)=>{
  if(req.profile.role!=="admin")return fail(res,403,"Admin access required");
  res.json({task1:prompts.task1.map(item=>item.text),task2:prompts.task2});
});

// Query by owner so existing rooms also appear on a new browser or device.
router.get("/rooms",async(req,res,next)=>{
  if(!canHost(req.profile))return fail(res,403,"Host access required");
  const after=req.query?.after;
  if(after!==undefined && !validId(after))return fail(res,400,"Invalid room cursor");
  try{
    let query=rooms.where("hostUid","==",req.user.uid).orderBy("__name__");
    if(after)query=query.startAfter(after);
    const snapshot=await query.limit(31).get();
    const items=snapshot.docs.slice(0,30).map(doc=>{
      const room=doc.data();
      return {id:doc.id,pin:room.pin,status:publicRoom(room,true).status,
        createdAtMs:room.createdAtMs,participantCount:room.participantCount};
    });
    res.json({items,next:snapshot.docs.length>30?items.at(-1).id:null});
  }catch(error){next(error);}
});

router.post("/rooms",rateLimit({windowMs:15*60*1000,limit:10,
  standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.user.uid}),async(req,res,next)=>{
  if(!canHost(req.profile))return fail(res,403,"Test creation permission required");
  const settings=req.body ?? {};
  if(!validKeys(settings,["task1","task2"]))return fail(res,400,"Unexpected room settings");
  if(Object.keys(settings).length && req.profile.role!=="admin")return fail(res,403,"Admin access required");
  const selectedOne=prompts.task1.find(item=>item.text===settings.task1);
  if(("task1" in settings && !selectedOne) || ("task2" in settings && !prompts.task2.includes(settings.task2)))
    return fail(res,400,"Choose a topic from the list");
  const one=selectedOne || prompts.task1[crypto.randomInt(prompts.task1.length)];
  const two=settings.task2 ?? prompts.task2[crypto.randomInt(prompts.task2.length)];
  try{
    for(let i=0;i<12;i++){
      const id=crypto.randomUUID(),code=pin(),now=Date.now();
      const ref=roomRef(id),pinRef=pins.doc(code);
      const result=await db.runTransaction(async tx=>{
        const old=await tx.get(pinRef);
        if(old.exists && old.data().expiresAtMs>now)return false;
        const room={id,pin:code,status:"lobby",hostUid:req.user.uid,createdAtMs:now,expiresAtMs:now+ROOM_LIFETIME_MS,
          participantCount:0,task1Prompt:one.text,task1Image:one.image,task2Prompt:two,archivedAtMs:null};
        tx.create(ref,room);
        tx.set(pinRef,{roomId:id,expiresAtMs:now+ROOM_LIFETIME_MS});
        return true;
      });
      if(result)return res.status(201).json({roomId:id,pin:code});
    }
    fail(res,503,"Unable to create a PIN");
  }catch(error){next(error);}
});
router.post("/join",rateLimit({windowMs:15*60*1000,limit:30,
  standardHeaders:"draft-7",legacyHeaders:false,keyGenerator:req=>req.user.uid}),async(req,res,next)=>{
  if(!canJoin(req.profile))return fail(res,403,"Student access required");
  if(!validKeys(req.body,["pin"])||!validPin(req.body.pin))return fail(res,400,"Enter a six-digit PIN");
  try{
    const pinRef=pins.doc(req.body.pin),pinDoc=await pinRef.get();
    if(!pinDoc.exists)return fail(res,404,"Room not found");
    const ref=roomRef(pinDoc.data().roomId),memberRef=participantRef(ref,req.user.uid);
    const result=await db.runTransaction(async tx=>{
      const [pinSnap,roomSnap,member]=await Promise.all([tx.get(pinRef),tx.get(ref),tx.get(memberRef)]);
      if(!roomSnap.exists||!pinSnap.exists||pinSnap.data().roomId!==ref.id)return {code:404,message:"Room not found"};
      const room=roomSnap.data();
      if(room.hostUid===req.user.uid)return {code:403,message:"Host cannot join their own room"};
      if(member.exists)return {id:ref.id};
      if(room.status!=="lobby"||room.expiresAtMs<=Date.now())return {code:409,message:"Room is not accepting students"};
      if(room.participantCount>=MAX_PARTICIPANTS)return {code:409,message:"Room is full"};
      tx.create(memberRef,{uid:req.user.uid,attemptId:crypto.randomUUID(),alias:alias(),
        studentName:[req.profile.firstName,req.profile.lastName].filter(Boolean).join(" ").trim(),
        studentEmail:req.profile.email||"",groupName:req.profile.groupName||"",
        task1Text:"",task2Text:"",revision:0,submitted:false,joinedAtMs:Date.now()});
      tx.update(ref,{participantCount:room.participantCount+1});
      return {id:ref.id};
    });
    if(result.code)return fail(res,result.code,result.message);
    res.json({roomId:result.id});
  }catch(error){next(error);}
});
router.get("/:id",roomId,async(req,res,next)=>{
  try{
    const ref=roomRef(req.params.id),snap=await ref.get();
    if(!snap.exists)return fail(res,404,"Room not found");
    let room=snap.data();
    const isHost=(room.hostUid===req.user.uid && canHost(req.profile)) || req.profile.role==="admin";
    const member=isHost?null:await participantRef(ref,req.user.uid).get();
    if(!isHost && (!canJoin(req.profile)||!member.exists))return fail(res,403,"Not part of this room");
    if(room.status==="active" && room.endsAtMs<=Date.now() || room.status==="finished"&&!room.archivedAtMs){
      try{room=await settleRoom(ref.id)||room;}
      catch(error){console.warn("[live-writing] pending archive",error.code||error.message);}
    }
    const result={room:publicRoom(room,isHost),serverTimeMs:Date.now()};
    if(!isHost){const m=(await participantRef(ref,req.user.uid).get()).data();
      result.draft={task1Text:m.task1Text,task2Text:m.task2Text,revision:m.revision,submitted:!!m.submitted,alias:m.alias};
    }else{
      const roster=await ref.collection("participants").limit(MAX_PARTICIPANTS).get();
      result.roster=roster.docs.map(doc=>({alias:doc.data().alias,submitted:!!doc.data().submitted}));
    }
    res.json(result);
  }catch(error){next(error);}
});
router.post("/:id/start",roomId,async(req,res,next)=>{
  if(!canHost(req.profile))return fail(res,403,"Host access required");
  try{
    const ref=roomRef(req.params.id),out=await db.runTransaction(async tx=>{
      const snap=await tx.get(ref);if(!snap.exists)return {code:404,message:"Room not found"};
      const room=snap.data();if(room.hostUid!==req.user.uid && req.profile.role!=="admin")return {code:403,message:"Not the room host"};
      if(room.status!=="lobby"||room.expiresAtMs<=Date.now())return {code:409,message:"Room is not waiting"};
      if(!room.participantCount)return {code:409,message:"At least one student must join"};
      const now=Date.now();tx.update(ref,{status:"active",startedAtMs:now,endsAtMs:now+DURATION_MS,settlementDueAtMs:now+DURATION_MS});
      return {ok:true};
    });
    if(out.code)return fail(res,out.code,out.message);res.json(out);
  }catch(error){next(error);}
});
router.patch("/:id/draft",roomId,async(req,res,next)=>{
  if(!canJoin(req.profile))return fail(res,403,"Student access required");
  if(!validKeys(req.body,["revision","task1Text","task2Text"])||!validDraft(req.body))return fail(res,400,"Invalid Writing draft");
  try{
    const ref=roomRef(req.params.id),member=participantRef(ref,req.user.uid);
    const result=await db.runTransaction(async tx=>{
      const [roomSnap,memberSnap]=await Promise.all([tx.get(ref),tx.get(member)]);
      if(!roomSnap.exists||!memberSnap.exists)return {code:404,message:"Room or participant not found"};
      const room=roomSnap.data(),me=memberSnap.data();
      if(room.status!=="active"||Date.now()>=room.endsAtMs)return {code:409,message:"Writing time has expired"};
      if(me.submitted)return {code:409,message:"Already submitted"};
      if(req.body.revision>me.revision)tx.update(member,{revision:req.body.revision,task1Text:req.body.task1Text,task2Text:req.body.task2Text});
      return {revision:Math.max(req.body.revision,me.revision)};
    });
    if(result.code)return fail(res,result.code,result.message);res.json(result);
  }catch(error){next(error);}
});
router.post("/:id/submit",roomId,async(req,res,next)=>{
  if(!canJoin(req.profile))return fail(res,403,"Student access required");
  if(!validKeys(req.body,["revision","task1Text","task2Text"])||!validDraft(req.body))return fail(res,400,"Invalid final answer");
  try{
    const ref=roomRef(req.params.id),member=participantRef(ref,req.user.uid);
    const result=await db.runTransaction(async tx=>{
      const [roomSnap,memberSnap]=await Promise.all([tx.get(ref),tx.get(member)]);
      if(!roomSnap.exists||!memberSnap.exists)return {code:404,message:"Not part of this room"};
      const room=roomSnap.data(),me=memberSnap.data();
      if(me.submitted)return {ok:true,alreadySubmitted:true};
      if(room.status!=="active"||Date.now()>=room.endsAtMs)return {code:409,message:"Writing time has expired"};
      const latest=req.body.revision>me.revision?{...me,revision:req.body.revision,task1Text:req.body.task1Text,task2Text:req.body.task2Text}:me;
      const destination=submissions.doc(me.attemptId);
      const present=await tx.get(destination);
      if(!present.exists)tx.create(destination,submission(room,latest,Date.now(),"manual"));
      tx.update(member,{revision:latest.revision,task1Text:latest.task1Text,task2Text:latest.task2Text,submitted:true,submittedAtMs:Date.now()});
      return {ok:true};
    });
    if(result.code)return fail(res,result.code,result.message);res.json(result);
  }catch(error){next(error);}
});
router.post("/:id/close",roomId,async(req,res,next)=>{
  if(!canHost(req.profile))return fail(res,403,"Host access required");
  try{
    const ref=roomRef(req.params.id);
    const result=await db.runTransaction(async tx=>{
      const snap=await tx.get(ref);if(!snap.exists)return {code:404,message:"Room not found"};
      const room=snap.data();if(room.hostUid!==req.user.uid && req.profile.role!=="admin")return {code:403,message:"Not the room host"};
      if(room.status!=="lobby")return {code:409,message:"Started rooms end at the deadline"};
      tx.update(ref,{status:"closed",settlementDueAtMs:NEVER});return {ok:true};
    });
    if(result.code)return fail(res,result.code,result.message);res.json(result);
  }catch(error){next(error);}
});
const timer=setInterval(()=>sweepExpired().catch(error=>console.error("[live-writing] scan",error.code||error.message)),60*1000);
timer.unref?.();
module.exports=router;
module.exports._test={settleRoom,sweepExpired,archiveParticipant};
