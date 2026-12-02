"use strict";
// Public group names only. All group assignments are revalidated on the server.
window.eaglesGroupSelect = async function eaglesGroupSelect(select, status) {
  const t = window.eaglesTranslate || (value => value);
  select.disabled = true;
  select.replaceChildren(new Option(t("Loading groups…"), ""));
  status.textContent = t("Loading available study groups…");
  try {
    const response = await fetch("/api/groups", {cache: "no-store"});
    if (!response.ok) throw new Error("Unable to load groups");
    const data = await response.json();
    const groups = Array.isArray(data.groups) ? data.groups : [];
    select.replaceChildren(new Option(t("Select your group"), ""));
    for (const group of groups) {
      if (typeof group.id === "string" && typeof group.name === "string")
        select.add(new Option(group.name, group.id));
    }
    status.textContent = !groups.length
      ? t("No groups are available yet. Contact an administrator.")
      : (data.limited ? t("Some groups may not be displayed. Contact an administrator.") : "");
    select.disabled = !groups.length;
  } catch (_) {
    select.replaceChildren(new Option(t("Groups unavailable"), ""));
    status.textContent = t("Unable to load study groups. Refresh the page to retry.");
  }
};
