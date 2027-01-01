// Objects, games and patterns.
(function (root) {
  const { LED } = root;
  const { C, DURATION, clamp, lerp, easeOut, easeInOut, hash, KIT } = LED;
  const { TAU, BRIGHT, createShells, drawShells } = KIT;
  const { createSparkles, drawSparkles, createSpray, drawSpray } = KIT;
  const { isWide, eachLocal, drawJet, plotter } = KIT;

  const BASE = 134 * 56;

  function setupCake(ctx) {
    const { W, H, random } = ctx;
    const cx = Math.round(W / 2);
    const tiers = [
      { half: 21, top: H - 10, color: C.pink },
      { half: 13, top: H - 18, color: C.purple },
    ];
    const candles = [-9, -4.5, 0, 4.5, 9].map((dx, i) => ({
      x: Math.round(cx + dx),
      lit: 1 + i * 0.22,
      out: 5.6 + i * 0.06,
      color: BRIGHT[i + 1],
    }));
    const shells = createShells(
      ctx,
      16,
      2.2,
      6.2,
      ['ring', 'star', 'heart'],
      [5, 12],
    );
    for (const shell of shells)
      shell.y = Math.round(random.range(0.1, 0.5) * H);
    const sparkles = createSparkles(ctx, 150, { to: 6.7 });
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      const put = plotter(grid, t, 3, 0.7);
      for (const tier of tiers) {
        for (let row = 0; row < 8; row++) {
          for (let dx = -tier.half; dx <= tier.half; dx++) {
            const drip = 1.5 + Math.abs(Math.sin(dx * 0.55)) * 2.6;
            const x = cx + dx;
            const edge = Math.abs(dx) === tier.half || row === 7;
            grid.set(x, tier.top + row, -1);
            if (row < drip) put(x, tier.top + row, C.ink);
            else if (edge || (dx + row) % 2) put(x, tier.top + row, tier.color);
          }
        }
      }
      for (let dx = -26; dx <= 26; dx++) put(cx + dx, H - 2, C.mist);
      for (const candle of candles) {
        const top = tiers[1].top;
        for (let j = 1; j < 6; j++)
          put(candle.x, top - j, j % 2 ? candle.color : C.ink);
        if (t > candle.lit && t < candle.out) {
          const lean = Math.round(Math.sin(t * 9 + candle.x) * 0.8);
          put(candle.x, top - 7, C.ink);
          put(candle.x - 1, top - 7, C.amber);
          put(candle.x + 1, top - 7, C.amber);
          put(candle.x, top - 8, C.amber);
          put(candle.x + lean, top - 9, C.red);
        }
        const smoke = t - candle.out;
        if (smoke > 0 && smoke < 1.2) {
          for (let j = 0; j < 5; j++) {
            const y = top - 7 - smoke * 12 - j * 1.5;
            put(candle.x + Math.sin(y * 0.6) * 1.5, y, C.mist);
          }
        }
      }
    };
  }

  function setupBells(ctx) {
    const { W, H } = ctx;
    const places = isWide(ctx) ? [0.17, 0.83] : [0.5];
    const size = Math.min(1.3, H / 60);
    const bells = places.map((x, i) => ({
      x: Math.round(x * W),
      side: i ? -1 : 1,
    }));
    const PACE = 4.2;
    const rings = [];
    for (let k = 0; k < 8; k++) {
      // The clapper strikes at both ends of every swing.
      const start = 0.35 + ((k + 0.5) * Math.PI) / PACE;
      for (const bell of bells) {
        rings.push({
          kind: 'ring',
          start,
          life: 1.1,
          radius: 24,
          x: bell.x,
          y: Math.round(5 + 24 * size),
          color: k % 2 ? C.pink : C.blue,
          seed: k,
        });
      }
    }
    const sparkles = createSparkles(ctx, 170, { to: 6.7 });
    const profile = (v) => {
      if (v < 5) return 6 * Math.sqrt(clamp(v / 5));
      return 6 + 6.5 * clamp((v - 5) / 15) ** 2.4;
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, rings, t);
      const put = plotter(grid, t, 5, 0.5);
      const swing = Math.sin((t - 0.35) * PACE) * 0.42 * clamp(t / 1.2);
      for (const bell of bells) {
        const angle = swing * bell.side;
        eachLocal(bell.x, 4, Math.ceil(28 * size), angle, (a, b, x, y) => {
          const u = a / size;
          const v = b / size - 3;
          const half = profile(v);
          const clapper = Math.hypot(u + swing * bell.side * 9, v - 22.5) < 2.4;
          if (v < -3 || v > 25) return;
          if (v < 0 && Math.abs(u) < 1.2) put(x, y, C.red);
          else if (v >= 0 && v <= 20 && Math.abs(u) <= half) {
            grid.set(x, y, -1);
            const rim = v > 17.5 || (v > 13 && v < 14.3);
            const shine = u < -half * 0.3 && u > -half * 0.62 && v < 13;
            put(x, y, rim ? C.red : shine ? C.ink : C.amber);
          } else if (clapper) put(x, y, C.ink);
        });
      }
    };
  }

  const ALIENS = [
    [
      '..#...#..',
      '...###...',
      '.#######.',
      '##.###.##',
      '#########',
      '.#.#.#.#.',
      '#..#.#..#',
    ],
    [
      '...###...',
      '.#######.',
      '#..###..#',
      '#########',
      '..#.#.#..',
      '.#..#..#.',
      '#.......#',
    ],
    [
      '#...#...#',
      '.#.###.#.',
      '.#######.',
      '##..#..##',
      '.#######.',
      '..##.##..',
      '.#.....#.',
    ],
  ];

  function setupInvaders(ctx) {
    const { W, H, random } = ctx;
    const columns = Math.max(2, Math.floor((W - 12) / 16));
    const rows = Math.max(2, Math.floor((H * 0.36) / 10));
    const left = Math.round((W - columns * 16 + 7) / 2);
    const aliens = Array.from({ length: columns * rows }, (_, i) => ({
      x: left + (i % columns) * 16,
      y: 2 + Math.floor(i / columns) * 10,
      art: ALIENS[Math.floor(i / columns) % 3],
      color: [C.green, C.pink, C.blue, C.amber][Math.floor(i / columns) % 4],
      order: random.next(),
    }));
    const queue = [...aliens].sort((a, b) => a.order - b.order);
    const pace = 5 / queue.length;
    queue.forEach((alien, i) => {
      alien.hit = 1.3 + i * pace;
      alien.spray = createSpray(random, 14, 34, [alien.color, C.ink]);
    });
    const march = (t) => Math.round(Math.sin(Math.floor(t * 4) * 0.45) * 5);
    const aim = (alien) => alien.x + 4 + march(alien.hit);
    const sparkles = createSparkles(ctx, 110, { to: 6.7 });
    const ship = ['....#....', '...###...', '.#######.', '#########'];
    const art = (put, rowsOfArt, x, y, color) => {
      rowsOfArt.forEach((row, dy) => {
        for (let dx = 0; dx < row.length; dx++) {
          if (row[dx] === '#') put(x + dx, y + dy, color);
        }
      });
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      const put = plotter(grid, t, 4, 0.5);
      for (const alien of aliens) {
        const x = alien.x + march(t);
        if (t < alien.hit) {
          const hop = Math.floor(t * 4) % 2;
          art(put, alien.art, x, alien.y + hop, alien.color);
        } else {
          drawSpray(grid, alien.spray, aim(alien), alien.y + 3, t - alien.hit, {
            tail: 3,
          });
        }
      }
      const next = queue.findIndex((alien) => alien.hit > t);
      const target = queue[next < 0 ? queue.length - 1 : next];
      const previous =
        queue[Math.max(0, next < 0 ? queue.length - 1 : next - 1)];
      const k = easeInOut((t - previous.hit) / (pace * 0.55));
      const shipX = Math.round(
        lerp(aim(previous), aim(target), t < queue[0].hit ? 1 : k),
      );
      art(put, ship, shipX - 4, H - 6, C.red);
      const flight = (target.hit - t) / (pace * 0.42);
      if (next >= 0 && flight < 1) {
        const y = lerp(target.y + 6, H - 8, flight);
        for (let j = 0; j < 5; j++) put(aim(target), y + j, C.ink);
      }
    };
  }

  function setupSnake(ctx) {
    const { W, H, random } = ctx;
    const STEP = 3;
    const RATE = 24;
    const columns = Math.floor(W / STEP);
    const rows = Math.floor(H / STEP);
    const randomCell = () => ({
      x: Math.floor(random.range(1, columns - 1)),
      y: Math.floor(random.range(1, rows - 1)),
    });
    const same = (a, b) => a.x === b.x && a.y === b.y;
    const path = [{ x: 1, y: Math.floor(rows * 0.7) }];
    const states = [];
    const eaten = [];
    let length = 8;
    let food = randomCell();
    for (let i = 0; i < DURATION * RATE + 2; i++) {
      const head = path[path.length - 1];
      if (same(head, food)) {
        eaten.push({
          ...food,
          at: i / RATE,
          spray: createSpray(random, 16, 36, [C.red, C.amber, C.ink]),
        });
        length += 5;
        food = randomCell();
      }
      states.push({ length, food });
      const body = path.slice(-length);
      const options = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ]
        .map(([dx, dy]) => ({ x: head.x + dx, y: head.y + dy }))
        .filter((c) => c.x >= 0 && c.y >= 0 && c.x < columns && c.y < rows)
        .map((c) => ({
          ...c,
          cost:
            Math.abs(c.x - food.x) +
            Math.abs(c.y - food.y) +
            (body.some((part) => same(part, c)) ? 1000 : 0),
        }))
        .sort((a, b) => a.cost - b.cost);
      path.push({ x: options[0].x, y: options[0].y });
    }
    const sparkles = createSparkles(ctx, 60, { to: 6.7 });
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      const put = plotter(grid, t, 4, 0.3);
      const block = (cell, color) => {
        for (const [dx, dy] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ]) {
          put(cell.x * STEP + dx, cell.y * STEP + dy, color);
        }
      };
      const index = Math.min(states.length - 1, Math.floor(t * RATE));
      const state = states[index];
      if (Math.floor(t * 6) % 3) block(state.food, C.red);
      for (let i = Math.max(0, index - state.length); i <= index; i++) {
        const cell = path[i];
        const color =
          i === index ? C.ink : Math.floor(i / 3) % 2 ? C.green : C.blue;
        block(cell, color);
        // Fill the seam so the body reads as one line.
        const after = path[i + 1];
        if (i === index) continue;
        const sx =
          cell.x * STEP + (after.x < cell.x ? -1 : after.x > cell.x ? 2 : 0);
        const sy =
          cell.y * STEP + (after.y < cell.y ? -1 : after.y > cell.y ? 2 : 0);
        put(sx, sy, color);
        if (after.x === cell.x) put(sx + 1, sy, color);
        else put(sx, sy + 1, color);
      }
      for (const meal of eaten) {
        drawSpray(grid, meal.spray, meal.x * STEP, meal.y * STEP, t - meal.at, {
          tail: 3,
        });
      }
    };
  }

  // Conway's Game of Life, mirrored four ways. All generations are computed up
  // front, so draw() can still jump to any moment.
  function setupLife(ctx) {
    const { W, H, random } = ctx;
    const RATE = 9;
    const size = W * H;
    let ages = new Uint8Array(size);
    for (let y = 0; y < H / 2; y++) {
      for (let x = 0; x < W / 2; x++) {
        if (random.next() > 0.27) continue;
        for (const px of [x, W - 1 - x]) {
          for (const py of [y, H - 1 - y]) ages[py * W + px] = 1;
        }
      }
    }
    const generations = [ages];
    for (let g = 1; g < DURATION * RATE; g++) {
      const next = new Uint8Array(size);
      for (let y = 0; y < H; y++) {
        const up = ((y + H - 1) % H) * W;
        const mid = y * W;
        const down = ((y + 1) % H) * W;
        for (let x = 0; x < W; x++) {
          const l = (x + W - 1) % W;
          const r = (x + 1) % W;
          let n = 0;
          for (const row of [up, mid, down]) {
            n +=
              (ages[row + l] > 0) + (ages[row + x] > 0) + (ages[row + r] > 0);
          }
          const age = ages[mid + x];
          if (age) n -= 1;
          if (n === 3 || (age && n === 2))
            next[mid + x] = Math.min(99, age + 1);
        }
      }
      generations.push(next);
      ages = next;
    }
    return (grid, t) => {
      const put = plotter(grid, t, 4, 0.8);
      const now =
        generations[Math.min(generations.length - 1, Math.floor(t * RATE))];
      for (let i = 0; i < size; i++) {
        const age = now[i];
        if (!age) continue;
        const color =
          age < 2 ? C.ink : age < 4 ? C.green : age < 9 ? C.blue : C.purple;
        put(i % W, Math.floor(i / W), color);
      }
    };
  }

  function setupCode(ctx) {
    const { W, H, random } = ctx;
    const GLYPH_W = 4;
    const GLYPH_H = 5;
    const streams = Array.from(
      { length: Math.floor(W / GLYPH_W) * 2 },
      (_, i) => ({
        column: i % Math.floor(W / GLYPH_W),
        delay: random.range(0, 1.6) + (i % 2) * 2.5,
        speed: random.range(5, 11) * (H / 56),
        length: Math.floor(random.range(4, 9)),
        period: random.range(2.6, 4),
        color: random.next() < 0.82 ? C.green : C.blue,
        on: random.next() < 0.75 * (ctx.count(100) / 100) * (BASE / (W * H)),
        seed: Math.floor(random.next() * 1e6),
      }),
    );
    return (grid, t) => {
      const put = plotter(grid, t, 4, 0.1);
      for (const s of streams) {
        const age = t - s.delay;
        if (!s.on || age < 0) continue;
        const loop = Math.floor(age / s.period);
        const head = Math.floor((age % s.period) * s.speed);
        for (let j = 0; j < s.length; j++) {
          const row = head - j;
          if (row < 0) break;
          const tick = Math.floor(t * 7 + hash(row, j, s.seed) * 5) * (j < 2);
          const fade = (j / s.length) * 0.75;
          for (let bit = 0; bit < 12; bit++) {
            const noise = hash(bit + tick * 13, row + loop * 99, s.seed);
            if (noise < 0.42 || hash(bit, row, s.seed + 1) < fade) continue;
            const x = s.column * GLYPH_W + (bit % 3);
            put(x, row * GLYPH_H + Math.floor(bit / 3), j ? s.color : C.ink);
          }
        }
      }
    };
  }

  function setupHeartbeat(ctx) {
    const { W, H } = ctx;
    const wide = isWide(ctx);
    const hearts = wide
      ? [
          [0.14, 0.36],
          [0.86, 0.36],
        ]
      : [[0.5, 0.2]];
    const BEAT = 0.8;
    const base = Math.round(H * 0.82);
    const tall = Math.min(15, H * 0.26);
    const sparkles = createSparkles(ctx, 120, { to: 6.7 });
    // One heartbeat on the monitor: small bump, sharp spike, soft wave.
    const pulse = (k) => {
      const bump = (at, width) => Math.exp(-(((k - at) / width) ** 2));
      return (
        bump(0.2, 0.05) * 0.16 -
        bump(0.34, 0.018) * 0.25 +
        bump(0.4, 0.022) -
        bump(0.46, 0.02) * 0.35 +
        bump(0.68, 0.07) * 0.26
      );
    };
    const SPEED = W / 2.6;
    const inHeart = (x, y) => {
      const a = x * 1.2;
      const b = -y * 1.2 + 0.12;
      return (a * a + b * b - 1) ** 3 - a * a * b ** 3 <= 0;
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      const put = plotter(grid, t, 4, 0.1);
      const head = (t * SPEED) % (W * 1.12);
      const lap = Math.floor((t * SPEED) / (W * 1.12));
      let previous = base;
      for (let x = 0; x < W; x++) {
        const ahead = x > head;
        if (ahead && (lap === 0 || x < head + W * 0.12)) continue;
        const drawn = (lap - (ahead ? 1 : 0)) * W * 1.12 + x;
        const y = Math.round(
          base - pulse(((drawn / SPEED) % BEAT) / BEAT) * tall,
        );
        const color = head - x < 4 && !ahead ? C.ink : C.green;
        for (let v = Math.min(y, previous); v <= Math.max(y, previous); v++)
          put(x, v, color);
        previous = y;
      }
      const k = ((t % BEAT) / BEAT - 0.4 + 1) % 1;
      const size = 10 * (1 + 0.28 * Math.exp(-k * 7)) * easeOut(t / 0.5);
      for (const [hx, hy] of hearts) {
        for (let dy = -15; dy <= 15; dy++) {
          for (let dx = -15; dx <= 15; dx++) {
            if (!inHeart(dx / size, dy / size)) continue;
            const core = inHeart(dx / (size - 3), dy / (size - 3));
            const glow = Math.hypot(dx + size * 0.35, dy + size * 0.3) < 1.6;
            put(
              Math.round(hx * W) + dx,
              Math.round(hy * H) + dy,
              glow ? C.ink : core ? C.red : C.pink,
            );
          }
        }
      }
    };
  }

  function setupJackpot(ctx) {
    const { W, H, raster, random } = ctx;
    const symbols = Array.from(ctx.text.trim() || '7');
    const n = symbols.length;
    const slot = Math.min((W * 0.92) / n, H * 0.46);
    const size = Math.min(H * 0.56, slot * 1.35);
    const pitch = Math.round(size * 1.12);
    const half = Math.round(size * 0.52);
    const digits = Array.from('0123456789', (d) =>
      raster(d, size, slot * 0.86),
    );
    const reels = symbols.map((symbol, i) => ({
      x: Math.round(W / 2 + (i - (n - 1) / 2) * slot),
      target: raster(symbol, size, slot * 0.86),
      stop: 1.5 + (1.7 * i) / Math.max(1, n - 1),
      turns: 14 + i * 3,
      color: BRIGHT[(i + 1) % BRIGHT.length],
      seed: Math.floor(random.next() * 1e6),
    }));
    const win = 3.3;
    const shells = createShells(
      ctx,
      15,
      win,
      6.3,
      ['ring', 'star', 'burst'],
      [5, 13],
    );
    const sparkles = createSparkles(ctx, 170, { from: win, to: 6.7 });
    const coins = {
      x: W / 2,
      y: H,
      angle: -TAU / 4,
      spread: 1.9,
      speed: 76 * Math.sqrt(H / 56),
      gravity: 60,
      rate: 90,
      life: 2.1,
      from: win,
      to: 5.4,
      colors: [C.amber, C.amber, C.ink],
      seed: 3,
    };
    const cy = Math.round(H / 2);
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      drawJet(grid, coins, t);
      const put = plotter(grid, t, 4, 0.3);
      for (const reel of reels) {
        const position = reel.turns * easeOut(t / reel.stop);
        const first = Math.floor(position);
        for (const k of [first, first + 1]) {
          if (k > reel.turns) continue;
          const last = k === reel.turns;
          const points = last
            ? reel.target
            : digits[Math.floor(hash(k, 1, reel.seed) * 10)];
          const shift = Math.round((position - k) * pitch);
          const flash = t > reel.stop && t < reel.stop + 0.16;
          const color =
            flash || (t > win && Math.floor(t * 4) % 4 === 0)
              ? C.ink
              : reel.color;
          for (const point of points) {
            const y = point.y + shift;
            if (Math.abs(y) <= half) put(reel.x + point.x, cy + y, color);
          }
        }
      }
      // Marquee lights around the window.
      const right = Math.round(Math.min(W / 2 - 1, (slot * n) / 2 + 3));
      const edge = half + 3;
      const lamp = (x, y, i) => {
        const on = (i + Math.floor(t * 8)) % 4 < 2;
        if (i % 2 === 0) put(cx(x), cy + y, on ? C.amber : C.red);
      };
      const cx = (x) => Math.round(W / 2) + x;
      for (let x = -right; x <= right; x++) {
        lamp(x, -edge, x + right);
        lamp(x, edge, right - x);
      }
      for (let y = -edge; y <= edge; y++) {
        lamp(-right, y, edge - y);
        lamp(right, y, y + edge);
      }
    };
  }

  function setupDominoes(ctx) {
    const { W, H, random } = ctx;
    const TALL = 12;
    const shelves = [];
    for (let y = 16; y < H - 1; y += 19) {
      if (y - TALL < H * 0.55 && y > H * 0.37) continue;
      shelves.push(y);
    }
    if (H - 2 - shelves[shelves.length - 1] > 14) shelves.push(H - 2);
    const gap = 6;
    const perShelf = Math.floor((W - 12) / gap);
    const pace = 4.6 / (perShelf * shelves.length);
    const tiles = shelves.flatMap((y, shelf) =>
      Array.from({ length: perShelf }, (_, i) => {
        const order = shelf * perShelf + i;
        const side = shelf % 2 ? -1 : 1;
        return {
          x: side > 0 ? 3 + i * gap : W - 4 - i * gap,
          y,
          side,
          hit: 0.9 + order * pace,
          color: BRIGHT[1 + (Math.floor(i / 2) % (BRIGHT.length - 1))],
          spark: random.range(0.6, 1),
        };
      }),
    );
    const sparkles = createSparkles(ctx, 100, { to: 6.7 });
    const shells = createShells(
      ctx,
      12,
      1.2,
      6.3,
      ['star', 'ring', 'burst'],
      [4, 9],
    );
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      const put = plotter(grid, t, 4, 0.5);
      for (const y of shelves) {
        for (let x = 0; x < W; x++) put(x, y + 1, C.deep);
      }
      for (const tile of tiles) {
        const fallen = clamp((t - tile.hit) / 0.32);
        const angle = fallen * fallen * 1.08 * tile.side;
        for (let v = 0; v < TALL; v += 0.5) {
          for (const w of [0, 1]) {
            const x =
              tile.x + Math.sin(angle) * v + Math.cos(angle) * w * tile.side;
            const y =
              tile.y - Math.cos(angle) * v + Math.abs(Math.sin(angle)) * w;
            const pip = Math.abs(v - TALL / 2) < 0.6;
            put(x, Math.min(tile.y, y), pip ? C.ink : tile.color);
          }
        }
        const age = t - tile.hit;
        if (age > 0 && age < 0.3) {
          put(
            tile.x + tile.side * (3 + age * 20),
            tile.y - TALL - age * 14 * tile.spark,
            C.ink,
          );
        }
      }
    };
  }

  function setupLiftoff(ctx) {
    const { W, H, random } = ctx;
    const cx = Math.round(W / 2);
    const launch = 1.3;
    const pad = H - 12;
    const climb = (t) => 0.5 * (H * 0.62) * Math.max(0, t - launch) ** 2;
    const puffs = Array.from({ length: ctx.count(46) }, () => ({
      side: random.pick([-1, 1]),
      start: random.range(0.7, 2.6),
      speed: random.range(8, 46),
      lift: random.range(0, 7),
      size: random.range(2, 5.5),
      seed: Math.floor(random.next() * 1e6),
    }));
    const shells = createShells(
      ctx,
      19,
      3.1,
      6.3,
      ['ring', 'star', 'burst'],
      [6, 16],
    );
    const stars = createSparkles(ctx, 170, { to: 6.7 });
    const part = (u, v) => {
      const side = Math.abs(u);
      if (v < -24 || v > 8) return -1;
      if (v < -13) return side <= 5 * Math.sqrt((v + 24) / 11) ? C.red : -1;
      if (side <= 5) {
        if (Math.hypot(u, v + 7) < 2.6) return C.blue;
        if (Math.hypot(u, v + 7) < 3.8) return C.deep;
        return v > 3 && v < 5 ? C.red : C.ink;
      }
      return v > -1 && side <= 5 + (v + 1) * 0.6 ? C.red : -1;
    };
    return (grid, t) => {
      drawSparkles(grid, stars, t);
      drawShells(grid, shells, t);
      const y = Math.round(pad - climb(t));
      const shake =
        t > 0.7 && t < launch + 0.4 ? Math.round(Math.sin(t * 70) * 0.6) : 0;
      for (const puff of puffs) {
        const age = t - puff.start;
        if (age < 0 || age > 1.5) continue;
        const px = Math.round(cx + puff.side * puff.speed * easeOut(age / 1.5));
        const py = Math.round(H - 3 - puff.lift * age);
        const r = puff.size * easeOut(age / 0.5);
        for (let dy = -6; dy <= 6; dy++) {
          for (let dx = -6; dx <= 6; dx++) {
            if (
              Math.hypot(dx, dy) > r ||
              hash(dx, dy, puff.seed) < 0.25 + age * 0.5
            )
              continue;
            grid.set(px + dx, py + dy, C.mist);
          }
        }
      }
      if (y < -40) return;
      if (t > 0.7) {
        const burn = (t > launch ? 20 : 7) + Math.sin(t * 40) * 2;
        for (let v = 0; v < burn; v++) {
          const half = 4.2 * (1 - v / burn) + 0.4;
          for (let dx = -Math.floor(half); dx <= half; dx++) {
            if (hash(dx, v - Math.floor(t * 40), 5) < v / burn - 0.25) continue;
            const color =
              v < burn * 0.25 ? C.ink : v < burn * 0.6 ? C.amber : C.red;
            grid.set(cx + dx + shake, y + 9 + v, color);
          }
        }
      }
      const shown = easeOut(t / 0.5);
      for (let v = -24; v <= 8; v++) {
        for (let u = -11; u <= 11; u++) {
          const color = part(u, v);
          if (color >= 0 && hash(u, v, 7) < shown)
            grid.set(cx + u + shake, y + v, color);
        }
      }
    };
  }

  function setupTrain(ctx) {
    const { W, H } = ctx;
    const CAR = 27;
    const cars = Math.max(4, Math.round(W / 24));
    const total = CAR * cars;
    const rail = H - 3;
    const speed = (W + total) / 6.7;
    const colors = [C.red, C.blue, C.purple, C.green, C.pink];
    const snow = createSparkles(ctx, 260, {
      to: 6.8,
      colors: [C.ink, C.mist, C.deep],
    });
    for (const flake of snow) flake.fall = 7;
    const phase = ctx.random.next() * TAU;
    const drawCar = (grid, put, x, index, t) => {
      const engine = index === 0;
      const color = colors[index % colors.length];
      for (let row = 0; row < 11; row++) {
        const nose = engine ? Math.max(0, 6 - row) : 0;
        for (let dx = nose; dx < CAR - 3; dx++) {
          const pane =
            row > 2 && row < 7 && dx > 2 && (dx - 1) % 5 < 3 && dx < CAR - 4;
          const wall = row < 2 || row > 8 || dx < nose + 1 || dx > CAR - 5;
          const px = Math.round(x + dx);
          grid.set(px, rail - 13 + row, -1);
          if (pane) put(px, rail - 13 + row, C.amber);
          else if (wall || (dx + row) % 2) put(px, rail - 13 + row, color);
        }
      }
      for (const wheel of [4, 8, CAR - 11, CAR - 7]) {
        const spin = Math.floor(t * 12) % 2;
        put(x + wheel, rail - 2, C.ink);
        put(x + wheel + 1, rail - 2, spin ? C.mist : C.ink);
        put(x + wheel, rail - 1, spin ? C.ink : C.mist);
        put(x + wheel + 1, rail - 1, C.ink);
      }
      if (index < cars - 1) {
        for (let j = -3; j < 0; j++) put(x + CAR + j, rail - 4, C.mist);
      }
      if (engine) {
        for (let j = 1; j < 22; j++) {
          for (let v = -j * 0.14; v <= j * 0.14; v++) {
            if (hash(Math.round(x - j), Math.round(v), 3) > 0.35)
              put(x - j, rail - 5 + v, C.amber);
          }
        }
      }
    };
    return (grid, t) => {
      drawSparkles(grid, snow, t);
      const put = plotter(grid, t, 4, 0.1);
      for (let x = 0; x < W; x++) {
        const hill = Math.sin(x * 0.045 + phase) * 4 + Math.sin(x * 0.11) * 1.5;
        put(x, H * 0.7 + hill, C.deep);
        put(x, rail, C.mist);
        if (x % 5 < 2) put(x, rail + 1, C.deep);
      }
      const front = W + 4 - t * speed;
      for (let i = 0; i < cars; i++) {
        const x = front + i * CAR;
        if (x > -CAR && x < W + 24) drawCar(grid, put, x, i, t);
      }
    };
  }

  function setupKaleidoscope(ctx) {
    const { W, H, random } = ctx;
    const cx = (W - 1) / 2;
    const cy = H * 0.45;
    const sector = TAU / random.pick([8, 10, 12]);
    const a1 = random.range(0.26, 0.4);
    const a2 = random.range(0.3, 0.55);
    const shift = random.next() * TAU;
    const colors = [C.red, C.pink, C.purple, C.blue, C.green, C.amber];
    return (grid, t) => {
      const put = plotter(grid, t, 4, 1);
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          const dx = x - cx;
          const dy = y - cy;
          // Keep the middle calm so the text stays readable.
          if ((dx / 19) ** 2 + (dy / 8) ** 2 < 1) continue;
          const r = Math.hypot(dx, dy);
          const turned = Math.atan2(dy, dx) + t * 0.18 + TAU * 2;
          const a = Math.abs((turned % sector) - sector / 2);
          const u = r * Math.cos(a);
          const v = r * Math.sin(a);
          const field =
            Math.sin(u * a1 - t * 2.1 + shift) +
            Math.sin(v * a2 * 1.6 + t * 1.3);
          if (Math.abs(field) > 0.24) continue;
          const index = Math.floor(r / 8 - t * 1.2 + 60) % colors.length;
          put(x, y, colors[index]);
        }
      }
    };
  }

  function setupHelix(ctx) {
    const { W, H, random } = ctx;
    const wide = isWide(ctx);
    const long = wide ? W : H;
    const across = wide ? H : W;
    const middle = across * (wide ? 0.47 : 0.5);
    const A = across * 0.37;
    const phase = random.next() * TAU;
    const pairs = [
      [C.red, C.blue],
      [C.amber, C.green],
      [C.pink, C.purple],
    ];
    const sparkles = createSparkles(ctx, 170, { to: 6.8 });
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      const plain = plotter(grid, t, 4, 0.1);
      const put = (along, side, color) =>
        wide ? plain(along, side, color) : plain(side, along, color);
      const end = easeInOut(t / 1.6) * long;
      const angle = (s) => s * 0.085 + t * 1.9 + phase;
      for (let s = 2; s < end; s += 5) {
        const offset = Math.sin(angle(s)) * A;
        const pair = pairs[Math.floor(s / 5) % pairs.length];
        const steps = Math.floor(Math.abs(offset) * 2);
        for (let j = 0; j < steps; j += 2) {
          const k = j / steps;
          put(s, middle + lerp(-offset, offset, k), pair[k < 0.5 ? 0 : 1]);
        }
      }
      // The strand in front is thicker and drawn last.
      for (const front of [false, true]) {
        for (let s = 0; s < end; s += 0.5) {
          for (const strand of [0, Math.PI]) {
            const a = angle(s) + strand;
            if (Math.cos(a) > 0 !== front) continue;
            const side = middle + Math.sin(a) * A;
            put(s, side, front ? C.ink : C.mist);
            if (front) put(s, side + 1, C.ink);
          }
        }
      }
    };
  }

  LED.SCENES.push(
    { id: 'cake', setup: setupCake, poster: 3.6, fade: false },
    { id: 'bells', setup: setupBells, poster: 2.6 },
    { id: 'invaders', setup: setupInvaders, poster: 2.5, fade: false },
    { id: 'snake', setup: setupSnake, poster: 5, fade: false },
    { id: 'life', setup: setupLife, poster: 3, fade: false },
    { id: 'code', setup: setupCode, poster: 4 },
    { id: 'heartbeat', setup: setupHeartbeat, poster: 3.3, fade: false },
    {
      id: 'jackpot',
      setup: setupJackpot,
      markAt: null,
      poster: 4.5,
      fade: false,
    },
    { id: 'dominoes', setup: setupDominoes, poster: 3.4, fade: false },
    {
      id: 'liftoff',
      setup: setupLiftoff,
      markAt: 3.1,
      poster: 1.9,
      fade: false,
    },
    { id: 'train', setup: setupTrain, poster: 3.4, fade: false },
    { id: 'kaleidoscope', setup: setupKaleidoscope, poster: 3 },
    { id: 'helix', setup: setupHelix, poster: 3 },
  );
})(globalThis);
