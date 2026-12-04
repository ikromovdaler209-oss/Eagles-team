"use strict";
const {auth,db}=require("./firebase");
const {FieldValue}=require("firebase-admin/firestore");

async function addAdmin() {
  const [uid,email,firstName,lastName]=process.argv.slice(2);
  if (!uid || !email || ![firstName,lastName].every(s=>s?.trim() && s.trim().length<=70))
    throw new Error('Usage: node server/add-admin.js UID EMAIL "First name" "Last name"');
  const account=await auth.getUser(uid);
  if(account.disabled || !account.emailVerified || account.email?.toLowerCase()!==email.trim().toLowerCase())
    throw new Error("Check the UID, verified email and enabled status in Firebase Authentication");
  const ref=db.collection("users").doc(uid);
  await db.runTransaction(async tx=>{
    const doc=await tx.get(ref);
    if(doc.exists && doc.get("role")!=="admin")
      throw new Error("This UID already has another role. Use a separate staff account.");
    const fields={firstName:firstName.trim(),lastName:lastName.trim(),email:account.email};
    if(doc.exists){
      if(doc.get("isActive")!==true || doc.get("approvalStatus")!=="approved")
        throw new Error("This administrator profile is inactive");
      tx.update(ref,fields);
    }else{
      tx.create(ref,{...fields,role:"admin",approvalStatus:"approved",isActive:true,createdAt:FieldValue.serverTimestamp()});
    }
  });
  console.log("Administrator profile saved for UID",uid);
}
addAdmin().catch(error=>{console.error(error.message);process.exitCode=1;});
