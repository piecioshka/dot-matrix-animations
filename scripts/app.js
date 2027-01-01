(function (root) {
  const { LED, LED_RENDER, LED_TEXT } = root;
  const { renderFrame, rasterText, loadFont } = LED_RENDER;
  const LOOP_GAP = 0.7;
  const FORMATS = {
    header: { aspect: 12 / 5, width: 1920, height: 800 },
    wide: { aspect: 16 / 9, width: 1920, height: 1080 },
    square: { aspect: 1, width: 1080, height: 1080 },
    story: { aspect: 9 / 16, width: 1080, height: 1920 },
  };
  const now = new Date();
  const YEAR = String(now.getFullYear() + (now.getMonth() >= 10 ? 1 : 0));

  const $ = (selector) => document.querySelector(selector);
  const store = {
    get(key) {
      try {
        return localStorage.getItem(`dot-matrix-animations:${key}`);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(`dot-matrix-animations:${key}`, value);
      } catch {
        // Preferences are optional.
      }
    },
  };

  let language = store.get('lang') === 'pl' ? 'pl' : 'en';
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let recording = false;
  let editorPlayer = null;
  let editorOptions = null;
  const players = [];

  const t = (key) => LED_TEXT[language][key];
  const themeName = () => document.documentElement.dataset.theme;
  const findScene = (id) => LED.SCENES.find((scene) => scene.id === id);
  const randomSeed = () => 1 + Math.floor(Math.random() * 999999);

  // ---------- players ----------

  function createPlayer(canvas, scene, options) {
    return {
      canvas,
      options,
      animation: LED.createAnimation(scene, options, rasterText),
      time: paused ? scene.poster : 0,
      visible: false,
      dirty: true,
    };
  }

  function fitCanvas(player) {
    const { canvas } = player;
    const ratio = Math.min(2, devicePixelRatio || 1);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (!width || (canvas.width === width && canvas.height === height)) return;
    canvas.width = width;
    canvas.height = height;
    player.dirty = true;
  }

  function paint(player) {
    renderFrame(
      player.canvas,
      player.animation,
      player.time,
      player.options,
      themeName(),
    );
    player.dirty = false;
  }

  let last = performance.now();
  function tick(time) {
    const delta = Math.min(0.1, (time - last) / 1000);
    last = time;
    for (const player of [...players, editorPlayer]) {
      if (!player || !player.visible) continue;
      if (!paused) {
        player.time = (player.time + delta) % (LED.DURATION + LOOP_GAP);
      }
      if (!paused || player.dirty) paint(player);
    }
    requestAnimationFrame(tick);
  }

  const byCanvas = (canvas) =>
    [...players, editorPlayer].find((p) => p && p.canvas === canvas);
  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      const player = byCanvas(entry.target);
      if (player) player.visible = entry.isIntersecting;
    }
  });
  const sizes = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const player = byCanvas(entry.target);
      if (player) fitCanvas(player);
    }
  });

  // ---------- gallery ----------

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function fillTile(tile, scene, index) {
    const canvas = createElement('canvas', 'tile-canvas');
    canvas.setAttribute('aria-hidden', 'true');
    const caption = createElement('div', 'caption');
    const name = createElement('h2', 'title js-tile-title');
    const description = createElement('p', 'description js-tile-description');
    caption.append(name, description);
    tile.dataset.scene = scene.id;
    tile.append(canvas, caption);
    const options = {
      seed: 2027 + index,
      text: YEAR,
      palette: 'original',
      density: 1,
      detail: 1,
      aspect: FORMATS.header.aspect,
    };
    tile.href = editorHash({ ...options, scene: scene.id, format: 'header' });
    const player = createPlayer(canvas, scene, options);
    players.push(player);
    visibility.observe(canvas);
    sizes.observe(canvas);
  }

  function buildGallery() {
    const grid = $('.js-grid');
    LED.SCENES.forEach((scene, index) => {
      const tile = createElement('a', 'tile');
      fillTile(tile, scene, index);
      grid.append(tile);
    });
  }

  function openRandom() {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const scene = pick(LED.SCENES.slice(1)).id;
    location.hash = editorHash({
      scene,
      seed: randomSeed(),
      text: YEAR,
      palette: pick(Object.keys(LED.PALETTES)),
      format: 'header',
      density: pick([0.7, 1, 1.3, 1.6]),
      detail: pick([0.8, 1, 1.2, 1.4]),
    });
  }

  // ---------- editor: every setting lives in the address, so links are shareable ----------

  function editorHash({ scene, seed, text, palette, format, density, detail }) {
    const query = new URLSearchParams({
      seed,
      text,
      palette,
      format,
      density,
      detail,
    });
    return `#/${scene}?${query}`;
  }

  function parseNumber(value, fallback, min, max) {
    const number = Number.parseFloat(value);
    return Number.isFinite(number) ? LED.clamp(number, min, max) : fallback;
  }

  function parseHash() {
    const [path, search = ''] = location.hash.replace(/^#\/?/, '').split('?');
    if (!findScene(path)) return null;
    const query = new URLSearchParams(search);
    const known = (value, set, fallback) =>
      Object.hasOwn(set, value || '') ? value : fallback;
    return {
      scene: path,
      seed: Math.floor(parseNumber(query.get('seed'), 2027, 1, 999999)),
      text: (query.get('text') ?? YEAR).slice(0, 24),
      palette: known(query.get('palette'), LED.PALETTES, 'original'),
      format: known(query.get('format'), FORMATS, 'header'),
      density: parseNumber(query.get('density'), 1, 0.3, 2),
      detail: parseNumber(query.get('detail'), 1, 0.7, 1.8),
    };
  }

  const toRenderOptions = (options) => ({
    ...options,
    aspect: FORMATS[options.format].aspect,
  });

  function updateEditor(changes, restart = false) {
    const next = { ...editorOptions, ...changes };
    history.replaceState(null, '', editorHash(next));
    $('.js-status').textContent = '';
    showEditor(next, restart);
  }

  function showEditor(options, restart) {
    const canvas = $('.js-stage-canvas');
    const scene = findScene(options.scene);
    const previous = editorPlayer;
    editorOptions = options;
    editorPlayer = createPlayer(canvas, scene, toRenderOptions(options));
    if (previous && !restart) editorPlayer.time = previous.time;
    editorPlayer.visible = true;
    $('.js-stage').dataset.format = options.format;
    fitCanvas(editorPlayer);
    const form = $('.js-controls');
    for (const name of [
      'scene',
      'text',
      'palette',
      'format',
      'density',
      'detail',
    ]) {
      const field = form.elements[name];
      if (field.value !== String(options[name])) field.value = options[name];
    }
    const [title, description] = t('scenes')[options.scene];
    $('.js-editor-title').textContent = title;
    $('.js-editor-description').textContent = description;
    canvas.setAttribute('aria-label', `${title}. ${description}`);
    document.title = `${title} | Dot Matrix Animations`;
  }

  function route() {
    const options = parseHash();
    const wasEditor = !$('.js-editor').hidden;
    $('.js-gallery').hidden = Boolean(options);
    $('.js-editor').hidden = !options;
    if (options) {
      showEditor(options, true);
      scrollTo(0, 0);
      if (!wasEditor) $('.js-editor-title').focus({ preventScroll: true });
      return;
    }
    editorPlayer = null;
    document.title = 'Dot Matrix Animations';
  }

  // ---------- export ----------

  function exportCanvas() {
    const canvas = document.createElement('canvas');
    const { width, height } = FORMATS[editorOptions.format];
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function save(blob, extension) {
    const { scene, seed } = editorOptions;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${scene}-${seed}.${extension}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    $('.js-status').textContent = `${t('saved')} ${link.download}`;
  }

  function saveImage() {
    const canvas = exportCanvas();
    const { animation, options, time } = editorPlayer;
    renderFrame(canvas, animation, time, options, themeName());
    canvas.toBlob((blob) => save(blob, 'png'));
  }

  function videoType() {
    if (!root.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
      return null;
    }
    return (
      ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm'].find((type) =>
        MediaRecorder.isTypeSupported(type),
      ) || null
    );
  }

  function setRecording(value) {
    recording = value;
    const button = $('.js-video');
    button.disabled = value;
    button.setAttribute('aria-busy', String(value));
    button.textContent = t(value ? 'recording' : 'video');
  }

  // Records in real time from a separate canvas, so the result has full
  // resolution regardless of the window size.
  async function saveVideo() {
    if (recording) return;
    const mimeType = videoType();
    if (!mimeType) {
      $('.js-status').textContent = t('noVideo');
      return;
    }
    setRecording(true);
    $('.js-status').textContent = '';
    const canvas = exportCanvas();
    const options = toRenderOptions(editorOptions);
    const scene = findScene(editorOptions.scene);
    const animation = LED.createAnimation(scene, options, rasterText);
    const theme = themeName();
    renderFrame(canvas, animation, 0, options, theme);
    const recorder = new MediaRecorder(canvas.captureStream(60), {
      mimeType,
      videoBitsPerSecond: 14_000_000,
    });
    const chunks = [];
    recorder.addEventListener('dataavailable', (event) =>
      chunks.push(event.data),
    );
    const stopped = new Promise((resolve, reject) => {
      recorder.addEventListener('stop', resolve);
      recorder.addEventListener('error', () => reject(recorder.error));
    });
    try {
      recorder.start();
      const start = performance.now();
      const step = () => {
        const time = (performance.now() - start) / 1000;
        renderFrame(canvas, animation, time, options, theme);
        if (time < LED.DURATION) requestAnimationFrame(step);
        else recorder.stop();
      };
      requestAnimationFrame(step);
      await stopped;
      const extension = mimeType.startsWith('video/mp4') ? 'mp4' : 'webm';
      save(new Blob(chunks, { type: mimeType }), extension);
    } catch {
      $('.js-status').textContent = t('noVideo');
    } finally {
      setRecording(false);
    }
  }

  // ---------- page chrome ----------

  function fillSelect(name, labels) {
    const select = $('.js-controls').elements[name];
    const { value } = select;
    select.replaceChildren(
      ...Object.entries(labels).map(([key, label]) => {
        const text = Array.isArray(label) ? label[0] : label;
        return new Option(text, key);
      }),
    );
    if (value) select.value = value;
  }

  function applyLanguage() {
    document.documentElement.lang = language;
    for (const element of document.querySelectorAll('[data-i18n]')) {
      element.textContent = t(element.dataset.i18n);
    }
    for (const tile of document.querySelectorAll('[data-scene]')) {
      const [title, description] = t('scenes')[tile.dataset.scene];
      tile.querySelector('.js-tile-title').textContent = title;
      tile.querySelector('.js-tile-description').textContent = description;
    }
    fillSelect('scene', t('scenes'));
    fillSelect('palette', t('palettes'));
    fillSelect('format', t('formats'));
    const languageButton = $('.js-language');
    languageButton.textContent = language === 'en' ? '🇬🇧' : '🇵🇱';
    languageButton.title = t('switchLanguage');
    languageButton.setAttribute('aria-label', t('switchLanguage'));
    $('.js-theme').title = t('switchTheme');
    $('.js-theme').setAttribute('aria-label', t('switchTheme'));
    $('.js-pause').textContent = t(paused ? 'play' : 'pause');
    setRecording(recording);
    if (editorOptions && !$('.js-editor').hidden) {
      showEditor(editorOptions, false);
    }
  }

  function togglePause() {
    paused = !paused;
    $('.js-pause').textContent = t(paused ? 'play' : 'pause');
  }

  function toggleTheme() {
    const next = themeName() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    store.set('theme', next);
    for (const player of [...players, editorPlayer]) {
      if (player) player.dirty = true;
    }
  }

  const shuffle = () => {
    if (editorPlayer) updateEditor({ seed: randomSeed() }, true);
  };

  function onKey(event) {
    const typing = event.target.closest('input:not([type=range]), select');
    const modified = event.metaKey || event.ctrlKey || event.altKey;
    if (typing || modified || event.repeat || $('.js-help').open) return;
    const actions = {
      p: togglePause,
      r: shuffle,
      d: toggleTheme,
      '?': () => $('.js-help').showModal(),
    };
    const action = actions[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    action();
  }

  function bind() {
    $('.js-pause').addEventListener('click', togglePause);
    $('.js-theme').addEventListener('click', toggleTheme);
    $('.js-language').addEventListener('click', () => {
      language = language === 'en' ? 'pl' : 'en';
      store.set('lang', language);
      applyLanguage();
    });
    $('.js-random').addEventListener('click', openRandom);
    $('.js-shuffle').addEventListener('click', shuffle);
    $('.js-video').addEventListener('click', saveVideo);
    $('.js-image').addEventListener('click', saveImage);
    const form = $('.js-controls');
    form.addEventListener('submit', (event) => event.preventDefault());
    form.addEventListener('input', ({ target }) => {
      const value =
        target.type === 'range' ? Number(target.value) : target.value;
      updateEditor({ [target.name]: value }, target.name === 'scene');
    });
    document.addEventListener('keydown', onKey);
    addEventListener('hashchange', route);
    sizes.observe($('.js-stage-canvas'));
  }

  // Canvas text needs the font before the first frame is rasterized.
  loadFont().then(() => {
    buildGallery();
    applyLanguage();
    bind();
    route();
    requestAnimationFrame(tick);
  });
})(globalThis);
