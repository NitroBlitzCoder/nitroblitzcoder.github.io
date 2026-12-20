import {mountRoom} from './room.js';
import {createStudies} from './studies.js';

const exhibition=mountRoom();

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const studies = createStudies(reduced);
const projects = document.querySelector('.projects');
const choices = document.querySelectorAll('[data-layout]');
const narrow = matchMedia('(max-width:1080px)');
function layout(list) {
  projects.classList.toggle('list',list);
  choices.forEach(b=>b.setAttribute('aria-pressed',(b.dataset.layout==='list')===list));
}
narrow.addEventListener('change',()=>{if(narrow.matches)layout(true)});
for(const b of choices) b.addEventListener('click',()=>{
  if(b.getAttribute('aria-pressed')==='true')return;
  const cards=[...projects.children];
  const before=cards.map(a=>a.getBoundingClientRect());
  layout(b.dataset.layout==='list');
  if(reduced.matches)return;
  cards.forEach((a,i)=>{
    const after=a.getBoundingClientRect();
    a.animate([{transform:'translate('+(before[i].x-after.x)+'px,'+(before[i].y-after.y)+'px)',opacity:.2},{transform:'none',opacity:1}],
      {duration:420,easing:'cubic-bezier(.22,.8,.22,1)'});
  });
});

const pageTitle = document.title;
const dialogs = [...document.querySelectorAll('dialog')];
const fromHash = hash => dialogs.find(el=>'#'+el.id===hash);
const current = () => dialogs.find(d=>d.open);
let origin, entrance, transition;
const ease='cubic-bezier(.22,.7,.19,1)';

function stopTransition() {
  if(!transition)return;
  const {animations,dialog}=transition;
  clearTimeout(transition.timer);
  transition=null;
  for(const a of animations)a.cancel();
  dialog.classList.remove('transit');
}

// The two openings share the same photograph, source rectangle and destination.
// A clipped print turns over. A mounted print fills the lens before the study.
function reveal(dialog,source,goingBack=false) {
  stopTransition();
  if(reduced.matches||!source||!source.width||!source.height)return;
  const hero=dialog.querySelector('.case-hero');
  const photo=dialog.querySelector('.portal');
  const head=dialog.querySelector('.case-head');
  const {left,top,width,height}=source;
  const transform='translate('+(left+width/2-innerWidth/2)+'px,'+(top+height/2-innerHeight/2)+'px) scale('+(width/innerWidth)+','+(height/innerHeight)+')';
  const flip=dialog.dataset.entry==='print';
  const duration=goingBack?420:flip?840:1060;
  const animations=[];
  const add=(target,kf)=>animations.push(target.animate(kf,{
    duration,direction:goingBack?'reverse':'normal',easing:'linear',fill:'both'
  }));
  dialog.classList.add('transit');
  if(flip) {
    const stamp=document.querySelector('.current .stamp');
    photo.dataset.caption=stamp.textContent;
  }
  if(flip) {
    add(photo,[
      {transform:'perspective(1800px) '+transform+' rotateY(0)',opacity:1,offset:0,easing:'cubic-bezier(.46,0,.85,.62)'},
      {transform:'perspective(1800px) scale(.74) rotateY(-90deg)',opacity:1,offset:.4},
      {transform:'perspective(1800px) scale(.74) rotateY(-90deg)',opacity:0,offset:.401},
      {opacity:0,offset:1}
    ]);
    add(hero,[
      {opacity:0,transform:'perspective(1800px) scale(.74) rotateY(90deg)',offset:0},
      {opacity:0,transform:'perspective(1800px) scale(.74) rotateY(90deg)',offset:.395},
      {opacity:1,transform:'perspective(1800px) scale(.74) rotateY(90deg)',offset:.4,easing:ease},
      {opacity:1,transform:'perspective(1800px) scale(1) rotateY(0)',offset:1}
    ]);
  } else {
    const full='polygon(0 0,100% 0,100% 100%,0 100%)';
    add(photo,[
      {opacity:1,transform,clipPath:full,easing:'cubic-bezier(.63,.03,.34,1)'},
      {opacity:1,transform:'scale(1.08)',clipPath:full,offset:.48,easing:ease},
      {opacity:1,transform:'scale(1.2)',clipPath:'polygon(120% 0,120% 0,100% 100%,100% 100%)',offset:1}
    ]);
    add(hero,[{opacity:0,transform:'scale(.97)'},{opacity:0,offset:.39},{opacity:1,offset:.46},{opacity:1,transform:'none'}]);
  }
  add(head,[{opacity:0},{opacity:0,offset:.62},{opacity:1}]);
  const state=transition={animations,dialog};
  const finish=()=>{
    if(transition!==state)return;
    stopTransition();
    if(goingBack)closeNow(dialog);
  };
  animations[0].onfinish=finish;
  // Keep history responsive even if a background tab throttles animations.
  state.timer=setTimeout(finish,duration+135);
}

function closeNow(dialog) {
  stopTransition();
  dialog.close();
  studies.leave(dialog);
  exhibition.pause(false);
  document.title=pageTitle;
  const restore=origin?.closest('.room') ? document.querySelector('.current') : origin;
  if(restore && (document.activeElement===document.body || origin?.matches('.print')))restore.focus({preventScroll:true});
  origin=entrance=null;
}
function updatePage(clicked) {
  const dest=fromHash(location.hash);
  const old=current();
  if(dest===old){
    if(dest?.dataset.leaving){stopTransition();delete dest.dataset.leaving;}
    return;
  }
  stopTransition();
  if(!dest){
    if(old && entrance && !old.scrollTop && !reduced.matches && (!location.hash||location.hash==='#top')){
      reveal(old,exhibition.photo.getBoundingClientRect(),true);
    }else if(old)closeNow(old);
    return;
  }
  if(old){studies.leave(old);old.close();}
  else{
    origin=clicked||projects.querySelector('a[href="#'+dest.id+'"]');
    entrance=clicked?.closest('.room');
  }
  exhibition.select(location.hash);
  exhibition.pause(true);
  const source=entrance && !old && !reduced.matches ? exhibition.photo.getBoundingClientRect() : null;
  document.title=dest.querySelector('h2').textContent+' — Sriakshay Vaitla';
  dest.dataset.entry=entrance && !exhibition.day ? 'print' : 'gallery';
  dest.showModal();
  dest.scrollTop=0;
  if(source)reveal(dest,source);
  else if(!reduced.matches)dest.querySelector('.case-hero').animate(
    [{opacity:.2,transform:'translateY(22px)'},{opacity:1,transform:'none'}],{duration:470,easing:ease});
  studies.enter(dest,source && !reduced.matches ? 560 : 0);
}

function closeProject(){
  const dialog=current();
  if(!dialog||dialog.dataset.leaving)return;
  if(history.state?.project){
    dialog.dataset.leaving='true';
    history.back();
  }else{
    history.replaceState(null,'','#work');
    updatePage();
    document.querySelector('#work').scrollIntoView();
  }
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href^="#"]');
  if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
  if(!fromHash(a.hash))return;
  e.preventDefault();
  if(current())history.replaceState(history.state,'',a.hash);
  else history.pushState({project:true},'',a.hash);
  updatePage(a);
});
for(const dialog of dialogs) {
  dialog.querySelector('.close').onclick=closeProject;
  dialog.addEventListener('cancel',event=>{event.preventDefault();closeProject()});
  dialog.addEventListener('close',()=>{delete dialog.dataset.leaving});
  dialog.querySelector('.read').onclick=e=>{
    e.preventDefault();
    const details=dialog.querySelector('.case-body');
    details.focus({preventScroll:true});
    details.scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
  };
}
window.addEventListener('popstate',()=>updatePage());
window.addEventListener('hashchange',()=>{
  if(transition && !fromHash(location.hash))return;
  updatePage();
});
updatePage();

const compare = document.querySelector('.compare');
const split = compare.querySelector('input');
function compareImages() {
  compare.style.setProperty('--cut',split.value+'%');
  split.setAttribute('aria-valuetext',split.value+'% original, '+(100-split.value)+'% mosaic');
}
split.addEventListener('input',compareImages);
compareImages();
const zoom = document.querySelector('.zoom-controls button');
const pan = document.querySelector('.pan');
const [panX,panY] = pan.querySelectorAll('input');
zoom.addEventListener('click', () => {
  const magnified = pan.hidden;
  zoom.setAttribute('aria-pressed',String(magnified));
  zoom.textContent = magnified ? 'Zoom out' : 'Zoom 4×';
  pan.hidden = !magnified;
  compare.style.setProperty('--zoom',magnified ? 4 : 1);
});
pan.addEventListener('input', () => {
  compare.style.setProperty('--x',panX.value+'%');
  compare.style.setProperty('--y',panY.value+'%');
});

const email = document.querySelector('.email');
let dismiss;
email.querySelector('button').addEventListener('click',async () => {
  const status = email.querySelector('[role=status]');
  const address = email.querySelector('a');
  try {
    await navigator.clipboard.writeText(address.textContent);
    status.textContent = 'Email copied';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(address);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = 'Email selected. Use Copy to save it.';
  }
  clearTimeout(dismiss);
  dismiss = setTimeout(() => {status.textContent='';},3000);
});
