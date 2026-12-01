(() => {
  'use strict';
  if (customElements.get('wave-color-picker')) return;

  const defaultPresets = [
    { name: 'Coral', hue: 16 },
    { name: 'Amarelo-lima', hue: 67 },
    { name: 'Verde', hue: 119 },
    { name: 'Turquesa', hue: 171 },
    { name: 'Azul', hue: 222 },
    { name: 'Violeta', hue: 274 },
    { name: 'Rosa', hue: 329 }
  ];
  const hueValue = (value) => value !== null && value !== '' && Number.isFinite(Number(value))
    ? Math.round(Math.max(0, Math.min(360, Number(value)))) : 67;

  const template = document.createElement('template');
  template.innerHTML = `
    <style>
      :host { display: block; container-type: inline-size; }
      :host([hidden]) { display: none; }
      *, *::before, *::after { box-sizing: border-box; }
      .studio {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        gap: clamp(14px, 5cqi, 32px);
        padding: clamp(17px, 5cqi, 27px);
        border: 1px solid var(--picker-border, #869383);
        border-radius: var(--picker-radius, var(--ds-radius-lg, 18px));
        background: var(--picker-surface, #0d1b18ee);
        color: var(--picker-text, var(--ds-text-on-dark, #f5f8f4));
        box-shadow: var(--picker-shadow, var(--ds-shadow-high, 0 12px 55px #0005));
        font: 450 .9375rem/1.55 var(--ds-font-sans, system-ui, sans-serif);
      }
      .title {
        margin: 0 0 13px;
        font: 500 clamp(1.56rem, 7cqi, 2.3rem)/1 var(--ds-font-serif, Georgia, serif);
        letter-spacing: -.038em;
      }
      .hue-label {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 8px;
        color: var(--picker-subtle, #cbdbd0);
        font: 600 .75rem/1.35 var(--ds-font-mono, ui-monospace, monospace);
      }
      .hue-input {
        display: block;
        appearance: none;
        width: 100%;
        height: 32px;
        margin: 0 0 5px;
        padding: 0;
        background: transparent;
        cursor: pointer;
      }
      .hue-input::-webkit-slider-runnable-track {
        height: 14px;
        border-radius: 20px;
        border: 1px solid #d5e0d580;
        background: linear-gradient(90deg, #df5669, #e7ad47, #a6c844, #4ac593, #4fc0e0, #8b7def, #d470ac, #df5669);
      }
      .hue-input::-moz-range-track {
        height: 12px;
        border-radius: 20px;
        border: 1px solid #d5e0d580;
        background: linear-gradient(90deg, #df5669, #e7ad47, #a6c844, #4ac593, #4fc0e0, #8b7def, #d470ac, #df5669);
      }
      .hue-input::-webkit-slider-thumb {
        appearance: none;
        width: 20px;
        height: 20px;
        margin-top: -4px;
        border-radius: 50%;
        border: 3px solid white;
        background: hsl(var(--selected-hue) 55% 43%);
        box-shadow: 0 1px 5px #0009;
      }
      .hue-input::-moz-range-thumb {
        width: 16px;
        height: 16px;
        border-radius: 50%;
        border: 3px solid white;
        background: hsl(var(--selected-hue) 55% 43%);
        box-shadow: 0 1px 5px #0009;
      }
      .swatches { display: flex; flex-wrap: wrap; gap: 6px; }
      .swatch {
        display: block;
        width: 28px;
        height: 28px;
        padding: 0;
        border: 1px solid #ffffff55;
        border-radius: 50%;
        background: hsl(var(--swatch-hue) 70% 61%);
        cursor: pointer;
        transition: transform var(--ds-duration-fast, 140ms) var(--ds-ease-enter, ease-out);
      }
      .swatch:not(:disabled):hover { transform: translateY(-2px); }
      .swatch[aria-pressed="true"] { outline: 1px solid #f4f9f0; outline-offset: 2px; }
      :is(.hue-input, .swatch):focus-visible {
        outline: 3px solid var(--picker-focus, var(--ds-accent, #c8f57b));
        outline-offset: 3px;
      }
      :is(.hue-input, .swatch):disabled { opacity: .62; cursor: default; }
      .orb {
        position: relative;
        display: grid;
        place-items: center;
        isolation: isolate;
        overflow: hidden;
        width: clamp(76px, 28cqi, 148px);
        aspect-ratio: 1;
        border-radius: 50%;
        border: 1px solid hsl(var(--selected-hue) 40% 64% / .65);
        background: radial-gradient(circle at 46% 54%, hsl(var(--selected-hue) 62% 38% / .55), transparent 67%), #0a1516;
        box-shadow: inset 0 0 0 8px #0b17176b;
        transition: border-color var(--ds-duration-normal, 200ms);
      }
      .orb::before {
        content: "";
        position: absolute;
        inset: 0;
        background: repeating-linear-gradient(125deg, transparent 0 6px, hsl(var(--selected-hue) 54% 68% / .12) 6px 7px);
        mask-image: radial-gradient(#000, transparent 70%);
      }
      .prism {
        width: 45%;
        aspect-ratio: 1;
        clip-path: polygon(50% 0, 98% 38%, 80% 100%, 20% 100%, 2% 38%);
        background: conic-gradient(from 59deg, #fff8, hsl(var(--selected-hue) 77% 49%), hsl(var(--selected-hue) 62% 19%), hsl(var(--selected-hue) 78% 70%), #fff8);
        transform: rotate(-15deg);
        animation: drift var(--picker-cycle, 6s) ease-in-out infinite;
      }
      :host([paused]) .prism { animation-play-state: paused; }
      :host([hide-preview]) .studio { grid-template-columns: minmax(0, 1fr); }
      :host([hide-preview]) .orb, .swatches[hidden] { display: none; }
      @keyframes drift { 50% { transform: rotate(10deg) translateY(-4%); } }
      @container (width < 300px) {
        .studio { gap: 10px; padding: 14px; }
        .orb { width: 66px; }
        .swatch { width: 26px; height: 26px; }
      }
      @container (width < 225px) {
        .studio { grid-template-columns: minmax(0, 1fr); }
        .orb { display: none; }
      }
      @media (prefers-reduced-motion: reduce) {
        .prism { animation: none; }
        .orb { transition: none; }
        .swatch:not(:disabled):hover { transform: none; }
      }
    </style>
    <div class="studio" part="panel" role="group" aria-labelledby="title">
      <div class="settings">
        <p class="title" id="title" part="title"></p>
        <div class="hue-label"><label for="hue">Matiz</label><output for="hue" aria-hidden="true"></output></div>
        <input id="hue" class="hue-input" part="range" type="range" min="0" max="360" step="1">
        <div class="swatches" part="swatches" role="group" aria-label="Cores prontas"></div>
      </div>
      <div class="orb" part="preview" aria-hidden="true"><div class="prism"></div></div>
    </div>
  `;

  const style = template.content.querySelector('style');
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(style.textContent);
  style.remove();

  class WaveColorPicker extends HTMLElement {
    static observedAttributes = ['hue', 'label', 'disabled'];
    #presets = defaultPresets;
    #studio;
    #input;
    #swatches;
    #label;
    #output;

    constructor() {
      super();
      const shadow = this.attachShadow({ mode: 'open' });
      shadow.adoptedStyleSheets = [sheet];
      shadow.append(template.content.cloneNode(true));
      this.#studio = shadow.querySelector('.studio');
      this.#input = shadow.querySelector('input');
      this.#swatches = shadow.querySelector('.swatches');
      this.#label = shadow.querySelector('.title');
      this.#output = shadow.querySelector('output');
      this.#input.addEventListener('input', event => {
        event.stopPropagation();
        this.#choose(this.#input.value);
      });
      this.#input.addEventListener('change', event => event.stopPropagation());
      this.#swatches.addEventListener('click', event => {
        const swatch = event.target.closest('button');
        if (swatch) this.#choose(swatch.dataset.hue);
      });
    }

    connectedCallback() {
      this.#renderPresets();
      this.#sync();
    }
    attributeChangedCallback() { this.#sync(); }

    get hue() { return hueValue(this.getAttribute('hue')); }
    set hue(value) { this.setAttribute('hue', hueValue(value)); }
    get disabled() { return this.hasAttribute('disabled'); }
    set disabled(value) { this.toggleAttribute('disabled', Boolean(value)); }
    get presets() { return this.#presets.map(preset => ({ ...preset })); }
    set presets(items) {
      if (!Array.isArray(items)) return;
      this.#presets = items
        .filter(item => item && typeof item.name === 'string' && item.name.trim() && Number.isFinite(item.hue))
        .map(item => ({ name: item.name.trim(), hue: hueValue(item.hue) }));
      this.#renderPresets();
      this.#sync();
    }

    #choose(value) {
      if (this.disabled) return;
      this.hue = value;
      this.dispatchEvent(new CustomEvent('hue-change', {
        detail: { hue: this.hue },
        bubbles: true,
        composed: true
      }));
    }

    #renderPresets() {
      const buttons = this.#presets.map(({ name, hue }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'swatch';
        button.dataset.hue = hue;
        button.setAttribute('aria-label', name);
        button.style.setProperty('--swatch-hue', hue);
        return button;
      });
      this.#swatches.replaceChildren(...buttons);
      this.#swatches.hidden = !buttons.length;
    }

    #sync() {
      const angle = this.hue;
      this.#label.textContent = this.getAttribute('label')?.trim() || 'Cor do fundo';
      this.#input.value = angle;
      this.#input.disabled = this.disabled;
      this.#input.setAttribute('aria-valuetext', String(angle) + ' graus');
      this.#output.textContent = String(angle) + '°';
      this.#studio.style.setProperty('--selected-hue', angle);
      for (const button of this.#swatches.children) {
        button.setAttribute('aria-pressed', String(Number(button.dataset.hue) === angle));
        button.disabled = this.disabled;
      }
    }
  }

  customElements.define('wave-color-picker', WaveColorPicker);
})();
