// Dot-matrix engine. Every frame is a pure function of (scene, options, time),
// so the same seed always gives the same animation, live and in the exported file.
(function (root) {
  const DURATION = 8;
  const BASE_AREA = 134 * 56;

  // Color slots used by scenes. 0-2 are sparkle colors, 3-8 are shape colors.
  const C = {
    ink: 0,
    mist: 1,
    deep: 2,
    red: 3,
    pink: 4,
    purple: 5,
    green: 6,
    blue: 7,
    amber: 8,
  };

  // `ink` is white on dark and black on light, so it is filled in by theme.
  const PALETTES = {
    original: [
      '#b3bdf2',
      '#4a74dc',
      '#ff4b33',
      '#ff86cf',
      '#a96bff',
      '#14b36b',
      '#62b2fb',
      '#ffb224',
    ],
    gold: [
      '#d9c08a',
      '#8f6a24',
      '#ffb31a',
      '#ffe08a',
      '#d98e04',
      '#f7c948',
      '#fff0c2',
      '#ffb31a',
    ],
    ice: [
      '#a9c7e8',
      '#3566b8',
      '#4cc9f0',
      '#a5e8ff',
      '#7b8cff',
      '#2ec4b6',
      '#6fb7ff',
      '#d0e6ff',
    ],
    candy: [
      '#ffc2e2',
      '#8a63ff',
      '#ff3d8b',
      '#ff9ad5',
      '#b57bff',
      '#3ddad7',
      '#6ea8ff',
      '#ffd23f',
    ],
    mono: [
      '#a8a8a8',
      '#6e6e6e',
      '#8c8c8c',
      '#b4b4b4',
      '#787878',
      '#9a9a9a',
      '#a0a0a0',
      '#c0c0c0',
    ],
  };

  const THEMES = {
    dark: { background: '#101010', ink: '#f3f5f7', ghost: '#383838' },
    light: { background: '#ffffff', ink: '#101010', ghost: '#dedede' },
  };

  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - (1 - clamp(t)) ** 3;
  const easeInOut = (t) => {
    const x = clamp(t);
    return x * x * (3 - 2 * x);
  };

  function createRandom(seed) {
    let s = seed >>> 0;
    const next = () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
      next,
      range: (a, b) => a + next() * (b - a),
      pick: (list) => list[Math.floor(next() * list.length)],
    };
  }

  // Stable per-cell noise in [0, 1): decides which dots go out first.
  function hash(x, y, seed = 0) {
    let h =
      Math.imul(x | 0, 374761393) +
      Math.imul(y | 0, 668265263) +
      Math.imul(seed | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  class Grid {
    constructor(width, height) {
      this.width = width;
      this.height = height;
      this.cells = new Int8Array(width * height);
    }
    clear() {
      this.cells.fill(-1);
    }
    set(x, y, color) {
      const cx = Math.round(x);
      const cy = Math.round(y);
      if (cx < 0 || cy < 0 || cx >= this.width || cy >= this.height) return;
      this.cells[cy * this.width + cx] = color;
    }
    line(x0, y0, x1, y1, color, keep = () => true) {
      const steps = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
      for (let i = 0; i <= steps; i++) {
        const k = steps ? i / steps : 0;
        const x = Math.round(lerp(x0, x1, k));
        const y = Math.round(lerp(y0, y1, k));
        if (keep(x, y)) this.set(x, y, color);
      }
    }
  }

  function createAnimation(scene, options, raster) {
    const aspect = options.aspect;
    const area = BASE_AREA * options.detail ** 2;
    const width = Math.max(24, Math.round(Math.sqrt(area * aspect)));
    const height = Math.max(24, Math.round(width / aspect));
    const grid = new Grid(width, height);
    const context = {
      W: width,
      H: height,
      text: options.text,
      raster,
      random: createRandom(options.seed),
      // How many elements to spawn, relative to the original header size.
      count: (n) =>
        Math.max(
          1,
          Math.round(n * ((width * height) / BASE_AREA) * options.density),
        ),
    };
    const draw = scene.setup(context);
    return {
      scene,
      grid,
      width,
      height,
      frame(time) {
        grid.clear();
        draw(grid, clamp(time, 0, DURATION));
        return grid;
      },
    };
  }

  const LED = {
    DURATION,
    C,
    PALETTES,
    THEMES,
    clamp,
    lerp,
    easeOut,
    easeInOut,
    hash,
    createRandom,
    createAnimation,
  };
  root.LED = LED;
})(globalThis);
