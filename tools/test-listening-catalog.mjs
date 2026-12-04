import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import vm from "node:vm";

const require=createRequire(new URL("../server/listening-routes.js",import.meta.url));
const rows=new Map(), routes=new Map(), guards=[];
const authorize=()=>{};
const router={use:fn=>guards.push(fn),get:(p,fn)=>routes.set("GET",fn),put:(p,fn)=>routes.set("PUT",fn)};
function query(level=null,after=""){
  return {
    doc:id=>({id}),where:(_,op,v)=>{assert.equal(op,"==");return query(v,after);},
    orderBy(){return this;},startAfter:id=>query(level,id),
    limit:n=>({get:async()=>({docs:[...rows].sort(([a],[b])=>a.localeCompare(b))
      .filter(([id,v])=>id>after && (!level || v.level===level)).slice(0,n)
      .map(([id,v])=>({id,data:()=>v}))})})
  };
}
const db={collection:()=>query(),runTransaction:fn=>fn({
  get:async ref=>({data:()=>rows.get(ref.id)}),set:(ref,obj)=>rows.set(ref.id,obj)
})};
const mocks={express:{Router:()=>router},"firebase-admin/firestore":{FieldPath:{documentId:()=>"__name__"}},
  "./firebase":{db},"./live-lobby-routes":{authorize}};
vm.runInNewContext(readFileSync(new URL("../server/listening-routes.js",import.meta.url),"utf8"),
  {module:{},URL,require:k=>mocks[k]||require(k)});
assert(guards.includes(authorize));
const id="01234567-0000-4000-8000-000000000000";
const base={title:"Listening activity",level:"A1",url:"https://example.org/material",version:0};
async function call(method,{role="admin",body=base,filter={}}={}){
  const res={code:200,status(c){this.code=c;return this;},json(payload){this.payload=payload;}};
  await routes.get(method)({params:{id},profile:{role},query:filter,body},res);
  return res;
}
assert.equal((await call("PUT",{role:"student"})).code,403);
for(const level of ["",null,"D1"])assert.equal((await call("PUT",{body:{...base,level}})).code,400);
assert.equal((await call("PUT",{body:{...base,url:"http://example.org"}})).code,400);
assert.equal((await call("PUT")).code,200);
assert.equal((await call("PUT")).code,409);
for(const [i,level] of ["A1","A2","B1","B2","C1","C2"].entries()){
  assert.equal((await call("PUT",{body:{...base,level,version:i+1}})).code,200);
  const view=(await call("GET",{role:"student",filter:{level}})).payload;
  assert.equal(view.admin,false);assert.equal(view.items[0].level,level);
}
assert.equal((await call("GET",{filter:{level:"A1"}})).payload.items.length,0);
assert.equal((await call("GET",{filter:{level:"invalid"}})).code,400);
