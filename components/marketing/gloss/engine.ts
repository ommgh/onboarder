import { BAKE, LIGHT, VERT } from "./shader";

/*
  One WebGL context for the page. Each varnished element owns a canvas that scrolls with
  the DOM, so the varnish can never drift from the text it covers; only the lighting is
  recomputed, and only while the lamp or the page moves.

  Visible elements are packed onto one surface and shaded in one pass. Getting each
  element its piece:
    present  Chromium. The context lives on an OffscreenCanvas; the frame is handed over
             as a GPU texture, cropped on the GPU, and shown by each element's
             `bitmaprenderer` canvas: no readback (the path Flutter Web uses on Chrome).
    copy     Everyone else, where transferToImageBitmap reads pixels back anyway: the
             surface is drawn into each element's 2D canvas.

  Work is kept off the hot path:
    - Varnish is laid (mask, blur, normals baked on the GPU) once per size, lazily, only
      for elements near the viewport, a few milliseconds per frame.
    - A frame only shades lighting from the baked map.
    - Under load the lamp keeps following but is shaded at lower resolution while it
      moves, then once more at full resolution when it comes to rest. The device is
      re-measured continuously, so a slow moment (a page loading) never sticks.
*/

type RGB = readonly [number, number, number];

export type Ink = "pine" | "bone" | "lime" | "blind" | "blind-deep";

/*
  `glow` is the reflected lamp. On bone board it must stay dark enough to read against the
  board (3:1), so pine varnish reflects sage rather than white.
*/
const INKS: Record<
  Ink,
  {
    lo: RGB;
    hi: RGB;
    glow: RGB;
    shade: number;
    blind: number;
    deep?: number;
  }
> = {
  pine: {
    lo: [0.11, 0.225, 0.168],
    hi: [0.15, 0.295, 0.222],
    glow: [0.41, 0.57, 0.48],
    shade: 0.2,
    blind: 0,
  },
  bone: {
    lo: [0.89, 0.875, 0.84],
    hi: [0.93, 0.915, 0.885],
    glow: [1, 1, 0.99],
    shade: 0.5,
    blind: 0,
  },
  lime: {
    lo: [0.75, 0.95, 0.34],
    hi: [0.8, 1, 0.376],
    glow: [0.95, 1, 0.8],
    shade: 0.24,
    blind: 0,
  },
  blind: {
    lo: [0, 0, 0],
    hi: [0, 0, 0],
    glow: [1, 1, 1],
    shade: 0.34,
    blind: 1,
    deep: 0.1,
  },
  // For shapes that have to be read as shapes: unlit gloss goes deeper than the board.
  "blind-deep": {
    lo: [0, 0, 0],
    hi: [0, 0, 0],
    glow: [1, 1, 1],
    shade: 0.2,
    blind: 1,
    deep: 0.36,
  },
};

export type Paint = (
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
) => void;

export type GlossSpec = {
  ink: Ink;
  /** Varnish thickness multiplier. */
  thickness: number;
  /** Stroke-scale of the shape, css px; sets how wide shoulder and dome are. */
  gauge: number;
  maxDpr: number;
  paint: Paint;
};

type Item = {
  canvas: HTMLCanvasElement;
  host: HTMLElement;
  out: CanvasRenderingContext2D | ImageBitmapRenderingContext;
  getSpec: () => GlossSpec;
  spec: GlossSpec | null;
  /** Baked surface: coverage, normal, blur. */
  map: WebGLTexture | null;
  /** css px */
  w: number;
  h: number;
  /** device px */
  W: number;
  H: number;
  dpr: number;
  near: boolean;
  lit: boolean;
  /** Last frame shown, so a late crop never replaces a newer one. */
  seq: number;
};

type Gl = WebGLRenderingContext;
type Surface = HTMLCanvasElement | OffscreenCanvas;
type Uniforms = Record<string, WebGLUniformLocation | null>;

/** Far enough that only the offset shadow lands on the canvas. */
const OFFSTAGE = 20000;
/** Render scales for frames in motion. Rest is always full resolution. */
const LEVELS = [1, 0.75, 0.55];
/** Milliseconds per frame spent laying varnish, at most. */
const PRESS_BUDGET = 6;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

function canPresent() {
  const ua = (
    navigator as Navigator & {
      userAgentData?: { brands?: Array<{ brand: string }> };
    }
  ).userAgentData;
  return (
    typeof OffscreenCanvas !== "undefined" &&
    "ImageBitmapRenderingContext" in window &&
    !!ua?.brands?.some((b) => b.brand === "Chromium")
  );
}

class Engine {
  private surface: Surface;
  private gl!: Gl;
  private present: boolean;
  private maxTex = 4096;
  private bake!: { prog: WebGLProgram; u: Uniforms };
  private light!: { prog: WebGLProgram; u: Uniforms };
  private fb: WebGLFramebuffer | null = null;
  private scratchTex: WebGLTexture | null = null;
  private scratch = document.createElement("canvas");

  private items = new Map<HTMLCanvasElement, Item>();
  private queue = new Set<Item>();
  private io: IntersectionObserver;
  private still = matchMedia("(prefers-reduced-motion: reduce)");

  private raf = 0;
  private dirty = false;
  private dead = false;
  private born = 0;
  private pointer: { x: number; y: number } | null = null;
  private tilt: { x: number; y: number } | null = null;
  private lamp = { x: -400, y: 180 };
  private scrolledAt = -1e9;

  // Governor
  private looping = false;
  private last = 0;
  private pace = 16;
  private paced = 0;
  private level = 0;
  private halve = false;
  private tick = 0;
  private lastScale = 1;
  private quietUntil = 0;
  private seq = 0;

  constructor() {
    this.present = canPresent();
    let surface: Surface = this.present
      ? new OffscreenCanvas(1, 1)
      : document.createElement("canvas");
    const opts: WebGLContextAttributes = {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    };
    let gl = surface.getContext("webgl", opts) as Gl | null;
    if (!gl && this.present) {
      this.present = false;
      surface = document.createElement("canvas");
      gl = surface.getContext("webgl", opts) as Gl | null;
    }
    if (!gl) throw new Error("WebGL unavailable");
    this.surface = surface;
    this.gl = gl;
    this.setup();
    this.io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const item = this.items.get(e.target as HTMLCanvasElement);
          if (item) item.near = e.isIntersecting;
        }
        this.wake();
      },
      // Lay varnish half a screen ahead, so it is ready when it arrives.
      { rootMargin: "50% 0px" },
    );
    this.listen();
  }

  private setup() {
    const { gl } = this;
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) throw new Error("shader");
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    const vert = compile(gl.VERTEX_SHADER, VERT);
    const link = (frag: string, names: string[]) => {
      const prog = gl.createProgram();
      if (!prog) throw new Error("program");
      gl.attachShader(prog, vert);
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, frag));
      gl.bindAttribLocation(prog, 0, "p");
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
        throw new Error(gl.getProgramInfoLog(prog) ?? "link");
      const u: Uniforms = {};
      for (const n of names) u[n] = gl.getUniformLocation(prog, n);
      return { prog, u };
    };
    this.bake = link(BAKE, ["uSize", "uProfile", "uStep"]);
    this.light = link(LIGHT, [
      "uSize",
      "uOrigin",
      "uView",
      "uLight",
      "uLift",
      "uBlind",
      "uDeep",
      "uInkLo",
      "uInkHi",
      "uGlow",
      "uShade",
    ]);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);
    // Read once: getParameter is a synchronous round trip to the GPU process.
    const dims = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
    this.maxTex = Math.min(
      4096,
      gl.getParameter(gl.MAX_TEXTURE_SIZE) as number,
      dims[0],
      dims[1],
    );
    this.fb = gl.createFramebuffer();
    this.scratchTex = this.texture();
  }

  private texture() {
    const { gl } = this;
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
    return t;
  }

  private listen() {
    const on = <K extends keyof WindowEventMap>(
      type: K,
      fn: (e: WindowEventMap[K]) => void,
    ) => {
      window.addEventListener(type, fn, { passive: true });
    };
    on("scroll", () => {
      this.scrolledAt = performance.now();
      this.wake();
    });
    on("resize", () => this.wake());
    on("pointermove", (e) => {
      if (e.pointerType === "touch" || this.still.matches) return;
      this.pointer = { x: e.clientX, y: e.clientY };
      this.wake();
    });
    // Tilting the phone moves the lamp, the way you would tilt the box. Only where no
    // permission prompt is involved; elsewhere scrolling does the same job.
    const DO = window.DeviceOrientationEvent as
      | (typeof DeviceOrientationEvent & { requestPermission?: unknown })
      | undefined;
    if (
      DO &&
      !DO.requestPermission &&
      matchMedia("(pointer: coarse)").matches
    ) {
      on("deviceorientation", (e) => {
        if (e.gamma === null || e.beta === null || this.still.matches) return;
        this.tilt = {
          x: clamp(e.gamma / 28, -1, 1),
          y: clamp((e.beta - 45) / 28, -1, 1),
        };
        this.wake();
      });
    }
    // Coming back to the tab is not a slow device.
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) this.calm(600);
    });
    // Phones drop GPU contexts when backgrounded. Show the printed type meanwhile and
    // lay the varnish again when the context comes back.
    const s = this.surface as EventTarget;
    s.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.dead = true;
      for (const i of this.items.values()) {
        i.map = null;
        this.dark(i);
      }
    });
    s.addEventListener("webglcontextrestored", () => {
      try {
        this.setup();
      } catch {
        return;
      }
      this.dead = false;
      for (const i of this.items.values()) this.queue.add(i);
      this.wake();
    });
  }

  /** Ignore frame timing for a moment: the page is busy for reasons of its own. */
  private calm(ms: number) {
    this.quietUntil = performance.now() + ms;
    this.paced = 0;
  }

  add(canvas: HTMLCanvasElement, host: HTMLElement, getSpec: () => GlossSpec) {
    const out = this.present
      ? canvas.getContext("bitmaprenderer")
      : canvas.getContext("2d");
    if (!out) return;
    // A page has just mounted; its own startup work is not ours to measure.
    if (!this.items.size) {
      this.calm(1500);
      if (document.readyState !== "complete")
        window.addEventListener("load", () => this.calm(1000), { once: true });
    }
    const item: Item = {
      canvas,
      host,
      out,
      getSpec,
      spec: null,
      map: null,
      w: 0,
      h: 0,
      W: 0,
      H: 0,
      dpr: 1,
      near: false,
      lit: false,
      seq: 0,
    };
    this.items.set(canvas, item);
    this.io.observe(canvas);
  }

  remove(canvas: HTMLCanvasElement) {
    const item = this.items.get(canvas);
    if (!item) return;
    if (item.map && !this.dead) this.gl.deleteTexture(item.map);
    this.io.unobserve(canvas);
    this.queue.delete(item);
    this.items.delete(canvas);
    this.dark(item);
  }

  /** The element's size or content changed: lay its varnish again, when near. */
  invalidate(canvas: HTMLCanvasElement) {
    const item = this.items.get(canvas);
    if (!item) return;
    this.queue.add(item);
    this.wake();
  }

  private dark(i: Item) {
    if (i.out instanceof CanvasRenderingContext2D)
      i.out.clearRect(0, 0, i.canvas.width, i.canvas.height);
    else i.out.transferFromImageBitmap(null);
    i.lit = false;
    i.host.removeAttribute("data-lit");
  }

  /** Lay the varnish: draw the mask at the element's size, then bake its surface. */
  private press(item: Item) {
    const { canvas } = item;
    const spec = item.getSpec();
    item.spec = spec;
    // offset* ignores transforms, so a reveal in flight does not skew the mask.
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    if (!w || !h) return;
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      spec.maxDpr,
      this.maxTex / w,
      this.maxTex / h,
    );
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    const mask = this.scratch;
    mask.width = W;
    mask.height = H;
    const m = mask.getContext("2d");
    if (!m) return;
    m.fillStyle = "#000";
    m.fillRect(0, 0, W, H);
    m.globalCompositeOperation = "lighter";
    m.save();
    m.scale(dpr, dpr);
    m.fillStyle = m.strokeStyle = "#f00";
    spec.paint(m, w, h);
    m.restore();
    const { shoulder, dome } = sigmas(spec);
    for (const [color, sigma] of [
      ["#0f0", shoulder],
      ["#00f", dome],
    ] as const) {
      m.save();
      m.shadowColor = color;
      m.shadowBlur = sigma * 2 * dpr;
      m.shadowOffsetX = OFFSTAGE;
      m.translate(-OFFSTAGE, 0);
      m.scale(dpr, dpr);
      m.fillStyle = m.strokeStyle = "#000";
      spec.paint(m, w, h);
      m.restore();
    }

    const { gl } = this;
    const bake = this.bake;
    gl.bindTexture(gl.TEXTURE_2D, this.scratchTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    // Free the scratch board's memory between presses.
    mask.width = mask.height = 1;

    item.map ??= this.texture();
    gl.bindTexture(gl.TEXTURE_2D, item.map);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      W,
      H,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      null,
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.COLOR_ATTACHMENT0,
      gl.TEXTURE_2D,
      item.map,
      0,
    );
    gl.viewport(0, 0, W, H);
    // biome-ignore lint/correctness/useHookAtTopLevel: WebGL, not a React hook
    gl.useProgram(bake.prog);
    gl.bindTexture(gl.TEXTURE_2D, this.scratchTex);
    gl.uniform2f(bake.u.uSize, w, h);
    gl.uniform2f(
      bake.u.uProfile,
      shoulder * 1.9 * spec.thickness,
      dome * 0.12 * spec.thickness,
    );
    gl.uniform1f(bake.u.uStep, Math.max(0.5, 1 / dpr));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    item.w = w;
    item.h = h;
    item.W = W;
    item.H = H;
    item.dpr = dpr;
    this.dirty = true;
  }

  /** Lay pending varnish for elements near the viewport, within the frame budget. */
  private pressSome() {
    if (this.dead || !this.queue.size) return 0;
    const start = performance.now();
    let n = 0;
    for (const item of this.queue) {
      if (!item.near) continue;
      this.queue.delete(item);
      this.press(item);
      n++;
      if (performance.now() - start > PRESS_BUDGET) break;
    }
    return n;
  }

  private pending() {
    for (const i of this.queue) if (i.near) return true;
    return false;
  }

  wake() {
    this.dirty = true;
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }

  private target(now: number) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rest = { x: vw * 0.36, y: vh * 0.3 };
    if (this.still.matches) return { ...rest, ease: 1 };
    const age = now - this.born;
    if (age < 1900 && !this.pointer) {
      // First light: the lamp crosses the lid once, then settles.
      const t = 1 - (1 - age / 1900) ** 3;
      return { x: -0.35 * vw + (rest.x + 0.35 * vw) * t, y: rest.y, ease: 1 };
    }
    if (this.pointer) return { ...this.pointer, ease: 0.11 };
    if (this.tilt)
      return {
        x: vw * (0.5 - this.tilt.x * 0.75),
        y: vh * (0.4 - this.tilt.y * 0.5),
        ease: 0.14,
      };
    const s = window.scrollY / vh;
    return { x: vw * (0.36 + 0.3 * Math.sin(s * 1.5)), y: rest.y, ease: 0.14 };
  }

  private frame = (now: number) => {
    this.raf = 0;
    this.born ||= now;
    const consecutive = this.looping;
    this.looping = false;
    const pressed = this.pressSome();
    // Frames that laid varnish are slow by our own choice; do not count them.
    if (consecutive && !pressed) this.govern(now);
    this.last = now;

    const t = this.target(now);
    this.lamp.x += (t.x - this.lamp.x) * t.ease;
    this.lamp.y += (t.y - this.lamp.y) * t.ease;
    const moving =
      Math.abs(t.x - this.lamp.x) + Math.abs(t.y - this.lamp.y) > 0.5 ||
      (now - this.born < 1900 && !this.still.matches);
    const motion = moving || now - this.scrolledAt < 120;

    if (motion) {
      const skip = this.halve && ++this.tick % 2 === 1;
      if (!skip) this.draw(LEVELS[this.level]);
    } else if (this.dirty || this.lastScale < 1) {
      // At rest: always a full-resolution frame.
      this.draw(1);
    }
    this.dirty = false;
    if (motion || this.pending()) {
      this.looping = true;
      this.raf = requestAnimationFrame(this.frame);
    }
  };

  /**
    Watch how long frames take while the lamp moves. Too slow: shade motion at a lower
    resolution (and, past that, every other frame). Fast again: step back up.
  */
  private govern(now: number) {
    const dt = now - this.last;
    if (now < this.quietUntil || dt > 250) return;
    this.pace += (dt - this.pace) * 0.1;
    // About half a second of evidence before any change, either way.
    if (++this.paced < 30) return;
    if (this.pace > 26 && !this.halve) {
      if (this.level < LEVELS.length - 1) this.level++;
      else if (this.pace > 45) this.halve = true;
      this.paced = 0;
    } else if (this.pace < 19 && this.paced > 90) {
      if (this.halve) this.halve = false;
      else if (this.level > 0) this.level--;
      this.paced = 0;
    }
  }

  private shade(
    i: Item,
    r: DOMRect,
    x: number,
    y: number,
    W: number,
    H: number,
  ) {
    const { gl, light, lamp } = this;
    const spec = i.spec as GlossSpec;
    const ink = INKS[spec.ink];
    const { shoulder } = sigmas(spec);
    const u = light.u;
    gl.viewport(x, y, W, H);
    gl.bindTexture(gl.TEXTURE_2D, i.map);
    gl.uniform2f(u.uSize, i.w, i.h);
    gl.uniform2f(u.uOrigin, r.left, r.top);
    gl.uniform2f(u.uView, window.innerWidth, window.innerHeight);
    gl.uniform2f(u.uLight, lamp.x, lamp.y);
    gl.uniform1f(u.uLift, 0.3 + shoulder * 1.9 * spec.thickness * 0.55);
    gl.uniform1f(u.uBlind, ink.blind);
    gl.uniform1f(u.uDeep, ink.deep ?? 0);
    gl.uniform3f(u.uInkLo, ...ink.lo);
    gl.uniform3f(u.uInkHi, ...ink.hi);
    gl.uniform3f(u.uGlow, ...ink.glow);
    gl.uniform1f(u.uShade, ink.shade);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  private draw(scale: number) {
    const { gl } = this;
    if (this.dead || gl.isContextLost()) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const jobs: Array<{ i: Item; r: DOMRect; W: number; H: number }> = [];
    for (const i of this.items.values()) {
      if (!i.map || !i.near || !i.spec) continue;
      const r = i.canvas.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh || r.right < 0 || r.left > vw) continue;
      // Never below one device pixel per css pixel: softer than that reads as blur.
      const k = Math.max(scale, Math.min(1, 1 / i.dpr));
      jobs.push({
        i,
        r,
        W: Math.max(1, Math.round(i.W * k)),
        H: Math.max(1, Math.round(i.H * k)),
      });
    }
    this.lastScale = scale;
    if (!jobs.length) return;
    // biome-ignore lint/correctness/useHookAtTopLevel: WebGL, not a React hook
    gl.useProgram(this.light.prog);
    this.drawAtlas(jobs, scale === 1);
    for (const { i } of jobs) {
      if (i.lit) continue;
      i.lit = true;
      i.host.setAttribute("data-lit", "");
    }
  }

  /**
    Pack what is on screen onto one surface and shade it in one pass, then hand each
    element its piece. The surface keeps its size from frame to frame: resizing it means
    a reallocation in the GPU process.
  */
  private drawAtlas(
    jobs: Array<{ i: Item; r: DOMRect; W: number; H: number }>,
    rest: boolean,
  ) {
    const s = this.surface;
    const max = this.maxTex;
    const spots: Array<{ x: number; y: number }> = [];
    let x = 0;
    let y = 0;
    let shelf = 0;
    let needW = 1;
    for (const j of jobs) {
      if (x + j.W > max) {
        y += shelf;
        x = 0;
        shelf = 0;
      }
      spots.push({ x, y });
      x += j.W;
      shelf = Math.max(shelf, j.H);
      needW = Math.max(needW, x);
    }
    const needH = Math.min(max, y + shelf);
    // Grow with headroom when needed; give memory back only at rest.
    const fit = (have: number, need: number) =>
      have < need
        ? Math.min(max, Math.ceil(need / 256) * 256)
        : rest && have > need * 2
          ? Math.ceil(need / 256) * 256
          : have;
    const SW = fit(s.width, needW);
    const SH = fit(s.height, needH);
    if (s.width !== SW) s.width = SW;
    if (s.height !== SH) s.height = SH;
    const placed = jobs
      .map((j, k) => ({ ...j, ...spots[k] }))
      .filter((j) => j.y + j.H <= SH);
    for (const j of placed) this.shade(j.i, j.r, j.x, SH - j.y - j.H, j.W, j.H);

    if (!this.present) {
      for (const j of placed) {
        const ctx = j.i.out as CanvasRenderingContext2D;
        const { width, height } = j.i.canvas;
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(s, j.x, j.y, j.W, j.H, 0, 0, width, height);
      }
      return;
    }
    // Chromium: the frame changes hands as a GPU texture, and crops stay on the GPU.
    const atlas = (s as OffscreenCanvas).transferToImageBitmap();
    const seq = ++this.seq;
    Promise.all(
      placed.map((j) =>
        createImageBitmap(atlas, j.x, j.y, j.W, j.H).then((bmp) => {
          // A later frame may have landed first; never show an older lamp.
          if (j.i.seq > seq || !this.items.has(j.i.canvas)) return bmp.close();
          j.i.seq = seq;
          (j.i.out as ImageBitmapRenderingContext).transferFromImageBitmap(bmp);
        }),
      ),
    ).finally(() => atlas.close());
  }
}

function sigmas({ gauge }: GlossSpec) {
  return {
    shoulder: clamp(gauge * 0.045, 0.6, 1.05),
    dome: clamp(gauge * 0.1, 0.8, 2.2),
  };
}

let engine: Engine | null | undefined;

/** Null where WebGL is missing; callers keep their CSS fallback. */
export function getEngine(): Engine | null {
  if (engine === undefined) {
    try {
      engine = new Engine();
    } catch {
      engine = null;
    }
  }
  return engine;
}
