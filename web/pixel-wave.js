(() => {
  'use strict';
  if (customElements.get('pixel-wave')) return;

  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const wrap = (value, limit) => ((value % limit) + limit) % limit;
  const numeric = (value, fallback, min, max) => {
    const number = value == null || value === '' ? NaN : Number(value);
    return Number.isFinite(number) ? clamp(number, min, max) : fallback;
  };
  const spectrum = Array.from({ length: 360 }, (_, angle) =>
    [5, 3, 1].map(channel => {
      const x = (channel + angle / 60) % 6;
      return Math.round(255 * (1 - .82 * Math.max(0, Math.min(x, 4 - x, 1))));
    })
  );

  function band(distance, width) {
    const falloff = Math.max(0, 1 - Math.abs(distance) / width);
    return falloff * falloff * (3 - 2 * falloff);
  }

  function makeGrid(bitmap, context, width, height, size) {
    const columns = Math.ceil(width / size);
    const rows = Math.ceil(height / size);
    bitmap.width = columns;
    bitmap.height = rows;
    const cells = columns * rows;
    const diagonal = new Float32Array(cells);
    const shade = new Float32Array(cells);
    const grain = new Float32Array(cells);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < columns; x++) {
        const u = x / columns;
        const v = y / rows;
        const index = y * columns + x;
        diagonal[index] = .81 * u + .19 * v + .105 * Math.sin(v * 3.7 + u * 3.2);
        const shadow = 1 - .68 * Math.exp(-24 * ((u - .73) ** 2 + (v - .11) ** 2));
        shade[index] = shadow * (.53 + .47 * Math.sin(Math.PI * (.14 + .79 * v)));
        grain[index] = (bayer[(y % 4) * 4 + x % 4] + .5) / 16;
      }
    }
    return { width, height, size, columns, rows, diagonal, shade, grain, image: context.createImageData(columns, rows) };
  }

  class PixelWave extends HTMLElement {
    static observedAttributes = ['hue', 'speed', 'intensity', 'pixel-size', 'cycle', 'paused', 'autoplay'];
    #canvas = document.createElement('canvas');
    #bitmap = document.createElement('canvas');
    #context = this.#canvas.getContext('2d', { alpha: false });
    #bitmapContext = this.#bitmap.getContext('2d');
    #motion = matchMedia('(prefers-reduced-motion: reduce)');
    #resize = new ResizeObserver(() => this.#resizeCanvas());
    #motionChanged = () => {
      this.#motionOverride = false;
      this.#lastTime = 0;
      this.#requestFrame();
    };
    #grid;
    #frame = 0;
    #lastTime = 0;
    #lastPaint = -Infinity;
    #needsPaint = true;
    #progress = 0;
    #hue = 67;
    #anchor = 0;
    #motionOverride = false;

    constructor() {
      super();
      const shadow = this.attachShadow({ mode: 'open' });
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(`
        :host {
          display: block;
          position: relative;
          overflow: hidden;
          block-size: var(--wave-height, auto);
          aspect-ratio: var(--wave-ratio, 800 / 428);
          border-radius: var(--wave-radius, 0);
          background: var(--wave-background, #060805);
        }
        :host([hidden]) { display: none; }
        canvas { position: absolute; inset: 0; display: block; width: 100%; height: 100%; }
      `);
      this.#canvas.setAttribute('aria-hidden', 'true');
      shadow.adoptedStyleSheets = [sheet];
      shadow.append(this.#canvas);
    }

    connectedCallback() {
      this.#resize.observe(this);
      this.#motion.addEventListener('change', this.#motionChanged);
      this.#resizeCanvas();
    }

    disconnectedCallback() {
      this.#resize.disconnect();
      this.#motion.removeEventListener('change', this.#motionChanged);
      cancelAnimationFrame(this.#frame);
      this.#frame = 0;
      this.#lastTime = 0;
    }

    attributeChangedCallback(name, previous, value) {
      if (previous === value) return;
      if (name === 'hue') {
        this.#hue = numeric(value, 67, 0, 360);
        this.#anchor = this.#progress;
      }
      if (name === 'paused') this.#lastTime = 0;
      this.#requestFrame();
    }

    get progress() { return this.#progress; }
    set progress(value) {
      this.#progress = numeric(value, 0, 0, 1);
      this.#requestFrame();
    }

    get hue() { return this.#hue; }
    set hue(value) {
      const angle = numeric(value, 67, 0, 360);
      if (this.getAttribute('hue') !== String(angle)) this.setAttribute('hue', angle);
      else {
        this.#hue = angle;
        this.#anchor = this.#progress;
        this.#requestFrame();
      }
    }

    get speed() { return numeric(this.getAttribute('speed'), 1, .1, 4); }
    set speed(value) { this.setAttribute('speed', numeric(value, 1, .1, 4)); }

    get intensity() { return numeric(this.getAttribute('intensity'), 1, 0, 2); }
    set intensity(value) { this.setAttribute('intensity', numeric(value, 1, 0, 2)); }

    get paused() {
      return this.hasAttribute('paused') || (this.#motion.matches && !this.#motionOverride && !this.hasAttribute('autoplay'));
    }

    play() {
      this.#motionOverride = true;
      this.removeAttribute('paused');
      this.#requestFrame();
    }

    pause() { this.setAttribute('paused', ''); }

    // External playback, such as a shared timeline, can set a frame atomically.
    setFrame(progress, { hue = this.#hue, anchor = 0 } = {}) {
      this.#progress = numeric(progress, 0, 0, 1);
      this.#hue = numeric(hue, 67, 0, 360);
      this.#anchor = numeric(anchor, 0, 0, 1);
      this.#requestFrame();
    }

    #resizeCanvas() {
      const { width, height } = this.getBoundingClientRect();
      if (!width || !height) return;
      const scale = Math.min(1, 1500 / Math.max(width, height));
      const canvasWidth = Math.max(1, Math.round(width * scale));
      const canvasHeight = Math.max(1, Math.round(height * scale));
      if (this.#canvas.width !== canvasWidth || this.#canvas.height !== canvasHeight) {
        this.#canvas.width = canvasWidth;
        this.#canvas.height = canvasHeight;
      }
      this.#requestFrame();
    }

    #requestFrame() {
      this.#needsPaint = true;
      if (this.isConnected && !this.#frame) this.#frame = requestAnimationFrame(this.#tick);
    }

    #tick = now => {
      this.#frame = 0;
      const running = !this.paused;
      if (running && this.#lastTime) {
        const cycle = numeric(this.getAttribute('cycle'), 12, 1, 120);
        const elapsed = Math.min(70, now - this.#lastTime);
        this.#progress = (this.#progress + elapsed * this.speed / (cycle * 1000)) % 1;
      }
      this.#lastTime = running ? now : 0;
      if ((running || this.#needsPaint) && (!running || now - this.#lastPaint >= 27)) {
        this.#render();
        this.#needsPaint = false;
        this.#lastPaint = now;
      }
      if (running && this.isConnected) this.#frame = requestAnimationFrame(this.#tick);
    };

    #render() {
      const context = this.#context;
      const bitmapContext = this.#bitmapContext;
      if (!context || !bitmapContext) return;
      const { width, height } = this.#canvas;
      const size = numeric(this.getAttribute('pixel-size'), 4, 2, 16);
      const grid = this.#grid;
      if (!grid || grid.width !== width || grid.height !== height || grid.size !== size) {
        this.#grid = makeGrid(this.#bitmap, bitmapContext, width, height, size);
      }
      const { columns, rows, diagonal, shade, grain, image } = this.#grid;
      const { data } = image;
      const progress = this.#progress;
      const front = ((progress + .36) % 1) * 1.98 - .46;
      const following = ((progress + .86) % 1) * 1.98 - .46;
      const rotation = (progress - this.#anchor) * 360 + this.#hue;
      const intensity = this.intensity;
      for (let i = 0; i < diagonal.length; i++) {
        const first = diagonal[i] - front;
        const second = diagonal[i] - following;
        const strong = band(first, .36);
        const soft = band(second, .39) * .72;
        const light = strong + soft;
        const energy = light * shade[i] * intensity;
        const dither = Math.min(1, (Math.floor(energy * 9 + grain[i]) + .04) / 9);
        const firstHue = spectrum[wrap(Math.floor(rotation - first * 166), 360)];
        const secondHue = spectrum[wrap(Math.floor(rotation + 50 - second * 130), 360)];
        const weight = light > .0001 ? strong / light : 0;
        const offset = i * 4;
        data[offset] = 6 + dither * (secondHue[0] + (firstHue[0] - secondHue[0]) * weight);
        data[offset + 1] = 8 + dither * (secondHue[1] + (firstHue[1] - secondHue[1]) * weight);
        data[offset + 2] = 5 + dither * (secondHue[2] + (firstHue[2] - secondHue[2]) * weight);
        data[offset + 3] = 255;
      }
      bitmapContext.putImageData(image, 0, 0);
      context.imageSmoothingEnabled = false;
      context.drawImage(this.#bitmap, 0, 0, width, height);
      context.beginPath();
      context.lineWidth = 1;
      context.strokeStyle = '#070a08a6';
      for (let i = 1; i < columns; i++) {
        const x = Math.floor(i * width / columns) + .5;
        context.moveTo(x, 0);
        context.lineTo(x, height);
      }
      for (let i = 1; i < rows; i++) {
        const y = Math.floor(i * height / rows) + .5;
        context.moveTo(0, y);
        context.lineTo(width, y);
      }
      context.stroke();
    }
  }

  customElements.define('pixel-wave', PixelWave);
})();
