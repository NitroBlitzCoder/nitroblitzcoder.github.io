import * as THREE from './vendor/three/build/three.module.js';

const tau = Math.PI * 2;
const vec = (x, y, z) => new THREE.Vector3(x, y, z);
const shapes = [
  {
    name: 'Trefoil',
    path: t => vec(Math.sin(t) + 2 * Math.sin(2*t), Math.cos(t) - 2 * Math.cos(2*t), -1.16 * Math.sin(3*t)),
    roll: t => .28 * Math.sin(3*t),
    angle: [-.15, .22, -.39],
    radius: .755, count: 158
  },
  {
    name: 'Twist',
    path: t => vec(2.45 * Math.cos(t), 2.45 * Math.sin(t), .51 * Math.sin(3*t)),
    roll: t => 1.5 * t,
    angle: [-.67, -.22, .68],
    radius: 1.24, count: 126
  },
  {
    name: 'Infinity',
    path: t => vec(2.78 * Math.cos(t), 1.57 * Math.sin(2*t), 1.2 * Math.sin(t)),
    roll: t => .5 * Math.sin(4*t),
    angle: [.4, -.18, .61],
    radius: .87, count: 144
  }
];

function shapeGeometry(shape) {
  const {count, radius, path} = shape;
  const centers = Array.from({length: count}, (_, i) => path(i * tau / count));
  const positions = [], colors = [], indices = [];
  const sides = 64;
  // Each slice is a bevelled, rounded rectangle in the local frame of the curve.
  const profile = [[.01,-1], [.93,-1], [.976,-.93], [1,-.6], [1,.6], [.976,.93], [.93,1], [.01,1]];
  const vertex = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const t = tau * i / count;
    const center = centers[i];
    const prev = centers[(i+count-1) % count], next = centers[(i+1) % count];
    const tangent = next.clone().sub(prev).normalize();
    const normal = vec(0,0,1).cross(tangent).normalize().applyAxisAngle(tangent, shape.roll(t));
    const binormal = tangent.clone().cross(normal).normalize();
    const thickness = next.distanceTo(prev) * .158;
    const start = positions.length / 3;
    for (let j = 0; j < sides; j++) {
      const a = tau * j / sides;
      const rounded = n => Math.sign(n) * Math.pow(Math.abs(n), .61);
      const x = radius * rounded(Math.cos(a));
      const y = radius * rounded(Math.sin(a)) * (shape === shapes[1] ? .48 : .94);
      vertex.copy(center).addScaledVector(normal, x).addScaledVector(binormal, y);
      let occlusion = 0;
      // Account for nearby crossings. This is independent of the viewing angle.
      for (let k = 0; k < count; k += 3) {
        const gap = Math.abs(k - i);
        if (Math.min(gap,count-gap) < count * .12) continue;
        occlusion += Math.exp(-1.85 * vertex.distanceTo(centers[k]));
      }
      const shade = Math.max(.33, Math.exp(-occlusion * .55));
      for (const [r,z] of profile) {
        vertex.copy(center).addScaledVector(normal,x*r).addScaledVector(binormal,y*r).addScaledVector(tangent,z*thickness);
        positions.push(vertex.x,vertex.y,vertex.z);
        colors.push(shade * (.23 + .77 * r ** 6));
      }
      const first = start + j * profile.length;
      const after = start + ((j + 1) % sides) * profile.length;
      for (let p = 0; p < profile.length - 1; p++) {
        indices.push(first+p, after+p, first+p+1, after+p, after+p+1, first+p+1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('shade',new THREE.Float32BufferAttribute(colors,1));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...shape.angle)));
  geo.center();
  geo.computeBoundingBox();
  const bounds = geo.boundingBox.getSize(new THREE.Vector3());
  const scale = 6.85 / Math.max(bounds.x, bounds.y);
  geo.scale(scale,scale,scale);
  // Keep each rib rigid around its center as a pulse runs across the form.
  const axis = [];
  const pos = geo.attributes.position;
  const stride = sides * profile.length;
  const antipode = stride/2;
  for (let i=0; i<count; i++) {
    const first = i*stride;
    const center = vec().fromBufferAttribute(pos,first)
      .lerp(vec().fromBufferAttribute(pos,first+antipode),.5);
    for (let j=0; j<stride; j++) axis.push(center.x, center.y, center.z);
  }
  geo.setAttribute('axis', new THREE.Float32BufferAttribute(axis,3));
  return geo;
}

function lacquer() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      origin: {value: new THREE.Vector2()},
      pulse: {value: 2}
    },
    vertexShader: `
      attribute float shade;
      attribute vec3 axis;
      uniform vec2 origin;
      uniform float pulse;
      varying float ao;
      varying vec3 n;
      void main() {
        n = normalMatrix * normal;
        ao = shade;
        vec2 center = (modelViewMatrix * vec4(axis,1.)).xy;
        float delta = distance(origin,center) - 7.5 * pulse;
        float wave = exp(-delta*delta*2.) * (1. - smoothstep(.55,1.15,pulse));
        vec3 displaced = position + (position-axis)*wave*.36;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(displaced,1.);
      }`,
    fragmentShader: `
      varying vec3 n;
      varying float ao;
      void main() {
        vec3 normal = normalize(n) * (gl_FrontFacing ? 1. : -1.);
        vec3 light = normalize(vec3(-.54,.87,.48));
        float diffuse = clamp(dot(light,normal) * .46 + .55,0.,1.);
        float top = normal.y * .5 + .5;
        float value = (diffuse*.7 + top*.3) * ao;
        float rim = pow(1. - max(normal.z,0.), 3.);
        float softbox = pow(max(dot(normal,normalize(vec3(-.46,.63,.8))),0.),12.);
        vec3 red = mix(vec3(.22,.003,.028),vec3(.974,.055,.134),smoothstep(.0,.53,value));
        red = mix(red,vec3(1.,.33,.28),smoothstep(.44,1.02,value));
        red += (.045*rim + .105*softbox)*ao;
        float grain = fract(sin(dot(gl_FragCoord.xy,vec2(17.23,47.27)))*43758.54);
        gl_FragColor = vec4(red+(grain-.5)*.026,1.);
      }`
  });
}

export function mountSculpture(stage) {
  const canvas = stage.querySelector('canvas');
  const context = canvas.getContext('webgl2', {alpha:true, antialias:true, powerPreference:'low-power'});
  if (!context) return;
  const renderer = new THREE.WebGLRenderer({canvas, context, alpha:true, antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const camera = new THREE.OrthographicCamera(-4,4,4,-4,.1,50);
  camera.position.z = 15;
  const scene = new THREE.Scene();
  const sculpture = new THREE.Mesh(shapeGeometry(shapes[0]),lacquer());
  scene.add(sculpture);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const counter = stage.querySelector('output');
  const {pulse, origin} = sculpture.material.uniforms;
  let contextLost = false, covered = false;
  let angleX = 0, angleY = 0, freeX = 0, freeY = 0;
  let active = 0, requested = 0, drag = null, visible = true, elapsed = 0, last = 0, frame = 0;
  function render(time) {
    frame = 0;
    if (contextLost || covered || document.hidden || !visible) return;
    const dt = Math.min((time-last)/1000, .05);
    last = time;
    pulse.value = reduce.matches ? 2 : Math.min(2,pulse.value+dt);
    if (!drag && !reduce.matches) elapsed += dt;
    const rate = reduce.matches ? 1 : 1-Math.exp(-dt*12);
    angleX += (freeX-angleX)*rate;
    angleY += (freeY-angleY)*rate;
    const target = requested === active ? 1 : 0;
    let scale = sculpture.scale.x + (target-sculpture.scale.x)*rate;
    if (!target && scale < .055) {
      active = requested;
      sculpture.geometry.dispose();
      sculpture.geometry = shapeGeometry(shapes[active]);
      angleX = angleY = freeX = freeY = elapsed = 0;
      scale = reduce.matches ? 1 : .05;
      counter.textContent = '0' + (active+1) + ' / 03';
      canvas.setAttribute('aria-label',shapes[active].name + ' sculpture. Use arrow keys to rotate.');
    }
    sculpture.scale.setScalar(scale);
    sculpture.rotation.set(angleX + Math.sin(elapsed*.57)*.135, angleY + Math.sin(elapsed*.41)*.21, Math.sin(elapsed*.36)*.093 + (1-scale)*.7);
    renderer.render(scene,camera);
    stage.classList.add('ready');
    if (!reduce.matches) frame = requestAnimationFrame(render);
  }
  function wake() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(render);
  }
  function resize() {
    const {clientWidth:w, clientHeight:h} = canvas;
    if (!w || !h) return;
    renderer.setSize(w,h,false);
    camera.top = 3.94 * Math.max(1,h/w);
    camera.bottom = -camera.top;
    camera.right = camera.top*w/h;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    wake();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {visible = entry.isIntersecting; wake();}).observe(stage);
  document.addEventListener('visibilitychange',wake);
  reduce.addEventListener('change',wake);
  canvas.addEventListener('pointerdown',e => {
    if (e.button !== 0 || drag) return;
    if (!reduce.matches) {
      const r = canvas.getBoundingClientRect();
      origin.value.set(((e.clientX-r.left)/r.width*2-1)*camera.right,
        (1-(e.clientY-r.top)/r.height*2)*camera.top);
      pulse.value = 0;
    }
    canvas.setPointerCapture(e.pointerId);
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, baseX:freeX, baseY:freeY};
  });
  canvas.addEventListener('pointermove',e => {
    if (drag?.id !== e.pointerId) return;
    freeY = drag.baseY + (e.clientX-drag.x)*.012;
    freeX = drag.baseX + (e.clientY-drag.y)*.012;
    wake();
  });
  canvas.addEventListener('lostpointercapture',() => {drag=null;});
  canvas.addEventListener('keydown',e => {
    if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Home') freeX = freeY = elapsed = 0;
    if (e.key === 'ArrowLeft') freeY -= .25;
    if (e.key === 'ArrowRight') freeY += .25;
    if (e.key === 'ArrowUp') freeX -= .25;
    if (e.key === 'ArrowDown') freeX += .25;
    wake();
  });
  for (const button of stage.querySelectorAll('[data-step]')) {
    button.addEventListener('click', () => {
      requested = (requested+Number(button.dataset.step)+shapes.length)%shapes.length;
      wake();
    });
  }
  canvas.addEventListener('webglcontextlost',() => {
    contextLost = true;
    stage.classList.remove('ready');
  });
  canvas.addEventListener('webglcontextrestored',() => {
    contextLost = false;
    resize();
  });
  const syncDialogs = () => {
    covered = Boolean(document.querySelector('dialog[open]'));
    if (!covered) wake();
  };
  const observer = new MutationObserver(syncDialogs);
  document.querySelectorAll('dialog').forEach(dialog => observer.observe(dialog,{attributeFilter:['open']}));
  syncDialogs();
  resize();
}
