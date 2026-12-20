// A diagram of the three rings of nine curved shells in the gallery photograph.
// A common mesh per tier keeps all 27 shells in register while the tiers separate.
const turn = 2 * Math.PI / 9;
const cols = 16, rows = 14, stride = cols + 1;
const clamp = n => Math.min(1, Math.max(0, n));

function tier(height, lift, offset, radius) {
  const points = [];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    for (let i = 0; i <= cols; i++) {
      const u = i * 2 / cols - 1;
      const ridge = 1 - Math.abs(u);
      const angle = .347 * u * (1 - v);
      const bevel = .19 * ridge - .11 * (1 - Math.cos(Math.PI / 2 * u));
      const r = radius(v) + bevel * (1 - v ** 3);
      const y = height * (v + .06 * ridge * Math.sin(Math.PI * v));
      points.push([Math.sin(angle) * r, y, Math.cos(angle) * r]);
    }
  }
  return {points, lift, offset};
}

const tiers = [
  tier(4.22, 4.83, 0, v => 2.13 - 1.74 * v ** 1.98),
  tier(2.85, 1.96, turn / 2, v => 2.88 - .72 * v ** 2.35),
  tier(1.24, 0, 0, v => 3.05 + 1.21 * v),
];

function draw(c, w, h, rotation, spread) {
  const tilt = .37 + .17 * spread;
  const co = Math.cos(tilt), si = Math.sin(tilt);
  const aim = 2.55 + 1.87 * spread;
  // Fit the perspective envelope of both poses, including the base.
  const scale = Math.min(w / 9, h / (6.48 + 4.78 * spread));
  const cy = h / 2 - (1.275 - .69 * spread) * scale;
  const pen = Math.max(.68, Math.min(1.2, h / 530));
  function project(x, y, z) {
    y -= aim;
    const f = scale * 19 / (19 - y * si - z * co);
    return [w / 2 + x * f, cy + (z * si - y * co) * f];
  }
  function polar(r, a, y) {
    return project(Math.sin(a) * r, y, Math.cos(a) * r);
  }
  function stroke(path, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width * pen;
    c.stroke(path);
  }

  c.clearRect(0, 0, w, h);
  c.lineJoin = 'round';
  c.save();
  c.translate(...project(0, 0, 0));
  c.scale(scale * 4.2, scale * (si * 4 + .3));
  const shadow = c.createRadialGradient(0, 0, .44, 0, 0, 1);
  shadow.addColorStop(0, '#3729154d');
  shadow.addColorStop(1, '#37291500');
  c.fillStyle = shadow;
  c.fillRect(-1, -1, 2, 2);
  c.restore();
  for (let i = 0; i <= 5; i++) {
    const base = new Path2D();
    for (let j = 0; j < 112; j++) base.lineTo(...polar(3.48 - i * .14, j * Math.PI / 56, i ? 0 : -.1));
    base.closePath();
    c.fillStyle = i ? '#eae9df' : '#d2cfc2';
    c.fill(base);
    stroke(base, '#776e5f', 1);
  }

  const shells = [];
  for (const [layer, tier] of tiers.entries()) {
    for (let i = 0; i < 9; i++) {
      const a = rotation + i * turn + tier.offset + spread * (layer === 1 ? .1 : .15);
      const z = Math.cos(a);
      const depth = z * (1 + .1 * layer) + Math.sign(z) * layer;
      shells.push({tier, layer, depth, sin: Math.sin(a), cos: z});
    }
  }
  shells.sort((a, b) => a.depth - b.depth);
  for (const {tier, layer, sin, cos} of shells) {
    const lift = tier.lift * spread;
    const points = tier.points.map(([x, y, z]) => project(x * cos + z * sin, y + lift, z * cos - x * sin));
    const shape = new Path2D();
    for (let j = 0; j <= rows; j++) shape.lineTo(...points[j * stride]);
    for (let j = rows; j >= 0; j--) shape.lineTo(...points[j * stride + cols]);
    for (let i = cols; i >= 0; i--) shape.lineTo(...points[i]);
    shape.closePath();

    const shade = 207 + sin * 14;
    const light = c.createLinearGradient(...points[0], ...points[9 * stride + cols]);
    light.addColorStop(0, 'rgb(' + shade + ',' + (shade - 1) + ',' + (shade - 7) + ')');
    light.addColorStop(.52, '#f8f7ef');
    light.addColorStop(1, '#fff');
    c.fillStyle = light;
    c.fill(shape);
    if (layer === 1) {
      c.fillStyle = 'rgba(229,75,34,' + spread * .18 + ')';
      c.fill(shape);
    }
    const grid = new Path2D();
    for (let j = 1; j < rows; j++) {
      grid.moveTo(...points[j * stride]);
      for (let i = 1; i <= cols; i += 2) grid.lineTo(...points[j * stride + i]);
      grid.lineTo(...points[j * stride + cols]);
    }
    for (let i = 2; i < cols; i += 2) {
      grid.moveTo(...points[i]);
      for (let j = 1; j <= rows; j++) grid.lineTo(...points[j * stride + i]);
    }
    const warm = layer === 1 ? spread : 0;
    const color = (alpha) => 'rgba(' + (39 + 148 * warm) + ',' + (43 + 17 * warm) + ',' + (37 + 4 * warm) + ',' + alpha + ')';
    stroke(grid, color(.53 + .16 * warm), .76);
    stroke(shape, color(1), 1.13);
  }
  if (spread > .05) {
    const guides = new Path2D();
    for (let i = 0; i < 9; i++) {
      const a = rotation + i * turn;
      guides.moveTo(...polar(2.98, a, 1.1));
      guides.lineTo(...polar(2.32, a, 4.87 * spread));
    }
    c.setLineDash([3, 6]);
    stroke(guides, 'rgba(182,58,30,' + spread * .54 + ')', 1.1);
    c.setLineDash([]);
  }
}

export function mountTemple(canvas) {
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Canvas unavailable');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active = false, visible = false, frame = 0, last = 0;
  let angle = .35, spread = 0, from = 0, target = 1, travel = 0;
  let velocity = 0, drag = null;

  function cancel() {
    cancelAnimationFrame(frame);
    frame = last = 0;
  }
  function request() {
    if (!active || !visible || document.hidden) return cancel();
    if (!frame) frame = requestAnimationFrame(render);
  }
  function render(time) {
    frame = 0;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2, 2048 / w);
    const width = Math.round(w * dpr), height = Math.round(h * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    c.setTransform(width / w, 0, 0, height / h, 0, 0);
    const dt = last ? Math.min(.06, (time - last) / 1000) : 0;
    last = time;
    if (reduced.matches) {
      velocity = 0;
      spread = target;
    } else {
      travel += dt;
      const p = clamp(travel / 1.55);
      spread = from + (target - from) * p * p * (3 - 2 * p);
      if (!drag) {
        angle += velocity * dt;
        velocity *= Math.exp(-dt * 1.65);
      }
    }
    draw(c, w, h, angle, spread);
    if (spread !== target || (!drag && Math.abs(velocity) > .005)) request();
    else last = 0;
  }

  new ResizeObserver(request).observe(canvas);
  new IntersectionObserver(entries => {
    visible = entries[entries.length - 1].isIntersecting;
    request();
  }).observe(canvas);
  document.addEventListener('visibilitychange', request);
  reduced.addEventListener('change', request);

  canvas.addEventListener('pointerdown', e => {
    if (!active || e.button !== 0 || drag) return;
    drag = {id: e.pointerId, x: e.clientX, time: e.timeStamp};
    velocity = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    const delta = (e.clientX - drag.x) * Math.PI / canvas.clientWidth;
    velocity = Math.max(-3, Math.min(3, delta * 1000 / Math.max(8, e.timeStamp - drag.time)));
    angle += delta;
    drag.x = e.clientX;
    drag.time = e.timeStamp;
    request();
  });
  canvas.addEventListener('lostpointercapture', e => {
    if (drag?.id !== e.pointerId) return;
    if (e.timeStamp - drag.time > 80) velocity = 0;
    drag = null;
    request();
  });
  canvas.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    angle += (e.key === 'ArrowLeft' ? -1 : 1) * turn / 5;
    velocity = 0;
    request();
  });

  return {
    start() {
      if (active) return;
      active = true;
      angle = .35;
      velocity = 1.58;
      target = 1;
      travel = from = spread = 0;
      request();
    },
    stop() {
      active = false;
      drag = null;
      cancel();
    },
    toggle() {
      from = spread;
      target = 1 - target;
      travel = 0;
      request();
      return Boolean(target);
    },
  };
}
