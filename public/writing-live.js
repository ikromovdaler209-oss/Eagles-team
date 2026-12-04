"use strict";
(()=>{
  const el=id=>document.getElementById(id),message=el("liveWritingMessage"),roomPanel=el("liveWritingRoom");
  const home=el("liveWritingHome"),workspace=el("liveWritingWorkspace"),hostPanel=el("liveWritingHostPanel");
  const answers=[el("liveWritingAnswer1"),el("liveWritingAnswer2")];
  const tr=(en,ru,uz)=>({ru,uz})[document.documentElement.lang]||en;
  const copy={
    ru:{roomTopics:"Темы комнаты",myRooms:"Мои комнаты",more:"Показать ещё",retry:"Повторить",back:"← Назад к практике",title:"IELTS Writing — в прямом эфире",intro:"Подключитесь к группе по PIN-коду. На Task 1 и Task 2 даётся 60 минут; ваши ответы поступят администраторам на проверку.",time:"ОСТАЛОСЬ",joinTitle:"Присоединиться к группе",joinDesc:"Попросите у преподавателя шестизначный PIN-код.",roomPin:"PIN-код комнаты",joinButton:"Войти",hostTitle:"Организовать Live Writing",hostDesc:"Создайте общую Writing-практику для студентов с единым PIN-кодом.",createButton:"Создать комнату",startButton:"Начать экзамен (60 мин)",closeButton:"Закрыть комнату",leaveButton:"Вернуться к входу",submitButton:"Отправить ответы"},
    uz:{roomTopics:"Xona mavzulari",myRooms:"Mening xonalarim",more:"Yana ko‘rsatish",retry:"Qayta urinish",back:"← Mashg‘ulotlarga qaytish",title:"Jonli IELTS Writing",intro:"PIN-kod orqali guruhga qo‘shiling. Task 1 va Task 2 uchun jami 60 daqiqa; javoblar administratorlarga tekshirish uchun yuboriladi.",time:"QOLGAN VAQT",joinTitle:"Guruhga qo‘shilish",joinDesc:"O‘qituvchingizdan olti xonali PIN-kodni oling.",roomPin:"Xona PIN-kodi",joinButton:"Kirish",hostTitle:"Live Writing tashkil etish",hostDesc:"Talabalar uchun bitta PIN-kod bilan umumiy Writing mashg‘ulotini boshlang.",createButton:"Xona yaratish",startButton:"Imtihonni boshlash (60 daq)",closeButton:"Xonani yopish",leaveButton:"Kirish sahifasiga qaytish",submitButton:"Javoblarni yuborish"}
  };
  for(const element of document.querySelectorAll("[data-lw]")){
    const translated=copy[document.documentElement.lang]?.[element.dataset.lw];
    if(translated)element.textContent=translated;
  }

  const state={roomId:null,room:null,host:false,revision:0,lastChange:0,saved:0,saving:false,submitted:false};
  let pollTimer=null,saveTimer=null,clockTimer=null,clockOffset=0;
  const storeKey="eaglesLiveWritingRoom";
  const announce=text=>{message.textContent=text;};
  const words=text=>(text.trim().match(/\S+/g)||[]).length;
  function showWords(){el("liveWritingWords1").textContent=String(words(answers[0].value));el("liveWritingWords2").textContent=String(words(answers[1].value));}
  const payload=()=>({revision:Math.max(state.revision+1,state.lastChange),task1Text:answers[0].value,task2Text:answers[1].value});
  function setRoom(id){state.roomId=id;try{if(id)localStorage.setItem(storeKey,id);else localStorage.removeItem(storeKey);}catch(_){} }
  async function api(path,opts={}){return request("/live-writing"+path,opts);}
  function tick(){
    if(!state.room?.endsAtMs)return;
    const left=Math.max(0,state.room.endsAtMs-(Date.now()+clockOffset));
    const s=Math.ceil(left/1000);
    el("liveWritingTimer").textContent=`${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;
    el("liveWritingTimerWrap").classList.toggle("is-low",left>0 && left<300000);
    if(!left){answers.forEach(a=>a.disabled=true);el("liveWritingSubmit").disabled=true;}
  }
  function showRoom(data){
    state.room=data.room;state.host=data.room.isHost;
    if(Number.isFinite(data.serverTimeMs))clockOffset=data.serverTimeMs-Date.now();
    home.hidden=true;roomPanel.hidden=false;
    const room=data.room,writing=room.status==="active"||room.status==="finished";
    el("liveWritingRoomPin").textContent=room.pin;
    el("liveWritingRoomStatus").textContent=({lobby:"Waiting for students",active:"Writing in progress",finished:"Writing finished",closed:"Room closed",expired:"Room expired"})[room.status]||room.status;
    el("liveWritingRoomHint").textContent=room.status==="lobby"?"The organizer starts the exam when students are ready.":
      room.status==="active"?"One shared 60-minute deadline; drafts save automatically.":"Submitted work is available in the admin Writing inbox.";
    el("liveWritingCount").textContent=`${room.participantCount} participant(s)`;
    const ul=el("liveWritingRoster");ul.replaceChildren();
    for(const item of data.roster||[]){const li=document.createElement("li");li.textContent=item.alias+(item.submitted?" · Submitted":"");ul.append(li);}
    const hostSummary=el("liveWritingHostSummary");
    hostSummary.hidden=!state.host;
    el("hostRoomTopics").hidden=!state.host;
    if(state.host){
      el("hostPromptOne").textContent=room.task1Prompt;
      el("hostPromptTwo").textContent=room.task2Prompt;
      const manual=(data.roster||[]).filter(item=>item.submitted).length;
      const transferred=room.archived?room.participantCount:manual;
      const waiting=Math.max(0,room.participantCount-transferred);
      hostSummary.textContent=room.archived?`${transferred} saved for administrator review`:
        `${manual} submitted early · ${waiting} awaiting submission or deadline`;
    }
    el("liveWritingStart").hidden=!(state.host&&room.status==="lobby");
    el("liveWritingClose").hidden=!(state.host&&room.status==="lobby");
    el("liveWritingSubmit").hidden=state.host;
    if(!state.host && writing){
      workspace.hidden=false;
      el("liveWritingTask1").textContent=room.task1Prompt;
      el("liveWritingTask2").textContent=room.task2Prompt;
      const image=el("liveWritingTask1Image"),missing=el("liveWritingImageMissing");
      if(room.task1Image){image.src="/"+room.task1Image;image.hidden=false;image.onerror=()=>{image.hidden=true;missing.hidden=false;};}
      else{image.hidden=true;missing.hidden=true;}
      if(!state.lastChange && data.draft){
        answers[0].value=data.draft.task1Text||"";answers[1].value=data.draft.task2Text||"";
        state.revision=data.draft.revision||0;state.lastChange=state.revision;state.saved=state.revision;
      }
      state.submitted=!!data.draft?.submitted;
      answers.forEach(a=>a.disabled=state.submitted||room.status!=="active");
      el("liveWritingSubmit").disabled=state.submitted||room.status!=="active";
      showWords();
      if(state.submitted || room.status==="finished" || state.lastChange===state.saved)
        el("liveWritingSaveStatus").textContent=state.submitted?"Submitted for review":room.status==="finished"?"Time is up":"Saved on server";
    }else workspace.hidden=true;
    if(state.host){announce(room.status==="active"?"Exam running. Students are writing their essays.":"Only anonymized participant statuses appear here.");}
    else announce(room.status==="finished"?(room.archived?"Your last saved work has been sent for administrator review.":"Time is up. Your saved work is pending automatic transfer."):"You are connected to the Writing classroom.");
    clearInterval(clockTimer);clockTimer=setInterval(tick,500);tick();
  }
  async function refresh(){
    if(!state.roomId)return;
    const roomId=state.roomId;
    try{const data=await api(`/${encodeURIComponent(roomId)}`);if(state.roomId===roomId)showRoom(data);}
    catch(error){if(state.roomId!==roomId)return;announce(error.message||"Unable to load the classroom");if(error.code===403||error.code===404){setRoom(null);roomPanel.hidden=true;workspace.hidden=true;home.hidden=false;clearInterval(pollTimer);void loadRooms();}}
  }
  async function save(){
    if(!state.roomId||state.host||state.submitted||state.room?.status!=="active"||state.saving||state.saved>=state.lastChange)return;
    state.saving=true;
    const draft=payload();el("liveWritingSaveStatus").textContent="Saving…";
    try{
      const result=await api(`/${encodeURIComponent(state.roomId)}/draft`,{method:"PATCH",body:JSON.stringify(draft)});
      state.revision=Math.max(state.revision,result.revision);state.saved=Math.max(state.saved,result.revision);
      el("liveWritingSaveStatus").textContent=state.saved>=state.lastChange?"Saved on server":"Saving latest changes…";
    }catch(error){el("liveWritingSaveStatus").textContent="Could not save. Check your connection.";
      if(error.code===409){answers.forEach(a=>a.disabled=true);el("liveWritingSubmit").disabled=true;}}
    finally{state.saving=false;if(state.saved<state.lastChange && state.room?.status==="active"&&!state.submitted){clearTimeout(saveTimer);saveTimer=setTimeout(save,2500);}}
  }
  for(const answer of answers)answer.addEventListener("input",()=>{
    if(!state.roomId||state.submitted)return;showWords();state.lastChange=Math.max(state.lastChange,state.revision)+1;
    el("liveWritingSaveStatus").textContent="Unsaved changes…";clearTimeout(saveTimer);saveTimer=setTimeout(save,1400);
  });
  const randomTopic=tr("Random topic","Случайная тема","Tasodifiy mavzu");
  async function loadTopics(){
    const create=el("liveWritingCreate"),retry=el("retryTopics");
    create.disabled=true;retry.hidden=true;el("liveWritingTopics").hidden=false;
    try{
      const topics=await api("/topics");
      for(const [id,values] of [["topicOne",topics.task1],["topicTwo",topics.task2]]){
        const select=el(id);
        select.replaceChildren(new Option(randomTopic,""));
        for(const text of values)select.add(new Option(text,text));
        select.onchange=()=>{el(id+"Text").textContent=select.value;};
      }
      create.disabled=false;
    }catch(error){announce(error.message);retry.hidden=false;}
  }
  el("retryTopics").onclick=loadTopics;
  let nextRooms=null, listRequest=0, listed=[];
  const roomLabels={
    lobby:tr("Waiting","Ожидает старта","Kutilmoqda"),active:tr("In progress","Идёт экзамен","Davom etmoqda"),
    finished:tr("Finished","Завершена","Tugagan"),expired:tr("Expired","Истекла","Muddati tugagan"),
    closed:tr("Closed","Закрыта","Yopilgan")
  };
  async function loadRooms(append=false){
    if(el("hostRooms").hidden)return;
    const generation=++listRequest,more=el("hostRoomMore"),notice=el("hostRoomNotice");
    more.disabled=true;
    try{
      const data=await api("/rooms"+(append && nextRooms?"?after="+encodeURIComponent(nextRooms):""));
      if(generation!==listRequest)return;
      listed=(append?listed:[]).concat(data.items).sort((a,b)=>b.createdAtMs-a.createdAtMs);
      const list=el("hostRoomList");list.replaceChildren();
      for(const room of listed){
        const li=document.createElement("li"),open=document.createElement("button");
        open.type="button";open.className="writing-secondary";
        open.textContent="PIN "+room.pin+" · "+roomLabels[room.status]+" · "+new Date(room.createdAtMs).toLocaleString(document.documentElement.lang);
        open.onclick=async()=>{setRoom(room.id);await refresh();if(state.roomId===room.id)startPolling();};
        li.append(open);list.append(li);
      }
      nextRooms=data.next;more.hidden=!nextRooms;
      notice.textContent=listed.length?"":tr("No classrooms yet.","У вас пока нет комнат.","Hozircha xonalar yo‘q.");
    }catch(error){if(generation===listRequest){notice.textContent=error.message;more.hidden=false;}}
    finally{if(generation===listRequest)more.disabled=false;}
  }
  el("hostRoomMore").onclick=()=>loadRooms(Boolean(nextRooms));
  el("liveWritingCreate").addEventListener("click",async()=>{
    const button=el("liveWritingCreate");button.disabled=true;
    const settings={};
    if(el("topicOne").value)settings.task1=el("topicOne").value;
    if(el("topicTwo").value)settings.task2=el("topicTwo").value;
    try{const data=await api("/rooms",{method:"POST",body:JSON.stringify(settings)});setRoom(data.roomId);await refresh();startPolling();}
    catch(error){announce(error.message||"Unable to create room");}finally{button.disabled=false;}
  });
  el("liveWritingJoinForm").addEventListener("submit",async event=>{
    event.preventDefault();const button=event.currentTarget.querySelector("button");button.disabled=true;
    try{const data=await api("/join",{method:"POST",body:JSON.stringify({pin:el("liveWritingPin").value.trim()})});
      state.lastChange=0;setRoom(data.roomId);await refresh();startPolling();}
    catch(error){announce(error.message||"Unable to join room");}finally{button.disabled=false;}
  });
  el("liveWritingStart").addEventListener("click",async()=>{
    const button=el("liveWritingStart");button.disabled=true;
    try{await api(`/${encodeURIComponent(state.roomId)}/start`,{method:"POST",body:"{}"});await refresh();}
    catch(error){announce(error.message||"Unable to start");}finally{button.disabled=false;}
  });
  el("liveWritingClose").addEventListener("click",async()=>{
    if(!confirm("Close this waiting room?"))return;
    try{await api(`/${encodeURIComponent(state.roomId)}/close`,{method:"POST",body:"{}"});await refresh();}
    catch(error){announce(error.message||"Unable to close room");}
  });
  el("liveWritingSubmit").addEventListener("click",async()=>{
    if(!confirm("Submit both answers now? You cannot edit them afterward."))return;
    const button=el("liveWritingSubmit");button.disabled=true;clearTimeout(saveTimer);
    try{await api(`/${encodeURIComponent(state.roomId)}/submit`,{method:"POST",body:JSON.stringify(payload())});
      state.submitted=true;answers.forEach(a=>a.disabled=true);await refresh();}
    catch(error){announce(error.message||"Could not submit");button.disabled=false;}
  });
  el("liveWritingLeave").addEventListener("click",()=>{
    if(state.room?.status==="active" && !state.submitted&&!state.host && !confirm("The exam timer will continue. Leave this screen?"))return;
    if(!state.submitted && state.room?.status==="active" && Date.now()+clockOffset<state.room.endsAtMs && state.lastChange>state.saved){
      announce(tr("Please wait for your draft to save before leaving.","Перед выходом дождитесь сохранения черновика.","Chiqishdan oldin qoralama saqlanishini kuting."));
      void save();return;
    }
    clearInterval(pollTimer);clearTimeout(saveTimer);clearInterval(clockTimer);setRoom(null);state.room=null;state.lastChange=0;
    roomPanel.hidden=true;workspace.hidden=true;home.hidden=false;void loadRooms();announce("Enter a PIN or create a classroom.");
  });
  function startPolling(){clearInterval(pollTimer);pollTimer=setInterval(refresh,4500);}
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")void refresh();else if(state.lastChange>state.saved)void save();});
  window.addEventListener("beforeunload",event=>{if(state.lastChange>state.saved && !state.submitted){event.preventDefault();event.returnValue="";}});
  (async()=>{
    try{const me=await request("/me");if(!["approved","admin"].includes(me.status)){location.replace("/account.html");return;}
      hostPanel.hidden=!(me.status==="admin"||me.profile?.canCreateTests===true);
      el("hostRooms").hidden=hostPanel.hidden;
      el("liveWritingJoinPanel").hidden=me.status==="admin";
      if(me.status==="admin")void loadTopics();
      void loadRooms();
      home.hidden=false;announce(tr("Choose how to enter the live classroom.","Выберите способ входа в комнату.","Xonaga kirish usulini tanlang."));
      try{const stored=localStorage.getItem(storeKey);if(stored&&/^[0-9a-f-]{36}$/i.test(stored)){setRoom(stored);await refresh();if(state.roomId)startPolling();}}
      catch(_){}
    }catch(error){announce(error.message||"Unable to verify your account");if(error.code===401||error.code===403)location.replace("/account.html");}
  })();
})();
