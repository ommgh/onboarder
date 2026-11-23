import { FRAG, VERT } from "./shader";

/*
  One WebGL context for the page. Each varnished element owns a plain 2D canvas that
  scrolls with the DOM; every frame that the light or the layout changes, the visible
  ones are shaded into a shared atlas and copied out.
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
  ctx: CanvasRenderingContext2D;
  spec: GlossSpec;
  tex: WebGLTexture | null;
  w: number;
  h: number;
  dpr: number;
  visible: boolean;
  onReady: () => void;
};

const ATLAS = 4096;
/** Far enough that only the offset shadow lands on the canvas. */
const OFFSTAGE = 20000;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

class Engine {
  private surface = document.createElement("canvas");
  private gl: WebGLRenderingContext;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private items = new Map<HTMLCanvasElement, Item>();
  private raf = 0;
  private dirty = false;
  private dead = false;
  /** A device that cannot redraw mid-motion: same light, redrawn once things settle. */
  private slow = false;
  private settle = 0;
  private last = 0;
  private pace = 16;
  private paced = 0;
  private io: IntersectionObserver;
  private still = matchMedia("(prefers-reduced-motion: reduce)");
  private born = 0;
  private pointer: { x: number; y: number } | null = null;
  private tilt: { x: number; y: number } | null = null;
  private light = { x: -400, y: 180 };

  constructor() {
    const gl = this.surface.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
    });
    if (!gl) throw new Error("WebGL unavailable");
    this.gl = gl;
    this.setupProgram();
    this.io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const item = this.items.get(e.target as HTMLCanvasElement);
        if (item) item.visible = e.isIntersecting;
      }
      this.wake();
    });
    this.listen();
  }

  private setupProgram() {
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
    const prog = gl.createProgram();
    if (!prog) throw new Error("program");
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(prog) ?? "link");
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    const loc = gl.getAttribLocation(prog, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for (const n of [
      "uSize",
      "uOrigin",
      "uView",
      "uLight",
      "uProfile",
      "uStep",
      "uBlind",
      "uDeep",
      "uInkLo",
      "uInkHi",
      "uGlow",
      "uShade",
    ])
      this.uniforms[n] = gl.getUniformLocation(prog, n);
  }

  private listen() {
    const on = <K extends keyof WindowEventMap>(
      type: K,
      fn: (e: WindowEventMap[K]) => void,
    ) => {
      window.addEventListener(type, fn, { passive: true });
    };
    const wake = () => this.wake();
    on("scroll", wake);
    on("resize", wake);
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
    this.surface.addEventListener("webglcontextlost", () => {
      // Give the printed text back for good rather than leave holes in the page.
      this.dead = true;
      for (const i of this.items.values()) {
        i.ctx.clearRect(0, 0, i.canvas.width, i.canvas.height);
        i.canvas.parentElement?.removeAttribute("data-lit");
      }
    });
  }

  add(canvas: HTMLCanvasElement, spec: GlossSpec, onReady: () => void) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    this.items.set(canvas, {
      canvas,
      ctx,
      spec,
      tex: null,
      w: 0,
      h: 0,
      dpr: 1,
      visible: false,
      onReady,
    });
    this.io.observe(canvas);
  }

  remove(canvas: HTMLCanvasElement) {
    const item = this.items.get(canvas);
    if (item?.tex) this.gl.deleteTexture(item.tex);
    this.io.unobserve(canvas);
    this.items.delete(canvas);
  }

  /** Re-lay the varnish: redraw the mask at the element's current size. */
  press(canvas: HTMLCanvasElement, spec: GlossSpec) {
    const item = this.items.get(canvas);
    if (!item) return;
    item.spec = spec;
    // offset* ignores transforms, so a reveal in flight does not skew the mask.
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    if (!w || !h) return;
    const dpr = Math.min(
      window.devicePixelRatio || 1,
      spec.maxDpr,
      ATLAS / w,
      ATLAS / h,
    );
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    const mask = document.createElement("canvas");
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
    item.tex ??= gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, item.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, p, gl.LINEAR);
    canvas.width = W;
    canvas.height = H;
    item.w = w;
    item.h = h;
    item.dpr = dpr;
    this.wake();
  }

  wake() {
    this.dirty = true;
    if (this.slow) {
      window.clearTimeout(this.settle);
      this.settle = window.setTimeout(() => {
        this.raf ||= requestAnimationFrame(this.frame);
      }, 140);
      return;
    }
    if (!this.raf) this.raf = requestAnimationFrame(this.frame);
  }

  private target(now: number) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rest = { x: vw * 0.36, y: vh * 0.3 };
    if (this.still.matches) return { ...rest, ease: 1 };
    const age = now - this.born;
    if (age < 1900 && !this.pointer && !this.slow) {
      // First light: the lamp crosses the lid once, then settles.
      const t = 1 - (1 - age / 1900) ** 3;
      return { x: -0.35 * vw + (rest.x + 0.35 * vw) * t, y: rest.y, ease: 1 };
    }
    if (this.pointer && !this.slow) return { ...this.pointer, ease: 0.11 };
    if (this.tilt && !this.slow)
      return {
        x: vw * (0.5 - this.tilt.x * 0.75),
        y: vh * (0.4 - this.tilt.y * 0.5),
        ease: 0.14,
      };
    const s = window.scrollY / vh;
    return {
      x: vw * (0.36 + 0.3 * Math.sin(s * 1.5)),
      y: rest.y,
      ease: this.slow ? 1 : 0.14,
    };
  }

  private frame = (now: number) => {
    this.raf = 0;
    this.born ||= now;
    this.watchPace(now);
    const t = this.target(now);
    this.light.x += (t.x - this.light.x) * t.ease;
    this.light.y += (t.y - this.light.y) * t.ease;
    const moving =
      Math.abs(t.x - this.light.x) + Math.abs(t.y - this.light.y) > 0.5 ||
      (now - this.born < 1900 && !this.still.matches && !this.slow);
    if (moving || this.dirty) this.draw();
    this.dirty = false;
    if (moving) this.raf = requestAnimationFrame(this.frame);
  };

  /** Back-to-back frames slower than ~25 fps: stop redrawing while things move. */
  private watchPace(now: number) {
    const dt = now - this.last;
    this.last = now;
    // Longer gaps are just the loop having been asleep (or a background tab).
    if (this.slow || dt > 400) return;
    this.pace += (dt - this.pace) * 0.15;
    if (++this.paced > 14 && this.pace > 40) {
      this.slow = true;
      this.dirty = true;
    }
  }

  private draw() {
    const { gl, light } = this;
    if (this.dead || gl.isContextLost()) return;
    // Shelf-pack whatever is on screen.
    const jobs: Array<{ i: Item; x: number; y: number; r: DOMRect }> = [];
    let x = 0;
    let y = 0;
    let shelf = 0;
    let W = 1;
    for (const i of this.items.values()) {
      if (!i.visible || !i.tex) continue;
      const cw = i.canvas.width;
      const ch = i.canvas.height;
      if (x + cw > ATLAS) {
        y += shelf;
        x = 0;
        shelf = 0;
      }
      if (y + ch > ATLAS) continue;
      jobs.push({ i, x, y, r: i.canvas.getBoundingClientRect() });
      x += cw;
      shelf = Math.max(shelf, ch);
      W = Math.max(W, x);
    }
    if (!jobs.length) return;
    const H = y + shelf;
    // Only ever grow: reallocating the drawing buffer mid-scroll is a visible hitch.
    if (this.surface.width < W) this.surface.width = W;
    if (this.surface.height < H) this.surface.height = H;
    const SH = this.surface.height;
    gl.viewport(0, 0, this.surface.width, SH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const u = this.uniforms;
    gl.uniform2f(u.uView, window.innerWidth, window.innerHeight);
    gl.uniform2f(u.uLight, light.x, light.y);
    for (const { i, x, y, r } of jobs) {
      const ink = INKS[i.spec.ink];
      const { shoulder, dome } = sigmas(i.spec);
      gl.viewport(x, SH - y - i.canvas.height, i.canvas.width, i.canvas.height);
      gl.bindTexture(gl.TEXTURE_2D, i.tex);
      gl.uniform2f(u.uSize, i.w, i.h);
      gl.uniform2f(u.uOrigin, r.left, r.top);
      gl.uniform2f(
        u.uProfile,
        shoulder * 1.9 * i.spec.thickness,
        dome * 0.12 * i.spec.thickness,
      );
      gl.uniform1f(u.uStep, Math.max(0.5, 1 / i.dpr));
      gl.uniform1f(u.uBlind, ink.blind);
      gl.uniform1f(u.uDeep, ink.deep ?? 0);
      gl.uniform3f(u.uInkLo, ...ink.lo);
      gl.uniform3f(u.uInkHi, ...ink.hi);
      gl.uniform3f(u.uGlow, ...ink.glow);
      gl.uniform1f(u.uShade, ink.shade);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    for (const { i, x, y } of jobs) {
      const { width: w, height: h } = i.canvas;
      i.ctx.clearRect(0, 0, w, h);
      i.ctx.drawImage(this.surface, x, y, w, h, 0, 0, w, h);
      i.onReady();
    }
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
