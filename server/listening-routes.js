"use strict";
const router = require("express").Router();
const {FieldPath} = require("firebase-admin/firestore");
const {db} = require("./firebase");
const {authorize} = require("./live-lobby-routes");
const {isLevel} = require("./cefr");
const tasks = db.collection("listeningTasks");
const validId = value => typeof value === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
router.use((_req,res,next)=>{res.set("Cache-Control","no-store");next();});
router.use(authorize);
router.get("/", async (req,res)=>{
  const {level, after} = req.query;
  if ((level !== undefined && !isLevel(level)) || (after !== undefined && !validId(after)))
    return res.status(400).json({error:"Invalid filter"});
  let query = level ? tasks.where("level","==",level) : tasks;
  query = query.orderBy(FieldPath.documentId());
  if (after) query = query.startAfter(after);
  const rows = (await query.limit(51).get()).docs;
  const items = rows.slice(0,50).map(doc=>({id:doc.id,...doc.data()}));
  res.json({items,next:rows.length>50 ? items.at(-1).id : null,admin:req.profile.role==="admin"});
});
router.put("/:id", async (req,res)=>{
  if(req.profile.role!=="admin")return res.status(403).json({error:"Admin access required"});
  const {title,level,url,instructions="",version} = req.body || {};
  if (!validId(req.params.id) || !isLevel(level) || typeof title!=="string" || !title.trim() || title.length>150 ||
      typeof instructions!=="string" || instructions.length>2000 || typeof url!=="string" || url.length>2000 ||
      !Number.isSafeInteger(version) || version<0)
    return res.status(400).json({error:"Check the task fields"});
  let link;
  try {link=new URL(url);} catch {return res.status(400).json({error:"Use an HTTPS link"});}
  if(link.protocol!=="https:" || link.username || link.password)return res.status(400).json({error:"Use an HTTPS link"});
  const ref=tasks.doc(req.params.id);
  const saved=await db.runTransaction(async tx=>{
    const current=(await tx.get(ref)).data();
    if((current?.version || 0)!==version)return false;
    tx.set(ref,{title:title.trim(),level,url:link.href,instructions:instructions.trim(),version:version+1});
    return true;
  });
  if(!saved)return res.status(409).json({error:"Test changed. Reopen the editor."});
  res.json({version:version+1});
});
module.exports=router;
