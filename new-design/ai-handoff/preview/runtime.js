class DCLogic{constructor(p){this.props=p||{};this.state={}}setState(s){Object.assign(this.state,typeof s==='function'?s(this.state):s);this.__r&&this.__r()}renderVals(){return {}}}
(()=>{
const TT=['table','thead','tbody','tfoot','tr','td','th','caption','colgroup','col'];
const re=new RegExp('<(/?)('+TT.join('|')+')(?=[\\s>/])','gi');
const defs={},raw=t=>t.replace(re,'<$1x-$2');
const get=(v,k)=>k.split('.').reduce((a,b)=>a==null?a:a[b],v);
const ev=(e,v)=>{e=e.trim();try{return JSON.parse(e)}catch{}return get(v,e)};
const val=(s,v)=>{const m=s.match(/^\s*\{\{([^}]*)\}\}\s*$/);return m?ev(m[1],v):s.replace(/\{\{([^}]*)\}\}/g,(_,e)=>{const r=ev(e,v);return r==null?'':r})};
function def(n){if(defs[n])return defs[n];const s=SRC[n];const h=s.match(/<helmet>([\s\S]*?)<\/helmet>/);const nodes=[];if(h){const t=document.createElement('template');t.innerHTML=h[1];nodes.push(...t.content.childNodes);document.head.append(...nodes)}
 const b=s.slice(s.indexOf('</helmet>')+9,s.lastIndexOf('</x-dc>'));const t=document.createElement('template');t.innerHTML=raw(b);
 const sc=s.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
 return defs[n]={t:t.content,nodes,C:sc?new Function('DCLogic',sc[1]+';return Component')(DCLogic):DCLogic}}
const live=[];
function mount(n,props,host){const d=def(n),c=new d.C(props),kids=new Map();let q=[];live.push(c);
 const walk=(node,v,out,path)=>{let i=0;for(const x of node.childNodes){const p=path+'/'+i++;
  if(x.nodeType===3){out.append(String(val(x.data,v)??''));continue}if(x.nodeType!==1)continue;
  const g=x.localName;
  if(g==='sc-if'){if(val(x.getAttribute('value'),v))walk(x,v,out,p);continue}
  if(g==='sc-for'){(val(x.getAttribute('list'),v)||[]).forEach((it,j)=>walk(x,{...v,[x.getAttribute('as')]:it},out,p+'#'+j));continue}
  if(g==='dc-import'){let h=kids.get(p);if(!h){h=document.createElement('div');h.style.display='contents';kids.set(p,h);h.__new=1;const pr={};for(const a of x.attributes)if(a.name!=='name'&&!a.name.startsWith('hint'))pr[a.name.replace(/-(\w)/g,(_,c)=>c.toUpperCase())]=val(a.value,v);q.push([x.getAttribute('name'),pr,h])}if(h.__new){h.__new=0;out.append(h)}else{const ph=document.createElement('i');ph.__host=h;out.append(ph)}continue}
  const e=document.createElementNS(x.namespaceURI,g.replace(/^x-/,''));
  for(const a of x.attributes){const r=val(a.value,v);if(a.name.startsWith('on')){const ty=a.name.slice(2);(e.__h=e.__h||{})[ty]=r;e.addEventListener(ty,function(x){const f=this.__h&&this.__h[ty];f&&f(x)})}else if(a.name==='ref'){r&&r(e)}else if(r!=null&&r!==false)e.setAttribute(a.name,r===true?'':r)}
  walk(x,v,e,p);out.append(e)}};
 const patch=(a,b)=>{const A=[...a.childNodes],B=[...b.childNodes];for(let i=0;i<Math.max(A.length,B.length);i++){const x=A[i],y=B[i];if(!y){x.remove();continue}if(y.__host){if(x!==y.__host)x?x.replaceWith(y.__host):a.append(y.__host);continue}if(!x){a.append(y);continue}if(x.nodeType!==y.nodeType||x.nodeName!==y.nodeName||[...kids.values()].includes(x)||!!x.__h!==!!y.__h||x.__h&&Object.keys(x.__h).join()!==Object.keys(y.__h).join()){x.replaceWith(y);continue}if(x.nodeType===3){if(x.data!==y.data)x.data=y.data;continue}if(x.nodeType!==1)continue;for(const t of [...x.attributes])if(!y.hasAttribute(t.name))x.removeAttribute(t.name);for(const t of y.attributes)if(x.getAttribute(t.name)!==t.value)x.setAttribute(t.name,t.value);x.__h=y.__h;patch(x,y)}};let first=1;
 const render=()=>{const f=document.createDocumentFragment();q=[];walk(d.t,c.renderVals(),f,'');if(first){host.replaceChildren(f);first=0}else patch(host,f);q.forEach(a=>mount(...a))};
 render();c.__r=render;c.componentDidMount&&c.componentDidMount()}
// Links between screens change the page inside this document, wrapped in a view transition, the way the
// Next.js app will (client-side navigation). Before the swap it sends 'rr:navigate' {from, to}.
const page=()=>decodeURIComponent(location.pathname.split('/').pop()).replace('.dc.html','');
let cur=null;
const show=(n)=>{for(const c of live.splice(0).reverse())try{c.componentWillUnmount&&c.componentWillUnmount()}catch(e){console.error(e)}
 if(cur&&cur!==n&&defs[cur]){defs[cur].nodes.forEach(x=>x.remove());delete defs[cur]}
 cur=n;const t=SRC[n].match(/<title>([\s\S]*?)<\/title>/);if(t)document.title=t[1];
 document.body.innerHTML='<div id="r"></div>';scrollTo(0,0);mount(n,{},document.getElementById('r'))};
const go=(n,push)=>{if(n===cur)return;window.dispatchEvent(new CustomEvent('rr:navigate',{detail:{from:cur,to:n}}));
 const run=()=>{if(push)history.pushState(null,'',encodeURIComponent(n)+'.dc.html');show(n)};
 if(document.startViewTransition&&!matchMedia('(prefers-reduced-motion: reduce)').matches)document.startViewTransition(run);else run()};
document.addEventListener('click',e=>{if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 const a=e.target.closest&&e.target.closest('a[href]');if(!a||a.target&&a.target!=='_self')return;
 const u=new URL(a.href,location.href);if(u.origin!==location.origin||!u.pathname.endsWith('.dc.html'))return;
 const n=decodeURIComponent(u.pathname.split('/').pop()).replace('.dc.html','');if(!SRC[n])return;e.preventDefault();go(n,true)});
addEventListener('popstate',()=>{if(SRC[page()])go(page(),false)});
document.addEventListener('DOMContentLoaded',()=>show(page()));
})();
