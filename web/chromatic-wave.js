(() => {
  const vertex = `attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }`;
  const fragment = `
    precision highp float;
    uniform vec2 resolution;
    uniform float seconds;
    uniform float rotation;

    float ordered(vec2 point) {
      vec2 cell = floor(point);
      return fract(cell.x * .5 + cell.y * cell.y * .75);
    }
    vec3 palette(float tone) {
      vec3 wine = vec3(.50, .03, .26), magenta = vec3(.68, .06, .62);
      vec3 violet = vec3(.34, .05, .74), indigo = vec3(.13, .05, .62);
      if (tone < .33) return mix(wine, magenta, tone / .33);
      if (tone < .66) return mix(magenta, violet, (tone - .33) / .33);
      return mix(violet, indigo, (tone - .66) / .34);
    }
    void main() {
      vec2 cell = gl_FragCoord.xy;
      vec2 uv = cell / resolution;
      vec2 field = cell * 2.4 / max(resolution.x, resolution.y);
      float time = seconds * .1;
      field += .42 * vec2(sin(field.y * 2.3 + time * 1.3), cos(field.x * 1.9 - time));
      field += .24 * vec2(sin(field.y * 4.1 - time * .8), cos(field.x * 3.7 + time * 1.1));
      float firstWave = sin(field.x * 2.1 - field.y * 1.5 + time * 1.5);
      float secondWave = sin(field.x * 1.1 + field.y * 2.4 - time);
      float light = smoothstep(-.75, .95, .6 * firstWave + .4 * secondWave) * (.82 + .18 * uv.y);
      float tone = clamp(uv.x * .95 + .14 * sin(field.y * 1.7 + time), 0., 1.);
      float noise = ordered(cell) + ordered(cell / 2.) / 4. + ordered(cell / 4.) / 16.;
      float tint = clamp(floor(tone * 6. + noise) / 6., 0., 1.);
      float brightness = clamp(floor(light * 5. + noise) / 5., 0., 1.);
      vec3 color = palette(tint) * brightness * 1.45;
      float sparks = smoothstep(.62, 1., light) * .55;
      color += vec3(.34, .1, .26) * step(1. - sparks, noise) + vec3(.016, 0., .03);
      vec3 axis = vec3(.57735);
      color = color * cos(rotation) + cross(axis, color) * sin(rotation)
        + axis * dot(axis, color) * (1. - cos(rotation));
      gl_FragColor = vec4(clamp(color, 0., 1.), 1.);
    }`;

  const style = new CSSStyleSheet();
  style.replaceSync(`
    :host { display:block; overflow:hidden; background:linear-gradient(110deg,#3d0a2c,#5a0f6e 35%,#2c0d78 70%,#120a4a); }
    :host([data-fallback]) { background: radial-gradient(ellipse at 63% 18%, #921280, transparent 51%), radial-gradient(ellipse at 82% 21%,#4015b8, transparent 51%), linear-gradient(125deg,#09040d,#380721 43%,#10062a); background-size:140% 145%; animation: color-current-fallback 19s linear alternate infinite; }
    :host([data-fallback][data-still]) { animation-play-state: paused; }
    @keyframes color-current-fallback { from { background-position:0% 15%; } to { background-position:100% 80%; } }
    canvas,.mesh { position:absolute; inset:0; display:block; width:100%; height:100%; }
    canvas { image-rendering:pixelated; }
    :host([data-fallback]) canvas { visibility:hidden; }
    .mesh { background-image:linear-gradient(to right,#0007 1px,transparent 1px),linear-gradient(to bottom,#0007 1px,transparent 1px); background-size:4px 4px; }
  `);

  function initialize(gl) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return null;
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'position');
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(position);
    return ['resolution', 'seconds', 'rotation'].map((name) => gl.getUniformLocation(program, name));
  }

  class ChromaticWave extends HTMLElement {
    static observedAttributes = ['shift', 'paused', 'autoplay'];
    #canvas = document.createElement('canvas');
    #gl;
    #uniforms;
    #raf = 0;
    #painted = 0;
    #time = 40;
    #startedAt;
    #angle = 0;
    #visible = true;
    #override = false;
    #motion = matchMedia('(prefers-reduced-motion: reduce)');
    #resize = new ResizeObserver(() => this.#resizeCanvas());
    #intersection = new IntersectionObserver(([entry]) => {
      this.#visible = entry.isIntersecting;
      this.#schedule();
    });

    constructor() {
      super();
      const mesh = document.createElement('div');
      mesh.className = 'mesh';
      const root = this.attachShadow({ mode: 'open' });
      root.adoptedStyleSheets = [style];
      root.append(this.#canvas, mesh);
      this.#canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        this.#uniforms = null;
        this.setAttribute('data-fallback', '');
        this.#schedule();
      });
      this.#canvas.addEventListener('webglcontextrestored', () => this.#setup());
    }

    connectedCallback() {
      this.#resize.observe(this);
      this.#intersection.observe(this);
      this.#motion.addEventListener('change', this.#handleMotion);
      document.addEventListener('visibilitychange', this.#schedule);
      this.#setup();
    }

    disconnectedCallback() {
      this.#resize.disconnect();
      this.#intersection.disconnect();
      this.#motion.removeEventListener('change', this.#handleMotion);
      document.removeEventListener('visibilitychange', this.#schedule);
      this.#schedule();
    }

    attributeChangedCallback() { if (this.isConnected) { this.#paint(); this.#schedule(); } }
    get paused() { return this.hasAttribute('paused') || (this.#motion.matches && !this.#override && !this.hasAttribute('autoplay')); }
    get shift() { return Number(this.getAttribute('shift')) || 0; }
    set shift(value) { this.setAttribute('shift', String(value)); }
    play() { this.#override = true; this.removeAttribute('paused'); this.#schedule(); }
    pause() { this.setAttribute('paused', ''); }
    #handleMotion = () => { this.#override = false; this.#paint(); this.#schedule(); };

    #setup() {
      this.#gl = this.#canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
      this.#uniforms = this.#gl ? initialize(this.#gl) : null;
      this.toggleAttribute('data-fallback', !this.#uniforms);
      this.#resizeCanvas();
      this.#schedule();
    }

    #resizeCanvas() {
      const { clientWidth, clientHeight } = this;
      if (!clientWidth || !clientHeight) return;
      this.#canvas.width = Math.ceil(clientWidth / 4);
      this.#canvas.height = Math.ceil(clientHeight / 4);
      this.#gl?.viewport(0, 0, this.#canvas.width, this.#canvas.height);
      this.#paint();
    }

    #paint(now = performance.now()) {
      this.#angle += this.paused ? this.shift - this.#angle : ((this.shift - this.#angle + 540) % 360 - 180) * .22;
      if (!this.#uniforms) {
        this.style.filter = this.shift ? `hue-rotate(${this.shift}deg)` : '';
        return;
      }
      if (this.style.filter) this.style.removeProperty('filter');
      const gl = this.#gl;
      const [resolution, seconds, rotation] = this.#uniforms;
      gl.uniform2f(resolution, this.#canvas.width, this.#canvas.height);
      gl.uniform1f(seconds, this.#time + (this.#startedAt === undefined ? 0 : Math.max(0, now - this.#startedAt) / 1000));
      gl.uniform1f(rotation, this.#angle * Math.PI / 180);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    #schedule = () => {
      const visible = this.isConnected && this.#visible && !document.hidden && !this.paused;
      if (!this.#uniforms) this.toggleAttribute('data-still', !visible);
      const running = visible && Boolean(this.#uniforms);
      if (running) {
        this.#startedAt ??= performance.now();
        if (!this.#raf) this.#raf = requestAnimationFrame(this.#tick);
      } else {
        if (this.#startedAt !== undefined) this.#time += (performance.now() - this.#startedAt) / 1000;
        this.#startedAt = undefined;
        cancelAnimationFrame(this.#raf);
        this.#raf = 0;
      }
    };

    #tick = (now) => {
      this.#raf = 0;
      if (now - this.#painted >= 1000 / 24) { this.#paint(now); this.#painted = now; }
      this.#schedule();
    };
  }

  customElements.define('chromatic-wave', ChromaticWave);
})();
