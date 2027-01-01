// Canvas output: turns lit grid cells into dots and draws the wordmark on top.
(function (root) {
  const { LED } = root;
  const FONT = '"Instrument Sans Variable", "Avenir Next", sans-serif';
  const LETTER_TIME = 0.32;
  const REVEAL_TIME = 1.5;

  const scratch = document.createElement('canvas');
  const scratchContext = scratch.getContext('2d', { willReadFrequently: true });

  // Rasterizes text into a list of grid cells centered on (0, 0).
  function rasterText(text, size, maxWidth) {
    if (!text.trim()) return [];
    const ctx = scratchContext;
    const font = (px) => `italic 700 ${px}px ${FONT}`;
    ctx.font = font(100);
    const fitted = Math.min(
      size,
      (maxWidth / ctx.measureText(text).width) * 100,
    );
    const width = Math.ceil(maxWidth) + 8;
    const height = Math.ceil(fitted * 1.5);
    scratch.width = width;
    scratch.height = height;
    ctx.font = font(fitted);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, width / 2, height / 2);
    const { data } = ctx.getImageData(0, 0, width, height);
    const points = [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (data[(y * width + x) * 4 + 3] > 110) {
          points.push({ x: x - width / 2, y: y - height / 2 });
        }
      }
    }
    return points;
  }

  function verticalFade(row, rows, fadesOut) {
    if (!fadesOut) return 1;
    const position = row / rows;
    const top = LED.clamp(0.25 + position / 0.16);
    const bottom = LED.clamp((1 - position) / 0.3);
    return Math.min(top, bottom);
  }

  function drawDots(ctx, animation, colors, pitch) {
    const { grid, width, height } = animation;
    const radius = pitch * 0.41;
    for (let y = 0; y < height; y++) {
      const alpha = verticalFade(y, height, animation.scene.fade !== false);
      if (alpha < 0.03) continue;
      ctx.globalAlpha = alpha;
      const rowStart = y * width;
      const lit = new Map();
      for (let x = 0; x < width; x++) {
        const color = grid.cells[rowStart + x];
        if (color < 0) continue;
        if (!lit.has(color)) lit.set(color, []);
        lit.get(color).push(x);
      }
      const cy = (y + 0.5) * pitch;
      for (const [color, columns] of lit) {
        ctx.fillStyle = colors[color];
        ctx.beginPath();
        for (const x of columns) {
          const cx = (x + 0.5) * pitch;
          ctx.moveTo(cx + radius, cy);
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        }
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  // Ghost text first, then each letter is wiped in, one after another.
  function drawWordmark(ctx, text, time, theme, pitch, size) {
    if (!text.trim() || time < 0) return;
    const width = ctx.canvas.width;
    ctx.font = `italic 700 100px ${FONT}`;
    const natural = ctx.measureText(text).width / 100;
    const px = Math.min(size * pitch, (width * 0.84) / natural);
    ctx.font = `italic 700 ${px}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const left = (width - natural * px) / 2;
    const middle = ctx.canvas.height * 0.45;
    const letters = Array.from(text);
    const step = (REVEAL_TIME - LETTER_TIME) / Math.max(1, letters.length - 1);

    ctx.globalAlpha = LED.clamp(time / 0.3);
    ctx.fillStyle = theme.ghost;
    ctx.fillText(text, left, middle);
    ctx.globalAlpha = 1;
    ctx.fillStyle = theme.ink;
    letters.forEach((letter, index) => {
      const progress = LED.easeInOut(
        (time - 0.25 - index * step) / LETTER_TIME,
      );
      if (progress <= 0) return;
      const before = letters.slice(0, index).join('');
      const x = left + ctx.measureText(before).width;
      const advance = ctx.measureText(letter).width;
      const slant = px * 0.18;
      ctx.save();
      if (progress < 1) {
        const edge = x - slant + (advance + slant * 2) * progress;
        ctx.beginPath();
        ctx.moveTo(x - px, middle - px);
        ctx.lineTo(edge + slant, middle - px);
        ctx.lineTo(edge - slant, middle + px);
        ctx.lineTo(x - px, middle + px);
        ctx.clip();
      }
      ctx.fillText(letter, x, middle);
      ctx.restore();
    });
  }

  function renderFrame(canvas, animation, time, options, themeName) {
    const ctx = canvas.getContext('2d');
    const theme = LED.THEMES[themeName];
    const colors = [theme.ink, ...LED.PALETTES[options.palette]];
    const pitch = canvas.width / animation.width;
    ctx.fillStyle = theme.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    animation.frame(time);
    drawDots(ctx, animation, colors, pitch);
    const { markAt = 0 } = animation.scene;
    if (markAt !== null) {
      const size = 10 * options.detail;
      drawWordmark(ctx, options.text, time - markAt, theme, pitch, size);
    }
  }

  const loadFont = () =>
    Promise.all([
      document.fonts.load(`italic 700 40px ${FONT}`, 'Aą'),
      document.fonts.load(`500 16px ${FONT}`, 'Aą'),
    ]).catch(() => undefined);

  root.LED_RENDER = { renderFrame, rasterText, loadFont };
})(globalThis);
