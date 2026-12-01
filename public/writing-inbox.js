"use strict";
(() => {
  const root = document.getElementById("writingInbox");
  const state = document.getElementById("writingInboxState");
  const refresh = document.getElementById("writingInboxRefresh");
  function create(tag, cls, value) {
    const element = document.createElement(tag);
    if (cls) element.className = cls;
    if (value !== undefined) element.textContent = value;
    return element;
  }
  function essay(container, heading, prompt, response, count, image) {
    const part = create("section", "writing-inbox-essay");
    part.append(create("h3", "", `${heading} · ${count} words`), create("p", "writing-prompt-text", prompt));
    if (image) {
      const img = create("img");img.src = "/" + image;
      img.alt = "Task 1 supplied chart or diagram";part.append(img);
    }
    part.append(create("p", "writing-student-text", response || "No answer submitted."));
    container.append(part);
  }
  function render(items) {
    root.replaceChildren();
    if (!items.length) {root.append(create("p", "", "No Writing submissions yet."));return;}
    for (const record of items) {
      const card = create("article", "writing-inbox-card");
      card.append(create("h2", "", record.studentName || "Unnamed student"));
      const meta = create("div", "writing-inbox-meta");
      for (const value of [record.studentEmail || "No email", record.groupName || "No group",
        new Date(record.submittedAtMs).toLocaleString(), record.submissionReason === "expired" ? "Auto-submitted" : "Submitted early",
        record.mode === "live" ? `Live Writing · PIN ${record.liveRoomPin || "—"}` : "Individual Writing",
        record.status === "reviewed" ? "Reviewed" : "Pending review"]) {
        meta.append(create("span", "", value));
      }
      card.append(meta);
      essay(card,"Task 1",record.task1Prompt,record.task1Text,record.task1Words,record.task1Image);
      essay(card,"Task 2",record.task2Prompt,record.task2Text,record.task2Words);
      const review = create("div", "writing-inbox-review");
      const label = create("label", "", "Teacher feedback");
      const textarea = create("textarea");
      textarea.maxLength = 3000;
      textarea.value = record.review?.feedback || "";
      const save = create("button", "", record.review ? "Update feedback" : "Save feedback");
      const message = create("p", "", "");
      save.addEventListener("click", async () => {
        if (!textarea.value.trim()) {message.textContent = "Enter feedback before saving.";return;}
        save.disabled = true;
        try {
          await request(`/writing/admin/submissions/${encodeURIComponent(record.id)}/review`,{
            method:"PATCH",body:JSON.stringify({feedback:textarea.value})
          });
          message.textContent = "Feedback saved.";
        } catch(error) {message.textContent = error.message || "Unable to save feedback";}
        finally{save.disabled=false;}
      });
      label.append(textarea);review.append(label,save,message);card.append(review);root.append(card);
    }
  }
  async function load() {
    state.textContent = "Loading Writing submissions…";
    refresh.disabled = true;
    try {
      const me = await request("/me");
      if (me.status !== "admin") return location.replace("/account.html");
      const {submissions=[]} = await request("/writing/admin/submissions");
      root.hidden = false;
      state.textContent = `${submissions.length} submissions shown (latest 100).`;
      render(submissions);
    } catch(error) {state.textContent = error.message || "Unable to load submissions";}
    finally{refresh.disabled = false;}
  }
  refresh.addEventListener("click",load);
  load();
})();
