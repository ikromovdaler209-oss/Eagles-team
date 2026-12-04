"use strict";
(() => {
  const el = id => document.getElementById(id);
  const t = text => window.eaglesTranslate?.(text) || text;
  const filter = el("taskFilter"), form = el("taskEditor"), fields = form.elements;
  const list = el("taskList"), notice = el("taskNotice"), more = el("moreTasks");
  let next = null, editId, version, loading = false;
  Cefr.options(filter,"All levels");
  function edit(task) {
    editId = task?.id || crypto.randomUUID();
    version = task?.version || 0;
    fields.title.value = task?.title || "";
    fields.url.value = task?.url || "";
    fields.instructions.value = task?.instructions || "";
    Cefr.options(fields.level,"Choose a CEFR level",task?.level || filter.value);
    form.hidden = false;
    fields.title.focus();
  }
  function card(task, admin) {
    const article = document.createElement("article");
    const heading = document.createElement("h3"), badge = document.createElement("strong");
    const instructions = document.createElement("p"), link = document.createElement("a");
    heading.textContent = task.title; badge.textContent = task.level;
    instructions.textContent = task.instructions;
    link.href = task.url; link.target = "_blank"; link.rel = "noopener noreferrer";
    link.textContent = t("Open listening material");
    article.append(badge,heading,instructions,link);
    if (admin) {
      const button = document.createElement("button");
      button.type = "button"; button.textContent = t("Edit");
      button.onclick = () => edit(task);
      article.append(button);
    }
    return article;
  }
  async function load(append = false) {
    if (loading) return;
    loading = true;
    filter.disabled = true; more.disabled = true;
    if (!append) {list.replaceChildren(); next = null; more.hidden = true;}
    const params = new URLSearchParams();
    if (filter.value) params.set("level",filter.value);
    if (append && next) params.set("after",next);
    try {
      const data = await request("/listening/?"+params.toString());
      el("newTask").hidden = !data.admin;
      for (const task of data.items) list.append(card(task,data.admin));
      next = data.next; more.hidden = !next;
      notice.textContent = list.children.length ? "" : t(filter.value ? "No tasks for this level." : "No Listening tasks yet.");
    } catch (error) {
      notice.textContent = t(error.message);
      more.hidden = false;
    } finally {
      filter.disabled = false; more.disabled = false; loading = false;
    }
  }
  filter.onchange = () => load();
  more.onclick = () => load(Boolean(next));
  el("newTask").onclick = () => edit();
  el("cancelTask").onclick = () => {form.hidden = true;el("newTask").focus();};
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');
    if (button.disabled || loading) return;
    button.disabled = true;
    const task = Object.fromEntries(new FormData(form));
    task.version = version;
    try {
      await request("/listening/"+editId,{method:"PUT",body:JSON.stringify(task)});
      form.hidden = true;filter.value = task.level;await load();
    } catch (error) {notice.textContent = t(error.message);}
    finally {button.disabled = false;}
  };
  void load();
})();
