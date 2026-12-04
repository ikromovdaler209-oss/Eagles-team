import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require=createRequire(import.meta.url);
const core=require('../server/live-writing-core.js');
const day=60*60*1000;
assert.equal(core.canHost({role:'student',canCreateTests:true,approvalStatus:'approved',isActive:true}),true);
assert.equal(core.canJoin({role:'admin',approvalStatus:'approved',isActive:true}),false);
assert(!core.validDraft({revision:1,task1Text:'A'.repeat(20001),task2Text:''}));
assert(core.validDraft({revision:1,task1Text:'One',task2Text:'Two'}));
const store=new Map();
let now=Date.now();
const profiles={admin:{role:'admin',approvalStatus:'approved',isActive:true},
  teacher:{role:'student',canCreateTests:true,approvalStatus:'approved',isActive:true},
  student:{role:'student',approvalStatus:'approved',isActive:true,firstName:'Alice',lastName:'Learner',email:'alice@example.test'},
  guest:{role:'student',approvalStatus:'pending',isActive:true},
  outsider:{role:'student',approvalStatus:'approved',isActive:true}};
for(const [uid,p] of Object.entries(profiles))store.set(`users/${uid}`,p);
const snap=path=>({exists:store.has(path),id:path.split('/').at(-1),data:()=>store.get(path),get:key=>store.get(path)?.[key]});
class Ref{
  constructor(path){this.path=path;this.id=path.split('/').at(-1);}
  get(){return Promise.resolve(snap(this.path));}
  collection(name){return new Collection(`${this.path}/${name}`);}
  async update(fields){assert(store.has(this.path));store.set(this.path,{...store.get(this.path),...fields});}
}
class Collection{
  constructor(path,filters=[],cap=Infinity){Object.assign(this,{path,filters,cap});}
  doc(id){return new Ref(`${this.path}/${id}`);}
  where(key,operator,value){return new Collection(this.path,[...this.filters,{key,operator,value}],this.cap);}
  orderBy(field){assert.equal(field,"__name__");return this;}
  limit(cap){return new Collection(this.path,this.filters,cap);}
  async get(){
    const docs=[...store.keys()].filter(key=>key.startsWith(this.path+'/')&&!key.substring(this.path.length+1).includes('/'))
      .map(snap).filter(doc=>this.filters.every(({key,operator,value})=>operator==='=='?doc.get(key)===value:operator==='<='?doc.get(key)<=value:false));
    return {docs:docs.slice(0,this.cap)};
  }
}
let failArchiveOnceForAttempt = null;
const db={collection:path=>new Collection(path),async runTransaction(callback){
  const ops=[];
  const tx={get:ref=>ref.get(),create:(ref,obj)=>ops.push(['create',ref.path,obj]),
    set:(ref,obj)=>ops.push(['set',ref.path,obj]),update:(ref,obj)=>ops.push(['update',ref.path,obj])};
  const out=await callback(tx);
  if (failArchiveOnceForAttempt && ops.some(([op,path]) => op === 'create' && path === `writingSubmissions/${failArchiveOnceForAttempt}`)) {
    failArchiveOnceForAttempt = null;
    throw new Error('Simulated temporary Firestore write failure');
  }
  for(const [op,path,obj] of ops){
    if(op==='create'){assert(!store.has(path),'document exists');store.set(path,obj);}
    if(op==='set')store.set(path,obj);
    if(op==='update'){assert(store.has(path));store.set(path,{...store.get(path),...obj});}
  }
  return out;
}};
const routes=new Map(),middleware=[];
const router={use:fn=>middleware.push(fn)};
for(const method of ['get','post','patch'])router[method]=(path,...handlers)=>routes.set(`${method} ${path}`,handlers);
const sandbox={module:{exports:{}},exports:{},console,Buffer,process,Date:class extends Date{static now(){return now;}},
  setInterval:()=>({unref(){}}),clearInterval(){},Promise,JSON,Set,Map,Math,
  require:name=>({express:{Router:()=>router},'express-rate-limit':()=>(_req,_res,next)=>next(),'./firebase':{db,auth:{verifyIdToken:async()=>({uid:'student'})}},'./live-writing-core':core,'./writing-core':require('../server/writing-core.js'),'./writing-prompts.json':require('../server/writing-prompts.json')})[name]??require(name)};
vm.runInNewContext(readFileSync(new URL('../server/live-writing-routes.js',import.meta.url),'utf8'),sandbox);
function mkResponse(){return {statusCode:200,payload:null,set(){return this;},status(code){this.statusCode=code;return this;},json(data){this.payload=data;return this;}};}
async function call(method,path,{uid='student',body={},params={}}={}){
  const handlers=routes.get(`${method} ${path}`);assert(handlers,`Missing ${method} ${path}`);
  const req={user:{uid},profile:profiles[uid],body,params,get:()=>`Bearer ${uid}`},res=mkResponse();
  let error;
  for(const handler of handlers){let nexted=false;
    await handler(req,res,err=>{if(err)error=err;else nexted=true;});
    if(error)throw error;if(!nexted)break;
  }
  return {code:res.statusCode,data:res.payload};
}
const room=(await call('post','/rooms',{uid:'teacher'})).data;
assert(core.validId(room.roomId));assert(core.validPin(room.pin));
assert.equal((await call('post','/rooms',{uid:'student'})).code,403);
assert.equal((await call('post','/join',{uid:'outsider',body:{pin:'000000'}})).code,404);
assert.equal((await call('post','/join',{uid:'teacher',body:{pin:room.pin}})).code,403);
const joined=await call('post','/join',{body:{pin:room.pin}});
assert.equal(joined.data.roomId,room.roomId);
await call('post','/join',{body:{pin:room.pin}});
const ref=`liveWritingRooms/${room.roomId}`;
assert.equal(store.get(ref).participantCount,1);
assert.equal((await call('post','/:id/start',{uid:'student',params:{id:room.roomId}})).code,403);
assert.equal((await call('get','/:id',{uid:'outsider',params:{id:room.roomId}})).code,403);
const awaiting=(await call('get','/:id',{params:{id:room.roomId}})).data;
assert.equal(awaiting.room.status,'lobby');assert(!('task1Prompt' in awaiting.room));
assert.equal((await call('post','/:id/start',{uid:'teacher',params:{id:room.roomId}})).data.ok,true);
assert.equal((await call('post','/join',{uid:'outsider',body:{pin:room.pin}})).code,409);
let view=(await call('get','/:id',{params:{id:room.roomId}})).data;
assert.equal(view.room.endsAtMs-view.room.startedAtMs,day);
assert(view.room.task2Prompt);
assert.equal((await call('patch','/:id/draft',{params:{id:room.roomId},body:{revision:1,task1Text:'One two',task2Text:'An essay'}})).data.revision,1);
await call('patch','/:id/draft',{params:{id:room.roomId},body:{revision:1,task1Text:'stale',task2Text:'stale'}});
assert.equal(store.get(`${ref}/participants/student`).task1Text,'One two');
assert.equal((await call('patch','/:id/draft',{uid:'outsider',params:{id:room.roomId},body:{revision:1,task1Text:'x',task2Text:'x'}})).code,404);
assert.equal((await call('post','/:id/submit',{params:{id:room.roomId},body:{revision:2,task1Text:'One two three',task2Text:'New essay'}})).data.ok,true);
assert.equal((await call('post','/:id/submit',{params:{id:room.roomId},body:{revision:2,task1Text:'x',task2Text:'y'}})).data.alreadySubmitted,true);
const member=store.get(`${ref}/participants/student`);
assert.equal(store.get(`writingSubmissions/${member.attemptId}`).task1Words,3);
assert.equal(store.get(`writingSubmissions/${member.attemptId}`).mode,'live');
const hostView=(await call('get','/:id',{uid:'teacher',params:{id:room.roomId}})).data;
assert(!JSON.stringify(hostView).includes('alice@example.test'));
assert(!JSON.stringify(hostView).includes('One two three'));
assert(hostView.roster[0].submitted);
now+=day+1000;
view=(await call('get','/:id',{params:{id:room.roomId}})).data;
assert.equal(view.room.status,'finished');assert.equal(store.get(ref).archivedAtMs>0,true);
assert.equal([...store.keys()].filter(k=>k.startsWith('writingSubmissions/')).length,1);
// Expiry must archive a draft even if the student closes the tab.
now+=1000;
const second=(await call('post','/rooms',{uid:'admin'})).data;
await call('post','/join',{body:{pin:second.pin}});
await call('post','/:id/start',{uid:'admin',params:{id:second.roomId}});
await call('patch','/:id/draft',{params:{id:second.roomId},body:{revision:1,task1Text:'Saved offline draft',task2Text:'Another essay'}});
now+=day+1000;
await sandbox.module.exports._test.sweepExpired();
const secondRoom=store.get(`liveWritingRooms/${second.roomId}`);
assert(secondRoom.archivedAtMs>0);
const secondMember=store.get(`liveWritingRooms/${second.roomId}/participants/student`);
assert.equal(store.get(`writingSubmissions/${secondMember.attemptId}`).submissionReason,'expired');
assert.equal(store.get(`writingSubmissions/${secondMember.attemptId}`).task1Text,'Saved offline draft');
await sandbox.module.exports._test.sweepExpired();
assert.equal([...store.keys()].filter(k=>k.startsWith('writingSubmissions/')).length,2);
// Two students in a single classroom must keep independent drafts and
// archived submissions; the host must only see anonymous participation.
now+=1000;
const groupRoom=(await call('post','/rooms',{uid:'admin'})).data;
await call('post','/join',{body:{pin:groupRoom.pin}});
await call('post','/join',{uid:'outsider',body:{pin:groupRoom.pin}});
assert.equal((await call('get','/:id',{uid:'admin',params:{id:groupRoom.roomId}})).data.room.participantCount,2);
await call('post','/:id/start',{uid:'admin',params:{id:groupRoom.roomId}});
await call('patch','/:id/draft',{params:{id:groupRoom.roomId},body:{revision:1,task1Text:'First writer draft',task2Text:'First writer essay'}});
await call('patch','/:id/draft',{uid:'outsider',params:{id:groupRoom.roomId},body:{revision:1,task1Text:'Second writer draft',task2Text:'Second writer essay'}});
const groupHost=(await call('get','/:id',{uid:'admin',params:{id:groupRoom.roomId}})).data;
assert.equal(groupHost.roster.length,2);
assert(!JSON.stringify(groupHost).includes('First writer draft'));
assert(!JSON.stringify(groupHost).includes('Second writer draft'));
const catalog=(await call('get','/topics',{uid:'admin'})).data;
const settings={task1:catalog.task1[1],task2:catalog.task2[2]};
assert.equal((await call('get','/topics',{uid:'student'})).code,403);
assert.equal((await call('get','/rooms',{uid:'student'})).code,403);
assert.equal((await call('post','/rooms',{uid:'teacher',body:settings})).code,403);
assert.equal((await call('post','/rooms',{uid:'admin',body:{task2:'unknown topic'}})).code,400);
const newRoom=(await call('post','/rooms',{uid:'admin',body:settings})).data;
const chosen=(await call('get','/:id',{uid:'admin',params:{id:newRoom.roomId}})).data.room;
assert.equal(chosen.task1Prompt,settings.task1);
assert.equal(chosen.task1Image,require('../server/writing-prompts.json').task1[1].image);
assert.equal(chosen.task2Prompt,settings.task2);
const dashboard=(await call('get','/rooms',{uid:'admin'})).data;
assert(dashboard.items.some(room=>room.id===groupRoom.roomId && room.status==='active'));
assert(dashboard.items.some(room=>room.id===newRoom.roomId && room.status==='lobby'));
assert(!dashboard.items.some(item=>item.id===room.roomId));
const resumed=(await call('get','/:id',{params:{id:groupRoom.roomId}})).data;
assert.equal(resumed.draft.task1Text,'First writer draft');
assert.equal(resumed.room.endsAtMs,groupHost.room.endsAtMs);
await call('post','/:id/submit',{uid:'outsider',params:{id:groupRoom.roomId},body:{revision:2,task1Text:'Second final response',task2Text:'Second final essay'}});
now+=day+1000;
const groupRef=`liveWritingRooms/${groupRoom.roomId}`;
const firstMember=store.get(`${groupRef}/participants/student`);
const otherMember=store.get(`${groupRef}/participants/outsider`);
// Simulate a failed Firestore archive for one student. Other submissions
// must remain safe, and a subsequent sweep must complete the room.
failArchiveOnceForAttempt = firstMember.attemptId;
const originalError = console.error;
console.error = (...args) => {
  if (!String(args[0]).startsWith('[live-writing] archive retry')) originalError(...args);
};
try {await sandbox.module.exports._test.sweepExpired();}
finally {console.error = originalError;}
assert.equal(store.get(groupRef).archivedAtMs ?? null,null);
assert.equal(store.has(`writingSubmissions/${firstMember.attemptId}`),false);
assert.equal(store.has(`writingSubmissions/${otherMember.attemptId}`),true);
await sandbox.module.exports._test.sweepExpired();
assert.equal(store.get(`writingSubmissions/${firstMember.attemptId}`).task1Text,'First writer draft');
assert.equal(store.get(`writingSubmissions/${firstMember.attemptId}`).submissionReason,'expired');
assert.equal(store.get(`writingSubmissions/${otherMember.attemptId}`).task1Text,'Second final response');
assert.equal(store.get(`writingSubmissions/${otherMember.attemptId}`).submissionReason,'manual');
assert.notEqual(firstMember.attemptId,otherMember.attemptId);
assert.equal(store.get(groupRef).archivedAtMs>0,true);
await sandbox.module.exports._test.sweepExpired();
assert.equal([...store.keys()].filter(k=>k.startsWith('writingSubmissions/')).length,4);
const html=readFileSync(new URL('../public/writing-live.html',import.meta.url),'utf8');
for(const id of ['liveWritingJoinForm','liveWritingWorkspace','liveWritingAnswer1','liveWritingAnswer2','liveWritingTimer'])assert(html.includes(`id="${id}"`));
assert.match(readFileSync(new URL('../public/practice.html',import.meta.url),'utf8'),/href="writing-live\.html"/);
assert.match(readFileSync(new URL('../server/server.js',import.meta.url),'utf8'),/api\/live-writing/);
console.log('Live Writing PASS (PIN, host permissions, join, timer, drafts, anonymous roster, expiry, archive, no duplicates, links)');
