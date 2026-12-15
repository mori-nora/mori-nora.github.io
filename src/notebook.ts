import {clearInk,fadeDeleted,ink} from './motion';
import {markdown,summary} from './markdown';
import {tools} from './excerpt-actions';
type Note = {
  id:string; kind:string; createdAt:string; body:string; tags:string[];
  [key:string]:string|string[];
};
const get = <T extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<T>(selector)!;
const dialog=get<HTMLDialogElement>('#notebook');
const form=get<HTMLFormElement>('#editor');
const heading=get('#nb-title');
const error=get('#nb-error');
const choices=get('#choices');
const saved=get('#saved');
const titles:Record<string,string>={};
let current:Note|undefined;
let kind='';
const field=(name:string)=>form.elements.namedItem(name) as HTMLInputElement;
const pad=(n:number)=>String(n).padStart(2,'0');
function timestamp(){
  const d=new Date();
  const offset=-d.getTimezoneOffset();
  const local=new Date(d.getTime()+offset*60000).toISOString().slice(0,19);
  return local+(offset<0?'-':'+')+pad(Math.floor(Math.abs(offset)/60))+':'+pad(Math.abs(offset)%60);
}
const display=(iso:string)=>iso.slice(0,19).replace('T',' ');

// Only the device's working copies go here. Published entries remain Markdown.
function useStore(mode:IDBTransactionMode, run:(store:IDBObjectStore)=>IDBRequest){
  return new Promise<any>((resolve,reject)=>{
    const request=indexedDB.open('sylva-notebook',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('notes',{keyPath:'id'});
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      const tx=db.transaction('notes',mode);
      const result=run(tx.objectStore('notes'));
      tx.oncomplete=()=>{db.close();resolve(result.result)};
      tx.onabort=()=>{db.close();reject(tx.error)};
    };
  });
}
// Saving may replace the row that opened the dialog. Recover its keyboard target.
let opener:HTMLElement|null=null;
let openerKey:string|undefined;
function restoreFocus(){
  if(opener && !opener.isConnected && openerKey){
    const row=Array.from(document.querySelectorAll<HTMLElement>('[data-entry-key]'))
      .find(el=>el.dataset.entryKey===openerKey && !el.hidden);
    const action=opener.dataset.action;
    const next=row?.querySelector<HTMLElement>(action?'[data-action="'+action+'"]':'.local-open');
    (next||document.querySelector<HTMLElement>('main .new-entry'))?.focus({preventScroll:true});
  }
  opener=null;
}
let viewId=0;
function show(view:HTMLElement,title:string){
  viewId++;
  clearInk();
  if(!dialog.open){
    opener=document.activeElement as HTMLElement;
    openerKey=opener?.closest<HTMLElement>('[data-entry-key]')?.dataset.entryKey;
  }
  error.textContent='';
  for(const panel of [choices,form,saved]) panel.hidden=panel!==view;
  heading.textContent=title;
  if(!dialog.open) dialog.showModal();
  dialog.scrollTop=0;
  heading.focus({preventScroll:true});
}
function setPreview(group:HTMLElement,preview:boolean){
  const source=group.querySelector('textarea')!;
  const output=group.querySelector<HTMLElement>('.md-preview')!;
  const toggle=group.querySelector('button')!;
  toggle.textContent=preview?'Write':'Preview';
  toggle.setAttribute('aria-expanded',String(preview));
  source.hidden=preview;
  output.hidden=!preview;
  if(preview){
    output.innerHTML=markdown(source.value)||'<em>Nothing to preview yet.</em>';
  }else{
    output.replaceChildren();
  }
}
const groups=form.querySelectorAll<HTMLElement>('.md-field');
groups.forEach(group=>{
  const button=group.querySelector('button')!;
  button.onclick=()=>setPreview(group,button.getAttribute('aria-expanded')!=='true');
});
function edit(type:string,note?:Note){
  groups.forEach(group=>setPreview(group,false));
  dirty=false;
  current=note;
  kind=type;
  get('#editor .primary').textContent=note?'Save changes':'Save on this device';
  const quote=kind==='commonplace';
  form.reset();
  get<HTMLDetailsElement>('#editor details').open=!!(note?.reference||note?.annotation||note?.translation);
  get('#quote-fields').hidden=!quote;
  get('#title-field').hidden=quote;
  get('#source-fields').hidden=!quote&&kind!=='library';
  get('#work-field').hidden=!quote;
  get('#url-field').hidden=kind!=='cabinet';
  get('#title-field span').textContent=kind==='library'?'Book title':'Title';
  get('#body-label').textContent=quote?'Quotation':kind==='library'?'Reading notes (optional)':kind==='cabinet'?'Description (optional)':'Text';
  field('title').required=!quote;
  field('body').required=quote||kind==='marginalia';
  for(const el of form.querySelectorAll<HTMLInputElement>('[name]')){
    el.disabled=!!el.closest('#editor [hidden]');
    if(note?.[el.name]) el.value=String(note[el.name]);
  }
  if(note?.language && !field('language').value){
    const language=get<HTMLSelectElement>('#editor [name=language]');
    language.add(new Option(String(note.language),String(note.language)));
    language.value=String(note.language);
  }
  get('#editor .stamp').textContent=!note?'Local date and time are recorded when you save.':
    note.id.startsWith('excerpt:')?'Changes apply only to this browser.':'Added '+display(note.createdAt);
  show(form,(note?'Edit ':'New ')+titles[type]);
}
function addText(parent:HTMLElement,tag:string,text:string,cls=''){
  const el=document.createElement(tag);
  el.textContent=text;
  el.className=cls;
  parent.append(el);
  return el;
}
function formatted(parent:HTMLElement,source:string,tag='div'){
  const node=addText(parent,tag,'','markdown');
  node.innerHTML=markdown(source);
  return node;
}
function read(note:Note,justSaved=false){
  current=note;
  show(saved,(justSaved?'Saved · ':'Local · ')+titles[note.kind]);
  get('#another').hidden=note.kind!=='commonplace';
  get('#saved .stamp').textContent=note.createdAt?'Added '+display(note.createdAt):'Saved on this device';
  const record=get('#record');
  record.replaceChildren();
  if(note.title) addText(record,'h3',String(note.title));
  if(note.body) formatted(record,note.body).lang=String(note.language||'');
  const source=[note.author,note.work,note.reference].filter(Boolean).join(' · ');
  if(source) addText(record,'p',source);
  if(note.url&&/^https?:\/\//i.test(String(note.url))){
    const link=addText(record,'a',String(note.url)) as HTMLAnchorElement;
    link.href=String(note.url);
    link.target='_blank';
    link.rel='noopener noreferrer';
  }
  for(const key of ['translation','annotation']){
    if(!note[key])continue;
    addText(record,'p',key==='translation'?'Translation':'Personal annotation');
    formatted(record,String(note[key]));
  }
  addText(record,'p',[note.category,...note.tags].filter(Boolean).join(' · '));
  const link=get<HTMLAnchorElement>('#visit');
  link.href='/'+note.kind+'/';
  link.textContent='View '+note.kind[0].toUpperCase()+note.kind.slice(1)+' →';
  if(justSaved)ink(heading,true);
}
function makeRow(note:Note,archive=false){
  const el=document.createElement('article');
  el.className='entry device';
  el.dataset.entryKey=note.id;
  el.dataset.author=String(note.author||'');
  el.dataset.category=String(note.category||'');
  el.dataset.date=note.createdAt;
  const excerpt=summary(note.body);
  el.dataset.search=[excerpt,note.author,note.work,note.reference,...note.tags].join(' ').toLowerCase();
  const button=document.createElement('button');
  button.className='local-open';
  button.onclick=()=>read(note);
  if(note.id.startsWith('excerpt:')){
    button.onclick=()=>location.assign('/commonplace/'+encodeURIComponent(note.id.slice(8))+'/');
  }
  el.append(button);
  const label=addText(button,'span','Local · '+(note.category||titles[note.kind]),'device-label');
  if(note.createdAt) addText(label,'time',display(note.createdAt)).setAttribute('datetime',note.createdAt);
  addText(button,'blockquote',String(note.title||excerpt));
  const credit=[note.author,note.work].filter(Boolean).join(' · ');
  if(credit) addText(button,'div',credit,'credit');
  if(note.tags.length) addText(button,'div',note.tags.join('  ·  '),'tags');
  if(archive) el.append(actions(note));
  return el;
}
const published=Array.from(document.querySelectorAll<HTMLElement>('[data-original]'),element=>{
  const note:Note=JSON.parse(element.dataset.original!);
  element.dataset.entryKey=note.id;
  const parent=element.parentElement!;
  const detail=parent.classList.contains('reading');
  return {note,element,parent,detail,initial:detail?element.innerHTML:''};
});
function actions(note:Note){
  const bar=tools(()=>edit('commonplace',note),()=>removeNote(note));
  if(note.id.startsWith('excerpt:') && !('original' in note)){
    addText(bar,'button','Revert to original').onclick=async()=>{
      if(!confirm('Discard local edits and restore the original excerpt?'))return;
      await change(note,true);
    };
    addText(bar,'button','Export').onclick=()=>exportNote(note);
  }
  return bar;
}
const pending=new Set<string>();
async function change(note:Note,erase=false,deleting=false){
  if(pending.has(note.id))return;
  pending.add(note.id);
  const fromDialog=dialog.open;
  const row=Array.from(document.querySelectorAll<HTMLElement>('[data-entry-key]'))
    .find(el=>el.dataset.entryKey===note.id)??null;
  try{
    await useStore('readwrite',s=>erase?s.delete(note.id):s.put(note));
    if(fromDialog){
      clearInk();
      dialog.close();
    }else if(deleting)await fadeDeleted(row);
    await refresh();
    if(fromDialog && !dialog.open)restoreFocus();
  }catch{
    alert('Could not update this entry. Check browser storage permissions and try again.');
  }finally{pending.delete(note.id)}
}
async function removeNote(note:Note){
  if(note.kind!=='commonplace'){
    if(confirm('Delete this local entry? This cannot be undone.')) await change(note,true,true);
    return;
  }
  if(!confirm('Move this excerpt to Recently deleted on this device? You can restore it from Commonplace.'))return;
  await change({...note,deleted:'yes'},false,true);
}
function restore(note:Note){
  const {deleted,...rest}=note;
  return change(rest,!!rest.original);
}
function updateDeleted(notes:Note[]){
  const deleted=get('#deleted');
  if(!deleted)return;
  const rows=deleted.querySelector('div')!;
  rows.replaceChildren();
  for(const note of notes.filter(n=>n.deleted)){
    const row=addText(rows,'p','');
    addText(row,'span',[note.author,summary(note.body).slice(0,60)].filter(Boolean).join(' · '));
    addText(row,'button','Restore').onclick=()=>restore(note);
    if(!note.id.startsWith('excerpt:')){
      const erase=addText(row,'button','Delete forever');
      erase.dataset.action='delete';
      erase.onclick=()=>{
        if(confirm('Permanently delete this local excerpt? This cannot be undone.'))change(note,true);
      };
    }
  }
  deleted.hidden=!rows.childElementCount;
}
function renderDetail(box:HTMLElement,note:Note){
  box.replaceChildren();
  if(note.deleted){
    const msg=addText(box,'div','Deleted on this device.','deleted-message');
    addText(msg,'button','Restore').onclick=()=>restore(note);
    return;
  }
  const head=addText(box,'div','','heading');
  addText(head,'div','Local · '+note.category,'label');
  addText(head,'h1',String(note.work||note.author||'Excerpt'));
  addText(head,'p',[note.author,note.reference].filter(Boolean).join(' · '));
  const quote=formatted(box,note.body,'blockquote');
  quote.classList.add('edited-text');
  quote.lang=String(note.language);
  for(const key of ['translation','annotation']){
    if(!note[key])continue;
    const section=addText(box,'section','',key==='annotation'?'note':'');
    addText(section,'h2',key==='annotation'?'Personal annotation':'Translation');
    formatted(section,String(note[key]));
  }
  const tags=addText(box,'div','','tags');
  for(const tag of note.tags){
    const link=addText(tags,'a',tag) as HTMLAnchorElement;
    link.href='/commonplace/?q='+encodeURIComponent(tag);
  }
  if(note.createdAt)addText(box,'p','Collected '+display(note.createdAt),'label');
  box.append(actions(note));
}
let firstRule=true;
function syncOriginals(notes:Note[]){
  const copies=new Map(notes.map(n=>[n.id,n]));
  for(const {note,element,parent,detail,initial} of published){
    const copy=copies.get(note.id);
    if(detail){
      if(copy){renderDetail(element,copy);continue}
      element.innerHTML=initial;
    }else{
      if(copy){element.remove();continue}
      if(!element.isConnected){
        if(parent.id==='entries')parent.append(element);
        else parent.querySelector('h2')!.after(element);
      }
      if(parent.id!=='entries')continue;
    }
    element.querySelector('.entry-tools')?.remove();
    element.append(actions({...note,original:'yes'}));
  }
}

async function refresh(){
  let notes:Note[];
  try{notes=await useStore('readonly',s=>s.getAll())}
  catch{error.textContent='Unable to read local entries. Check your browser’s storage permissions.';return}
  notes.sort((a,b)=>(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0));
  document.querySelectorAll('.device').forEach(el=>el.remove());
  syncOriginals(notes);
  const rule=get('.reading .entry-tools');
  if(rule && firstRule){
    rule.classList.add('first-rule');
    firstRule=false;
  }
  updateDeleted(notes);
  notes=notes.filter(n=>!n.deleted);
  document.querySelectorAll<HTMLElement>('[data-recent]').forEach(box=>{
    const matches=notes.filter(n=>n.kind===box.dataset.recent).slice(0,3);
    box.querySelector('h2')!.after(...matches.map(n=>makeRow(n)));
    box.querySelectorAll<HTMLElement>('article').forEach((el,i)=>el.hidden=i>=3);
    const empty=box.querySelector<HTMLElement>('.still');
    if(empty) empty.hidden=!!box.querySelector('article');
  });
  const list=get('#entries');
  if(list){
    list.prepend(...notes.filter(n=>n.kind==='commonplace').map(n=>makeRow(n,true)));
    document.dispatchEvent(new Event('archivechange'));
  }
  const section=get('[data-section]');
  if(section){
    section.prepend(...notes.filter(n=>n.kind===section.dataset.section).map(n=>makeRow(n)));
    get('.blank > i').hidden=!!section.children.length;
  }
}
choices.querySelectorAll('button').forEach(btn=>{
  const type=btn.dataset.kind!;
  titles[type]=btn.firstChild!.textContent!.trim();
  btn.onclick=()=>edit(type);
});
document.querySelectorAll<HTMLButtonElement>('.new-entry').forEach(btn=>{
  btn.onclick=()=>btn.dataset.default?edit(btn.dataset.default):show(choices,'New entry');
});
function close(){
  if(!form.hidden && dirty && !confirm('Discard unsaved changes?'))return;
  ink(dialog,false);
  dialog.close();
  restoreFocus();
  dirty=false;
}
let dirty=false;
form.oninput=()=>dirty=true;
dialog.oncancel=e=>{e.preventDefault();close()};
get('#nb-close').onclick=close;
form.onsubmit=async e=>{
  e.preventDefault();
  const values=Object.fromEntries(Array.from(new FormData(form),([k,v])=>[k,String(v).trim()]).filter(([,v])=>v));
  // Preserve indentation and Markdown hard breaks in the original source.
  for(const key of ['body','translation','annotation']){
    if(values[key])values[key]=field(key).value;
  }
  if(!field('url').disabled && !field('url').validity.valid){
    error.textContent='Enter a web address beginning with https:// or http://.';
    field('url').focus();
    return;
  }
  if((field('title').required&&!values.title)||(field('body').required&&!values.body)){
    const missing=field('title').required&&!values.title?'title':'body';
    error.textContent='Please complete the required fields.';
    if(missing==='body')setPreview(field('body').closest<HTMLElement>('.md-field')!,false);
    field(missing).focus();
    return;
  }
  if(values.language==='auto') values.language=/\p{Script=Han}/u.test(values.body)?'zh-Hans':'en';
  const note:Note={body:'',...values,kind,id:current?.id??crypto.randomUUID(),
    createdAt:current?.createdAt??timestamp(),tags:[...new Set((values.tags||'').split(/[,，、]/).map(s=>s.trim()).filter(Boolean))]};
  if(current?.translationLanguage && note.translation) note.translationLanguage=current.translationLanguage;
  const submit=get<HTMLButtonElement>('#editor .primary');
  if(submit.disabled)return;
  const submittedView=viewId;
  submit.disabled=true;
  try{
    await useStore('readwrite',s=>s.put(note));
  }catch{
    if(submittedView===viewId)error.textContent='Could not save. Check storage permissions and available space. Your text is still here.';
    return;
  }finally{submit.disabled=false}
  // A delayed write must not reopen a dismissed dialog or replace a newer editor.
  if(dialog.open && submittedView===viewId){
    dirty=false;
    read(note,true);
  }
  await refresh();
};
get('#edit').onclick=()=>edit(current!.kind,current);
get('#remove').onclick=()=>removeNote(current!);
get('#export').onclick=()=>exportNote(current!);
function exportNote(note:Note){
  const {id,kind,body,createdAt,...rest}=note;
  const meta={...(kind==='commonplace'?{}:{section:kind}),...rest,collected:createdAt.slice(0,10)||null,...(createdAt.length>10?{createdAt}:{})};
  const yaml=Object.entries(meta).map(([k,v])=>k+': '+JSON.stringify(v)).join('\n');
  const file=new Blob(['---\n'+yaml+'\n---\n\n'+body+'\n'],{type:'text/markdown;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(file);
  a.download=id.startsWith('excerpt:')?id.slice(8)+'.md':kind+'-'+createdAt.slice(0,10)+'-'+id.slice(0,8)+'.md';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
};
refresh();
window.addEventListener('pageshow',e=>{if(e.persisted) refresh()});
