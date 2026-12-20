// The blocking drill in the sports print becomes a gesture drawing.
function gestures(canvas,reduced){
  const c=canvas.getContext('2d');
  const replay=canvas.closest('.art').querySelector('button');
  if(!c) {
    replay.hidden=true;
    return {stop(){}};
  }
  replay.hidden=reduced.matches;
  const hands=[
    [[281,272],[266,248],[247,239],[271,242],[257,223],[277,238],[270,214],[285,238],[282,212],[293,248],[304,238]],
    [[361,272],[352,258],[333,251],[354,240],[349,217],[360,239],[362,214],[368,241],[373,217],[375,247],[381,230]]
  ];
  const links=[[0,1],[1,2],[1,3],[3,4],[3,5],[5,6],[5,7],[7,8],[7,9],[9,10],[9,0]];
  let frame,start,trail=[];
  const dot=(x,y)=>{c.beginPath();c.arc(x,y,4.5,0,2*Math.PI);c.fill()};
  function paint(t) {
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,900,600);
    c.fillStyle='#2909003c';c.fillRect(0,0,900,600);
    c.lineCap='round';c.lineJoin='round';
    hands.forEach((points,h)=>{
      c.strokeStyle='#fff6e1';c.lineWidth=2.3;c.fillStyle='#ff6836';
      links.forEach(([a,b],j)=>{
        const p=Math.min(1,(t-130*h)*.017-j);
        if(p<0)return;
        const [x,y]=points[a], [u,v]=points[b];
        c.beginPath();c.moveTo(x,y);c.lineTo(x+p*(u-x),y+p*(v-y));c.stroke();
        dot(x,y);
        if(p===1)dot(u,v);
      })
    });
    if(t<560)return;
    c.strokeStyle='#ff6631';c.lineWidth=6;
    c.setLineDash([Math.max(.01,Math.min(1,(t-560)/1650)*1350),2000]);
    c.beginPath();c.moveTo(382,229);
    c.bezierCurveTo(537,37,751,237,632,322);
    c.bezierCurveTo(544,383,498,248,566,254);
    c.bezierCurveTo(720,262,551,516,210,436);
    c.stroke();c.setLineDash([]);
    if(trail.length>1){
      c.beginPath();
      for(const p of trail)c.lineTo(...p);
      c.strokeStyle='#fff2db';c.lineWidth=4;c.stroke();
    }
  }
  function tick(now) {
    const time=reduced.matches?2300:now-start;
    paint(time);
    if(time<2250)frame=requestAnimationFrame(tick);
  }
  function run(){
    cancelAnimationFrame(frame);trail=[];
    start=performance.now();
    frame=requestAnimationFrame(tick);
  }
  function mark(e){
    if(e.pointerType==='touch'||reduced.matches)return;
    const r=canvas.getBoundingClientRect();
    trail.push([900*(e.clientX-r.x)/r.width,600*(e.clientY-r.y)/r.height]);
    if(trail.length>76)trail.shift();
    paint(performance.now()-start);
  }
  canvas.width=1800;canvas.height=1200;
  canvas.onpointermove=mark;
  canvas.onpointerleave=()=>{trail=[];paint(performance.now()-start)};
  replay.onclick=run;
  run();
  return {stop(){cancelAnimationFrame(frame);canvas.onpointermove=canvas.onpointerleave=null}};
}

export function createStudies(reduced) {
  let temple, hand, timer, generation=0;
  const compare=document.querySelector('.study-tiles');
  const split=compare.querySelector('input');
  const refresh=()=>{
    compare.style.setProperty('--split',split.value+'%');
    split.setAttribute('aria-valuetext',split.value+'% original photograph');
  };
  split.oninput=refresh;
  refresh();
  function enter(dialog,delay){
    const id=++generation;
    if(dialog.id==='photomosaic'){
      if(!reduced.matches)compare.querySelector('.reconstruction').animate([
        {clipPath:'inset(0 0 0 100%)'},{clipPath:'inset(0 0 0 '+split.value+'%)'}
      ],{duration:970,delay,fill:'backwards',easing:'cubic-bezier(.28,.67,.23,1)'});
      return;
    }
    timer=setTimeout(async()=>{
      const canvas=dialog.querySelector('canvas');
      if(dialog.id==='motionstudio'){
        hand=gestures(canvas,reduced);
        return;
      }
      const button=dialog.querySelector('.explode');
      try {
        const {mountTemple}=await import('./temple.js');
        if(id!==generation||!dialog.open)return;
        temple??=mountTemple(canvas);
        temple.start();
        button.hidden=false;
        button.setAttribute('aria-pressed','true');
        button.onclick=()=>button.setAttribute('aria-pressed',temple.toggle());
        canvas.parentElement.classList.add('ready');
      }catch{
        button.hidden=true;
        canvas.hidden=true;
      }
    },delay);
  }
  function leave(dialog){
    ++generation;
    clearTimeout(timer);hand?.stop();temple?.stop();
    dialog.querySelector('.study-temple')?.classList.remove('ready');
  }
  return {enter,leave};
}
