// Screen positions are relative to the same print line in both rooms.
const clamp = n => Math.max(0,Math.min(1,n));
const mix = (a,b,p) => a+(b-a)*p;
const smooth = p => clamp(p)**2 * (3-2*clamp(p));
const relative = (i,c) => ((i-c+4.5)%3)-1.5;
const daylight = .785;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const number = n => String(n+1).padStart(2,'0');

// Expose the original photograph under the safelight. Cache a small paper mask
// so a pointer stroke costs one alpha pass on the active print only.
function emulsion(print) {
  const img = print.querySelector('img');
  const layer = print.querySelector('canvas');
  const g = layer.getContext('2d');
  const w = layer.width = 540, h = layer.height = 360;
  let pixels, threshold, done = false;
  function prepare() {
    if (!img.naturalWidth || !g || pixels) return;
    g.drawImage(img,0,0,w,h);
    pixels = g.getImageData(0,0,w,h);
    threshold = new Float32Array(w*h);
    for (let i=0; i<w*h; i++) {
      const j=i*4, d=pixels.data, l=d[j]*.32+d[j+1]*.56+d[j+2]*.12;
      const x=i%w/w, y=Math.floor(i/w)/h, grain=Math.random()-.5;
      d[j]=30+l*.96+grain*8; d[j+1]=5+l*.23; d[j+2]=5+l*.11;
      threshold[i]=.12+.56*x+.28*Math.abs(y-.48-.16*Math.sin(x*9+.6))+
        .024*Math.sin(x*14+y*23)+.012*Math.cos(y*47-x*61)+grain*.08;
    }
    g.putImageData(pixels,0,0);
  }
  function develop(progress) {
    if (done) return;
    if (progress>=1 || motion.matches) {
      done=true;layer.hidden=true;pixels=null;threshold=null;
      return;
    }
    if (!pixels) prepare();
    if (!pixels) return;
    for (let i=0; i<threshold.length; i++) {
      pixels.data[i*4+3]=255*clamp(.72+(threshold[i]-progress)*6.4);
    }
    g.putImageData(pixels,0,0);
  }
  function brush(x,y) {
    if (!pixels || done) return;
    const radius=88;
    for (let v=Math.max(0,y-radius);v<Math.min(h,y+radius);v++) {
      for (let u=Math.max(0,x-radius);u<Math.min(w,x+radius);u++) {
        const r=((v-y)**2+(u-x)**2)/(radius*radius);
        if(r<1) threshold[v*w+u]-=(1-r)*.34;
      }
    }
  }
  const ready=()=>{ if(!done && !motion.matches) prepare(); };
  if (img.complete) ready(); else img.addEventListener('load',ready,{once:true});
  return {develop,brush,get done(){return done}};
}

export function mountRoom() {
  const room = document.querySelector('.room');
  const runway = room.parentElement;
  const prints = [...room.querySelectorAll('.print')];
  const title = room.querySelector('h2 a');
  const caption = room.querySelector('.caption');
  const counter = room.querySelector('.counter span');
  const advance = room.querySelector('.advance');
  const loupe = room.querySelector('.loupe');
  const styles = room.style;
  const sheets = prints.map(print=>{
    print.style.setProperty('--reflection','url("'+print.querySelector('img').getAttribute('src')+'")');
    return emulsion(print);
  });
  const names = prints.map(p=>document.querySelector(p.hash+' h2').textContent);
  const transport = room.querySelector(".transport");
  let w, h, captionLimit, travel, progress=0, active=-1, position=0, change, drag, raf, dirty=true;
  let enter=0, wind=0, roomVisible=true, blocked=false, pointer=null, last=0;
  let holdClick=false, lastDay;
  const animate = () => {
    dirty=true;
    if (!raf && !blocked && roomVisible && !document.hidden) raf=requestAnimationFrame(frame);
  };
  function choose(index,instant=false) {
    const next = (index+3)%3;
    const prev=active;
    active=next;
    const finish=motion.matches||instant;
    const diff=relative(next,position);
    change=finish ? null : {from:position,diff,start:performance.now()};
    if(finish) position=next;
    enter=performance.now()+(finish ? 0 : 310);
    prints.forEach((print,i)=>{
      print.classList.toggle('current',i===next);
      print.setAttribute('aria-label', (i===next?'Open ':'Show ') + names[i]);
    });
    caption.classList.toggle('long',next===2);
    title.textContent=names[next];
    title.href=prints[next].hash;
    room.querySelector('.open').href=prints[next].hash;
    counter.textContent=number(next);
    loupe.classList.remove('on');
    pointer=null;
    if (!finish && prev!==next) {
      caption.animate([{opacity:.14,transform:'translate(-50%,15px)'},{opacity:1,transform:'translate(-50%,0)'}],
        {duration:540,easing:'cubic-bezier(.16,.74,.17,1)'});
    }
    animate();
  }
  function measure() {
    w=room.clientWidth;h=room.clientHeight;
    // Reserve the measured type and controls, including a wrapped project name.
    captionLimit=transport.offsetTop-caption.offsetHeight-Math.min(16,h*.02);
    travel=Math.max(1,runway.offsetHeight-h);
    scroll();
  }
  function scroll() {
    const p=clamp(-runway.getBoundingClientRect().top/travel);
    progress=motion.matches ? Number(p>.45) : smooth((p-.03)/.69);
    if(!drag)loupe.classList.remove('on');
    animate();
  }
  function positionPrints(now) {
    const d=progress, small=w<861 || w/h<.8, short=h<671 && w/h>1.33;
    const topInset=short ? h*.187 : small ? 158 : 115;
    const width0=Math.min(w*(small&&!short ? .763 : .467),h*(short ? .665 : .75),
      Math.max(160,(captionLimit-topInset-18)/.736));
    const width1=Math.min(w*(small&&!short ? .625 : .56),h*.589);
    const width=mix(width0,width1,d);
    const y0=Math.max(topInset,Math.min(captionLimit-width0*.736-18,h*(small&&!short ? .446 : .462)-width0*.366));
    const y1=Math.min(captionLimit-width1*.674-18,h*(small&&!short ? .453 : .436)-width1*.336);
    const y=mix(y0,y1,d);
    const slack=Math.min(.07*h,.054*w);
    const bottom=mix(y0+width0*.736,y1+width1*.674,d);
    const cap0=Math.min(Math.max(bottom+Math.min(44,h*.034),h*(small&&!short ? .643:.74)),h*.765);
    const cap1=Math.max(h*.749,bottom+18);
    styles.setProperty('--wire',y+'px');
    styles.setProperty('--slack',slack+'px');
    styles.setProperty('--caption',Math.min(captionLimit,mix(cap0,cap1,d))+'px');
    styles.setProperty('--print',width+'px');
    styles.setProperty('--day',d);
    styles.setProperty('--night',1-d);
    styles.setProperty('--hanging',1-smooth(d*2.35));
    styles.setProperty('--shade',Math.min(1,1.6*Math.sin(Math.PI*d)**2));
    styles.setProperty('--floor',2*(h*.74-bottom)+'px');
    const light=d>daylight;
    if(lastDay!==light) {
      room.classList.toggle('lit',light);
      advance.firstElementChild.textContent=light?'All projects':'Scroll to the gallery';
      lastDay=light;
    }
    for(const [i,print] of prints.entries()) {
      const slot=relative(i,position), side=Math.abs(slot);
      const spacing=mix(small&&!short ? w*.77 : Math.max(width0*1.14,w*.487),
        w*(small&&!short ? .52:.445),d);
      const x=slot*spacing;
      const depth=clamp(side);
      const swing=motion.matches?0:Math.sin(now*.00138+i*4.5)*.66+wind*Math.cos(now*.002-i)*.65;
      const roll=(-slot*(small&&!short?5:8.05)+swing)*(1-d);
      const scale=mix(1-.098*depth,1+depth*.07,d);
      const dy=mix(-slack*(x/(w*.50))**2,-depth*.022*h,d);
      const angle=-slot*d*(small&&!short ? 58:56);
      const perspective=Math.max(w*.47,width*.92);
      print.style.setProperty('--side',depth);
      print.style.setProperty('--cast',mix(12,3,d)+'px '+mix(24,7,d)+'px '+mix(37,10,d)+'px rgba(24,8,0,.46)');
      print.style.transform='translate3d('+x+'px,'+dy+'px,0) perspective('+perspective+'px) rotateY('+angle+'deg) rotate('+roll+'deg) scale('+scale+')';
      print.style.opacity=1-smooth((side-1.04)/.34);
      print.style.zIndex=Math.round(100-50*side);
    }
  }
  function frame(now) {
    raf=0;
    if (!roomVisible||blocked||document.hidden) return;
    if(change) {
      const t=clamp((now-change.start)/660);
      position=change.from+change.diff*(1-(1-t)**3*(1-1.28*t));
      if(t===1){position=active;change=null}
    }
    const sheet=sheets[active];
    if(!sheet.done && now>=enter) {
      if(pointer)sheet.brush(...pointer);
      sheet.develop(progress>.72?1:clamp((now-enter)/(active===0?1700:2410)));
    }
    if (dirty || change || now-last>33) {
      positionPrints(now);
      last=now;dirty=false;
    }
    wind*=.963;
    if(change || (!sheet.done && !motion.matches) || (!motion.matches && progress<1 && !drag)) raf=requestAnimationFrame(frame);
  }
  function shift(step) { choose(active+step); }
  for(const b of room.querySelectorAll('[data-step]')) b.onclick=()=>shift(Number(b.dataset.step));
  advance.onclick=()=>{
    const top=lastDay ? document.querySelector('#work').getBoundingClientRect().top : runway.getBoundingClientRect().top+travel*.88;
    window.scrollBy({top,behavior:motion.matches?'instant':'smooth'});
  };
  room.addEventListener('dragstart',e=>e.preventDefault());
  room.addEventListener('pointerdown',e=>{
    holdClick=false;
    if(e.button!==0 || e.target.closest('button,nav,.masthead,.caption'))return;
    if(e.pointerType==='mouse' && e.target.closest('.current') && !sheets[active].done)return;
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,moving:false};
  });
  room.addEventListener('pointermove',e=>{
    if(drag && e.pointerId===drag.id) {
      const dx=e.clientX-drag.x;
      // Touch flicks and dragging a side print move the entire line.
      if(!drag.moving && Math.abs(dx)>14 && Math.abs(dx)>Math.abs(e.clientY-drag.y)*1.45) {
        drag.moving=true;
        room.setPointerCapture(e.pointerId);
        change=null;holdClick=true;
      }
      if(drag.moving) {
        position=active-Math.sign(dx)*Math.min(1,Math.abs(dx)/Math.min(.63*w,.85*h));
        loupe.classList.remove('on');
        animate();return;
      }
    }
    if(!e.target.closest('.print.current') || change || e.pointerType==='touch') {
      loupe.classList.remove('on');pointer=null;return;
    }
    const b=prints[active].querySelector('.emulsion').getBoundingClientRect();
    pointer=[Math.round((e.clientX-b.x)/b.width*540),Math.round((e.clientY-b.y)/b.height*360)];
    wind=1;
    loupe.textContent=progress>daylight?'Enter':'Flip print';
    const bounds=room.getBoundingClientRect();
    loupe.style.transform='translate3d('+ (e.clientX+18)+'px,'+(e.clientY-bounds.top+17)+'px,0)';
    loupe.classList.add('on');
  });
  function release(e){
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x;
    if(drag.moving) {
      if(e.type==='pointercancel'||Math.abs(dx)<Math.min(65,w*.11)) choose(active);
      else shift(dx<0 ? 1 : -1);
    }
    drag=null;animate();
  }
  room.addEventListener('pointerup',release);
  room.addEventListener('pointercancel',release);
  room.addEventListener('pointerleave',()=>{loupe.classList.remove('on');pointer=null;if(!drag?.moving)drag=null;});
  room.addEventListener('click',e=>{
    const print=e.target.closest('.print');
    if (!print || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (holdClick && e.detail>0 || print!==prints[active]) {
      e.preventDefault();e.stopPropagation();
      if(!holdClick || !e.detail)choose(Number(print.dataset.index));
    }
    holdClick=false;
  });
  document.addEventListener('keydown',e=>{
    if (blocked || e.metaKey || e.ctrlKey || e.altKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    if(!room.contains(e.target) && !(e.target===document.body && room.getBoundingClientRect().bottom>h*.64))return;
    e.preventDefault();
    shift(e.key==='ArrowLeft'?-1:1);
    if(e.target.closest('.print')) prints[active].focus({preventScroll:true});
  });
  window.addEventListener('scroll',scroll,{passive:true});
  const resize = new ResizeObserver(measure);
  for (const part of [room,caption,transport]) resize.observe(part);
  new IntersectionObserver(([e])=>{roomVisible=e.isIntersecting;animate()}).observe(room);
  document.addEventListener('visibilitychange',animate);
  motion.addEventListener('change',measure);
  choose(0,true);measure();
  return {
    get day(){return progress>daylight},
    get photo(){return prints[active].querySelector(progress>daylight?'.emulsion':'.paper')},
    select(hash){const i=prints.findIndex(p=>p.hash===hash);if(i>=0 && active!==i)choose(i,true)},
    pause(state) {
      blocked=state;loupe.classList.remove('on');pointer=null;
      if (!state) animate();
    }
  };
}
