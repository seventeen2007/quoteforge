/* A dependency-free DOM contract smoke test. It checks the real app script
   against the real HTML IDs, not CSS layout or browser-specific behavior. */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
class Elem{
  constructor(tag='div'){this.tag=tag;this.children=[];this.value='';this._text='';this.attrs={};this.events={};this.disabled=false;this.hidden=false;this.className='';this.classList={add:(x)=>this.classes.add(x),remove:(x)=>this.classes.delete(x)};this.classes=new Set();}
  set textContent(x){this._text=String(x);this.children=[];} get textContent(){return this._text+this.children.map(x=>x.textContent).join(' ');}
  append(...items){for(const x of items){x.parent=this;this.children.push(x);}}
  replaceChildren(...items){this.children=[];this._text='';this.append(...items);}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,fn){this.events[k]=fn;}
  click(){return this.events.click?.({target:this});}
  dispatch(k){return this.events[k]?.({target:this});}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
  focus(){this.focused=true;}
  querySelectorAll(sel){const all=[]; const rec=x=>{if(sel==='input[aria-label$="description"]'&&x.tag==='input'&&x.attrs['aria-label']?.endsWith('description'))all.push(x);for(const ch of x.children)rec(ch);};rec(this);return all;}
}
function harness(){
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const nodes={};
  for(const [,tag,id] of html.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"/gi))nodes[id]=new Elem(tag);
  nodes.preview.append(nodes.paper);
  const body=new Elem('body');
  const document={body,getElementById:id=>nodes[id]??null,createElement:tag=>new Elem(tag),querySelector:sel=>sel==='#preview .invalid'?(nodes.preview.children.find(e=>e.className==='invalid')||null):null};
  let prints=0,confirm=true,download=null;
  const window={QuoteForge:require('../core.js'),print:()=>prints++,confirm:()=>confirm,addEventListener(){}};
  const context=vm.createContext({window,document,Blob:class{constructor(data){download=data.join('');}},URL:{createObjectURL:()=> 'blob:mock',revokeObjectURL(){}},setTimeout:f=>f()});
  vm.runInContext(fs.readFileSync(path.join(root,'app.js'),'utf8'),context);
  return {nodes,body,get prints(){return prints;},get download(){return download;},setConfirm:x=>confirm=x};
}
test('actual index has both scripts; app entry renders valid sample',()=>{const html=fs.readFileSync(path.join(root,'index.html'),'utf8');assert.match(html,/src="core\.js"/);assert.match(html,/src="app\.js"/);const h=harness();assert.match(h.nodes.paper.textContent,/IDR 617,500/);assert.equal(h.nodes.print.disabled,false);assert.equal(h.nodes.items.children.length,3);});
test('change discount and tax through form events recomputes preview',()=>{const {nodes:n}=harness();n.discount.value='10';n.discount.dispatch('input');n.tax.value='11';n.tax.dispatch('input');assert.match(n.paper.textContent,/IDR 649,350/);});
test('invalid field clears preview and disables export and print; repair restores',()=>{const {nodes:n}=harness();n.tax.value='101';n.tax.dispatch('input');assert.equal(n.print.disabled,true);assert.equal(n.export.disabled,true);assert.equal(n.paper.hidden,true);assert.match(n.preview.textContent,/outside supported range/);n.tax.value='0';n.tax.dispatch('input');assert.equal(n.print.disabled,false);assert.equal(n.paper.hidden,false);});
test('add line, edit all line fields, remove line',()=>{const {nodes:n}=harness();n.add.click();assert.equal(n.items.children.length,4);const r=n.items.children[3];assert.equal(n.export.disabled,true);for(const [i,s] of ['Small work','2','100'].entries()){const input=r.children[i].children[0];input.value=s;input.dispatch('input');}assert.match(n.paper.textContent,/IDR 617,690/);r.children[3].click();assert.equal(n.items.children.length,3);assert.match(n.paper.textContent,/IDR 617,500/);});
test('export actual JSON then import valid modified file',async()=>{const h=harness(),n=h.nodes;n.export.click();const data=JSON.parse(h.download);assert.equal(data.number,'QF-2027-001');data.number='TEST-2';const content=JSON.stringify(data);n.file.files=[{size:content.length,text:async()=>content}];await n.file.dispatch('change');assert.match(n.paper.textContent,/TEST-2/);});
test('invalid import leaves current document intact',async()=>{const {nodes:n}=harness();n.file.files=[{size:2,text:async()=>'{'}];await n.file.dispatch('change');assert.match(n.feedback.textContent,/invalid JSON/);assert.match(n.paper.textContent,/QF-2027-001/);});
test('reset confirmation preserves dirty edits if cancelled',()=>{const h=harness(),n=h.nodes;n.number.value='EDITED';n.number.dispatch('input');h.setConfirm(false);n.reset.click();assert.equal(n.number.value,'EDITED');h.setConfirm(true);n.reset.click();assert.equal(n.number.value,'');assert.equal(n.print.disabled,true);});
test('print action only dispatched when document valid',()=>{const h=harness(),n=h.nodes;n.print.click();assert.equal(h.prints,1);n.number.value='';n.number.dispatch('input');n.print.click();assert.equal(h.prints,1);});
test('imported HTML is rendered only as text',async()=>{const {nodes:n}=harness(),data=require('../core.js').sample();data.seller='<img src=x onerror=alert(1)>';const content=JSON.stringify(data);n.file.files=[{size:content.length,text:async()=>content}];await n.file.dispatch('change');assert.match(n.paper.textContent,/<img src=x onerror=alert\(1\)>/);assert.doesNotMatch(fs.readFileSync(path.join(root,'app.js'),'utf8'),/\.innerHTML\s*=/);});
