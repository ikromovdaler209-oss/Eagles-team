import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

const files = new Map();
const routes = new Map();
const router = {use() {}};
for (const m of ['get','post','patch','delete']) router[m] = (path, ...handlers) => routes.set(`${m.toUpperCase()} ${path}`, handlers);
const doc = (collection, id) => ({collection, id, get:async () => snapshot(collection,id)});
const key = ref => `${ref.collection}/${ref.id}`;
function snapshot(collection,id) {
  const value = files.get(`${collection}/${id}`);
  return {id, exists:!!value, data:()=>value, get:name=>value?.[name]};
}
const db = {
  collection: name => ({
    doc: id => doc(name,id),
    where:(field,op,value)=>({select:()=>({get:async()=>({docs:[...files].filter(([path,data])=>path.startsWith(name+"/") && data[field]===value)
      .map(([path])=>snapshot(name,path.slice(name.length+1)))})})}),
    limit: n => ({get:async()=>({docs:[...files].filter(([key])=>key.startsWith(name+'/'))
      .slice(0,n).map(([key])=>snapshot(name,key.slice(name.length+1)))})})
  }),
  runTransaction: async callback => {
    const operations = [];
    const result = await callback({
      get:ref=>ref.get(),
      set:(ref,value)=>operations.push(['set',ref,value]),
      create:(ref,value)=>operations.push(['create',ref,value]),
      update:(ref,value)=>operations.push(['update',ref,value]),
      delete:ref=>operations.push(['delete',ref])
    });
    for (const [operation,ref,value] of operations) {
      if (operation==='create') {assert(!files.has(key(ref))); files.set(key(ref),value);}
      else if(operation==='set') files.set(key(ref),value);
      else if (operation==='update') files.set(key(ref),{...files.get(key(ref)),...value});
      else files.delete(key(ref));
    }
    return result;
  }
};
const dependencies={
  'node:crypto':crypto,express:{Router:()=>router},
  './firebase':{db,auth:{verifyIdToken:async uid=>({uid,email:`${uid}@example.test`}),getUser:async uid=>({uid,email:`${uid}@example.test`})}},
  'firebase-admin/firestore':{FieldValue:{serverTimestamp:()=>123456}}
};
vm.runInNewContext(readFileSync(new URL('../server/account-routes.js',import.meta.url),'utf8'),{
  require:name=>dependencies[name], module:{exports:{}},console,Date,process:{env:{}},AbortSignal,
  fetch:async(_url,options)=>{
    const {email,password}=JSON.parse(options.body);
    return password==="right-password"
      ? {ok:true,json:async()=>({localId:email.split("@")[0],idToken:"signed",refreshToken:"refresh",expiresIn:"3600"})}
      : {ok:false,status:400,json:async()=>({error:{message:"INVALID_LOGIN_CREDENTIALS"}})};
  }
});
async function call(method,route,uid,body={},params={}) {
  const handlers=routes.get(`${method} ${route}`);
  assert(handlers, `${method} ${route} missing`);
  const req={method,body,params,path:route,get:header=>header==='authorization' && uid ? `Bearer ${uid}` : ''};
  const res={code:200,sent:false,status(n){this.code=n;return this;},set(){return this;},json(value){this.body=value;this.sent=true;return this;}};
  for (const handle of handlers) {
    let next=false,err=null;
    await handle(req,res,error=>{next=true;err=error;});
    if (err) throw err;
    if (res.sent) break;
    if (!next) throw new Error('Middleware neither continued nor responded');
  }
  assert(res.sent,`${method} ${route} no response`);
  return res;
}
files.set('users/admin',{role:'admin',approvalStatus:'approved',isActive:true});
files.set('users/teacher',{role:'student',approvalStatus:'approved',isActive:true,canCreateTests:true});
files.set('users/inactive',{role:'admin',approvalStatus:'approved',isActive:false});
files.set('users/legacy',{role:'student',approvalStatus:'approved',isActive:true,groupName:'Legacy Group'});

assert.deepEqual(Array.from((await call('GET','/groups',null)).body.groups).length,0);
assert.equal((await call('POST','/admin/groups',null,{name:'Eagles Team Number 7'})).code,401);
assert.equal((await call('POST','/admin/groups','teacher',{name:'Eagles Team Number 7'})).code,403);
assert.equal((await call('POST','/admin/groups','inactive',{name:'Eagles Team Number 7'})).code,403);
assert.equal((await call('POST','/admin/groups','admin',{name:'  '})).code,400);
assert.equal((await call('POST','/admin/groups','admin',{name:'Eagles Team Number 7',role:'admin'})).code,400);
const created=await call('POST','/admin/groups','admin',{name:'Eagles Team Number 7'});
assert.equal(created.code,201);
const groupId=created.body.id;
assert.equal(created.body.name,'Eagles Team Number 7');
assert.equal((await call('POST','/admin/groups','admin',{name:'eagles team number 7'})).code,409);
assert.equal((await call('POST','/admin/groups','admin',{name:'Eagles   Team Number 7'})).code,409);
assert.equal((await call('GET','/groups',null)).body.groups[0].name,'Eagles Team Number 7');
assert.equal((await call('POST','/profile','new_student',{firstName:'A',lastName:'B',groupName:'Fake Group'})).code,400);
assert.equal((await call('POST','/profile','new_student',{firstName:'A',lastName:'B',groupId:'g_fake'})).code,409);
const registered=await call('POST','/profile','new_student',{firstName:'A',lastName:'B',groupId});
const credentials={firstName:" a ",lastName:"b",groupName:"eagles team number 7",password:"right-password"};
assert.equal((await call("POST","/student-login",null,credentials)).body.idToken,"signed");
assert.equal((await call("POST","/student-login",null,{...credentials,password:"wrong"})).code,401);
assert.equal((await call("POST","/student-login",null,{...credentials,groupName:"Other"})).code,401);
assert.equal((await call("POST","/profile","another",{firstName:"a",lastName:"B",groupId})).code,409);
assert.equal(registered.code,200);
assert.equal(files.get('users/new_student').groupName,'Eagles Team Number 7');
assert.equal(files.get('users/new_student').approvalStatus,'pending');
assert.equal((await call('POST','/profile','new_student',{firstName:'A',lastName:'B',groupId})).code,200);
assert.equal((await call('PATCH','/admin/students/:uid','teacher',{groupId},{uid:'legacy'})).code,403);
assert.equal((await call('PATCH','/admin/students/:uid','admin',{groupName:'Admin-invented'},{uid:'legacy'})).code,400);
assert.equal((await call('PATCH','/admin/students/:uid','admin',{groupId:'g_fake'},{uid:'legacy'})).code,409);
assert.equal((await call('PATCH','/admin/students/:uid','admin',{groupId},{uid:'legacy'})).code,200);
assert.equal(files.get('users/legacy').groupName,'Eagles Team Number 7');
assert.equal((await call('DELETE','/admin/groups/:id','teacher',{}, {id:groupId})).code,403);
assert.equal((await call('DELETE','/admin/groups/:id','admin',{}, {id:groupId})).code,200);
assert.equal((await call('GET','/groups',null)).body.groups.length,0);
assert.equal(files.get('users/new_student').groupName,'Eagles Team Number 7');
assert.equal(files.get('users/legacy').groupName,'Eagles Team Number 7');
assert.equal((await call('POST','/profile','after_delete',{firstName:'A',lastName:'B',groupId})).code,409);
assert.equal((await call('DELETE','/admin/groups/:id','admin',{}, {id:groupId})).code,404);

const account=readFileSync(new URL('../public/account.html',import.meta.url),'utf8');
const dashboard=readFileSync(new URL('../public/student-dashboard.html',import.meta.url),'utf8');
const admin=readFileSync(new URL('../public/admin.html',import.meta.url),'utf8');
const adminJs=readFileSync(new URL('../public/admin.js',import.meta.url),'utf8');
for (const page of [account,dashboard]) assert(page.includes('name="groupId"') && page.includes('group-select.js'));
for (const id of ['addGroupForm','newGroupName','groupList','groupMessage']) assert(admin.includes(`id="${id}"`));
assert(!adminJs.includes('groupName: group.value'));
assert(adminJs.includes('changes.groupId = group.value'));
console.log('Study Groups v1.6.1 PASS: admin-only CRUD, unique names, validated registration, legacy retention, admin reassignment, UI wiring (mocked Firestore)');
