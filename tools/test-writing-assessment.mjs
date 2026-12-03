import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const core = require("../server/writing-core.js");
const marks = {
  task1: {achievement:6, coherence:6, lexical:6, grammar:6},
  task2: {response:7, coherence:7, lexical:7, grammar:7}
};
assert(core.validAssessment(marks));
assert.deepEqual([core.scoreAssessment(marks).task1Band,core.scoreAssessment(marks).task2Band,
  core.scoreAssessment(marks).overallBand],[6,7,6.5]);
for (const invalid of [null,{}, {task1:marks.task1},
  {...marks,task1:{...marks.task1,grammar:"7"}},
  {...marks,task2:{...marks.task2,response:9.5}},
  {...marks,task1:{...marks.task1,lexical:-0.5}},
  {...marks,task1:{...marks.task1,coherence:7.25}},
  {...marks,task1:{...marks.task1,coherence:Infinity}}]) {
  assert.equal(core.validAssessment(invalid),false,`Assessment should be rejected: ${JSON.stringify(invalid)}`);
}
assert.equal(core.scoreAssessment({task1:{achievement:0,coherence:0,lexical:0,grammar:0},
  task2:{response:0,coherence:0,lexical:0,grammar:0}}).overallBand,0);
assert.equal(core.scoreAssessment({task1:{achievement:9,coherence:9,lexical:9,grammar:9},
  task2:{response:9,coherence:9,lexical:9,grammar:9}}).overallBand,9);
const get = file => readFileSync(new URL(`../${file}`,import.meta.url),"utf8");
const adminJs = get("public/writing-inbox.js");
const studentJs = get("public/student-dashboard.js");
const serverJs = get("server/writing-routes.js");
const studentHtml = get("public/student-dashboard.html");
const adminCss = get("public/writing-inbox.css");
assert.match(adminJs,/writing-inbox-criteria/);
assert.match(adminJs,/Select band/);
assert.match(adminJs,/method:"PATCH",body:JSON.stringify\(\{feedback:textarea.value,assessment\}\)/);
assert.match(adminJs,/document\.createElement\(tag\)/);
assert.doesNotMatch(adminJs,/innerHTML\s*=/);
assert.match(studentJs,/loadWritingHistory\(rev\)/);
assert.match(studentJs,/\/writing\/mine/);
assert.match(studentHtml,/id="writingDashboardHistory"/);
assert.match(studentHtml,/id="writingSummary"/);
assert.match(serverJs,/if \(assessment !== undefined && !validAssessment\(assessment\)\)/);
assert.match(serverJs,/review:nextReview/);
assert.match(adminCss,/@media\(max-width:800px\)/);
assert.match(get("public/writing-live.html"), /id="liveWritingHostSummary"/);
assert.match(get("public/writing-live.js"), /hostSummary.hidden=!state.host/);
console.log("Writing assessment v1.6.2: rubric, weighting, limits, private results and UI selectors PASS");
