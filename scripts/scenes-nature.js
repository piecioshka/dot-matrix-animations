// Sky, sea and nature scenes.
(function (root) {
  const { LED } = root;
  const { C, clamp, lerp, easeOut, easeInOut, hash, KIT } = LED;
  const { TAU, spread, createShells, drawShells } = KIT;
  const { createSparkles, drawSparkles } = KIT;
  const { isWide, eachLocal, drawJet, createRisers, plotter } = KIT;

  function setupAurora(ctx) {
    const { W, H, random } = ctx;
    const curtains = [0.38, 0.52, 0.68].map((base) => ({
      base: base * H,
      phase: random.next() * TAU,
      tall: random.range(0.26, 0.38) * H,
      seed: Math.floor(random.next() * 1e6),
    }));
    const sparkles = createSparkles(ctx, 150, { to: 6.7 });
    const hill = random.next() * TAU;
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      const put = plotter(grid, t, 3, 1.5);
      for (const c of curtains) {
        for (let x = 0; x < W; x++) {
          const fold = Math.sin(x * 0.055 + t * 0.7 + c.phase) * 6;
          const foot = c.base + fold + Math.sin(x * 0.14 - t * 0.5) * 2.5;
          const glow = 0.55 + 0.45 * Math.sin(x * 0.17 + t * 1.6 + c.phase);
          const tall = c.tall * (0.7 + 0.3 * Math.sin(x * 0.09 - t));
          for (let v = 0; v < tall; v++) {
            const k = v / tall;
            if (hash(x, v, c.seed) > (1 - k) * glow * 0.85) continue;
            const color = k < 0.35 ? C.green : k < 0.65 ? C.blue : C.purple;
            put(x, foot - v, color);
          }
        }
      }
      for (let x = 0; x < W; x++) {
        const ridge =
          Math.sin(x * 0.07 + hill) * 2.5 + Math.abs((x % 22) - 11) * 0.35;
        put(x, H - 7 - ridge, C.deep);
      }
    };
  }

  function setupSnowman(ctx) {
    const { W, H } = ctx;
    const x = Math.round(W * (isWide(ctx) ? 0.18 : 0.5));
    const ground = H - 3;
    const balls = [
      { r: 8.5, y: ground - 8, at: 0.1 },
      { r: 6.5, y: ground - 21, at: 0.5 },
      { r: 5, y: ground - 31, at: 0.9 },
    ];
    const snow = createSparkles(ctx, 380, { to: 6.8, colors: [C.ink, C.mist] });
    for (const flake of snow) flake.fall = 8;
    const fall = (at, t) => {
      const k = clamp((t - at) / 0.45);
      const bounce = Math.exp(-(t - at - 0.45) * 7) * 2.5;
      return k < 1 ? -(1 - k * k) * H : -Math.abs(Math.sin(t * 14)) * bounce;
    };
    const drawBall = (grid, put, ball, t) => {
      const cy = Math.round(ball.y + fall(ball.at, t));
      const reach = Math.ceil(ball.r);
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const d = Math.hypot(dx, dy);
          if (d > ball.r) continue;
          grid.set(x + dx, cy + dy, -1);
          if (d > ball.r - 1.2) put(x + dx, cy + dy, C.ink);
          else if ((dx + dy) % 3 === 0) put(x + dx, cy + dy, C.mist);
        }
      }
    };
    return (grid, t) => {
      drawSparkles(grid, snow, t);
      const put = plotter(grid, t, 5, 0.1);
      for (let i = 0; i < W; i++) {
        const drift = Math.sin(i * 0.11) * 1.2;
        for (let y = Math.round(ground + drift); y < H; y++) put(i, y, C.ink);
      }
      balls.filter((b) => t > b.at).forEach((b) => drawBall(grid, put, b, t));
      const head = balls[2].y;
      if (t > 1.5) {
        for (let j = 0; j < 9; j++) {
          const wave = Math.round(Math.sin(t * 5) * (j / 4));
          put(x - 6 - j, balls[1].y - 1 - j * 0.6, C.amber);
          put(x + 6 + j, balls[1].y - 1 - j * 0.7 - wave, C.amber);
        }
        for (let j = -4; j <= 4; j++) {
          put(x + j, head + 5, C.red);
          put(x + j, head + 6, C.red);
        }
        for (let j = 7; j < 12; j++) put(x + 3, head + j, C.red);
      }
      if (t > 1.8) {
        put(x - 2, head - 1, C.red);
        put(x + 2, head - 1, C.red);
        for (let j = 0; j < 5; j++) put(x + j, head + 1, C.amber);
        for (const j of [-4, 0, 4]) put(x, balls[1].y + 2 + j, C.purple);
      }
      if (t > 2) {
        const hat = Math.round(head - 5 + fall(2, t));
        for (let j = -6; j <= 6; j++) put(x + j, hat, C.purple);
        for (let row = 1; row < 7; row++) {
          for (let j = -3; j <= 3; j++) {
            put(x + j, hat - row, row < 3 ? C.pink : C.purple);
          }
        }
      }
    };
  }

  function setupSunrise(ctx) {
    const { W, H } = ctx;
    const horizon = Math.round(H * 0.74);
    const R = Math.min(H * 0.33, W * 0.3);
    const cx = Math.round(W / 2);
    const stars = createSparkles(ctx, 110, { from: 0, to: 2.4 });
    const sparkles = createSparkles(ctx, 60, { from: 2, to: 6.7 });
    const waves = ctx.random.next() * 1000;
    return (grid, t) => {
      drawSparkles(grid, stars, t);
      drawSparkles(grid, sparkles, t);
      const put = plotter(grid, t, 7, 0.4);
      const cy = lerp(horizon + R, horizon - R * 0.35, easeOut(t / 4.5));
      for (let y = Math.floor(cy - R); y < horizon; y++) {
        for (let x = Math.floor(cx - R); x <= cx + R; x++) {
          const d = Math.hypot(x - cx, y - cy);
          if (d > R) continue;
          const band = (y - cy + R) / (2 * R);
          // Gaps between the stripes widen towards the water.
          if (Math.floor(y - t * 3 + 99) % 5 < band * 4 - 1) continue;
          put(x, y, band < 0.3 ? C.amber : band < 0.5 ? C.red : C.pink);
        }
      }
      const rays = clamp((t - 1.6) / 1.5);
      for (let i = 0; i < 36; i++) {
        const a = (i * TAU) / 36 + t * 0.08;
        const length = (i % 2 ? 7 : 12) * rays;
        for (let j = 0; j < length; j += 1) {
          const x = cx + Math.cos(a) * (R + 4 + j);
          const y = cy + Math.sin(a) * (R + 4 + j);
          if (y < horizon && (j + Math.floor(t * 6)) % 4) put(x, y, C.amber);
        }
      }
      for (let x = 0; x < W; x++) put(x, horizon, C.blue);
      for (let y = horizon + 2; y < H; y += 2) {
        const width = R * (1 - ((y - horizon) / (H - horizon)) * 0.5);
        const drift = Math.sin(t * 1.6 + y) * 3;
        for (let x = 0; x < W; x++) {
          const shiny = Math.abs(x - cx + drift) < width * easeOut(t / 3);
          const cell = hash(Math.floor((x + drift) / 4), y, waves);
          if (cell > (shiny ? 0.35 : 0.82)) put(x, y, shiny ? C.amber : C.deep);
        }
      }
    };
  }

  function setupMoon(ctx) {
    const { W, H, random } = ctx;
    const wide = isWide(ctx);
    const R = Math.min(17, H * 0.32);
    const cx = Math.round(W * (wide ? 0.82 : 0.5));
    const cy = Math.round(H * (wide ? 0.46 : 0.22));
    const craters = Array.from({ length: 7 }, () => ({
      a: random.next() * TAU,
      d: random.range(0.1, 0.75) * R,
      r: random.range(1.2, 3.4),
    }));
    const clouds = Array.from({ length: ctx.count(5) }, () => ({
      x: random.next() * (W + 40),
      y: random.range(0.12, 0.86) * H,
      size: random.range(9, 17),
      speed: random.range(4, 9),
    }));
    const sparkles = createSparkles(ctx, 300, { to: 6.8 });
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      const put = plotter(grid, t, 9, 0.6);
      const phase = easeInOut((t - 0.3) / 5) * Math.PI;
      const reach = Math.ceil(R);
      for (let dy = -reach; dy <= reach; dy++) {
        for (let dx = -reach; dx <= reach; dx++) {
          const d = Math.hypot(dx, dy);
          if (d > R) continue;
          const half = Math.sqrt(R * R - dy * dy);
          const day = dx > Math.cos(phase) * half;
          const inCrater = craters.some(
            (c) =>
              Math.hypot(dx - Math.cos(c.a) * c.d, dy - Math.sin(c.a) * c.d) <
              c.r,
          );
          grid.set(cx + dx, cy + dy, -1);
          if (day) put(cx + dx, cy + dy, inCrater ? C.mist : C.ink);
          else if (d > R - 1) put(cx + dx, cy + dy, C.deep);
        }
      }
      for (const cloud of clouds) {
        const x0 = ((cloud.x + t * cloud.speed) % (W + 40)) - 20;
        for (let row = 0; row < 4; row++) {
          const half = cloud.size * [0.35, 0.7, 1, 0.8][row];
          for (let dx = -half; dx <= half; dx++) {
            const x = Math.round(x0 + dx + row);
            if ((x + row) % 2) put(x, cloud.y + row, C.deep);
          }
        }
      }
    };
  }

  function setupGalaxy(ctx) {
    const { W, H, random } = ctx;
    const reach = Math.min(W * 0.48, H * 0.95);
    const stars = Array.from({ length: ctx.count(620) }, (_, i) => {
      const k = random.next() ** 0.7;
      const scatter = (random.next() - 0.5) * (random.next() * 1.3);
      const tones =
        k < 0.22
          ? [C.ink, C.amber]
          : k < 0.5
            ? [C.pink, C.ink]
            : [C.purple, C.blue, C.deep];
      return {
        r: k * reach,
        angle: (i % 2) * Math.PI + k * 5.2 + scatter,
        color: random.pick(tones),
      };
    });
    const sparkles = createSparkles(ctx, 100, { to: 6.8 });
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      const put = plotter(grid, t, 4, 0.8);
      const size = easeOut(t / 1.6);
      for (const star of stars) {
        // Starts tightly wound and opens up.
        const a = star.angle - t * 0.65 + (1 - size) * 4;
        const x = Math.cos(a) * star.r * size;
        const y = Math.sin(a) * star.r * size * 0.48;
        put(W / 2 + x * 0.97 + y * 0.25, H * 0.46 + y - x * 0.12, star.color);
      }
    };
  }

  function setupPlanet(ctx) {
    const { W, H } = ctx;
    const wide = isWide(ctx);
    const R = 11;
    const cx = Math.round(W * (wide ? 0.19 : 0.5));
    const cy = Math.round(H * (wide ? 0.48 : 0.76));
    const tilt = -0.32;
    const sparkles = createSparkles(ctx, 240, { to: 6.8 });
    const shells = createShells(ctx, 8, 1.5, 6.2, ['star', 'burst'], [4, 9]);
    const seed = Math.floor(ctx.random.next() * 1e6);
    const bands = [C.pink, C.amber, C.red, C.amber, C.pink, C.red, C.purple];
    const onRing = (put, a, r, color) => {
      const u = Math.cos(a) * r;
      const v = Math.sin(a) * r * 0.24;
      put(
        cx + u * Math.cos(tilt) - v * Math.sin(tilt),
        cy + u * Math.sin(tilt) + v * Math.cos(tilt),
        color,
      );
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawShells(grid, shells, t);
      const put = plotter(grid, t, 6, 0.8);
      const ring = (front) => {
        for (const [r, color] of [
          [16, C.mist],
          [18, C.blue],
          [20, C.blue],
          [22, C.purple],
        ]) {
          for (let i = 0; i < 180; i++) {
            const a = (i * TAU) / 180;
            if (Math.sin(a) > 0 !== front) continue;
            if (hash(Math.floor(i / 2 + t * 9), r, seed) > 0.18) {
              onRing(put, a, r * easeOut(t / 1.2), color);
            }
          }
        }
        const moon = t * 1.7;
        if (Math.sin(moon) > 0 === front) {
          for (const [dx, dy] of [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ]) {
            onRing(
              (x, y, color) => put(x + dx, y + dy, color),
              moon,
              26,
              C.ink,
            );
          }
        }
      };
      ring(false);
      eachLocal(cx, cy, R, tilt, (u, v, x, y) => {
        if (Math.hypot(u, v) > R) return;
        const half = Math.sqrt(Math.max(0.1, R * R - v * v));
        const longitude = Math.asin(clamp(u / half, -1, 1)) + t * 0.8;
        const wobble = Math.sin(longitude * 3) * 0.7;
        const band = Math.floor((v + R + wobble) / 3.3);
        const spot = hash(Math.floor(longitude * 4), band, seed) > 0.86;
        put(x, y, spot ? C.ink : bands[clamp(band, 0, 6)]);
      });
      ring(true);
    };
  }

  function setupLighthouse(ctx) {
    const { W, H } = ctx;
    const x = Math.round(W * 0.15);
    const sea = H - 8;
    const tall = Math.round(Math.min(H * 0.58, 40));
    const lamp = sea - tall - 3;
    const stars = createSparkles(ctx, 180, { to: 6.8 });
    const seed = Math.floor(ctx.random.next() * 1e6);
    return (grid, t) => {
      drawSparkles(grid, stars, t);
      const put = plotter(grid, t, 8, 0.6);
      const turn = Math.cos(t * 1.5 - 0.6);
      const length = Math.abs(turn) * W * 0.95 * clamp((t - 0.5) / 0.5);
      for (let d = 4; d < length; d++) {
        const half = 1 + d * 0.13;
        for (let v = -half; v <= half; v++) {
          const px = Math.round(x + Math.sign(turn) * d);
          const py = Math.round(lamp + v + d * 0.1);
          const dust = hash(px, py, seed) < 0.62 * (1 - d / (W * 1.05));
          if (py < sea && dust) put(px, py, C.amber);
        }
      }
      for (let row = 0; row < tall; row++) {
        const half = Math.round(lerp(3, 5.5, row / tall));
        const color = Math.floor(row / 5) % 2 ? C.ink : C.red;
        for (let dx = -half; dx <= half; dx++)
          put(x + dx, sea - tall + row, color);
      }
      for (let dx = -5; dx <= 5; dx++) put(x + dx, sea - tall, C.mist);
      for (let dy = -5; dy <= -1; dy++) {
        const roof = dy < -3 ? 2 + (dy + 5) : 2;
        for (let dx = -roof; dx <= roof; dx++) {
          const glass = dy >= -3 && Math.abs(dx) < 2;
          put(x + dx, sea - tall + dy, glass ? C.amber : C.red);
        }
      }
      for (let y = sea; y < H; y += 2) {
        for (let px = 0; px < W; px++) {
          const wave = Math.sin(px * 0.28 + t * (2 + (y % 3)) + y * 2);
          if (wave > -0.15)
            put(px, y + (wave > 0.75 ? -1 : 0), y % 4 ? C.deep : C.blue);
        }
      }
    };
  }

  function setupJellyfish(ctx) {
    const { H, random } = ctx;
    const jellies = createRisers(ctx, 11, [0.16, 0.24]);
    jellies.forEach((jelly, i) => {
      jelly.size = random.range(5, 9);
      jelly.color = [C.pink, C.purple, C.blue, C.red][i % 4];
    });
    const plankton = createSparkles(ctx, 170, { to: 6.8 });
    const draw = (put, jelly, t) => {
      const age = t - jelly.start;
      if (age < 0) return;
      const beat = Math.sin(age * 4 + jelly.phase);
      const r = jelly.size * (1 + beat * 0.14);
      const tall = jelly.size * (0.95 - beat * 0.16);
      const x = jelly.x + Math.sin(age * jelly.pace) * 3;
      const y = H + 6 - age * jelly.speed * 1.1 - beat * 1.3;
      for (let dy = -Math.ceil(tall); dy <= 0; dy++) {
        for (let dx = -Math.ceil(r); dx <= r; dx++) {
          const d = Math.hypot(dx / r, dy / tall);
          if (d > 1) continue;
          if (d > 0.8 || dy === 0) put(x + dx, y + dy, jelly.color);
          else if ((dx + dy) % 3 === 0) put(x + dx, y + dy, C.mist);
        }
      }
      for (let arm = -2; arm <= 2; arm++) {
        const length = jelly.size * (arm % 2 ? 1.3 : 1.9);
        for (let j = 1; j < length; j++) {
          const wave = Math.sin(j * 0.55 - age * 4 + arm) * (j * 0.14);
          put(x + arm * r * 0.36 + wave, y + j, arm % 2 ? C.ink : jelly.color);
        }
      }
    };
    return (grid, t) => {
      drawSparkles(grid, plankton, t);
      const put = plotter(grid, t, 2, 0.1);
      jellies.forEach((jelly) => draw(put, jelly, t));
    };
  }

  function setupButterflies(ctx) {
    const { W, H, random } = ctx;
    const total = ctx.count(13);
    const offset = random.next();
    const flock = Array.from({ length: total }, (_, i) => ({
      x: spread(offset, i, 0.1, 0.9) * W,
      y: random.range(0.16, 0.82) * H,
      start: (i / total) * 2.4,
      size: random.range(0.8, 1.45),
      phase: random.next() * TAU,
      flap: random.range(7, 11),
      color: [C.pink, C.blue, C.amber, C.purple, C.red][i % 5],
      spot: [C.amber, C.ink, C.red, C.pink, C.amber][i % 5],
    }));
    const sparkles = createSparkles(ctx, 120, { to: 6.8 });
    const draw = (put, b, t) => {
      const age = t - b.start;
      if (age < 0) return;
      const size = b.size * easeOut(age / 0.7);
      const open = 0.25 + 0.75 * Math.abs(Math.cos(age * b.flap * 0.5));
      const x = Math.round(b.x + Math.sin(age * 0.9 + b.phase) * 11);
      const y = Math.round(b.y + Math.sin(age * 1.7 + b.phase) * 5);
      eachLocal(
        x,
        y,
        11,
        Math.cos(age * 0.9 + b.phase) * 0.35,
        (u, v, px, py) => {
          const a = Math.abs(u) / (size * open);
          const c = v / size;
          const top = Math.hypot((a - 3.6) / 3.4, (c + 2.2) / 3.1);
          const low = Math.hypot((a - 2.7) / 2.4, (c - 2.6) / 2.5);
          const d = Math.min(top, low);
          if (Math.abs(u) < 0.6 && Math.abs(c) < 3.6) put(px, py, C.ink);
          else if (d < 0.42) put(px, py, b.spot);
          else if (d < 1) put(px, py, b.color);
        },
      );
    };
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      const put = plotter(grid, t, 3, 0.1);
      flock.forEach((b) => draw(put, b, t));
    };
  }

  function setupFlowers(ctx) {
    const { W, H, random } = ctx;
    const total = Math.max(
      3,
      Math.round((W / 11) * Math.min(1.5, ctx.count(20) / 20)),
    );
    const flowers = Array.from({ length: total }, (_, i) => ({
      x: ((i + 0.5) / total) * W + random.range(-2, 2),
      tall: random.range(0.2, i % 2 ? 0.42 : 0.74) * H,
      start: random.range(0, 1.8),
      petals: random.pick([5, 6, 8]),
      size: random.range(5, 8),
      color: random.pick([C.red, C.pink, C.purple, C.blue, C.amber]),
      phase: random.next() * TAU,
    }));
    const sparkles = createSparkles(ctx, 120, { from: 1, to: 6.8 });
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      const put = plotter(grid, t, 7, 0.1);
      for (const f of flowers) {
        const grown = easeInOut((t - f.start) / 1.5) * f.tall;
        const sway = (v) => Math.sin(t * 1.5 + f.phase) * 3 * (v / f.tall) ** 2;
        for (let v = 0; v < grown; v++) {
          put(f.x + sway(v), H - 1 - v, C.green);
          const leaf = Math.round(v - f.tall * 0.35);
          const side = Math.cos(f.phase) > 0 ? 1 : -1;
          if (leaf >= 0 && leaf < 4) {
            for (let j = 1; j < 5 - leaf / 2; j++) {
              put(f.x + sway(v) + side * (j + leaf), H - 1 - v, C.green);
            }
          }
        }
        const r = f.size * easeOut((t - f.start - 1.2) / 0.9);
        if (r < 0.5) continue;
        const x = Math.round(f.x + sway(grown));
        const y = Math.round(H - 1 - grown);
        for (let dy = -9; dy <= 9; dy++) {
          for (let dx = -9; dx <= 9; dx++) {
            const d = Math.hypot(dx, dy);
            const a = Math.atan2(dy, dx) + t * 0.3 + f.phase;
            const edge =
              r * (0.5 + 0.5 * Math.abs(Math.cos((a * f.petals) / 2)));
            if (d > edge) continue;
            const heart = f.color === C.amber ? C.red : C.amber;
            put(x + dx, y + dy, d < r * 0.3 ? heart : f.color);
          }
        }
      }
    };
  }

  function setupRipples(ctx) {
    const { W, H, random } = ctx;
    const total = ctx.count(26);
    const offset = random.next();
    const drops = Array.from({ length: total }, (_, i) => ({
      x: spread(offset, i, 0.05, 0.95) * W,
      y: random.range(0.3, 0.9) * H,
      start: lerp(0, 5.3, (i + random.next() * 0.6) / total),
      size: random.range(12, 26),
      color: [C.blue, C.mist, C.purple, C.ink, C.pink][i % 5],
      seed: i,
    }));
    const rain = createSparkles(ctx, 60, { to: 6.6, colors: [C.deep] });
    return (grid, t) => {
      drawSparkles(grid, rain, t);
      for (const drop of drops) {
        const age = t - drop.start - 0.3;
        if (age < -0.3) continue;
        if (age < 0) {
          const y = drop.y + age * 140;
          for (let j = 0; j < 5; j++) grid.set(drop.x, y - j, C.ink);
          continue;
        }
        for (let ring = 0; ring < 3; ring++) {
          const p = (age - ring * 0.25) / 1.6;
          if (p <= 0 || p >= 1) continue;
          const r = drop.size * easeOut(p) * (1 - ring * 0.18);
          const points = Math.ceil(r * 7);
          for (let i = 0; i < points; i++) {
            const a = (i * TAU) / points;
            const dx = Math.round(Math.cos(a) * r);
            const dy = Math.round(Math.sin(a) * r * 0.42);
            if (hash(dx, dy, drop.seed) < (p - 0.3) * 1.45) continue;
            grid.set(drop.x + dx, drop.y + dy, drop.color);
          }
        }
        // The splash crown.
        if (age < 0.35) {
          for (const side of [-1, 0, 1]) {
            const up = age * 34 - age * age * 95;
            grid.set(drop.x + side * age * 16, drop.y - up - 1, C.ink);
          }
        }
      }
    };
  }

  function setupVolcano(ctx) {
    const { W, H } = ctx;
    const cx = Math.round(W / 2);
    const tall = Math.round(H * 0.38);
    const top = H - tall;
    const jet = {
      x: cx,
      y: top,
      angle: -TAU / 4,
      gravity: 44,
      life: 2.3,
      colors: [C.red, C.red, C.amber, C.ink],
    };
    const power = Math.sqrt(H / 56);
    const jets = [
      {
        ...jet,
        spread: 0.7,
        speed: 34 * power,
        rate: 50,
        from: 0.6,
        to: 5.6,
        seed: 1,
      },
      {
        ...jet,
        spread: 1.5,
        speed: 56 * power,
        rate: 210,
        from: 1.4,
        to: 2.4,
        seed: 2,
      },
      {
        ...jet,
        spread: 1.9,
        speed: 66 * power,
        rate: 230,
        from: 3.9,
        to: 5.3,
        seed: 3,
      },
    ];
    const sparkles = createSparkles(ctx, 120, { to: 6.6 });
    const seed = Math.floor(ctx.random.next() * 1e6);
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      jets.forEach((j) => drawJet(grid, j, t));
      const put = plotter(grid, t, 4, 0.5);
      for (let row = 0; row < tall; row++) {
        const rough = hash(row, 1, seed) * 1.6;
        const half = 5 + (row / tall) ** 1.35 * Math.min(W * 0.34, 42) + rough;
        for (let dx = -Math.floor(half); dx <= half; dx++) {
          const edge = Math.abs(dx) > half - 1.6;
          // Three lava streams wander down the slope.
          const stream = [-0.5, 0.05, 0.6].some((lane, i) => {
            const middle =
              lane * half * 0.8 + Math.sin(row * 0.5 + i * 2) * 1.5;
            const reached = (t - 1.2 - i * 0.35) * 9;
            return row < reached && Math.abs(dx - middle) < 1.3;
          });
          grid.set(cx + dx, top + row, -1);
          if (stream) {
            const hot = hash(dx, row - Math.floor(t * 9), seed) > 0.55;
            put(cx + dx, top + row, hot ? C.amber : C.red);
          } else if (edge) put(cx + dx, top + row, C.purple);
          else if (hash(dx, row, seed) > 0.8) put(cx + dx, top + row, C.deep);
        }
      }
    };
  }

  function setupBonfire(ctx) {
    const { W, H } = ctx;
    const cx = Math.round(W / 2);
    const base = H - 6;
    const size = Math.min(1.5, H / 56);
    const half = 15 * size;
    const embers = {
      x: cx,
      y: base - 14,
      angle: -TAU / 4,
      spread: 1.7,
      speed: 17 * size,
      gravity: -9,
      rate: 34,
      life: 2.6,
      from: 0.5,
      to: 5.5,
      colors: [C.red, C.amber, C.amber, C.ink],
      seed: 5,
    };
    const sparkles = createSparkles(ctx, 150, { to: 6.7 });
    const seed = ctx.random.next() * 50;
    return (grid, t) => {
      drawSparkles(grid, sparkles, t);
      drawJet(grid, embers, t);
      const put = plotter(grid, t, 4, 0.1);
      const strength = Math.min(easeOut(t / 1.2), clamp((7.5 - t) / 1.3));
      for (let dx = -Math.floor(half); dx <= half; dx++) {
        const k = dx / half;
        const lick =
          Math.sin(dx * 0.7 + t * 7 + seed) * 2.6 +
          Math.sin(dx * 0.33 - t * 5) * 3.2 +
          Math.sin(t * 11 + dx) * 1.2;
        const tall = (1 - k * k) * (19 + lick) * size * strength;
        for (let v = 0; v < tall; v++) {
          const heat = v / tall + Math.abs(k) * 0.5;
          const spark = hash(dx, v - Math.floor(t * 22), 6);
          if (spark < heat * 0.45) continue;
          const color = heat < 0.35 ? C.ink : heat < 0.68 ? C.amber : C.red;
          put(cx + dx, base - v, color);
        }
      }
      for (let j = -13; j <= 13; j++) {
        for (const thick of [0, 1]) {
          put(cx + j, base + 2 + j * 0.16 + thick, C.red);
          put(cx + j, base + 2 - j * 0.16 + thick, C.pink);
        }
      }
    };
  }

  LED.SCENES.push(
    { id: 'aurora', setup: setupAurora, poster: 3, fade: false },
    { id: 'snowman', setup: setupSnowman, poster: 3.5, fade: false },
    { id: 'sunrise', setup: setupSunrise, poster: 4.5, fade: false },
    { id: 'moon', setup: setupMoon, poster: 3.4 },
    { id: 'galaxy', setup: setupGalaxy, poster: 3 },
    { id: 'planet', setup: setupPlanet, poster: 3 },
    { id: 'lighthouse', setup: setupLighthouse, poster: 4.5, fade: false },
    { id: 'jellyfish', setup: setupJellyfish, poster: 4 },
    { id: 'butterflies', setup: setupButterflies, poster: 3.5 },
    { id: 'flowers', setup: setupFlowers, poster: 4, fade: false },
    { id: 'ripples', setup: setupRipples, poster: 3 },
    { id: 'volcano', setup: setupVolcano, poster: 4.6, fade: false },
    { id: 'bonfire', setup: setupBonfire, poster: 3, fade: false },
  );
})(globalThis);
