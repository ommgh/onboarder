/*
  Raised spot-UV, lit per pixel, in two passes.

  BAKE runs once when the varnish is laid (and again on resize). It reads the printed
  shape three ways:
    R  crisp coverage
    G  tight blur: the rounded shoulder where the varnish meets the board
    B  wide blur: the slight dome of a thick pour, and the contact shadow outside it
  and writes the surface the lamp will see:
    R  coverage
    GB surface normal (x, y), square-root companded so 8 bits keep the faint orange peel
    A  the wide blur, for the contact shadow

  LIGHT runs every frame the lamp moves. Everything that does not depend on the lamp
  (height field, finite differences, orange-peel noise) has already been paid for.

  Light is one strip lamp per page, positioned in viewport pixels, so every varnished
  thing on screen catches the same reflection at the same moment.
*/
export const VERT = `
attribute vec2 p;
varying vec2 v;
void main() { v = p * 0.5 + 0.5; v.y = 1.0 - v.y; gl_Position = vec4(p, 0.0, 1.0); }
`;

const NOISE = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;

export const BAKE = `
precision highp float;
varying vec2 v;
uniform sampler2D uMask;
uniform vec2 uSize;    // css px
uniform vec2 uProfile; // shoulder and dome height, css px
uniform float uStep;   // finite-difference step, css px
${NOISE}
// Cured varnish is never dead flat; printers call the ripple orange peel.
float peel(vec2 p) { return noise(p / 11.0) * 0.6 + noise(p / 31.0 + 7.0) * 2.2; }

float height(vec2 px) {
  vec3 m = texture2D(uMask, px / uSize).rgb;
  return m.g * uProfile.x + m.b * uProfile.y;
}

vec2 enc(vec2 x) { return 0.5 + 0.5 * sign(x) * sqrt(min(abs(x), 1.0)); }

void main() {
  // Framebuffer rows run bottom-up: flip so the baked map reads like the mask.
  vec2 uv = vec2(v.x, 1.0 - v.y);
  vec2 px = uv * uSize;
  vec3 m = texture2D(uMask, uv).rgb;
  float e = uStep;
  vec2 grad = vec2(height(px + vec2(e, 0)) - height(px - vec2(e, 0)),
                   height(px + vec2(0, e)) - height(px - vec2(0, e))) / (2.0 * e);
  vec2 rip = vec2(peel(px + vec2(1, 0)) - peel(px - vec2(1, 0)),
                  peel(px + vec2(0, 1)) - peel(px - vec2(0, 1))) * 0.5;
  vec3 n = normalize(vec3(-grad + rip * 0.16, 1.0));
  gl_FragColor = vec4(m.r, enc(n.xy), m.b);
}
`;

export const LIGHT = `
precision highp float;
varying vec2 v;
uniform sampler2D uMap;
uniform vec2 uSize;    // css px
uniform vec2 uOrigin;  // canvas position in the viewport, css px
uniform vec2 uView;    // viewport, css px
uniform vec2 uLight;   // lamp, viewport css px
uniform float uLift;   // how far the contact shadow is thrown, css px
uniform float uBlind;  // 1 = clear varnish with no ink under it
uniform float uDeep;   // how much darker clear varnish turns the board when unlit
uniform vec3 uInkLo;
uniform vec3 uInkHi;
uniform vec3 uGlow;    // what the lamp looks like mirrored in this varnish
uniform float uShade;  // how dark the contact shadow reads on this board
${NOISE}
vec2 dec(vec2 e) { vec2 t = e * 2.0 - 1.0; return sign(t) * t * t; }

void main() {
  vec2 px = v * uSize;
  vec2 vp = uOrigin + px;
  vec4 m = texture2D(uMap, v);

  // Soft contact shadow, thrown away from the lamp.
  vec2 away = vp - uLight;
  away = away / max(length(away), 1.0);
  float sh = texture2D(uMap, (px - (away + vec2(0.0, 0.6)) * uLift) / uSize).a;
  float shadow = clamp(sh * 1.15, 0.0, 1.0) * (1.0 - m.r) * uShade;

  if (m.r < 0.004) { gl_FragColor = vec4(0.0, 0.0, 0.0, shadow); return; }

  vec2 nxy = dec(m.gb);
  vec3 n = vec3(nxy, sqrt(max(1.0 - dot(nxy, nxy), 0.0)));

  vec2 c = uView * 0.5;
  vec3 V = normalize(vec3(c - vp, 1150.0));
  vec3 L = normalize(vec3(uLight - vp, 420.0));
  vec3 R = reflect(-V, n);

  // Where this pixel's mirror ray meets the lamp plane.
  float k = 920.0;
  vec2 hit = vp + R.xy / max(R.z, 0.12) * k;
  vec2 lamp = uLight + (uLight - c) * (k / 1150.0);
  vec2 d = hit - lamp;
  float ca = 0.9205, sa = 0.3907; // strip lamp leans 23 degrees
  d = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);

  float w = clamp(uView.x * 0.115, 80.0, 180.0);
  float strip = smoothstep(w + 16.0, w - 16.0, abs(d.x));
  float companion = smoothstep(w * 0.16 + 12.0, w * 0.16 - 12.0, abs(d.x - w * 1.5));
  float reach = smoothstep(1500.0, 500.0, abs(d.y));
  // A lamp is hotter along its axis, and orange peel mottles what comes back.
  float heat = smoothstep(w * 1.1, 0.0, abs(d.x));
  float mottle = 0.72 + 0.4 * noise(hit / 70.0);
  float lit = (strip * mix(0.82, 1.1, heat) * mottle + companion * 0.5) * reach;

  // The rest of the room: bright overhead, falling off with distance.
  float room = exp(-dot(d, d) / (uView.x * uView.x * 0.9 + 400000.0));
  float sky = smoothstep(0.55, -0.75, n.y);

  float ndl = clamp(dot(n, L), 0.0, 1.0);
  vec3 H = normalize(L + V);
  float spec = pow(clamp(dot(n, H), 0.0, 1.0), 70.0);
  float slope = 1.0 - n.z;
  float rim = smoothstep(0.02, 0.3, slope);
  float facing = dot(n.xy, L.xy);
  float edgeLit = rim * smoothstep(0.02, 0.4, facing + sky * 0.22);
  float edgeDark = rim * smoothstep(0.02, 0.4, -facing);

  vec3 white = vec3(1.0, 1.0, 0.96);
  vec3 ink = mix(uInkLo, uInkHi, clamp(room * 0.62 + sky * 0.2, 0.0, 1.0));
  vec3 col = ink * (0.9 + 0.14 * ndl);
  col = mix(col, uGlow, clamp(lit * 0.8, 0.0, 0.92));
  col += mix(uGlow, white, 0.4) * (edgeLit * 0.22 + spec * rim * 0.4);
  col *= 1.0 - edgeDark * 0.5;
  vec4 inked = vec4(clamp(col, 0.0, 1.0), 1.0);

  float a = clamp(lit * 0.26 + room * 0.045 + edgeLit * 0.34 + spec * rim * 0.4, 0.0, 0.85);
  float dk = edgeDark * 0.42 + uDeep * (1.0 - clamp(lit, 0.0, 1.0));
  vec4 blind = vec4(white * a, clamp(a + dk * (1.0 - a), 0.0, 1.0));

  vec4 o = mix(inked, blind, uBlind) * m.r;
  o.a += shadow * (1.0 - o.a);
  gl_FragColor = o;
}
`;
