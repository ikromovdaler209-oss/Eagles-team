import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const text = f => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const admin = text("public/admin.html");
const list = text("public/admin.js");
const profile = text("public/admin-student-profile.js");
const routes = text("server/account-routes.js");
assert(!/<th[^>]*>Reviews<\/th>/i.test(admin), "Public review permission still in admin list");
assert(!/Can write reviews|canWriteReviews/.test(list), "Public review permissions still editable in admin UI");
assert(!/Can write reviews|canWriteReviews/.test(profile), "Legacy permission still displayed in admin profile");
assert(!/\["groupName"[^\]]*"canWriteReviews"/.test(routes), "Legacy permission is writable through API");
// Educational assessment feedback remains available to administrators.
assert.match(text("server/writing-routes.js"), /\/admin\/submissions\/:id\/review/);
assert.match(text("public/writing-inbox.html"), /Writing submissions/);
// Existing Live Writing routes, timed writing workspace and student drafts remain intact.
assert.match(text("server/server.js"), /api\/live-writing/);
assert.match(text("public/writing-live.html"), /id="liveWritingWorkspace"/);
assert.match(text("server/live-writing-routes.js"), /async function settleRoom/);
console.log("v1.6.0 public reviews cleanup and Writing compatibility: PASS (static)");
