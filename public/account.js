const msg=document.getElementById("message");
const show=text=>{msg.textContent=window.eaglesTranslate?.(text) || text;};
let submitting=false;
async function dashboard(){
  const {status}=await request("/me");
  location.replace(status==="admin"?"/admin.html":"/student-dashboard.html");
}
for(const id of ["register","login","emailLogin"]){
  const element=document.getElementById(id);
  element?.addEventListener("submit",async event=>{
    event.preventDefault();
    if(submitting)return;
    submitting=true;
    const fields=Object.fromEntries(new FormData(element));
    const button=element.querySelector("button");
    button.disabled=true;show("Please wait...");
    try{
      if(id==="register"){
        if(!fields.groupId)throw new Error("Please select an available study group.");
        // A session with a missing profile can finish registration after an interrupted write.
        const existing=hasAuthSession()?await request("/me"):null;
        if(existing && existing.status!=="missing"){await dashboard();return;}
        if(!existing){
          await firebaseAuth("signUp",crypto.randomUUID()+"@students.eagles.invalid",fields.password);
          element.elements.password.readOnly=true;
        }
        await request("/profile",{method:"POST",body:JSON.stringify({
          firstName:fields.firstName,lastName:fields.lastName,groupId:fields.groupId
        })});
      }else if(id==="emailLogin"){
        await firebaseAuth("signInWithPassword",fields.email,fields.password);
      }else{
        const response=await fetch("/api/student-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(fields)});
        const data=await response.json();
        if(!response.ok)throw new Error(data.error || "Unable to sign in.");
        saveSession(data,true);
      }
      await dashboard();
    }catch(error){
      show(error instanceof TypeError?"Connection error. Please check your internet connection and try again.":error.message);
    }finally{submitting=false;button.disabled=false;}
  });
}
// Returning users keep their Firebase session and go directly to their workspace.
// /api/me, not a locally saved role, determines the destination.
(async () => {
  if (!hasAuthSession()) return;
  try {
    const {status} = await request("/me");
    if (!submitting) location.replace(status === "admin" ? "/admin.html" : "/student-dashboard.html");
  } catch (error) {
    // Expired/revoked sessions are cleared by request(). Temporary 503s do not erase login.
    if (!submitting && error.code !== 401) show(error.message || "Request failed");
  }
})();


const groupSelect=document.getElementById("registrationGroup");
if(groupSelect)window.eaglesGroupSelect(groupSelect,document.getElementById("registrationGroupStatus")).then(()=>{
  const list=document.getElementById("loginGroups");
  for(const group of groupSelect.options)if(group.value)list.append(new Option(group.textContent,group.textContent));
});
