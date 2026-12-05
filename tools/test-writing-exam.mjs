import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const core = require('../server/writing-core.js');
const prompts = require('../server/writing-prompts.json');
assert.equal(prompts.task1.length,15);
assert.equal(prompts.task2.length,14);
assert.equal(core.wordCount(' One  two\nthree '),3);
assert(core.validDraft({attemptId:'29ed52ad-dff1-4348-b0d5-550ab077ce3f',revision:1,task1Text:'A',task2Text:'B'}));
assert(!core.validDraft({attemptId:'none',revision:1,task1Text:'A',task2Text:'B'}));
assert(!core.validDraft({attemptId:'a'.repeat(36),revision:1,task1Text:'A'.repeat(20001),task2Text:'B'}));
const docMap=new Map(), student='student-one', stranger='another-student', admin='head-admin';
let now=Date.now();
const profiles={
  [student]:{role:'student',approvalStatus:'approved',isActive:true,firstName:'Anna',lastName:'Learner',email:'anna@example.test'},
  [stranger]:{role:'student',approvalStatus:'approved',isActive:true,firstName:'John',lastName:'Learner'},
  [admin]:{role:'admin',approvalStatus:'approved',isActive:true}
};
for (const [uid,p] of Object.entries(profiles)) docMap.set(`users/${uid}`,p);
const makeSnap=(path)=>({exists:docMap.has(path),id:path.split('/').at(-1),data:()=>docMap.get(path)});
class Ref {
  constructor(path){this.path=path;}
  async get(){return makeSnap(this.path);}
}
class Collection {
  constructor(name,filters=[],sort=null,cap=Infinity){Object.assign(this,{name,filters,sort,cap});}
  doc(id){return new Ref(this.name+'/'+id);}
  where(key,op,value){return new Collection(this.name,[...this.filters,[key,op,value]],this.sort,this.cap);}
  select(){return this;}
  orderBy(key,order){return new Collection(this.name,this.filters,[key,order],this.cap);}
  limit(n){return new Collection(this.name,this.filters,this.sort,n);}
  async get(){
    let docs=[...docMap.keys()].filter(path=>path.startsWith(this.name+'/')&&!path.substring(this.name.length+1).includes('/')).map(path=>makeSnap(path));
    for (const [key,op,value] of this.filters) docs=docs.filter(doc=>op==='==' ? doc.data()[key]===value : op==='<= ' ? doc.data()[key]<=value : op==='<= '?false:doc.data()[key]<=value);
    if(this.sort){const [key,order]=this.sort;docs.sort((a,b)=>(a.data()[key]-b.data()[key])*(order==='asc'?1:-1));}
    return {docs:docs.slice(0,this.cap)};
  }
}
const db={collection:name=>new Collection(name),async runTransaction(handler){
  const ops=[];const tx={get:ref=>ref.get(),create:(ref,val)=>ops.push(['create',ref.path,val]),update:(ref,val)=>ops.push(['update',ref.path,val]),delete:ref=>ops.push(['delete',ref.path])};
  const result=await handler(tx);
  for (const [op,path,val] of ops){
    if(op==='create'){assert(!docMap.has(path), 'duplicate create');docMap.set(path,val);}
    if(op==='update'){assert(docMap.has(path));docMap.set(path,{...docMap.get(path),...val});}
    if(op==='delete')docMap.delete(path);
  }
  return result;
}};
const routes=new Map();
const router={use(){}};
for (const method of ['get','post','patch']) router[method]=(path,...handlers)=>routes.set(method+' '+path,handlers);
const timer={unref(){}};
const mocks={
  express:{Router:()=>router},
  './firebase':{db,auth:{verifyIdToken:async(token)=>({uid:token})}},
  './writing-core':core,
  './writing-profile':require('../server/writing-profile.js'),
};
const file=readFileSync(new URL('../server/writing-routes.js',import.meta.url),'utf8');
const sandbox={require:name=>mocks[name]||require(name),module:{exports:{}},Date:class extends Date {static now(){return now;}},
  setInterval:()=>timer,clearInterval(){},console,process,Promise,Map,Set,Array,JSON,Number,String,Math,encodeURIComponent};
vm.runInNewContext(file,sandbox,{filename:'writing-routes.js'});
async function call(method,path,{uid=student,body={},params={}}={}){
  const handlers=routes.get(method+' '+path);assert(handlers,`missing ${method} ${path}`);
  const req={user:{uid},profile:profiles[uid],params,body,get:()=>`Bearer ${uid}`};
  const res={statusCode:200,headers:{},set(k,v){this.headers[k]=v;return this;},status(code){this.statusCode=code;return this;},json(data){this.payload=data;return this;}};
  let error;
  for (const handler of handlers){
    let nexted=false;
    await handler(req,res,err=>{if(err)error=err;else nexted=true;});
    if(error)throw error;
    if(!nexted)break;
  }
  return {status:res.statusCode,data:res.payload};
}
const none=await call('get','/session');assert.equal(none.data.session,null);
assert.equal((await call('post','/start',{uid:admin})).status,403);
const started=(await call('post','/start')).data.session;
assert(started?.id);assert.equal(started.endsAtMs-started.startedAtMs,3600000);
assert.equal(started.task1Text,'');assert(!JSON.stringify(started).includes(student));
assert.equal((await call('post','/start')).data.session.id,started.id);
const draft={attemptId:started.id,revision:1,task1Text:'One two three',task2Text:'Essay content here'};
assert.equal((await call('patch','/draft',{body:draft})).data.revision,1);
assert.equal((await call('patch','/draft',{body:{...draft,task1Text:'older'}})).data.revision,1);
assert.equal(docMap.get('writingActive/'+student).task1Text,'One two three');
const resumed=(await call('get','/session')).data.session;
assert.equal(resumed.id,started.id);
assert.equal(resumed.endsAtMs,started.endsAtMs);
assert.equal(resumed.task1Text,draft.task1Text);
assert.equal(resumed.task2Text,draft.task2Text);
assert.equal((await call('get','/admin/submissions')).status,403);
let done=await call('post','/submit',{body:{attemptId:started.id,draft:{...draft,revision:2,task2Text:'Updated essay'}}});
assert.equal(done.data.ok,true);
assert.equal((await call('post','/submit',{body:{attemptId:started.id}})).data.alreadySubmitted,true);
assert.equal(docMap.get('writingSubmissions/'+started.id).task2Text,'Updated essay');
assert.equal((await call('get','/mine')).data.submissions.length,1);
assert.equal((await call('get','/mine',{uid:stranger})).data.submissions.length,0);
assert.equal((await call('get','/admin/submissions',{uid:admin})).data.submissions.length,1);
assert.equal((await call('patch','/admin/submissions/:id/review',{uid:student,params:{id:started.id},body:{feedback:'Clear essay'}})).status,403);
assert.equal((await call('patch','/admin/submissions/:id/review',{uid:admin,params:{id:started.id},body:{feedback:'Clear essay'}})).data.ok,true);
assert.equal((await call('get','/mine')).data.submissions[0].review.feedback,'Clear essay');
const gradedAssessment={
  task1:{achievement:6,coherence:6.5,lexical:6.5,grammar:7},
  task2:{response:7.5,coherence:7,lexical:7,grammar:6.5}
};
assert.equal((await call('patch','/admin/submissions/:id/review',{uid:admin,params:{id:started.id},
  body:{feedback:'Invalid assessment',assessment:{task1:{achievement:'9'}}}})).status,400);
assert.equal((await call('get','/mine')).data.summary.assessed,0);
const graded=await call('patch','/admin/submissions/:id/review',{uid:admin,params:{id:started.id},
  body:{feedback:'Clear task response. Improve Task 1 comparisons.',assessment:gradedAssessment}});
assert.equal(graded.status,200);
assert.deepEqual((await call('get','/mine')).data.summary,{submitted:1,reviewed:1,assessed:1,average:7,best:7});
assert.equal(graded.data.review.assessment.task1Band,6.5);
assert.equal(graded.data.review.assessment.task2Band,7);
assert.equal(graded.data.review.assessment.overallBand,7);
assert.equal((await call('get','/mine')).data.submissions[0].review.assessment.overallBand,7);
assert.equal((await call('get','/mine')).data.submissions[0].review.reviewerUid,undefined,
  'Never expose administrator identifiers in student history');
assert.equal((await call('get','/mine',{uid:stranger})).data.submissions.length,0);
await call('patch','/admin/submissions/:id/review',{uid:admin,params:{id:started.id},body:{feedback:'Additional explanation'}});
assert.equal(docMap.get('writingSubmissions/'+started.id).review.assessment.overallBand,7,
  'Legacy feedback-only updates must never remove previously assigned grades');
assert.equal(docMap.get('writingSubmissions/'+started.id).review.feedback,'Additional explanation');

const second=(await call('post','/start')).data.session;
assert.notEqual(second.id,started.id);
await call('patch','/draft',{body:{attemptId:second.id,revision:1,task1Text:'Saved draft',task2Text:'Saved second'}});
now=second.endsAtMs+1000;
const due=(await call('get','/session')).data;
assert.equal(due.session,null);
assert.equal(docMap.get('writingSubmissions/'+second.id).submissionReason,'expired');
assert.equal(docMap.get('writingSubmissions/'+second.id).task1Text,'Saved draft');
assert.equal(docMap.has('writingActive/'+student),false);
const html=readFileSync(new URL('../public/Writing.html',import.meta.url),'utf8');
assert.match(html,/id="writingAnswer1"/);assert.match(html,/id="writingAnswer2"/);
assert.match(html,/src="writing-exam\.js"/);
const adminHtml=readFileSync(new URL('../public/admin.html',import.meta.url),'utf8');
assert.match(adminHtml,/href="\/writing-inbox\.html"/);
const speaking=readFileSync(new URL('../public/speaking.html',import.meta.url),'utf8');
assert.doesNotMatch(speaking,/src="speaking-recording\.js"/);
console.log('Writing exam PASS (role guards, autosave, idempotent submission, expiry, feedback, private history and UI links)');
