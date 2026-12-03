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
      const review = create("section", "writing-inbox-review");
      review.append(create("h3", "", "IELTS Writing assessment"));
      const grading = create("div", "writing-inbox-grading");
      const selectGroups = [
        ["task1", "Task 1", [["achievement", "Task Achievement"], ["coherence", "Coherence & Cohesion"],
          ["lexical", "Lexical Resource"], ["grammar", "Grammar Range & Accuracy"]]],
        ["task2", "Task 2", [["response", "Task Response"], ["coherence", "Coherence & Cohesion"],
          ["lexical", "Lexical Resource"], ["grammar", "Grammar Range & Accuracy"]]]
      ];
      const selectors = {};
      for (const [task, taskLabel, criteria] of selectGroups) {
        const fieldset = create("fieldset", "writing-inbox-criteria");
        fieldset.append(create("legend", "", taskLabel));
        selectors[task] = {};
        for (const [key, label] of criteria) {
          const row = create("label", "writing-inbox-criterion", label);
          const select = create("select");
          select.setAttribute("aria-label", `${taskLabel}: ${label}`);
          const prompt = create("option", "", "Select band");
          prompt.value = ""; select.append(prompt);
          for (let half = 0; half <= 18; half++) {
            const option = create("option", "", (half / 2).toFixed(1));
            option.value = String(half / 2);
            select.append(option);
          }
          const previous = record.review?.assessment?.[task]?.[key];
          select.value = typeof previous === "number" ? String(previous) : "";
          selectors[task][key] = select;
          row.append(select); fieldset.append(row);
        }
        grading.append(fieldset);
      }
      review.append(grading);
      const summary = create("p", "writing-inbox-band-summary", "");
      const prior = record.review?.assessment;
      if (prior) summary.textContent = `Task 1: ${prior.task1Band.toFixed(1)} · Task 2: ${prior.task2Band.toFixed(1)} · Overall practice band: ${prior.overallBand.toFixed(1)}`;
      else if (record.review?.feedback) summary.textContent = "Previous feedback saved. Complete all criteria to assign a practice band.";
      review.append(summary);
      const label = create("label", "", "Individual feedback for the student");
      const textarea = create("textarea");
      textarea.maxLength = 3000;
      textarea.value = record.review?.feedback || "";
      const save = create("button", "", record.review ? "Update assessment" : "Save assessment");
      save.type = "button";
      const message = create("p", "", "");
      message.setAttribute("role", "status");
      save.addEventListener("click", async () => {
        if (!textarea.value.trim()) {message.textContent = "Enter feedback before saving.";return;}
        const assessment = {task1:{}, task2:{}};
        for (const [task, , criteria] of selectGroups) {
          for (const [key] of criteria) {
            const selected = selectors[task][key].value;
            if (!selected) {message.textContent = "Please grade every criterion for both tasks."; return;}
            assessment[task][key] = Number(selected);
          }
        }
        save.disabled = true;
        try {
          const response = await request(`/writing/admin/submissions/${encodeURIComponent(record.id)}/review`,{
            method:"PATCH",body:JSON.stringify({feedback:textarea.value,assessment})
          });
          const bands = response.review.assessment;
          summary.textContent = `Task 1: ${bands.task1Band.toFixed(1)} · Task 2: ${bands.task2Band.toFixed(1)} · Overall practice band: ${bands.overallBand.toFixed(1)}`;
          message.textContent = "Assessment saved.";
        } catch(error) {message.textContent = error.message || "Unable to save assessment";}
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
