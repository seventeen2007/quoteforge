(function () {
  'use strict';
  const Q = window.QuoteForge, $ = id => document.getElementById(id);
  const fields = ['number','issueDate','validUntil','currency','seller','sellerDetails','buyer','buyerDetails','discount','tax','notes'];
  let state = Q.sample(), current = null, dirty = false;
  const feedback = msg => { $('feedback').textContent = msg; };
  function el(tag, text, cls) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function addElement(parent, tag, text, cls) { const e = el(tag, text, cls); parent.append(e); return e; }
  function renderRows() {
    const area = $('items');
    area.replaceChildren();
    state.items.forEach((item, index) => {
      const row = addElement(area, 'div', null, 'item-row');
      [['description','Description','text',180],['quantity','Qty','decimal',24],['unitPrice','Unit price','decimal',24]].forEach(([key,title,mode,max])=>{
        const lab = addElement(row,'label',title);
        const input = addElement(lab,'input');
        input.value = item[key];
        input.maxLength = max;
        input.inputMode = mode;
        input.required = true;
        input.setAttribute('aria-label', 'Line ' + (index+1) + ' ' + title.toLowerCase());
        if (key === 'description') input.placeholder = 'Product or service';
        input.addEventListener('input', () => { state.items[index][key] = input.value; dirty = true; update(); });
      });
      const remove = addElement(row,'button','×','remove');
      remove.type = 'button'; remove.disabled = state.items.length === 1;
      remove.setAttribute('aria-label','Remove line '+(index+1));
      remove.addEventListener('click',()=>{ if(state.items.length===1)return; state.items.splice(index,1);dirty=true;renderRows();update();const next=area.querySelectorAll('input[aria-label$="description"]')[Math.min(index,state.items.length-1)]; if(next)next.focus();});
    });
    $('add').disabled = state.items.length >= Q.MAX_ITEMS;
  }
  function renderForm() {
    fields.forEach(key => { $(key).value = state[key]; });
    renderRows(); update();
  }
  function update() {
    const old = document.querySelector('#preview .invalid');
    if (old) old.remove();
    const paper = $('paper'); paper.replaceChildren();
    let result;
    try { result = Q.calculate(state); }
    catch (error) {
      current = null;
      document.body.classList.add('invalid-quote');
      $('print').disabled = $('export').disabled = true;
      $('status').textContent = 'Needs attention';
      paper.hidden = true;
      addElement($('preview'), 'div', error.message, 'invalid');
      return;
    }
    current = result;
    document.body.classList.remove('invalid-quote');
    $('print').disabled = $('export').disabled = false;
    $('status').textContent = 'Ready to print';
    paper.hidden = false;
    const q = result.quote, money = n => Q.format(n,q.currency);
    const head = addElement(paper,'div',null,'paper-heading');
    const left = addElement(head,'div'); addElement(left,'span','PRICE PROPOSAL','quote-kicker'); addElement(left,'h2','Quotation');
    const meta = addElement(head,'div',null,'meta');addElement(meta,'strong',q.number);
    addElement(meta,'span','Issued: '+q.issueDate); if(q.validUntil)addElement(meta,'span','Valid until: '+q.validUntil);
    addElement(meta,'span',q.currency);
    const parties = addElement(paper,'div',null,'party-grid');
    [['From',q.seller,q.sellerDetails],['To',q.buyer,q.buyerDetails]].forEach(([title,name,details])=>{
      const p=addElement(parties,'section',null,'party');addElement(p,'h3',title);addElement(p,'strong',name);
      if(details)addElement(p,'p',details,'pre');
    });
    const table = addElement(paper,'table');table.setAttribute('aria-label','Itemised quotation');
    const tr=addElement(addElement(table,'thead'),'tr');
    ['Description','Qty','Unit price','Amount'].forEach(text=>{const th=addElement(tr,'th',text);th.scope='col';});
    const tbody=addElement(table,'tbody');
    result.lines.forEach(line=>{const row=addElement(tbody,'tr');[line.description,line.quantity,money(line.price),money(line.amount)].forEach(t=>addElement(row,'td',t));});
    const totals=addElement(paper,'div',null,'totals');
    [['Subtotal',money(result.subtotal)],['Discount ('+q.discount+'%)','− '+money(result.discount)],['Tax ('+q.tax+'%)',money(result.tax)],['Total',money(result.total)]].forEach(([label,value],i)=>{
      const row=addElement(totals,'div',null,'total-line'+(i===3?' grand':''));addElement(row,'span',label);addElement(row,'strong',value);
    });
    if(q.notes){const notes=addElement(paper,'section',null,'notes');addElement(notes,'h3','Notes & terms');addElement(notes,'p',q.notes,'pre');}
    addElement(paper,'div','Quotation only · not a payment receipt','paper-foot');
  }
  function replace(next, description) {
    if(dirty && !window.confirm('Replace the current quote? Unsaved edits will be lost.')) return false;
    state = next; dirty = false; renderForm(); feedback(description); return true;
  }
  fields.forEach(key=>$(key).addEventListener('input',()=>{state[key]=$(key).value;dirty=true;update();}));
  $('add').addEventListener('click',()=>{if(state.items.length>=Q.MAX_ITEMS)return;state.items.push({description:'',quantity:'1',unitPrice:'0'});dirty=true;renderRows();update();const fields=$('items').querySelectorAll('input[aria-label$="description"]');fields[fields.length-1].focus();});
  $('demo').addEventListener('click',()=>replace(Q.sample(),'Synthetic demo loaded.'));
  $('reset').addEventListener('click',()=>replace(Q.blank(),'New blank quotation.'));
  $('import').addEventListener('click',()=>$('file').click());
  $('file').addEventListener('change',async()=>{
    const file=$('file').files[0];$('file').value='';if(!file)return;
    try{if(file.size>250000)throw Error('Import: maximum 250 KB document');const next=Q.parseJSON(await file.text());replace(next,'Quotation imported locally.');}
    catch(error){feedback(error.message);}
  });
  $('export').addEventListener('click',()=>{
    if(!current)return;
    const blob=new Blob([JSON.stringify(current.quote,null,2)+'\n'],{type:'application/json'});
    const url=URL.createObjectURL(blob), a=document.createElement('a');
    a.href=url;a.download=(current.quote.number.replace(/[^A-Za-z0-9_-]/g,'_').slice(0,48)||'quotation')+'.json';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    dirty=false;feedback('Editable JSON exported. Store it somewhere safe.');
  });
  $('print').addEventListener('click',()=>{if(current)window.print();});
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
  renderForm();
})();
