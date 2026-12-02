"use strict";
(() => {
  const el = id => document.getElementById(id);
  const notice = el("writingNotice"), start = el("writingStart"), intro = el("writingIntro");
  const workspace = el("writingWorkspace"), finish = el("writingFinish");
  const inputs = [el("writingAnswer1"), el("writingAnswer2")];
  const saveStatus = el("writingSaveState"), clock = el("writingClock");
  let session = null, lastChange = 0, savedChange = 0, saving = false, stopped = false;
  let debounceTimer = null, clockTimer = null;
  const tr = (en, ru, uz) => ({ru, uz})[document.documentElement.lang] || en;
  const status = value => {notice.textContent = value;};
  function denyAccess(message) {
    intro.hidden = true;
    workspace.hidden = true;
    el("writingHistory").hidden = true;
    start.disabled = true;
    status(message);
  }
  const words = value => (value.trim().match(/\S+/g) || []).length;
  const timestamp = value => new Date(value).toLocaleString(document.documentElement.lang || "en");
  function updateWords() {
    el("writingWords1").textContent = String(words(inputs[0].value));
    el("writingWords2").textContent = String(words(inputs[1].value));
  }
  function draft() {
    return {attemptId: session.id, task1Text: inputs[0].value, task2Text: inputs[1].value,
      revision: Math.max(session.revision + 1, lastChange)};
  }
  function disableInputs() {
    stopped = true;
    for (const input of inputs) input.disabled = true;
    finish.disabled = true;
    clearInterval(clockTimer);
    clearTimeout(debounceTimer);
  }
  function updateClock() {
    if (!session || stopped) return;
    const remaining = Math.max(0, session.endsAtMs - Date.now());
    const seconds = Math.ceil(remaining / 1000);
    const minutes = Math.floor(seconds / 60);
    clock.textContent = `${String(minutes).padStart(2,"0")}:${String(seconds % 60).padStart(2,"0")}`;
    clock.parentElement.classList.toggle("is-low", remaining < 5 * 60 * 1000);
    if (remaining === 0) {
      disableInputs();
      saveStatus.textContent = tr("Time is up.","Время истекло.","Vaqt tugadi.");
      status(tr("Your last saved draft is being submitted.","Последний сохранённый черновик отправляется.","Oxirgi saqlangan qoralama yuborilmoqda."));
      request("/writing/submit", {method:"POST",body:JSON.stringify({attemptId:session.id})})
        .then(() => complete())
        .catch(() => setTimeout(() => location.reload(), 2000));
    }
  }
  function showSession(data) {
    session = data;
    stopped = false; saving = false; lastChange = data.revision; savedChange = data.revision;
    intro.hidden = true; workspace.hidden = false;
    el("writingPrompt1").textContent = data.task1Prompt;
    el("writingPrompt2").textContent = data.task2Prompt;
    const image = el("writingImage1"), missing = el("writingImageMissing");
    image.hidden = !data.task1Image;
    missing.hidden = true;
    if (data.task1Image) {
      // The URL is supplied by the server's fixed Task 1 question library.
      image.src = "/" + data.task1Image;
      image.onerror = () => {image.hidden = true; missing.hidden = false;};
    }
    inputs[0].value = data.task1Text || "";
    inputs[1].value = data.task2Text || "";
    for (const input of inputs) input.disabled = false;
    finish.disabled = false;
    updateWords();
    saveStatus.textContent = tr("Draft saved on server","Черновик сохранён на сервере","Qoralama serverda saqlandi");
    status(tr("Exam in progress — the timer continues if you leave this page.",
      "Экзамен идёт — таймер продолжает отсчёт при выходе со страницы.",
      "Imtihon davom etmoqda — sahifadan chiqsangiz ham vaqt to‘xtamaydi."));
    clearInterval(clockTimer);
    clockTimer = setInterval(updateClock, 500);
    updateClock();
  }
  async function save() {
    if (!session || stopped || saving || savedChange >= lastChange) return;
    saving = true;
    const payload = draft();
    saveStatus.textContent = tr("Saving…","Сохраняем…","Saqlanmoqda…");
    try {
      const result = await request("/writing/draft", {method: "PATCH", body: JSON.stringify(payload), keepalive:true});
      savedChange = Math.max(savedChange, result.revision);
      session.revision = Math.max(session.revision, result.revision);
      saveStatus.textContent = savedChange >= lastChange
        ? tr("All changes saved","Все изменения сохранены","Barcha o‘zgarishlar saqlandi")
        : tr("Saving latest changes…","Сохраняем последние изменения…","So‘nggi o‘zgarishlar saqlanmoqda…");
    } catch (error) {
      saveStatus.textContent = tr("Not saved. Check your connection.","Не сохранено. Проверьте соединение.","Saqlanmadi. Ulanishni tekshiring.");
      if (error.code === 409) {disableInputs(); status(error.message);}
    } finally {
      saving = false;
      if (!stopped && savedChange < lastChange) {
        clearTimeout(debounceTimer); debounceTimer = setTimeout(save, 2500);
      }
    }
  }
  inputs.forEach(input => input.addEventListener("input", () => {
    if (!session || stopped) return;
    updateWords();
    lastChange = Math.max(lastChange, session.revision) + 1;
    saveStatus.textContent = tr("Unsaved changes…","Есть несохранённые изменения…","Saqlanmagan o‘zgarishlar…");
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(save, 1600);
  }));
  async function complete() {
    session = null;
    workspace.hidden = true;
    intro.hidden = false;
    start.textContent = tr("Start another exam","Начать новый экзамен","Yangi imtihonni boshlash");
    clock.textContent = "60:00";
    status(tr("Your work was submitted for administrator review.",
      "Работа отправлена администраторам на проверку.",
      "Ishingiz administratorlarga tekshirish uchun yuborildi."));
    await loadHistory();
  }
  async function begin() {
    start.disabled = true;
    status(tr("Preparing Writing tasks…","Подготавливаем задания…","Vazifalar tayyorlanmoqda…"));
    try {const data = await request("/writing/start", {method:"POST"}); showSession(data.session);}
    catch(error){status(error.message || "Unable to start Writing exam");}
    finally{start.disabled = false;}
  }
  start.addEventListener("click", begin);
  finish.addEventListener("click", async () => {
    if (!session || !confirm(tr("Submit your answers now? You cannot edit them afterward.",
      "Отправить ответы сейчас? После отправки изменить их нельзя.",
      "Javoblarni hozir yuborasizmi? Keyin ularni o‘zgartirib bo‘lmaydi."))) return;
    finish.disabled = true;
    clearTimeout(debounceTimer);
    // Include the latest textarea content in the final atomic submission.
    const payload = draft();
    try {
      await request("/writing/submit", {method:"POST",body:JSON.stringify({attemptId:session.id,draft:payload})});
      disableInputs();await complete();
    } catch(error) {
      finish.disabled = false;
      status(error.message || "Unable to submit your answers");
    }
  });
  async function loadHistory() {
    try {
      const {submissions=[]} = await request("/writing/mine");
      const root = el("writingHistoryItems");root.replaceChildren();
      for (const item of submissions) {
        const entry = document.createElement("article");
        const title = document.createElement("strong");
        title.textContent = `${timestamp(item.submittedAtMs)} · ${item.status === "reviewed" ? "Reviewed" : "Awaiting review"}`;
        const detail = document.createElement("p");
        detail.textContent = `Task 1: ${item.task1Words} words · Task 2: ${item.task2Words} words`;
        entry.append(title,detail);
        if (item.review?.feedback) {
          const feedback = document.createElement("p");feedback.textContent = item.review.feedback;entry.append(feedback);
        }
        root.append(entry);
      }
      el("writingHistory").hidden = submissions.length === 0;
    } catch (_error) {el("writingHistory").hidden = true;}
  }
  el("writingHistoryRefresh").addEventListener("click", loadHistory);
  async function init() {
    try {
      const me = await request("/me");
      if (me.status === "admin") {
        denyAccess(tr(
          "The individual Writing exam is for students. Administrators can organize Live Writing from Practice.",
          "Индивидуальный Writing предназначен для учеников. Администраторы могут запускать Live Writing из раздела Practice.",
          "Individual Writing imtihoni o‘quvchilar uchun. Administratorlar Practice bo‘limidan Live Writing tashkil qilishi mumkin."
        ));
        return;
      }
      if (me.status !== "approved" || me.profile?.role !== "student") {
        denyAccess(tr(
          "This account does not have access to the individual Writing exam.",
          "У этого аккаунта нет доступа к индивидуальному экзамену Writing.",
          "Bu akkaunt individual Writing imtihoniga kira olmaydi."
        ));
        return;
      }
      const {session: running} = await request("/writing/session");
      if (running) showSession(running);
      else {intro.hidden = false;status(tr("Ready to begin.","Можно начинать.","Boshlashga tayyor."));}
      await loadHistory();
    } catch(error) {
      if (error.code === 401) {
        location.replace("/account.html");
        return;
      }
      if (error.code === 403) {
        denyAccess(tr(
          "Your account is not permitted to take the individual Writing exam.",
          "Вашему аккаунту запрещён доступ к индивидуальному экзамену Writing.",
          "Akkauntingizga individual Writing imtihonini topshirishga ruxsat berilmagan."
        ));
        return;
      }
      status(error.message || "Unable to verify student account");
    }
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && session && savedChange < lastChange) {
      clearTimeout(debounceTimer);void save();
    }
  });
  window.addEventListener("beforeunload", event => {
    if (session && savedChange < lastChange) {event.preventDefault();event.returnValue="";}
  });
  init();
})();
