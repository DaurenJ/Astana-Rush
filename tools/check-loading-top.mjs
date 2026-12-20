import assert from 'node:assert/strict';
const S=new Map();
globalThis.localStorage={getItem:k=>S.get(k)||null,setItem:(k,v)=>S.set(k,v)};
Object.defineProperty(globalThis,'navigator',{value:{language:'ru-RU'},configurable:true});
class Element{
 constructor(){this.children=[];this.textContent='';this.hidden=false;this.isConnected=true;}
 replaceChildren(...x){this.children=x;}
 append(...x){this.children.push(...x);}
 querySelector(s){return this[s];}
}
globalThis.document={documentElement:{},createElement:()=>new Element()};
const {loadTop5,cachedTop5}=await import('../src/leaderboard.js');
const {showLoadingTop}=await import('../src/loadingTop.js');
const root=new Element();for(const k of ['h2','ol','p'])root[k]=new Element();
assert.equal(cachedTop5(),null);
let reads=0;
globalThis.fetch=async(url,options)=>{
 assert(url.includes('firestore.googleapis.com'));
 assert(url.includes(':runQuery'));
 const q=JSON.parse(options.body).structuredQuery;
 assert.equal(q.limit,5);assert.equal(q.orderBy[0].field.fieldPath,'dist');
 assert(!options.headers.Authorization,'read-only preview must not sign in');
 reads++;
 return {ok:true,json:async()=>Array.from({length:6},(_,i)=>({document:{name:'scores/private-'+i,fields:{name:{stringValue:i===0?'A<da>':'Runner '+i},dist:{integerValue:String(10000-i*100)},earn:{integerValue:'100'}}}}))};
};
const rows=await loadTop5();assert.equal(rows.length,5);assert.deepEqual(rows[0],{name:'Ada',dist:10000});
assert.deepEqual(cachedTop5(),rows);
await showLoadingTop(root);
assert.equal(reads,2);assert.equal(root.ol.children.length,5);
assert.equal(root.ol.children[0].children[1].textContent,'Ada');
assert.equal(root.p.hidden,true);
globalThis.fetch=async()=>{throw Error('offline');};
await showLoadingTop(root);assert.equal(root.ol.children.length,5);assert.equal(root.p.hidden,false);
S.clear();await showLoadingTop(root);assert.equal(root.p.hidden,false);
assert.match(root.p.textContent,/қолжетімсіз|недоступен|unavailable/);
root.isConnected=false;
await showLoadingTop(root);
console.log('OK: top-five-only read, safe public names, cached/offline fallback and detached loader');
