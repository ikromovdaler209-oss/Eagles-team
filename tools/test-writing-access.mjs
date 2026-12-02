import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/writing-exam.js', import.meta.url), 'utf8');

async function simulate({me, errorOnMe, errorOnSession, lang = 'en'}) {
  const calls = [], redirects = [];
  const nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) {
      nodes.set(id, {
        hidden: true, disabled: false, textContent: '', value: '',
        addEventListener() {}, replaceChildren() {}, append() {},
        parentElement: {classList: {toggle() {}}}
      });
    }
    return nodes.get(id);
  };
  const request = async path => {
    calls.push(path);
    if (path === '/me') {
      if (errorOnMe) throw Object.assign(new Error('Invalid session'), {code: errorOnMe});
      return me;
    }
    if (path === '/writing/session') {
      if (errorOnSession) throw Object.assign(new Error('Not permitted'), {code: errorOnSession});
      return {session: null};
    }
    if (path === '/writing/mine') return {submissions: []};
    throw new Error('Unexpected request ' + path);
  };
  const document = {
    documentElement: {lang},
    getElementById: node,
    addEventListener() {},
    createElement() {return {textContent: '', append() {}};}
  };
  const location = {replace: url => redirects.push(url), reload() {}};
  vm.runInNewContext(source, {
    document, location, window: {addEventListener() {}}, request,
    setInterval: () => 1, clearInterval() {}, setTimeout: () => 1, clearTimeout() {},
    Date, console, Math
  }, {filename: 'writing-exam.js'});
  // init() performs up to three async requests. Flush its microtask continuations.
  for (let i = 0; i < 8; i++) await Promise.resolve();
  return {calls, redirects, nodes, node};
}

const admin = await simulate({me: {status: 'admin', profile: {role: 'admin'}}});
assert.deepEqual(admin.calls, ['/me']);
assert.deepEqual(admin.redirects, []);
assert.match(admin.node('writingNotice').textContent, /individual Writing exam is for students/);
assert.equal(admin.node('writingIntro').hidden, true);
assert.equal(admin.node('writingStart').disabled, true);

const student = await simulate({me: {status: 'approved', profile: {role: 'student'}}});
assert.deepEqual(student.calls, ['/me', '/writing/session', '/writing/mine']);
assert.deepEqual(student.redirects, []);
assert.equal(student.node('writingIntro').hidden, false);
assert.equal(student.node('writingStart').disabled, false);

const guest = await simulate({errorOnMe: 401});
assert.deepEqual(guest.redirects, ['/account.html']);
assert.deepEqual(guest.calls, ['/me']);

const denied = await simulate({me: {status: 'pending', profile: {role: 'student'}}});
assert.deepEqual(denied.redirects, []);
assert.deepEqual(denied.calls, ['/me']);
assert.match(denied.node('writingNotice').textContent, /does not have access/);

const forbidden = await simulate({me: {status: 'approved', profile: {role: 'student'}}, errorOnSession: 403});
assert.deepEqual(forbidden.redirects, []);
assert.deepEqual(forbidden.calls, ['/me', '/writing/session']);
assert.match(forbidden.node('writingNotice').textContent, /not permitted/);

const ru = await simulate({me: {status: 'admin', profile: {role: 'admin'}}, lang: 'ru'});
assert.match(ru.node('writingNotice').textContent, /Администраторы/);
console.log('Writing access: admin no redirect, approved student, guest 401, pending, 403, RU notice PASS');
