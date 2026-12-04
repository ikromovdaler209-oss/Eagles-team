"use strict";
const msg = document.getElementById("message");
const tbody = document.getElementById("students");
const studentSearch = document.getElementById("studentSearch");
const studentStatusFilter = document.getElementById("studentStatusFilter");
const studentGroupFilter = document.getElementById("studentGroupFilter");
let loadedStudents = [];
let studentRosterLimited = false;
let availableGroups = [];

async function api(path, method = "GET", body) {
  return request(path, { method, ...(body ? { body: JSON.stringify(body) } : {}) });
}

function select(values, value) {
  const element = document.createElement("select");
  for (const item of values) {
    const option = document.createElement("option");
    option.value = item;
    option.textContent = item;
    element.append(option);
  }
  element.value = value;
  return element;
}

function checkbox(value, label) {
  const element = document.createElement("input");
  element.type = "checkbox";
  element.checked = !!value;
  element.setAttribute("aria-label", label);
  return element;
}

function cell(row, label, content) {
  const td = row.insertCell();
  td.dataset.label = label;
  if (typeof content === "string") td.textContent = content;
  else td.append(content);
  return td;
}

function updateMetrics(students) {
  const count = predicate => students.filter(predicate).length;
  document.getElementById("adminTotalStudents").textContent = String(students.length);
  document.getElementById("adminPendingStudents").textContent = String(count(p => p.approvalStatus === "pending"));
  document.getElementById("adminApprovedStudents").textContent = String(count(p => p.approvalStatus === "approved"));
  document.getElementById("adminInactiveStudents").textContent = String(count(p => p.isActive === false));
}

function assignedGroup(student) {
  return availableGroups.find(group => group.id === student.groupId || group.name === student.groupName);
}

function groupLabel(student) {
  return assignedGroup(student)?.name || student.groupName || "";
}

function refreshGroupFilter() {
  const selected = studentGroupFilter.value;
  const names = new Set(availableGroups.map(group => group.name));
  for (const student of loadedStudents) names.add(groupLabel(student));
  const unassigned = names.delete("");
  const options = [new Option("All groups", "")];
  for (const name of [...names].sort((a,b) => a.localeCompare(b, undefined, {numeric:true}))) {
    options.push(new Option(name, "group:" + name));
  }
  if (unassigned) options.push(new Option("No group assigned", "unassigned"));
  studentGroupFilter.replaceChildren(...options);
  studentGroupFilter.value = options.some(option => option.value === selected) ? selected : "";
}

function renderStudents() {
  const phrase = studentSearch.value.trim().toLocaleLowerCase();
  const filter = studentStatusFilter.value;
  const filtered = loadedStudents.filter(p => {
    const matchesSearch = [p.firstName, p.lastName, p.email, p.groupName]
      .some(value => String(value || "").toLocaleLowerCase().includes(phrase));
    const matchesStatus = filter === "all" || (filter === "inactive" ? p.isActive === false : p.approvalStatus === filter);
    const name = groupLabel(p);
    const selected = studentGroupFilter.value;
    return matchesSearch && matchesStatus && (!selected || selected === (name ? "group:" + name : "unassigned"));
  });
  tbody.replaceChildren();

  for (const p of filtered) {
    const fullName = [p.firstName, p.lastName].filter(Boolean).join(" ").trim() || "Unnamed student";
    const row = tbody.insertRow();
    const name = document.createElement("strong");
    name.className = "admin-student-name";
    name.textContent = fullName;
    cell(row, "Student", name);

    const group = document.createElement("select");
    group.setAttribute("aria-label", `Study group for ${fullName}`);
    const currentGroup = assignedGroup(p);
    if (!currentGroup && p.groupName) {
      group.add(new Option(`${p.groupName} (existing assignment)`, ""));
    } else {
      group.add(new Option("Select a group", ""));
    }
    for (const entry of availableGroups) group.add(new Option(entry.name, entry.id));
    group.value = currentGroup?.id || "";
    const initialGroupId = group.value;
    cell(row, "Group", group);
    cell(row, "Email", p.email || "—");

    const status = select(["pending", "approved", "rejected"], p.approvalStatus);
    status.className = "admin-status-select";
    status.dataset.status = status.value;
    status.setAttribute("aria-label", `Account status for ${fullName}`);
    status.addEventListener("change", () => { status.dataset.status = status.value; });
    cell(row, "Status", status);

    const active = checkbox(p.isActive, `Active account for ${fullName}`);
    const tests = checkbox(p.canCreateTests, `Can create tests for ${fullName}`);
    cell(row, "Active", active);
    cell(row, "Tests", tests);

    const save = document.createElement("button");
    save.type = "button";
    save.className = "admin-save-button";
    save.textContent = "Save";
    save.addEventListener("click", async () => {
      save.disabled = true;
      try {
        const changes = {
          approvalStatus: status.value,
          isActive: active.checked,
          canCreateTests: tests.checked
        };
        // Preserve legacy assignments unless the administrator selects a valid group.
        if (group.value !== initialGroupId) {
          if (!group.value) throw new Error("Choose an existing group");
          changes.groupId = group.value;
        }
        await api(`/admin/students/${encodeURIComponent(p.uid)}`, "PATCH", changes);
        await load();
        msg.textContent = "Student profile saved.";
      } catch (error) {
        msg.textContent = error.message || "Unable to save student.";
        save.disabled = false;
      }
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Remove";
    remove.className = "admin-remove-student";
    remove.setAttribute("aria-label", `Remove ${fullName} from the student list`);
    remove.addEventListener("click", async () => {
      if (!confirm(`Remove ${fullName} (${p.email || p.groupName}) from the list and deactivate access? Their results will be kept.`)) return;
      remove.disabled = save.disabled = true;
      try {
        await api(`/admin/students/${encodeURIComponent(p.uid)}`, "DELETE");
        loadedStudents = loadedStudents.filter(student => student.uid !== p.uid);
        refreshGroupFilter();
        updateMetrics(loadedStudents);
        renderStudents();
        msg.textContent = "Student removed from the list.";
      } catch (error) {
        msg.textContent = error.message || "Unable to remove student.";
        remove.disabled = save.disabled = false;
      }
    });
    const actions = document.createElement("div");
    actions.className = "admin-row-actions";
    actions.append(save, remove);
    cell(row, "Action", actions);

    const profileLink = document.createElement("a");
    profileLink.className = "admin-profile-link";
    profileLink.href = `/admin-student-profile.html?uid=${encodeURIComponent(p.uid)}`;
    profileLink.textContent = "View profile →";
    profileLink.setAttribute("aria-label", `View ${fullName}'s student profile and results`);
    cell(row, "Profile and learning", profileLink);
  }
  msg.textContent = `${filtered.length} of ${loadedStudents.length} student profiles shown` +
    (studentRosterLimited ? " · More students exist; contact an administrator to enable paginated access." : "");
  if (!filtered.length) {
    const row = tbody.insertRow();
    const empty = row.insertCell();
    empty.colSpan = 8;
    empty.className = "admin-no-results";
    empty.textContent = "No students match these filters.";
  }
}

async function load() {
  msg.textContent = "Loading student profiles...";
  try {
    const {students, limited} = await api("/admin/students");
    let catalog = {groups:[], limited:false};
    let groupError = false;
    try { catalog = await api("/groups"); }
    catch { groupError = true; }
    availableGroups = catalog.groups || [];
    studentRosterLimited = limited === true;
    loadedStudents = students.filter(p => p.role === "student");
    refreshGroupFilter();
    renderGroupList(catalog.limited === true);
    if (groupError) document.getElementById("groupMessage").textContent = "Unable to load groups. Student profiles are still available.";
    updateMetrics(loadedStudents);
    renderStudents();
  } catch (error) {
    studentRosterLimited = false;
    loadedStudents = [];
    availableGroups = [];
    tbody.replaceChildren();
    document.getElementById("groupMessage").textContent = "Could not load groups or student records.";
    updateMetrics([]);
    msg.textContent = `${error.message}. Sign in with an approved admin account first.`;
  }
}

function renderGroupList(limited = false) {
  const list = document.getElementById("groupList");
  const message = document.getElementById("groupMessage");
  const legacy = document.getElementById("legacyGroups");
  list.replaceChildren();
  for (const group of availableGroups) {
    const item = document.createElement("li");
    const title = document.createElement("strong");
    title.textContent = group.name;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "admin-group-delete";
    remove.textContent = "Delete";
    remove.setAttribute("aria-label", `Delete group ${group.name}`);
    remove.addEventListener("click", async () => {
      if (!confirm(`Remove ${group.name} from the available groups? Existing students keep their recorded group name.`)) return;
      remove.disabled = true;
      try {
        await api(`/admin/groups/${encodeURIComponent(group.id)}`, "DELETE");
        await load();
        message.textContent = `Group ${group.name} deleted. Existing student assignments were retained.`;
      } catch (error) {
        message.textContent = error.message || "Unable to delete group.";
        remove.disabled = false;
      }
    });
    item.append(title, remove);
    list.append(item);
  }
  if (!availableGroups.length) message.textContent = "No groups added yet. Create a group to enable registration.";
  else if (limited) message.textContent = "Group list is incomplete. Contact the system administrator.";
  else message.textContent = `${availableGroups.length} study groups available.`;
  const known = new Set(availableGroups.map(g => g.name));
  const oldNames = [...new Set(loadedStudents.map(s => s.groupName).filter(Boolean))]
    .filter(name => !known.has(name));
  legacy.hidden = !oldNames.length;
  legacy.textContent = oldNames.length ? `Existing student group labels not in the catalog: ${oldNames.join(", ")}. You can add these names above.` : "";
}

document.getElementById("addGroupForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button[type=submit]");
  const name = form.elements.name.value.trim().replace(/\s+/g, " ");
  button.disabled = true;
  try {
    await api("/admin/groups", "POST", {name});
    form.reset();
    await load();
    document.getElementById("groupMessage").textContent = `Group ${name} added.`;
  } catch (error) {
    document.getElementById("groupMessage").textContent = error.message || "Unable to add group.";
  } finally { button.disabled = false; }
});

studentSearch.addEventListener("input", renderStudents);
studentGroupFilter.addEventListener("change", renderStudents);
studentStatusFilter.addEventListener("change", renderStudents);
document.getElementById("adminPendingMetric").addEventListener("click", () => {
  studentStatusFilter.value = "pending";
  renderStudents();
  document.getElementById("studentsSection").scrollIntoView({ behavior: "smooth", block: "start" });
});
document.getElementById("refresh").addEventListener("click", load);

function showIdentity(profile){
  const form=document.getElementById("adminProfile");
  form.elements.firstName.value=profile.firstName || "";
  form.elements.lastName.value=profile.lastName || "";
  document.getElementById("adminIdentity").textContent=[profile.firstName,profile.lastName].filter(Boolean).join(" ") || profile.email || "";
}
document.getElementById("adminProfile").onsubmit=async event=>{
  event.preventDefault();
  const form=event.currentTarget, button=form.querySelector("button"), status=document.getElementById("adminProfileStatus");
  const fields={firstName:form.elements.firstName.value.trim(),lastName:form.elements.lastName.value.trim()};
  button.disabled=true;
  try{await api("/profile","PATCH",fields);showIdentity(fields);status.textContent="Saved";}
  catch(error){status.textContent=error.message;}
  finally{button.disabled=false;}
};
async function checkAdminAccess() {
  const note = document.getElementById("adminAccessMessage");
  try {
    const me = await request("/me");
    if (me.status !== "admin") {
      location.replace(me.status === "approved" ? "/student-dashboard.html" : "/account.html");
      return;
    }
    showIdentity(me.profile);
    note.hidden = true;
    document.getElementById("adminWorkspace").hidden = false;
    await load();
  } catch (error) {
    if (error.code === 401) return location.replace("/account.html");
    note.textContent = error.message || "Unable to verify admin access";
  }
}

checkAdminAccess();
document.getElementById("signout").addEventListener("click", () => {
  clearSession();
  location.replace("/account.html");
});
window.addEventListener("pageshow", event => {
  if (event.persisted) checkAdminAccess();
});
