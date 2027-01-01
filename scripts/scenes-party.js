// Twelve more scenes, built from the same parts as scenes.js.
(function (root) {
  const { LED } = root;
  const { C, clamp, lerp, easeOut, easeInOut, hash, KIT } = LED;
  const { TAU, BRIGHT, spread, createShells, drawShells } = KIT;
  const { createSparkles, drawSparkles, createSpray, drawSpray } = KIT;

  const isWide = (ctx) => ctx.W / ctx.H > 1.3;
  const leaving = (t) => clamp((t - 6.9) / 0.9);

  // Visits every cell of a tilted box around (x, y), passing local coordinates.
  function eachLocal(x, y, reach, angle, visit) {
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        visit(dx * cos + dy * sin, -dx * sin + dy * cos, x + dx, y + dy);
      }
    }
  }

  // A steady stream of sparks. Each spark is found again from its index.
  function drawJet(grid, jet, t) {
    const { rate, life, from, to } = jet;
    const first = Math.max(0, Math.ceil((t - life - from) * rate));
    const last = Math.floor((Math.min(t, to) - from) * rate);
    for (let i = first; i <= last; i++) {
      const age = t - from - i / rate;
      if (hash(i, 1, jet.seed) < (age / life) ** 2) continue;
      const angle = jet.angle + (hash(i, 2, jet.seed) - 0.5) * jet.spread;
      const speed = jet.speed * lerp(0.6, 1, hash(i, 3, jet.seed));
      const color =
        jet.colors[Math.floor(hash(i, 4, jet.seed) * jet.colors.length)];
      for (const back of [0, 0.035]) {
        const a = Math.max(0, age - back);
        grid.set(
          jet.x + Math.cos(angle) * speed * a,
          jet.y + Math.sin(angle) * speed * a + (jet.gravity * a * a) / 2,
          color,
        );
      }
    }
  }

  // Returns a put() that builds the picture up dot by dot and dissolves it at
  // the end of the loop.
  function plotter(grid, t, seed, intro) {
    const shown = clamp(t / intro);
    const gone = leaving(t);
    return (x, y, color) => {
      const px = Math.round(x);
      const py = Math.round(y);
      const noise = hash(px, py, seed);
      if (noise < shown && noise >= gone) grid.set(px, py, color);
    };
  }

  function setupCork(ctx) {
    const { W, H } = ctx;
    const pop = 1.2;
    const tilt = 0.62;
    const x = Math.round(W * (isWide(ctx) ? 0.15 : 0.26));
    const y = Math.round(H * (isWide(ctx) ? 0.66 : 0.76));
    const mouth = { x: x + Math.sin(tilt) * 17, y: y - Math.cos(tilt) * 17 };
    const jet = {
      ...mouth,
      angle: tilt - TAU / 4,
      spread: 0.55,
      speed: 78,
      gravity: 62,
      rate: 120,
      life: 2,
      from: pop,
      to: 5.9,
      colors: [C.ink, C.ink, C.amber, C.mist],
      seed: 11,
    };
    const sparkles = createSparkles(ctx, 130, { from: pop, to: 6.7 });
    const shells = createShells(ctx, 7, 2, 6.2, ['ring', 'star'], [5, 11]);
    const bottleColor = (u, v, px, py) => {
      const side = Math.abs(u);
      const half = v > 1 ? 5.6 : lerp(2.3, 5.6, easeInOut((v + 6) / 7));
      if (v < -15 || v > 18 || side > half) return -1;
      if (v < -10) return C.amber;
      if (v > 5 && v < 13) return side < 4.4 ? C.ink : C.green;
      if (side > half - 1.3 || v > 16.7) return C.green;
      return (px + py) % 2 ? C.green : -1;
    };
    const drawCork = (grid, t) => {
      const age = Math.max(0, t - pop);
      const cx = mouth.x + Math.sin(tilt) * 88 * age;
      const cy = mouth.y - Math.cos(tilt) * 88 * age + 34 * age * age;
      eachLocal(
        Math.round(cx),
        Math.round(cy),
        4,
        tilt + age * 9,
        (u, v, a, b) => {
          if (Math.abs(u) < 1.9 && Math.abs(v) < 2.6) grid.set(a, b, C.red);
        },
      );
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      drawJet(grid, jet, t);
      const gone = leaving(t);
      const shake = t > 0.5 && t < pop ? Math.round(Math.sin(t * 60)) : 0;
      const shown = easeOut(t / 0.5);
      eachLocal(x + shake, y, 22, tilt, (u, v, px, py) => {
        const noise = hash(px - shake, py, 4);
        const color = bottleColor(u, v, px, py);
        if (color >= 0 && noise < shown && noise >= gone) {
          grid.set(px, py, color);
        }
      });
      if (t > 0.3) drawCork(grid, t);
    };
  }

  function setupFountains(ctx) {
    const { W, H } = ctx;
    const places = isWide(ctx) ? [0.14, 0.38, 0.62, 0.86] : [0.25, 0.75];
    const schemes = [
      [C.red, C.pink, C.ink],
      [C.amber, C.amber, C.ink],
      [C.blue, C.mist, C.ink],
      [C.purple, C.pink, C.ink],
    ];
    const power = Math.sqrt(H / 56);
    const jets = places.flatMap((place, i) => {
      const base = {
        x: Math.round(place * W),
        y: H - 1,
        angle: -TAU / 4,
        gravity: 46,
        life: 2.1 * power,
        colors: schemes[i],
      };
      const order = Math.min(i, places.length - 1 - i);
      return [
        {
          ...base,
          spread: 0.7,
          speed: 50 * power,
          rate: 70,
          from: 0.1 + order * 0.35,
          to: 5.8,
          seed: i,
        },
        // The finale: a second, taller and wider blast from every fountain.
        {
          ...base,
          spread: 1.2,
          speed: 64 * power,
          rate: 130,
          from: 4,
          to: 5.8,
          seed: i + 9,
        },
      ];
    });
    const sparkles = createSparkles(ctx, 90, { to: 6.6 });
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      jets.forEach((jet) => drawJet(grid, jet, t));
    };
  }

  function createRisers(ctx, n, [slow, fast]) {
    const { random, W, H } = ctx;
    const total = ctx.count(n);
    const offset = random.next();
    return Array.from({ length: total }, (_, i) => ({
      x: spread(offset, i, 0.05, 0.95) * W,
      start: lerp(-1.3, 5, (i + random.next() * 0.5) / total),
      speed: random.range(slow, fast) * H,
      pace: random.range(0.8, 1.6),
      phase: random.next() * TAU,
      seed: Math.floor(random.next() * 1e6),
    }));
  }

  function setupLanterns(ctx) {
    const { H, random } = ctx;
    const lanterns = createRisers(ctx, 15, [0.19, 0.3]);
    for (const lantern of lanterns) lantern.size = random.pick([3.4, 4.4, 5.6]);
    const sparkles = createSparkles(ctx, 170, { to: 6.8 });
    const drawLantern = (grid, lantern, t) => {
      const age = t - lantern.start;
      const { size, seed } = lantern;
      const tall = size * 1.25;
      const sway = Math.sin(age * lantern.pace + lantern.phase);
      const x = Math.round(lantern.x + sway * 2.5);
      const y = Math.round(H + tall + 2 - age * lantern.speed);
      if (age < 0 || y < -tall) return;
      const gone = leaving(t);
      const flicker = Math.floor(t * 9);
      eachLocal(x, y, Math.ceil(tall) + 1, sway * 0.12, (u, v, px, py) => {
        const half = size * lerp(1, 0.66, (v + tall) / (2 * tall));
        const corner = v < -tall + 1.5 ? 1 : 0;
        if (Math.abs(v) > tall || Math.abs(u) > half - corner) return;
        if (hash(px - x, py - y, seed) < gone) return;
        const edge = Math.abs(u) > half - 1.2 || v < -tall + 1.1;
        const flame = Math.hypot(u, v - tall * 0.65) < size * 0.42;
        if (edge) grid.set(px, py, C.red);
        else if (flame) grid.set(px, py, C.ink);
        else if (hash(px - x, py - y, flicker) < 0.72)
          grid.set(px, py, C.amber);
      });
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      lanterns.forEach((lantern) => drawLantern(grid, lantern, t));
    };
  }

  function setupBalloons(ctx) {
    const { H, random } = ctx;
    const balloons = createRisers(ctx, 17, [0.3, 0.46]);
    balloons.forEach((balloon, i) => {
      balloon.size = random.range(4.5, 7.5);
      balloon.color = [C.red, C.blue, C.pink, C.purple, C.green, C.amber][
        i % 6
      ];
      balloon.popAt = i % 2 ? random.range(0.18, 0.5) * H : -99;
      balloon.spray = createSpray(random, 18, 46, [balloon.color, C.ink]);
    });
    const sparkles = createSparkles(ctx, 110, { to: 6.8 });
    const drawBalloon = (grid, balloon, t) => {
      const { size, color, popAt, seed } = balloon;
      const age = t - balloon.start;
      if (age < 0) return;
      const from = H + size * 1.3;
      const popAge = (from - popAt) / balloon.speed;
      const sway = (a) =>
        balloon.x + Math.sin(a * balloon.pace + balloon.phase) * 3;
      if (age > popAge) {
        const x = sway(popAge);
        drawSpray(grid, balloon.spray, x, popAt, age - popAge, { tail: 3 });
        return;
      }
      const gone = leaving(t);
      const x = Math.round(sway(age));
      const y = Math.round(from - age * balloon.speed);
      const keep = (px, py) => hash(px - x, py - y, seed) >= gone;
      const bottom = Math.ceil(size * 1.2);
      for (let dy = -bottom; dy <= bottom; dy++) {
        for (let dx = -Math.ceil(size); dx <= size; dx++) {
          const taper = dy > 0 ? 1 - dy * 0.025 : 1;
          const d = Math.hypot(dx / taper, dy / 1.18);
          if (d > size || !keep(x + dx, y + dy)) continue;
          const shine = Math.hypot(dx + size * 0.4, dy + size * 0.5) < 1.3;
          const filled = d > size - 1.3 || (dx + dy) % 2 === 0;
          if (shine) grid.set(x + dx, y + dy, C.ink);
          else if (filled) grid.set(x + dx, y + dy, color);
        }
      }
      for (let j = 1; j < 11; j++) {
        const px = x + Math.round(Math.sin(j * 0.6 - t * 5) * 0.9);
        if (keep(px, y + bottom + j)) grid.set(px, y + bottom + j, C.mist);
      }
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      balloons.forEach((balloon) => drawBalloon(grid, balloon, t));
    };
  }

  function setupSkyline(ctx) {
    const { W, H, random } = ctx;
    const buildings = [];
    for (let x = 0; x < W;) {
      const columns = Math.floor(random.range(2, 5));
      const width = columns * 3 + 2;
      const floors = Math.floor((random.range(0.13, 0.38) * H) / 3);
      buildings.push({
        x,
        width,
        height: floors * 3 + 2,
        mast: random.next() < 0.35,
        color: random.pick([C.deep, C.purple, C.blue]),
        seed: Math.floor(random.next() * 1e6),
      });
      x += width + 1;
    }
    const shells = createShells(
      ctx,
      24,
      0.9,
      6.3,
      ['ring', 'star', 'burst'],
      [5, 14],
    );
    for (const shell of shells) {
      shell.y = Math.round(random.range(0.08, 0.44) * H);
    }
    const sparkles = createSparkles(ctx, 90, { to: 6.6 });
    const drawBuilding = (grid, b, t) => {
      const rise = easeOut((t - b.x / W / 2) / 0.9);
      const height = Math.round(b.height * rise);
      const gone = leaving(t);
      const top = H - height;
      for (let row = 0; row < height; row++) {
        for (let column = 0; column < b.width; column++) {
          const noise = hash(column, row, b.seed);
          if (noise < gone) continue;
          const wall = !row || !column || column === b.width - 1;
          const px = b.x + column;
          // Blank the cell first so fireworks stay behind the buildings.
          grid.set(px, top + row, wall ? b.color : -1);
          if (wall || column % 3 === 1 || row % 3 === 1) continue;
          const id = hash(Math.floor(column / 3), Math.floor(row / 3), b.seed);
          const on =
            id * 3 < t - 0.5 && hash(id * 999, Math.floor(t + id), 3) > 0.25;
          if (on) grid.set(px, top + row, id > 0.45 ? C.amber : C.ink);
        }
      }
      if (!b.mast || rise < 1 || gone > 0.5) return;
      const middle = b.x + Math.floor(b.width / 2);
      for (let j = 1; j < 5; j++) grid.set(middle, top - j, b.color);
      if (Math.floor(t * 2) % 2) grid.set(middle, top - 5, C.red);
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      buildings.forEach((building) => drawBuilding(grid, building, t));
    };
  }

  function setupTree(ctx) {
    const { W, H } = ctx;
    const wide = isWide(ctx);
    const size = Math.min(H * 0.72, W * 0.62);
    const trees = wide
      ? [
          { x: 0.83, height: size, start: 0.1 },
          { x: 0.16, height: size * 0.82, start: 0.4 },
        ]
      : [{ x: 0.5, height: size * 0.95, start: 0.1 }];
    const colors = [C.red, C.amber, C.blue, C.pink, C.ink];
    const snow = createSparkles(ctx, 260, { to: 6.7, colors: [C.ink, C.mist] });
    for (const flake of snow) flake.fall = 7;
    const drawTree = (grid, tree, index, t) => {
      const height = Math.round(tree.height);
      const ground = H - 2;
      const top = ground - 4 - height;
      const cx = Math.round(tree.x * W);
      const grown = easeInOut((t - tree.start) / 1.1) * (height + 5);
      const gone = leaving(t);
      const keep = (dx, v) =>
        height + 4 - v < grown && hash(dx, v, index) >= gone;
      for (let v = 0; v < height; v++) {
        const k = (v / height) * 3;
        const tier = Math.floor(k);
        const half = height * 0.42 * (tier * 0.28 + 0.06 + (k - tier) * 0.38);
        for (let dx = -Math.floor(half); dx <= half; dx++) {
          if (!keep(dx, v)) continue;
          const edge =
            Math.abs(dx) > half - 1.4 ||
            (k - tier) * height > 3 * (height / 3 - 1);
          const garland = (v + Math.round(dx * 0.35)) % 8 === 0;
          const bulb = hash(Math.floor(dx / 2), Math.floor(v / 2), 21 + index);
          if (bulb > 0.9 && !edge) {
            const blink = Math.floor(t * 2.5 + bulb * 70) % colors.length;
            grid.set(cx + dx, top + v, colors[blink]);
          } else if (garland) grid.set(cx + dx, top + v, C.amber);
          else if (edge || (dx + v) % 2) grid.set(cx + dx, top + v, C.green);
        }
      }
      for (let v = height; v < height + 4; v++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (keep(dx, v)) grid.set(cx + dx, top + v, C.red);
        }
      }
      if (grown < height + 4 || gone > 0.6) return;
      const ray = Math.floor(t * 3) % 2 ? 3 : 2;
      for (let j = -ray; j <= ray; j++) {
        grid.set(cx + j, top - 2, C.amber);
        grid.set(cx, top - 2 + j, C.amber);
        if (Math.abs(j) < 2) grid.set(cx + j, top - 2 + j, C.amber);
        if (Math.abs(j) < 2) grid.set(cx + j, top - 2 - j, C.amber);
      }
    };
    return (grid, t) => {
      drawSparkles(grid, snow, t);
      trees.forEach((tree, index) => drawTree(grid, tree, index, t));
    };
  }

  function setupGift(ctx) {
    const { W, H } = ctx;
    const open = 1.5;
    const cx = Math.round(W / 2);
    const boxTop = H - 16;
    const jets = [0, 1].map((i) => ({
      x: cx,
      y: boxTop,
      angle: -TAU / 4,
      spread: i ? 0.8 : 1.7,
      speed: (i ? 74 : 60) * Math.sqrt(H / 56),
      gravity: 52,
      rate: i ? 60 : 95,
      life: 2,
      from: open,
      to: 5.7,
      colors: [C.red, C.pink, C.blue, C.green, C.amber, C.purple, C.ink],
      seed: i + 30,
    }));
    const kinds = ['star', 'heart', 'star', 'ring'];
    const shells = createShells(ctx, 15, open + 0.5, 6.2, kinds, [6, 13]);
    for (const shell of shells) shell.y = Math.round(shell.y * 0.75);
    const sparkles = createSparkles(ctx, 120, { from: 0.2, to: 6.7 });
    const plot = (grid, x, y, color, t) => {
      const noise = hash(x - cx, y - boxTop, 6);
      if (noise < easeOut(t / 0.5) && noise >= leaving(t))
        grid.set(x, y, color);
    };
    const drawBox = (grid, shake, t) => {
      for (let row = 0; row < 14; row++) {
        for (let dx = -13; dx <= 13; dx++) {
          const ribbon = Math.abs(dx) < 2;
          const edge = Math.abs(dx) > 11 || row > 12 || row < 1;
          if (!ribbon && !edge && (dx + row) % 2)
            grid.set(cx + dx + shake, boxTop + row, -1);
          else
            plot(
              grid,
              cx + dx + shake,
              boxTop + row,
              ribbon ? C.amber : C.red,
              t,
            );
        }
      }
    };
    const drawLid = (grid, shake, t) => {
      const age = Math.max(0, t - open);
      if (age > 1.6) return;
      const x = Math.round(cx + shake + age * 34);
      const y = Math.round(boxTop - 3 - 62 * age + 44 * age * age);
      eachLocal(x, y, 17, age * 3.2, (u, v, px, py) => {
        const side = Math.abs(u);
        const slab = side <= 15 && Math.abs(v) <= 1.6;
        const loop = Math.hypot((side - 4) / 1.35, v + 5);
        const color = slab && side > 1.9 ? C.red : C.amber;
        if (slab || (loop > 1.7 && loop < 3.1)) grid.set(px, py, color);
      });
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      jets.forEach((jet) => drawJet(grid, jet, t));
      const nervous = t > 0.7 && t < open;
      const shake = nervous ? Math.round(Math.sin(t * 45) * 1.4) : 0;
      drawBox(grid, shake, t);
      if (t > 0.35) drawLid(grid, shake, t);
    };
  }

  function setupGarland(ctx) {
    const { W, H, random } = ctx;
    const colors = [C.red, C.amber, C.green, C.blue, C.pink];
    const gap = 17;
    const rows = [];
    for (let y = 2; y < H - 12; y += gap) {
      // Leave the middle free for the text.
      if (y + 12 > H * 0.34 && y < H * 0.54) continue;
      rows.push({ y, phase: random.next() * TAU, shift: random.next() * 30 });
    }
    const spans = Math.max(1, Math.round(W / 46));
    const sparkles = createSparkles(ctx, 120, { to: 6.8 });
    const drawBulb = (grid, x, y, color, on) => {
      grid.set(x, y + 1, C.mist);
      if (!on) {
        grid.set(x, y + 3, color);
        return;
      }
      for (let dy = 0; dy < 5; dy++) {
        const half = dy === 0 || dy === 4 ? 0 : 1;
        for (let dx = -half; dx <= half; dx++) {
          grid.set(x + dx, y + 2 + dy, color);
        }
      }
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      const end = easeInOut(t / 1.1) * (W + 2);
      const gone = leaving(t);
      // Three light programs: chase, alternate, everything at once.
      const program = Math.floor(t / 2.2) % 3;
      const beat = Math.floor(t * 5);
      const isOn = (i) => {
        if (program === 0) return (i + beat) % 3 !== 0;
        return program === 1
          ? (i + Math.floor(beat / 2)) % 2 === 0
          : beat % 4 !== 3;
      };
      rows.forEach((row, r) => {
        const height = (x) => {
          const u = ((x + row.shift) / W) * spans;
          const k = (u - Math.floor(u)) * 2 - 1;
          const swing = Math.sin(t * 1.7 + row.phase + Math.floor(u)) * 0.8;
          return row.y + (1 - k * k) * (6 + swing);
        };
        for (let x = 0; x < end; x++) {
          if (hash(x, r, 2) >= gone) grid.set(x, height(x), C.deep);
        }
        for (let i = 0; i * 7 + 3 < end; i++) {
          if (hash(i, r, 5) < gone) continue;
          const x = i * 7 + 3;
          const y = Math.round(height(x));
          drawBulb(grid, x, y, colors[(i + r) % colors.length], isOn(i));
        }
      });
    };
  }

  function setupHourglass(ctx) {
    const { W, H, random } = ctx;
    const end = 3.2;
    const R = Math.round(Math.min(H * 0.42, W * 0.42));
    const cx = Math.round(W / 2);
    const cy = Math.round(H / 2);
    const faint = createSparkles(ctx, 50, { from: 0, to: end - 0.5 });
    const sparkles = createSparkles(ctx, 170, { from: end, to: 6.8 });
    const shells = createShells(
      ctx,
      17,
      end + 0.2,
      6.4,
      ['star', 'ring', 'burst'],
      [6, 15],
    );
    const sand = createSpray(random, 70, 95, [C.amber, C.amber, C.ink, C.red]);
    const partAt = (dx, dy, q) => {
      const side = Math.abs(dx);
      const k = Math.abs(dy) / R;
      if (k > 1) return -1;
      if (k > 0.93) return side < R * 0.68 ? C.red : -1;
      const half = 1.6 + R * 0.56 * easeInOut(k * 1.15);
      if (side > half) return -1;
      if (side > half - 1.3) return C.ink;
      // Square roots keep the amount of sand roughly constant.
      const upper = dy < 0 && dy > -R * 0.78 * Math.sqrt(1 - q);
      const surface = R * (0.93 - 0.66 * Math.sqrt(q)) + side * 0.45;
      const lower = dy > 0 && dy > surface;
      const stream = side < 1 && dy >= 0 && q > 0 && q < 1;
      return upper || lower || stream ? C.amber : -1;
    };
    return (grid, t) => {
      drawSparkles(grid, faint, t);
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      drawSpray(grid, sand, cx, cy, t - end, { gravity: 18 });
      if (t >= end) return;
      const q = clamp((t - 0.5) / (end - 0.7));
      const shown = easeOut(t / 0.5);
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          const color = partAt(dx, dy, q);
          if (color < 0 || hash(dx, dy, 8) > shown) continue;
          // Loose grains shimmer while the sand runs.
          const grain = hash(dx, dy + Math.floor(t * 14), 9) < 0.14;
          if (color !== C.amber || !grain) grid.set(cx + dx, cy + dy, color);
        }
      }
    };
  }

  function setupStreamers(ctx) {
    const { W, H, random } = ctx;
    const total = ctx.count(17);
    const ribbons = Array.from({ length: total }, (_, i) => ({
      start: lerp(0.1, 5, (i + random.next() * 0.4) / total),
      side: i % 2 ? -1 : 1,
      y: random.range(0.1, 0.8) * H,
      speed: random.range(75, 110),
      reach: random.range(0.45, 0.95) * W,
      length: random.range(34, 58),
      wave: random.range(2.5, 5.5),
      bend: random.range(0.22, 0.36),
      phase: random.next() * TAU,
      color: BRIGHT[i % BRIGHT.length],
      seed: Math.floor(random.next() * 1e6),
    }));
    const sparkles = createSparkles(ctx, 170, { to: 6.8 });
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      for (const ribbon of ribbons) {
        const age = t - ribbon.start;
        const gone = clamp((age - 1.3) / 0.9);
        if (age < 0 || gone >= 1) continue;
        const flight = ribbon.reach + ribbon.length * 0.5;
        const head =
          flight * (1 - Math.exp(((-ribbon.speed * age) / flight) * 1.6));
        const origin = ribbon.side > 0 ? 0 : W - 1;
        for (let j = 0; j < ribbon.length; j += 0.5) {
          const along = head - j;
          if (along < 0) break;
          const turn = along * ribbon.bend + ribbon.phase - age * 2;
          const grow = Math.min(1, j / 10);
          const x = origin + ribbon.side * along;
          const y =
            ribbon.y + Math.sin(turn) * ribbon.wave * grow + 5 * age * age;
          if (hash(Math.round(along), 1, ribbon.seed) < gone) continue;
          grid.set(x, y, ribbon.color);
          // The ribbon twists: one face is two dots wide, the other just one.
          if (Math.cos(turn) > -0.2) grid.set(x, y + 1, ribbon.color);
        }
      }
    };
  }

  function setupWarp(ctx) {
    const { W, H, random } = ctx;
    const cx = W / 2;
    const cy = H * 0.45;
    const far = Math.hypot(W, H) * 0.56;
    const stars = Array.from({ length: ctx.count(190) }, () => ({
      angle: random.next() * TAU,
      phase: random.next(),
      pace: random.range(0.35, 0.6),
      color: random.pick([
        C.ink,
        C.ink,
        C.mist,
        C.blue,
        C.purple,
        C.pink,
        C.deep,
      ]),
      order: random.next(),
    }));
    return (grid, t) => {
      const boost = easeInOut((t - 0.8) / 2);
      const amount = Math.min(clamp(t / 0.5), clamp((7.9 - t) / 1.1));
      // Distance travelled: slow drift first, then the jump to full speed.
      const travelled = t * 0.35 + Math.max(0, t - 1.4) * 0.75 * boost;
      for (const star of stars) {
        if (star.order >= amount) continue;
        const depth = (star.phase + travelled * star.pace) % 1;
        const tail = Math.max(0, depth - lerp(0.004, 0.1, boost));
        const r1 = 5 + far * depth ** 2.3;
        const r0 = 5 + far * tail ** 2.3;
        const ux = Math.cos(star.angle);
        const uy = Math.sin(star.angle);
        grid.line(
          cx + ux * r0,
          cy + uy * r0,
          cx + ux * r1,
          cy + uy * r1,
          star.color,
        );
      }
    };
  }

  function setupFerris(ctx) {
    const { W, H, random } = ctx;
    const wide = isWide(ctx);
    const R = Math.round(Math.min(H * 0.35, W * 0.36));
    const cx = Math.round(W * (wide ? 0.8 : 0.5));
    const cy = H - R - 9;
    const colors = [C.red, C.amber, C.green, C.blue, C.pink, C.purple];
    const shells = createShells(
      ctx,
      14,
      0.8,
      6.3,
      ['ring', 'star', 'burst'],
      [5, 13],
    );
    for (const shell of shells) {
      if (wide) shell.x = Math.round(random.range(0.05, 0.56) * W);
      else shell.y = Math.round(random.range(0.06, 0.36) * H);
    }
    const sparkles = createSparkles(ctx, 120, { to: 6.7 });
    const CABINS = 8;
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      const gone = leaving(t);
      const shown = easeInOut(t / 0.9);
      const keep = (x, y) => {
        const noise = hash(x, y, 12);
        return noise < shown && noise >= gone;
      };
      const put = (x, y, color) => {
        if (keep(Math.round(x), Math.round(y))) grid.set(x, y, color);
      };
      const turn = t * 0.55;
      for (const side of [-1, 1]) {
        grid.line(cx, cy, cx + side * R * 0.6, H - 2, C.mist, keep);
      }
      for (let dx = -R; dx <= R; dx++) put(cx + dx, H - 1, C.mist);
      for (let i = 0; i < CABINS; i++) {
        const a = turn + (i * TAU) / CABINS;
        const ex = cx + Math.cos(a) * R;
        const ey = cy + Math.sin(a) * R;
        grid.line(cx, cy, ex, ey, C.deep, keep);
      }
      // Lights run around the rim against the rotation.
      const lamps = Math.round(R * TAU);
      for (let i = 0; i < lamps; i++) {
        const a = turn + (i * TAU) / lamps;
        const group = Math.floor(i / 5 + t * 3) % 4;
        const color = [C.ink, C.pink, C.purple, C.blue][group];
        put(cx + Math.cos(a) * R, cy + Math.sin(a) * R, color);
      }
      for (let i = 0; i < CABINS; i++) {
        const a = turn + (i * TAU) / CABINS;
        const x = Math.round(cx + Math.cos(a) * R);
        const y = Math.round(cy + Math.sin(a) * R);
        for (let dy = 0; dy < 5; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const pane = dy === 2 && Math.abs(dx) < 2;
            const color = pane ? C.ink : colors[i % colors.length];
            if (dy > 0 || Math.abs(dx) < 2) put(x + dx, y + dy, color);
          }
        }
      }
    };
  }

  Object.assign(KIT, {
    isWide,
    leaving,
    eachLocal,
    drawJet,
    createRisers,
    plotter,
  });

  LED.SCENES.push(
    { id: 'cork', setup: setupCork, poster: 2.4 },
    { id: 'fountains', setup: setupFountains, poster: 4.8, fade: false },
    { id: 'lanterns', setup: setupLanterns, poster: 4 },
    { id: 'balloons', setup: setupBalloons, poster: 3.6 },
    { id: 'skyline', setup: setupSkyline, poster: 4, fade: false },
    { id: 'tree', setup: setupTree, poster: 3, fade: false },
    { id: 'gift', setup: setupGift, markAt: 2, poster: 3.8, fade: false },
    { id: 'garland', setup: setupGarland, poster: 3, fade: false },
    { id: 'hourglass', setup: setupHourglass, markAt: 3.6, poster: 1.8 },
    { id: 'streamers', setup: setupStreamers, poster: 3 },
    { id: 'warp', setup: setupWarp, poster: 3.5 },
    { id: 'ferris', setup: setupFerris, poster: 3, fade: false },
  );
})(globalThis);
