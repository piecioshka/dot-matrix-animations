// The first twelve scenes and the parts they share. setup() places everything up front from the seeded random
// generator and returns draw(grid, t), which must not keep state between frames.
(function (root) {
  const { LED } = root;
  const { C, DURATION, clamp, lerp, easeOut, easeInOut, hash } = LED;
  const TAU = Math.PI * 2;
  const BRIGHT = [C.red, C.red, C.pink, C.purple, C.green, C.blue];

  // ---------- shapes: inside(x, y) for a shape of radius 1, y pointing down ----------

  const INSIDE = {
    ring: (x, y) => x * x + y * y <= 1,
    star(x, y) {
      const sector = TAU / 5;
      const angle = Math.atan2(x, -y);
      const a = Math.abs(angle - Math.round(angle / sector) * sector);
      // Edge from the tip (radius 1) to the notch (radius 0.62).
      const notchX = 0.62 * Math.sin(sector / 2);
      const notchY = 0.62 * Math.cos(sector / 2);
      const r = Math.hypot(x, y);
      const px = r * Math.sin(a);
      const py = r * Math.cos(a);
      return py <= 0.94 && px * (1 - notchY) + (py - 1) * notchX <= 0;
    },
    heart(x, y) {
      const hx = x * 1.2;
      const hy = -y * 1.2 + 0.12;
      return (hx * hx + hy * hy - 1) ** 3 - hx * hx * hy ** 3 <= 0;
    },
  };

  // The "@" mark as points along its stroke, used as a distance field.
  const AT_POINTS = (() => {
    const points = [];
    const arc = (cx, cy, r, from, to) => {
      for (let i = 0; i <= 24; i++) {
        const a = lerp(from, to, i / 24);
        points.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
    };
    arc(0, 0, 0.72, -0.35, -TAU + 0.75);
    arc(-0.04, 0.1, 0.27, 0, TAU);
    arc(0.0, -0.1, 0.32, -2.6, 0.1);
    for (let i = 0; i <= 10; i++) points.push([0.32, lerp(-0.1, 0.35, i / 10)]);
    return points;
  })();
  const FIELD_SIZE = 72;
  const AT_FIELD = Float32Array.from({ length: FIELD_SIZE ** 2 }, (_, i) => {
    const x = ((i % FIELD_SIZE) / (FIELD_SIZE - 1)) * 2 - 1;
    const y = (Math.floor(i / FIELD_SIZE) / (FIELD_SIZE - 1)) * 2 - 1;
    return Math.min(...AT_POINTS.map(([a, b]) => Math.hypot(x - a, y - b)));
  });
  function atDistance(x, y) {
    const toIndex = (v) => Math.round(clamp((v + 1) / 2) * (FIELD_SIZE - 1));
    return AT_FIELD[toIndex(y) * FIELD_SIZE + toIndex(x)];
  }

  // ---------- fireworks ----------

  // Grows from a solid blob to a thin outline, then loses dots one by one.
  function drawOutline(grid, shell, p) {
    const r = shell.radius * easeOut(p / 0.62);
    if (r < 0.5) return;
    const solid = Math.min(8, shell.radius * 0.42);
    const thickness = lerp(solid, 1.25, clamp(p / 0.42));
    const inner = Math.max(0, r - thickness);
    const gone = clamp((p - 0.5) / 0.5);
    const inside = INSIDE[shell.kind];
    const reach = Math.ceil(r * 1.1) + 1;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        if (!inside(dx / r, dy / r)) continue;
        if (inner > 0.6 && inside(dx / inner, dy / inner)) continue;
        if (hash(dx, dy, shell.seed) < gone) continue;
        grid.set(shell.x + dx, shell.y + dy, shell.color);
      }
    }
  }

  // The logo firework: a solid disc that opens into contour lines of the mark.
  function drawLogo(grid, shell, p) {
    const r = shell.radius * easeOut(p / 0.6);
    const gone = clamp((p - 0.58) / 0.42);
    const duty = lerp(0.92, 0.36, clamp((p - 0.08) / 0.4));
    const reach = Math.ceil(r);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const x = dx / r;
        const y = dy / r;
        if (x * x + y * y > 1) continue;
        const wave = (atDistance(x, y) / 0.17 + 0.5) % 1;
        if (wave > duty || hash(dx, dy, shell.seed) < gone) continue;
        grid.set(shell.x + dx, shell.y + dy, shell.color);
      }
    }
  }

  // Blocks flying apart in eight directions, from 3x2 down to single dominoes.
  function drawBurst(grid, shell, p) {
    const travel = easeOut(p / 0.8) * shell.radius;
    const gone = clamp((p - 0.45) / 0.55);
    const big = p < 0.3;
    for (let i = 0; i < 16; i++) {
      const outer = i < 8;
      const angle = (i * TAU) / 8 + (outer ? 0 : TAU / 16);
      const d = travel * (outer ? 1 : 0.55);
      const x = Math.round(shell.x + Math.cos(angle) * d * 1.15);
      const y = Math.round(shell.y + Math.sin(angle) * d * 0.85);
      const flat = Math.abs(Math.cos(angle)) > 0.5;
      const w = flat ? (big ? 4 : 2) : 2;
      const h = flat ? (big ? 2 : 1) : 2;
      for (let a = 0; a < w; a++) {
        for (let b = 0; b < h; b++) {
          if (hash(i * 9 + a, b, shell.seed) < gone) continue;
          grid.set(x + a, y + b, shell.color);
        }
      }
    }
  }

  const SHELL_DRAWERS = { logo: drawLogo, burst: drawBurst };

  function drawShells(grid, shells, t) {
    for (const shell of shells) {
      const p = (t - shell.start) / shell.life;
      if (p <= 0 || p >= 1) continue;
      (SHELL_DRAWERS[shell.kind] || drawOutline)(grid, shell, p);
    }
  }

  function createShell(ctx, start, kind, radius, extra = {}) {
    const { random, W, H } = ctx;
    return {
      kind,
      start,
      radius,
      life: lerp(1.3, 2, clamp(radius / 20)),
      x: Math.round(random.range(0.06, 0.94) * W),
      y: Math.round(random.range(0.16, 0.74) * H),
      color: random.pick(BRIGHT),
      seed: Math.floor(random.next() * 1e6),
      ...extra,
    };
  }

  // Golden-ratio steps keep neighbors in time far apart on screen.
  const spread = (offset, i, from, to) =>
    lerp(from, to, (offset + i * 0.618034) % 1);

  function createShells(ctx, n, from, to, kinds, [minRadius, maxRadius]) {
    const { random } = ctx;
    const total = ctx.count(n);
    const offset = random.next();
    return Array.from({ length: total }, (_, i) =>
      createShell(
        ctx,
        lerp(from, to, (i + random.next() * 0.7) / total),
        random.pick(kinds),
        random.range(minRadius, maxRadius),
        { x: Math.round(spread(offset, i, 0.06, 0.94) * ctx.W) },
      ),
    );
  }

  // ---------- background sparkles: 1x2 dominoes and single dots ----------

  function createSparkles(ctx, n, { from = 0, to = 7, colors } = {}) {
    const { random, W, H } = ctx;
    return Array.from({ length: ctx.count(n) }, () => ({
      x: Math.floor(random.next() * W),
      y: Math.floor(random.next() * H),
      start: random.range(from, to),
      life: random.range(0.5, 1.6),
      shape: random.pick(['wide', 'tall', 'dot']),
      color: random.pick(colors || [C.ink, C.mist, C.deep]),
      fall: random.next() < 0.4 ? 2 : 0,
    }));
  }

  function drawSparkles(grid, sparkles, t) {
    for (const s of sparkles) {
      const age = t - s.start;
      if (age < 0 || age > s.life) continue;
      const y = s.y + Math.floor(age * s.fall);
      const fading = age < 0.08 || age > s.life - 0.2;
      grid.set(s.x, y, s.color);
      if (fading || s.shape === 'dot') continue;
      if (s.shape === 'wide') grid.set(s.x + 1, y, s.color);
      else grid.set(s.x, y + 1, s.color);
    }
  }

  // ---------- particles with drag and gravity, drawn with a short tail ----------

  function createSpray(random, n, speed, colors) {
    return Array.from({ length: n }, (_, i) => ({
      angle: ((i + random.next() * 0.6) / n) * TAU,
      speed: speed * random.range(0.65, 1),
      color: random.pick(colors),
      life: random.range(1, 1.7),
    }));
  }

  function drawSpray(grid, spray, x, y, age, { gravity = 14, tail = 6 } = {}) {
    if (age < 0) return;
    spray.forEach((particle, index) => {
      const p = age / particle.life;
      if (p > 1) return;
      for (let j = 0; j < tail; j++) {
        const a = age - j * 0.045;
        if (a < 0) break;
        if (j > 0 && hash(index, j, Math.floor(age * 14)) < p * 1.1) continue;
        const d = ((1 - Math.exp(-2.2 * a)) / 2.2) * particle.speed;
        grid.set(
          x + Math.cos(particle.angle) * d,
          y + Math.sin(particle.angle) * d + (gravity * a * a) / 2,
          particle.color,
        );
      }
    });
  }

  // ---------- scenes ----------

  function setupOriginal(ctx) {
    const { W, H } = ctx;
    const at = (x, y) => ({
      x: Math.round(x * W),
      y: Math.round(y * H),
    });
    const size = Math.min(1.25, Math.max(W, H) / 134);
    // The opening follows the recording; the rest depends on the seed.
    const opening = [
      createShell(ctx, 0.35, 'burst', 13, { ...at(0.53, 0.3), color: C.blue }),
      createShell(ctx, 0.65, 'star', 13, { ...at(0.16, 0.62), color: C.blue }),
      createShell(ctx, 0.8, 'ring', 17, { ...at(0.88, 0.42), color: C.pink }),
      createShell(ctx, 1.05, 'logo', 20 * size, {
        ...at(0.33, 0.42),
        color: C.red,
        life: 2.1,
      }),
      createShell(ctx, 1.45, 'star', 11, { ...at(0.54, 0.75), color: C.pink }),
      createShell(ctx, 1.55, 'star', 18, { ...at(0.64, 0.25), color: C.red }),
      createShell(ctx, 1.75, 'ring', 15, { ...at(0.8, 0.62), color: C.red }),
      createShell(ctx, 4.05, 'logo', 20 * size, {
        ...at(0.55, 0.52),
        color: C.red,
        life: 2,
      }),
    ];
    const kinds = ['ring', 'star', 'star', 'burst'];
    const shells = [
      ...createShells(ctx, 20, 2.1, 6.5, kinds, [6, 17]),
      ...opening,
    ];
    const sparkles = createSparkles(ctx, 230, { from: 0.1, to: 6.7 });
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
    };
  }

  function setupCountdown(ctx) {
    const { W, H, raster, text, random } = ctx;
    const digits = ['3', '2', '1'].map((digit, i) => ({
      points: raster(digit, Math.min(H, W) * 0.95, W * 0.8),
      start: i * 0.95,
      color: [C.purple, C.pink, C.red][i],
      seed: i,
    }));
    const finale = raster(text, H * 0.62, W * 0.86);
    const colors = [C.red, C.pink, C.purple, C.blue, C.green];
    const shells = createShells(
      ctx,
      15,
      2.9,
      6.3,
      ['ring', 'star', 'burst'],
      [6, 15],
    );
    const sparkles = createSparkles(ctx, 190, { from: 2.7, to: 6.8 });
    const spray = createSpray(random, 46, 90, [C.ink, C.mist, C.pink, C.blue]);

    const drawDigit = (grid, digit, t) => {
      const p = (t - digit.start) / 0.95;
      if (p < 0 || p >= 1) return;
      const out = clamp((p - 0.55) / 0.45);
      const scale = lerp(0.6, 1, easeOut(p / 0.2)) + out * out * 0.9;
      for (const { x, y } of digit.points) {
        if (hash(x, y, digit.seed) < out * 1.05) continue;
        grid.set(W / 2 + x * scale, H / 2 + y * scale, digit.color);
      }
    };
    return (grid, t) => {
      digits.forEach((digit) => drawDigit(grid, digit, t));
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      drawSpray(grid, spray, W / 2, H / 2, t - 2.85);
      if (t < 2.85) return;
      const shown = (t - 2.85) / 0.5;
      const gone = clamp((t - 7) / 0.9);
      for (const { x, y } of finale) {
        const noise = hash(x, y, 7);
        if (noise > shown || noise < gone) continue;
        const wave = (x + y * 0.5) / 14 - t * 1.6;
        const index = ((Math.floor(wave) % 5) + 5) % 5;
        grid.set(W / 2 + x, H / 2 + y, colors[index]);
      }
    };
  }

  // Which part of a champagne flute the local point (u, v) belongs to.
  function glassPart(u, v) {
    const side = Math.abs(u);
    if (v >= -20 && v <= 0) {
      const wall = 5.6 * Math.sqrt(Math.min(1, (-v + 0.4) / 9));
      if (side > wall) return null;
      if (side > wall - 1.25) return 'glass';
      return v > -14 ? 'wine' : null;
    }
    if (v > 0 && v <= 9) return side < 0.8 ? 'glass' : null;
    return v > 9 && v <= 10.4 && side < 5 ? 'glass' : null;
  }

  function setupToast(ctx) {
    const { W, H, random } = ctx;
    const clink = 1.35;
    const centerY = H / 2 + 4;
    const spray = createSpray(random, 44, 70, [C.amber, C.ink, C.pink]);
    const sparkles = createSparkles(ctx, 120, { from: clink, to: 6.8 });
    const bubbles = Array.from({ length: ctx.count(46) }, () => ({
      x: random.range(0.03, 0.97) * W,
      start: random.range(2.6, 5),
      speed: random.range(0.36, 0.6) * H,
      top: random.range(0.1, 0.6) * H,
      size: random.pick([0, 1, 1, 2]),
      color: random.pick([C.amber, C.amber, C.ink, C.pink]),
      seed: Math.floor(random.next() * 1e6),
    }));

    const drawGlass = (grid, side, t) => {
      const gone = clamp((t - 2.7) / 0.8);
      if (gone >= 1) return;
      const approach = easeInOut(t / clink);
      const recoil = Math.max(0, t - clink);
      const bounce = Math.exp(-recoil * 4) * Math.sin(recoil * 9) * 3;
      const gap = 8.6 + (1 - approach) * (W / 2 + 10) + bounce;
      const tilt = side * 0.2 * approach;
      const cx = W / 2 + side * gap;
      const sin = Math.sin(tilt);
      const cos = Math.cos(tilt);
      for (let dy = -24; dy <= 15; dy++) {
        for (let dx = -14; dx <= 14; dx++) {
          const u = dx * cos + dy * sin;
          const v = -dx * sin + dy * cos;
          const part = glassPart(u, v);
          if (!part || hash(dx, dy, side + 5) < gone) continue;
          const rising = Math.floor(v + t * 9);
          if (part === 'wine' && hash(Math.round(u), rising, 3) < 0.16)
            continue;
          grid.set(cx + dx, centerY + dy, part === 'wine' ? C.amber : C.ink);
        }
      }
    };
    const drawBubble = (grid, b, t) => {
      const age = t - b.start;
      if (age < 0) return;
      const y = H - age * b.speed;
      if (y > b.top) {
        const x = b.x + Math.sin(age * 5 + b.seed) * 1.2;
        for (let i = 0; i <= b.size; i++) {
          for (let j = 0; j <= b.size; j++) {
            const corner = b.size === 2 && i === 1 && j === 1;
            if (!corner) grid.set(x + i, y + j, b.color);
          }
        }
        return;
      }
      const popped = age - (H - b.top) / b.speed;
      const pop = { x: b.x, y: b.top, radius: 2 + b.size * 2, kind: 'ring' };
      if (popped < 0.5) drawOutline(grid, { ...pop, ...b }, popped / 0.5);
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      bubbles.forEach((b) => drawBubble(grid, b, t));
      drawGlass(grid, -1, t);
      drawGlass(grid, 1, t);
      drawSpray(grid, spray, W / 2, centerY - 19, t - clink, { gravity: 30 });
    };
  }

  function setupRockets(ctx) {
    const { W, H, random } = ctx;
    const total = ctx.count(22);
    const offset = random.next();
    const rockets = Array.from({ length: total }, (_, i) => {
      const color = random.pick(BRIGHT);
      return {
        start: lerp(0, 5.4, (i + random.next() * 0.6) / total),
        x: spread(offset, i, 0.08, 0.92) * W,
        lean: random.range(-7, 7),
        apex: random.range(0.16, 0.44) * H,
        color,
        spray: createSpray(random, 30, random.range(34, 62), [
          color,
          color,
          color,
          C.ink,
        ]),
      };
    });
    const sparkles = createSparkles(ctx, 90, { to: 6.6 });
    const RISE = 0.85;
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      for (const rocket of rockets) {
        const age = t - rocket.start;
        if (age < 0) continue;
        if (age > RISE) {
          const { spray, x, apex } = rocket;
          drawSpray(grid, spray, x, apex, age - RISE, { tail: 9 });
          continue;
        }
        for (let j = 0; j < 16; j++) {
          const a = age - j * 0.018;
          if (a < 0) break;
          if (hash(j, Math.floor(age * 30), 2) < j / 17) continue;
          const k = easeOut((a / RISE) * 0.85) / easeOut(0.85);
          const x = rocket.x - rocket.lean * (1 - k);
          const y = lerp(H + 2, rocket.apex, k);
          grid.set(x, y, j < 3 ? C.ink : C.amber);
          if (j > 4 && j % 3 === 0) grid.set(x + 1, y, C.red);
        }
      }
    };
  }

  function setupConfetti(ctx) {
    const { W, H, random } = ctx;
    const heights = new Uint8Array(W + 1);
    const colors = [C.red, C.pink, C.purple, C.green, C.blue, C.amber, C.ink];
    const pieces = Array.from({ length: ctx.count(330) }, () => {
      const speed = random.range(17, 32);
      const start = random.range(-0.3, 5.3);
      return {
        x: Math.floor(random.next() * W),
        speed,
        start,
        arrival: start + H / speed,
        sway: random.range(1, 5),
        pace: random.range(2, 5),
        flip: random.range(4, 9),
        color: random.pick(colors),
        floor: 0,
      };
    });
    // Stack the pieces in order of arrival so they pile up on the bottom edge.
    pieces.sort((a, b) => a.arrival - b.arrival);
    for (const piece of pieces) {
      const level = Math.max(heights[piece.x], heights[piece.x + 1]);
      piece.floor = H - 1 - level;
      heights[piece.x] = level + 1;
      heights[piece.x + 1] = level + 1;
    }
    return (grid, t) => {
      const gone = clamp((t - 7) / 0.9);
      pieces.forEach((piece, index) => {
        const age = t - piece.start;
        if (age < 0 || hash(index, 1, 4) < gone) return;
        const y = Math.min(piece.floor, age * piece.speed - 2);
        const left = (piece.floor - y) / H;
        const sway = Math.sin(age * piece.pace) * piece.sway;
        const x = piece.x + sway * Math.min(1, left * 4);
        grid.set(x, y, piece.color);
        const turn = Math.sin(age * piece.flip);
        if (left === 0 || turn > 0.25) grid.set(x + 1, y, piece.color);
        else if (turn < -0.25) grid.set(x, y + 1, piece.color);
      });
    };
  }

  function setupClock(ctx) {
    const { W, H, random } = ctx;
    const midnight = 3.1;
    const R = Math.min(H * 0.43, W * 0.4);
    const cx = Math.round(W / 2);
    const cy = Math.round(H / 2);
    const strike = [0, 0.16, 0.32].map((delay, i) => ({
      kind: 'ring',
      x: cx,
      y: cy,
      radius: R * (1.25 + i * 0.5),
      start: midnight + delay - 0.25,
      life: 1.7,
      color: [C.amber, C.red, C.pink][i],
      seed: i,
    }));
    const shells = createShells(
      ctx,
      16,
      midnight + 0.3,
      6.4,
      ['star', 'ring', 'burst'],
      [6, 15],
    );
    const sparkles = createSparkles(ctx, 170, { from: midnight, to: 6.8 });
    const faint = createSparkles(ctx, 40, { from: 0, to: midnight });
    const spray = createSpray(random, 40, 80, [C.amber, C.ink, C.red]);

    const drawFace = (grid, t) => {
      const sweep = easeInOut(t / 0.9);
      const reach = Math.ceil(R);
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const d = Math.hypot(dx, dy);
          const turn = (Math.atan2(dx, -dy) / TAU + 1) % 1;
          if (d > R || turn > sweep) continue;
          const hour = Math.abs(turn * 12 - Math.round(turn * 12)) * (TAU / 12);
          const quarter = Math.round(turn * 12) % 3 === 0;
          const tick = hour * d < (quarter ? 1.1 : 0.6);
          const inTick = tick && d > R - (quarter ? 7 : 5) && d < R - 2.5;
          if (d > R - 1.5) grid.set(cx + dx, cy + dy, C.amber);
          else if (inTick) grid.set(cx + dx, cy + dy, C.ink);
        }
      }
      // The minute hand jumps tick by tick through the last ten seconds.
      const ticks = clamp((t - 0.5) / (midnight - 0.6)) * 10;
      const jump = Math.floor(ticks) + easeOut((ticks % 1) / 0.35);
      const minute = -TAU * (1 - Math.min(10, jump) / 10) * (10 / 60);
      const hand = (angle, length, color, wide) => {
        const x = Math.sin(angle) * length * sweep;
        const y = -Math.cos(angle) * length * sweep;
        grid.line(cx, cy, cx + x, cy + y, color);
        if (wide) grid.line(cx + 1, cy, cx + 1 + x, cy + y, color);
      };
      hand(minute * 0.35, R * 0.48, C.red, true);
      hand(minute, R * 0.74, C.ink, false);
    };
    return (grid, t) => {
      drawSparkles(grid, faint, t);
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      if (t < midnight) drawFace(grid, t);
      if (t >= midnight) drawShells(grid, strike, t);
      drawSpray(grid, spray, cx, cy, t - midnight);
    };
  }

  function setupSnow(ctx) {
    const { W, H, random } = ctx;
    const flakes = Array.from({ length: ctx.count(190) }, () => ({
      x: random.next() * W,
      offset: random.next() * (H + 8),
      speed: random.range(5, 15),
      sway: random.range(0.5, 2.5),
      pace: random.range(0.6, 1.8),
      big: random.next() < 0.22,
      color: random.pick([C.ink, C.mist, C.blue, C.deep]),
      order: random.next(),
    }));
    const total = ctx.count(11);
    const offset = random.next();
    const crystals = Array.from({ length: total }, (_, i) => ({
      start: lerp(0.3, 5.2, (i + random.next() * 0.5) / total),
      life: 2.5,
      x: Math.round(spread(offset, i, 0.07, 0.93) * W),
      y: Math.round(random.range(0.2, 0.72) * H),
      size: random.range(8, 16),
      turn: random.pick([0, TAU / 12]),
      color: random.pick([C.blue, C.blue, C.ink, C.mist, C.purple]),
      seed: Math.floor(random.next() * 1e6),
    }));
    const drawCrystal = (grid, c, p) => {
      const size = c.size * easeOut(p / 0.55);
      const gone = clamp((p - 0.6) / 0.4);
      const keep = (x, y) => hash(x, y, c.seed) >= gone;
      for (let i = 0; i < 6; i++) {
        const a = c.turn + (i * TAU) / 6;
        const ax = Math.cos(a);
        const ay = Math.sin(a);
        grid.line(c.x, c.y, c.x + ax * size, c.y + ay * size, c.color, keep);
        for (const [at, reach] of [
          [0.42, 0.3],
          [0.72, 0.24],
        ]) {
          const bx = c.x + ax * size * at;
          const by = c.y + ay * size * at;
          for (const side of [-1, 1]) {
            const b = a + (side * TAU) / 6;
            const ex = bx + Math.cos(b) * size * reach;
            const ey = by + Math.sin(b) * size * reach;
            grid.line(bx, by, ex, ey, c.color, keep);
          }
        }
      }
    };
    return (grid, t) => {
      const amount = Math.min(clamp(t / 1.2), clamp((DURATION - t) / 1.1));
      for (const f of flakes) {
        if (f.order > amount) continue;
        const y = ((f.offset + t * f.speed) % (H + 8)) - 4;
        const x = f.x + Math.sin(t * f.pace + f.offset) * f.sway;
        grid.set(x, y, f.color);
        if (!f.big) continue;
        grid.set(x + 1, y, f.color);
        grid.set(x, y + 1, f.color);
        grid.set(x + 1, y + 1, f.color);
      }
      for (const c of crystals) {
        const p = (t - c.start) / c.life;
        if (p > 0 && p < 1) drawCrystal(grid, c, p);
      }
    };
  }

  function setupHearts(ctx) {
    const { random } = ctx;
    const shells = createShells(ctx, 21, 0.2, 6.3, ['heart'], [6, 19]);
    for (const shell of shells) {
      shell.color = random.pick([C.red, C.red, C.pink, C.pink, C.purple]);
    }
    // A second, smaller beat inside every large heart.
    const echoes = shells
      .filter((shell) => shell.radius > 11)
      .map((shell) => ({
        ...shell,
        radius: shell.radius * 0.5,
        start: shell.start + 0.28,
        seed: shell.seed + 1,
        color: shell.color === C.red ? C.pink : C.red,
      }));
    const colors = [C.ink, C.pink, C.mist];
    const sparkles = createSparkles(ctx, 190, { from: 0.1, to: 6.8, colors });
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, [...shells, ...echoes], t);
    };
  }

  function setupComets(ctx) {
    const { W, H, random } = ctx;
    const total = ctx.count(42);
    const comets = Array.from({ length: total }, (_, i) => ({
      start: lerp(0, 6.2, (i + random.next()) / total),
      x: random.range(0.1, 1.35) * W,
      y: random.range(-0.25, 0.35) * H,
      speed: random.range(48, 85),
      length: random.range(14, 32),
      large: random.next() < 0.4,
      color: random.pick(BRIGHT),
      seed: Math.floor(random.next() * 1e6),
    }));
    const sparkles = createSparkles(ctx, 230, { to: 6.8 });
    const DX = -0.88;
    const DY = 0.47;
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      for (const comet of comets) {
        const age = t - comet.start;
        const gone = clamp((age - 1.1) / 0.7);
        if (age < 0 || gone >= 1) continue;
        const x = comet.x + DX * comet.speed * age;
        const y = comet.y + DY * comet.speed * age;
        for (let j = 0; j < comet.length; j++) {
          const tx = Math.round(x - DX * j);
          const ty = Math.round(y - DY * j);
          const thin = j / comet.length;
          if (hash(tx, ty, comet.seed) < Math.max(thin * thin, gone)) continue;
          grid.set(tx, ty, comet.color);
          if (comet.large && thin < 0.45) grid.set(tx, ty - 1, comet.color);
        }
        if (gone > 0) continue;
        const arm = comet.large ? 2 : 1;
        for (let k = -arm; k <= arm; k++) {
          grid.set(x + k, y, C.ink);
          grid.set(x, y + k, C.ink);
        }
      }
    };
  }

  function setupDisco(ctx) {
    const { W, H, random } = ctx;
    const R = Math.min(15, H * 0.27);
    const wide = W / H > 1.3;
    const ballX = Math.round(W * (wide ? 0.83 : 0.5));
    const restY = Math.round(wide ? H * 0.46 : H * 0.22);
    const colors = [C.red, C.pink, C.purple, C.green, C.blue, C.amber];
    const spots = Array.from({ length: ctx.count(64) }, () => ({
      angle: random.next() * TAU,
      y: random.range(0.04, 0.96) * H,
      size: random.range(1, 2.6),
      color: random.pick(colors),
      order: random.next(),
    }));
    const sparkles = createSparkles(ctx, 90, { from: 0.8, to: 6.8 });
    const tileColor = (row, column, t) => {
      const glint = hash(row, column, Math.floor(t * 5));
      if (glint > 0.9) return C.ink;
      return colors[Math.floor(hash(row, column, 9) * colors.length)];
    };
    const drawBall = (grid, y, t, gone) => {
      for (let j = 0; j < y - R; j++) grid.set(ballX, j, C.mist);
      const reach = Math.ceil(R);
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          if (dx * dx + dy * dy > R * R || hash(dx, dy, 8) < gone) continue;
          const half = Math.sqrt(R * R - dy * dy) || 1;
          const longitude = Math.asin(clamp(dx / half, -1, 1)) + t * 0.9;
          const column = longitude / (TAU / 20);
          const row = (dy + reach) / 4;
          const seam =
            (dy + reach) % 4 === 3 || column - Math.floor(column) < 0.2;
          if (seam && Math.hypot(dx, dy) < R - 1) continue;
          const color = tileColor(Math.floor(row), Math.floor(column), t);
          grid.set(ballX + dx, y + dy, color);
        }
      }
    };
    return (grid, t) => {
      const gone = clamp((t - 7) / 0.9);
      const lights = Math.min(clamp((t - 0.7) / 0.8), 1 - gone);
      drawSparkles(grid, sparkles, t);
      for (const spot of spots) {
        const angle = spot.angle + t * 0.75;
        const facing = Math.cos(angle);
        if (facing < 0.1 || spot.order > lights) continue;
        const x = W / 2 + Math.sin(angle) * W * 0.62;
        const rx = spot.size * (1.5 - facing * 0.5);
        for (let dy = -3; dy <= 3; dy++) {
          for (let dx = -4; dx <= 4; dx++) {
            if ((dx / rx) ** 2 + (dy / spot.size) ** 2 > 1) continue;
            grid.set(x + dx, spot.y + dy, spot.color);
          }
        }
      }
      if (gone < 1) {
        const drop = easeOut(t / 0.9);
        drawBall(grid, Math.round(lerp(-R * 2, restY, drop)), t, gone);
      }
    };
  }

  function setupEqualizer(ctx) {
    const { W, H, random } = ctx;
    const BEAT = 0.5;
    const pitch = 6;
    const offset = Math.floor((W % pitch) / 2) + 1;
    const bars = Array.from({ length: Math.floor(W / pitch) }, () => ({
      phase: random.next() * TAU,
      pace: random.range(3, 7),
      gain: random.range(0.55, 1),
    }));
    const limit = H * 0.52;
    const level = (bar, index, t) => {
      if (t < 0) return 0;
      const beat = Math.exp(-((t % BEAT) / BEAT) * 2.4);
      const wave = 0.5 + 0.5 * Math.sin(t * bar.pace + bar.phase);
      const hill = 0.6 + 0.4 * Math.sin(index * 0.5 - t * 2.2);
      const volume = Math.min(easeOut(t / 0.8), clamp((7.6 - t) / 0.9));
      return limit * bar.gain * hill * (0.3 * wave + 0.7 * beat) * volume;
    };
    const shells = createShells(
      ctx,
      14,
      1,
      6.2,
      ['ring', 'star', 'burst'],
      [5, 11],
    );
    for (const shell of shells) {
      shell.start = Math.round(shell.start / BEAT) * BEAT;
      shell.y = Math.round(random.range(0.1, 0.42) * H);
    }
    const sparkles = createSparkles(ctx, 100, { to: 6.6 });
    const rowColor = (row) => {
      const k = row / limit;
      if (k > 0.62) return C.red;
      return k > 0.36 ? C.pink : C.purple;
    };
    const fillRow = (grid, x, row, color) => {
      for (let i = 0; i < pitch - 2; i++) grid.set(x + i, H - 1 - row, color);
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      bars.forEach((bar, index) => {
        const x = offset + index * pitch;
        const height = level(bar, index, t);
        for (let row = 0; row < height; row++) {
          if (row % 3 !== 2) fillRow(grid, x, row, rowColor(row));
        }
        // The cap hangs at the recent peak and falls with gravity.
        let cap = 0;
        for (let back = 0; back < 0.9; back += 0.05) {
          const fallen = level(bar, index, t - back) - 26 * back * back;
          cap = Math.max(cap, fallen);
        }
        if (cap > 1) fillRow(grid, x, Math.round(cap) + 2, C.ink);
      });
    };
  }

  function setupPinwheel(ctx) {
    const { W, H, random } = ctx;
    const wide = W / H > 1.3;
    const places = wide
      ? [
          [0.17, 0.48],
          [0.83, 0.48],
        ]
      : [
          [0.5, 0.2],
          [0.5, 0.76],
        ];
    const schemes = [
      [C.red, C.pink, C.amber],
      [C.blue, C.purple, C.green],
    ];
    const wheels = places.map(([x, y], i) => ({
      x: Math.round(x * W),
      y: Math.round(y * H),
      direction: i ? -1 : 1,
      colors: schemes[i],
      start: 0.1 + i * 0.35,
      phase: random.next() * TAU,
    }));
    const sparkles = createSparkles(ctx, 130, { to: 6.8 });
    const shells = createShells(ctx, 5, 2.4, 6.2, ['star', 'burst'], [5, 10]);
    for (const shell of shells) {
      if (wide) shell.x = Math.round(random.range(0.38, 0.62) * W);
    }
    const SPIN = 5.2;
    const drawWheel = (grid, wheel, t) => {
      const age = t - wheel.start;
      if (age < 0) return;
      const end = 6.6;
      for (let arm = 0; arm < 3; arm++) {
        for (let back = 0; back < 1.25; back += 0.012) {
          const emitted = age - back;
          if (emitted < 0 || emitted > end) continue;
          const spark = Math.round(emitted / 0.012);
          if (hash(spark, arm, 3) < (back / 1.25) ** 1.3) continue;
          const angle =
            wheel.phase +
            (arm * TAU) / 3 +
            wheel.direction * SPIN * emitted * Math.min(1, 0.4 + emitted / 2);
          const speed = 21 + hash(spark, arm, 5) * 5;
          const d = 2.5 + ((1 - Math.exp(-1.1 * back)) / 1.1) * speed;
          const x = wheel.x + Math.cos(angle) * d;
          const y = wheel.y + Math.sin(angle) * d + 3 * back * back;
          grid.set(x, y, back < 0.05 ? C.ink : wheel.colors[arm]);
        }
      }
      if (age > end) return;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          grid.set(wheel.x + dx, wheel.y + dy, C.ink);
        }
      }
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      wheels.forEach((wheel) => drawWheel(grid, wheel, t));
    };
  }

  // Shared with the other scene files.
  LED.KIT = {
    TAU,
    BRIGHT,
    spread,
    createShells,
    drawShells,
    createSparkles,
    drawSparkles,
    createSpray,
    drawSpray,
  };

  // markAt: when the wordmark starts to appear (null = the scene draws the text
  // itself). poster: the frame shown when motion is reduced. fade: whether dots
  // dim towards the bottom edge.
  LED.SCENES = [
    { id: 'original', setup: setupOriginal, poster: 2 },
    { id: 'countdown', setup: setupCountdown, markAt: null, poster: 5 },
    { id: 'toast', setup: setupToast, markAt: 3.1, poster: 1.55 },
    { id: 'rockets', setup: setupRockets, poster: 3.2 },
    { id: 'confetti', setup: setupConfetti, poster: 4.5, fade: false },
    { id: 'clock', setup: setupClock, markAt: 3.5, poster: 2 },
    { id: 'snow', setup: setupSnow, poster: 3 },
    { id: 'hearts', setup: setupHearts, poster: 3 },
    { id: 'comets', setup: setupComets, poster: 3 },
    { id: 'disco', setup: setupDisco, poster: 3 },
    { id: 'equalizer', setup: setupEqualizer, poster: 3.05, fade: false },
    { id: 'pinwheel', setup: setupPinwheel, poster: 3 },
  ];
})(globalThis);
