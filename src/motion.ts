const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const tokens=getComputedStyle(root);
// CSS minifiers can serialize 400ms as .4s. Web Animations takes milliseconds.
function duration(speed:string){
  const value=tokens.getPropertyValue('--motion-'+speed).trim();
  return parseFloat(value)*(value.endsWith('ms')?1:1000);
}
const easing=(name:string)=>tokens.getPropertyValue('--ease-'+name).trim();

export function setupTheme(button:HTMLButtonElement){
  let dark=root.dataset.theme==='dark';
  let active:ViewTransition|undefined;
  let settling=0;
  const sync=()=>{
    root.dataset.theme=dark?'dark':'light';
    button.setAttribute('aria-pressed',String(dark));
  };
  const stop=()=>{
    active?.skipTransition();
    active=undefined;
    clearTimeout(settling);
    delete root.dataset.eclipse;
    delete root.dataset.settle;
  };
  sync();
  button.onclick=()=>{
    dark=!dark;
    try{localStorage.setItem('sylva-theme',dark?'dark':'light')}catch{}
    // An interrupted snapshot always commits the latest requested theme.
    const interrupted=!!active;
    stop();
    if(reduced.matches || interrupted){sync();return}
    if(document.startViewTransition && CSS.supports('selector(::view-transition-new(root))')
      && CSS.supports('clip-path','circle(1px at 0 0)')){
      const rect=button.getBoundingClientRect();
      const x=rect.left+rect.width/2, y=rect.top+rect.height/2;
      const radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
      root.style.setProperty('--cx',x+'px');
      root.style.setProperty('--cy',y+'px');
      root.style.setProperty('--radius',Math.ceil(radius+2)+'px');
      root.dataset.eclipse='';
      try{
        const transition=document.startViewTransition(sync);
        active=transition;
        transition.ready.catch(()=>{}); // Rapid taps and navigation can skip a snapshot.
        const done=()=>{if(active===transition){active=undefined;delete root.dataset.eclipse}};
        transition.finished.then(done,done);
        return;
      }catch{stop()}
    }
    sync();
    root.dataset.settle='';
    settling=window.setTimeout(()=>delete root.dataset.settle,duration('slow')+50);
  };
  reduced.addEventListener('change',()=>{stop();sync()});
  window.addEventListener('pagehide',stop);
  window.addEventListener('pageshow',event=>{
    if(!event.persisted)return;
    try{dark=localStorage.getItem('sylva-theme')==='dark'}catch{}
    sync();
  });
}

// A single, short-lived cluster per interaction. No frame loop or permanent canvas.
let cluster:HTMLElement|undefined;
let cleanup=0;
export function clearInk(){
  clearTimeout(cleanup);
  cluster?.remove();
  cluster=undefined;
}
reduced.addEventListener('change',clearInk);
window.addEventListener('pagehide',clearInk);
export function ink(anchor:HTMLElement,gather:boolean){
  clearInk();
  if(reduced.matches || !anchor.animate)return;
  const box=anchor.getBoundingClientRect();
  const layer=document.createElement('span');
  layer.className=gather?'ink-point':'ink-field';
  layer.setAttribute('aria-hidden','true');
  cluster=layer;
  (gather?anchor:document.body).append(layer);
  const life=duration('slow');
  cleanup=window.setTimeout(clearInk,life+20);
  for(let i=0;i<10;i++){
    const grain=document.createElement('i');
    const angle=(i+Math.random()*.5)*Math.PI/5;
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const size=1.3+Math.random()*1.7;
    const reach=14+Math.random()*18;
    // Dismissal starts near the dialog perimeter. Saving ends at the title.
    const edge=Math.min((box.width/2-5)/Math.abs(dx),(box.height/2-5)/Math.abs(dy));
    const x=gather?0:box.left+box.width/2+dx*edge;
    const y=gather?0:box.top+box.height/2+dy*edge;
    Object.assign(grain.style,{left:x+'px',top:y+'px',width:size+'px',height:size*.77+'px'});
    layer.append(grain);
    const move=(d:number)=>'translate('+dx*d+'px,'+(dy*d-d*.19)+'px) rotate('+angle+'rad)';
    grain.animate([
      {opacity:0,transform:move(gather?reach:0)},
      {opacity:.58,offset:gather ? .58 : .22,transform:move(gather?reach*.36:reach*.22)},
      {opacity:0,transform:move(gather?0:reach)}
    ],{duration:life*(gather ? .74 : .95)-Math.random()*55,delay:Math.random()*20,easing:easing('soft'),fill:'both'});
  }
}
export async function fadeDeleted(row:HTMLElement|null){
  if(!row || reduced.matches || !row.animate)return;
  row.inert=true;
  const fade=row.animate([{opacity:1},{opacity:0}],{duration:duration('fast'),easing:easing('soft'),fill:'forwards'});
  await fade.finished.catch(()=>{});
  row.inert=false;
  fade.cancel();
}

export function setupSymbols(){
  const playing=new WeakMap<Element,Animation>();
  function watch(trigger:Element|null,motif:Element|null,frames:Keyframe[]){
    if(!motif?.animate || !trigger)return;
    const symbol=motif;
    function play(){
      if(reduced.matches || playing.get(symbol)?.playState==='running')return;
      playing.set(symbol,symbol.animate(frames,{duration:duration('slow'),easing:easing('soft')}));
    }
    trigger.addEventListener('pointerenter',e=>{if((e as PointerEvent).pointerType==='mouse')play()});
    trigger.addEventListener('pointerdown',play);
    trigger.addEventListener('focusin',e=>{if((e.target as Element).matches(':focus-visible'))play()});
    trigger.addEventListener('click',e=>{if((e as MouseEvent).detail===0)play()});
    reduced.addEventListener('change',()=>playing.get(symbol)?.cancel());
  }
  const find=(selector:string)=>document.querySelector(selector);
  const tilt=(...degrees:number[])=>degrees.map(angle=>({transform:'rotate('+angle+'deg)'}));
  watch(find('.asteroid'),find('.asteroid svg'),[
    {transform:'translate(0,0)'},{transform:'translate(3px,-3px)'},{transform:'translate(0,0)'}
  ]);
  watch(find('.feather'),find('.feather svg'),tilt(0,-8,0));
  watch(find('.laurel'),find('.laurel svg'),tilt(0,5,-2,0));
  watch(find('.chronology'),find('.chronology svg'),tilt(0,7,0));
  const star=find('.star');
  const shine=[{filter:'brightness(1)'},{filter:'brightness(1.38)'},{filter:'brightness(1)'}];
  watch(star,star,shine);
  watch(find('.blank .new-entry'),star,shine);
}
