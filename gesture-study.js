// A hand landmark illustration for the project cover. Each digit is a chain
// of tapered ellipses, sampled into a stippled surface on a fixed canvas.
const fingers = [
  [[310,456,66],[249,408,47],[192,348,34],[133,313,27]],
  [[344,313,42],[313,219,34],[284,153,29],[264,103,25]],
  [[421,286,42],[410,176,35],[404,103,30],[401,46,25]],
  [[494,299,41],[520,201,33],[535,142,28],[546,94,24]],
  [[555,340,38],[599,270,27],[626,231,24],[648,196,20]]
];
const wrist = [461,574];
export function gestureStudy(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.width = 1200;
  canvas.height = 900;
  ctx.scale(1.5,1.5);
  ctx.fillStyle = '#191a1b';
  ctx.fillRect(0,0,800,600);
  ctx.fillStyle = '#ffffff31';
  for(let x=20;x<800;x+=32) for(let y=20;y<600;y+=32) ctx.fillRect(x,y,1.6,1.6);
  // Sample the front surface once, including overlapping knuckles and palm.
  const depth = new Float32Array(800 * 600);
  function oval(cx,cy,rx,ry,rz) {
    const left = Math.max(0,Math.floor(cx-rx)), top = Math.max(0,Math.floor(cy-ry));
    const right = Math.min(800,cx+rx), bottom = Math.min(600,cy+ry);
    for (let y=top;y<bottom;y++) for (let x=left;x<right;x++) {
      const d = 1-((x-cx)/rx)**2-((y-cy)/ry)**2;
      const index = y*800+x;
      if(d>0) depth[index] = Math.max(depth[index], Math.sqrt(d)*rz);
    }
  }
  for(const finger of fingers) {
    for(let i=1;i<finger.length;i++) {
      const start = finger[i-1], end = finger[i];
      for (let j=0;j<=16;j++) {
        const [x,y,r] = end.map((v,k) => start[k]+(v-start[k])*j/16);
        oval(x,y,r,r,r);
      }
    }
  }
  oval(441,400,149,153,53);
  oval(374,448,110,103,58);
  oval(457,501,113,82,47);
  oval(477,618,99,146,43);
  let seed = 18;
  const random = () => (seed=seed*16807%2147483647)/2147483647;
  ctx.fillStyle='#fffdf2';
  for (let i=0;i<128000;i++) {
    const x=random()*800, y=random()*600;
    const pos=Math.floor(y)*800+Math.floor(x);
    if (!depth[pos]) continue;
    const light = Math.min(1,Math.max(.05,.45+(depth[pos+1]-depth[pos-1])*.23+(depth[pos+800]-depth[pos-800])*.15));
    ctx.globalAlpha = light * (.18+.8*random());
    const size=.55+random()*1.9;
    ctx.fillRect(x,y,size,size);
  }
  ctx.globalAlpha=1;
  ctx.strokeStyle='#ffe6d7';
  ctx.lineWidth=2;
  for (const finger of fingers) {
    ctx.beginPath();
    ctx.moveTo(...wrist);
    for (const [x,y] of finger) ctx.lineTo(x,y);
    ctx.stroke();
  }
  ctx.beginPath();
  fingers.forEach(([joint])=>ctx.lineTo(joint[0],joint[1]));
  ctx.stroke();
  for (const [x,y] of [...fingers.flat(),wrist]) {
    ctx.beginPath();
    ctx.arc(x,y,7,0,2*Math.PI);
    ctx.fillStyle='#ff384d';
    ctx.fill();
    ctx.lineWidth=1.3;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(264,103,24,0,2*Math.PI);
  ctx.strokeStyle='#ff384d';
  ctx.lineWidth=3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-20,318);
  ctx.bezierCurveTo(25,127,219,88,185,196);
  ctx.bezierCurveTo(152,284,78,55,264,103);
  ctx.lineWidth=9;
  ctx.lineCap='round';
  ctx.stroke();
}
