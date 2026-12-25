/** Shared by everything that sits inside the lattice. */
const LATTICE = /* glsl */ `
  uniform highp sampler3D uOcc;
  uniform vec3 uOccSize;
  uniform vec3 uCenter;
  uniform vec3 uLight;
  uniform float uPitch;
  uniform float uAoPower;
  uniform float uTime;

  // World position to cell units; the texture has a one-cell empty border.
  vec3 toLattice(vec3 p) { return p / uPitch + uCenter; }
  float occ(vec3 q) { return texture(uOcc, (q + 1.5) / uOccSize).r; }

  float ambientOcclusion(vec3 q, vec3 n) {
    float a = occ(q + n * 0.62) * 0.55 + occ(q + n * 1.25) * 0.3 + occ(q + n * 2.3) * 0.22;
    return 1.0 - a * uAoPower;
  }
  float lightThrough(vec3 q, vec3 n) {
    vec3 p = q + n * 0.72;
    float sum = 0.0;
    for (int i = 0; i < 6; i++) {
      p += uLight * 0.72;
      sum += occ(p) * (1.0 - float(i) * 0.11);
    }
    return exp(-sum * 1.5 * uAoPower);
  }
  float caustics(vec2 p) {
    float t = uTime * 0.45;
    mat2 m = mat2(0.8, -0.6, 0.6, 0.8);
    float v = 0.0;
    vec2 q = p;
    for (int i = 0; i < 3; i++) {
      q = m * q * 1.35 + vec2(sin(q.y + t * 1.3), cos(q.x - t)) * 0.75;
      v += abs(sin(q.x) * cos(q.y));
    }
    return pow(1.0 - v / 3.0, 5.0) * 2.6;
  }
`;

const FOG = /* glsl */ `
  uniform vec3 uFogColor;
  uniform float uFog;
  uniform vec2 uFogRange;
  float fogAt(float d) { return uFog * smoothstep(uFogRange.x, uFogRange.y, d); }
`;

const ROTATE = /* glsl */ `
  vec3 qrot(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
`;

export const cubeVert = /* glsl */ `
  in vec4 iPos;   // xyz, scale
  in vec4 iRot;
  in vec4 iLook;  // flag, glow, tone (1 safe, 2 danger), random
  out vec3 vN, vLocal, vWorld;
  out vec4 vLook;
  out float vDist;
  flat out vec3 vCell;
  ${ROTATE}
  void main() {
    vLocal = position;
    vN = qrot(iRot, normal);
    vWorld = iPos.xyz + qrot(iRot, position * iPos.w);
    vCell = iPos.xyz;
    vLook = iLook;
    vec4 mv = viewMatrix * vec4(vWorld, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

export const cubeFrag = /* glsl */ `
  precision highp float;
  in vec3 vN, vLocal, vWorld;
  in vec4 vLook;
  in float vDist;
  flat in vec3 vCell;
  uniform vec3 uCube, uShade, uSun, uRim, uFlag, uFlagInk, uGlow, uSafe, uDanger;
  uniform float uSunPower, uAmbient, uCaustic, uRimPower, uWin;
  uniform vec4 uPulse[3]; // centre, radius
  uniform float uPulseFade[3];
  ${LATTICE}${FOG}

  // A pennant on a staff, drawn on every face so a flag reads from any side.
  float pennant(vec2 p) {
    float staff = max(abs(p.x + 0.15) - 0.022, abs(p.y) - 0.27);
    vec2 q = p - vec2(-0.13, 0.13);
    float flagShape = max(-q.x, max(abs(q.y) - 0.15 * (1.0 - q.x / 0.34), q.x - 0.34));
    return min(staff, flagShape);
  }

  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 q = toLattice(vWorld);
    float ao = ambientOcclusion(q, N);
    float sh = lightThrough(q, N);
    float flagAmt = vLook.x;

    vec3 base = uCube * (1.0 + (vLook.w - 0.5) * 0.09);
    vec3 shade = uShade;
    if (flagAmt > 0.001) {
      base = mix(base, uFlag, flagAmt);
      shade = mix(shade, uFlag * 0.35, flagAmt);
      vec3 a = abs(vLocal);
      vec2 uv = a.x > a.y && a.x > a.z ? vec2(-sign(vLocal.x) * vLocal.z, vLocal.y)
              : a.z > a.y ? vec2(sign(vLocal.z) * vLocal.x, vLocal.y)
              : vec2(vLocal.x, -sign(vLocal.y) * vLocal.z);
      // A wrong flag is crossed out once the mines are shown.
      vec2 x = abs(uv / 0.9);
      float d = vLook.z > 1.5 ? max(abs(x.x - x.y) - 0.055, max(x.x, x.y) - 0.27) : pennant(uv / 0.9);
      base = mix(base, uFlagInk, (1.0 - smoothstep(-fwidth(d), fwidth(d), d)) * flagAmt);
    }

    float ndl = dot(N, uLight);
    float wrap = clamp(ndl * 0.72 + 0.28, 0.0, 1.0);
    float up = N.y * 0.5 + 0.5;
    vec3 col = mix(shade, base, clamp(ao * (0.5 + 0.5 * up), 0.0, 1.0)) * uAmbient * mix(0.72, 1.12, up) * mix(0.55, 1.0, ao);
    col += base * uSun * uSunPower * wrap * sh;
    col += uSun * caustics(vWorld.xz * 1.1 + vWorld.y * 0.35) * uCaustic * sh * clamp(N.y * 0.8 + 0.35, 0.0, 1.0);

    vec3 H = normalize(uLight + V);
    col += uSun * pow(max(dot(N, H), 0.0), 46.0) * 0.22 * sh;
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.2);
    col += uRim * fres * uRimPower * mix(0.35, 1.0, ao);

    // Highlights.
    vec3 tone = vLook.z > 1.5 ? uDanger : vLook.z > 0.5 ? uSafe : uGlow;
    float edge = smoothstep(0.3, 0.5, max(max(min(abs(vLocal.x), abs(vLocal.y)), min(abs(vLocal.y), abs(vLocal.z))), min(abs(vLocal.x), abs(vLocal.z))));
    float g = vLook.y;
    // Hint cubes are filled; a wrong flag keeps its cross readable and only glows at the rim.
    float solid = vLook.z < 0.5 ? 0.2 : flagAmt > 0.5 ? 0.12 : 0.74;
    col = mix(col, tone * mix(1.0, 0.72 + 0.4 * wrap * sh, step(0.5, vLook.z)), clamp(g * (solid + edge * 0.75), 0.0, 0.92));

    for (int i = 0; i < 3; i++) {
      float d = abs(distance(vWorld, uPulse[i].xyz) - uPulse[i].w);
      col += uGlow * exp(-d * d * 5.0) * uPulseFade[i] * 0.55;
    }
    col = mix(col, uSun * 1.05, uWin * 0.12);
    col = mix(col, uFogColor, fogAt(vDist));
    pc_fragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

export const numberVert = /* glsl */ `
  in vec4 iPos;   // xyz, scale
  in vec4 iLook;  // value, emphasis, flip, unused
  uniform float uSize;
  out vec2 vUv;
  out float vDist;
  flat out float vValue;
  flat out float vEmph;
  void main() {
    vUv = position.xy + 0.5;
    vValue = iLook.x;
    vEmph = iLook.y;
    vec4 mv = viewMatrix * vec4(iPos.xyz, 1.0);
    vec2 p = position.xy * uSize * iPos.w;
    p.x *= cos(iLook.z);
    mv.xy += p;
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

export const numberFrag = /* glsl */ `
  precision highp float;
  in vec2 vUv;
  in float vDist;
  flat in float vValue;
  flat in float vEmph;
  uniform sampler2D uAtlas;
  uniform vec2 uGrid;
  uniform vec3 uColors[9];
  uniform vec3 uHalo;
  uniform float uMono;
  ${FOG}
  void main() {
    float n = floor(vValue + 0.5);
    vec2 cell = vec2(mod(n, uGrid.x), floor(n / uGrid.x));
    vec2 uv = (cell + vec2(vUv.x, 1.0 - vUv.y)) / uGrid;
    float d = texture(uAtlas, uv).r;
    float w = clamp(fwidth(d) * 0.75, 0.004, 0.2);
    float ink = smoothstep(0.75 - w, 0.75 + w, d);
    float halo = smoothstep(0.44 - w, 0.44 + w, d);
    if (halo < 0.03) discard;
    int k = int(clamp(n - 1.0, 0.0, 8.0));
    vec3 color = uMono > 0.5 ? uColors[6] : uColors[k];
    float f = fogAt(vDist) * (1.0 - vEmph * 0.8);
    vec3 col = mix(mix(uHalo, uFogColor, f), mix(color, uFogColor, f * 0.75), ink);
    pc_fragColor = vec4(col, halo);
    #include <colorspace_fragment>
  }
`;

export const mineVert = /* glsl */ `
  in vec4 iPos;
  in vec4 iRot;
  in vec4 iLook; // pearl, heat, unused, random
  out vec3 vN, vWorld;
  out vec4 vLook;
  out float vDist;
  ${ROTATE}
  void main() {
    vN = qrot(iRot, normal);
    vWorld = iPos.xyz + qrot(iRot, position * iPos.w);
    vLook = iLook;
    vec4 mv = viewMatrix * vec4(vWorld, 1.0);
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

export const mineFrag = /* glsl */ `
  precision highp float;
  in vec3 vN, vWorld;
  in vec4 vLook;
  in float vDist;
  uniform vec3 uMine, uPearl, uSun, uRim, uDanger;
  ${LATTICE}${FOG}
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 base = mix(uMine, uPearl, vLook.x);
    float ndl = clamp(dot(N, uLight) * 0.6 + 0.4, 0.0, 1.0);
    vec3 col = base * (0.45 + 0.75 * ndl);
    vec3 H = normalize(uLight + V);
    float gloss = pow(max(dot(N, H), 0.0), 38.0);
    col += uSun * gloss * mix(0.5, 0.75, vLook.x);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    col += mix(uRim * 0.55, vec3(1.0, 0.72, 0.8) * 0.45, vLook.x) * fres;
    col = mix(col, uDanger * (0.75 + 0.6 * ndl) + uSun * gloss * 0.5, vLook.y);
    col = mix(col, uFogColor, fogAt(vDist) * 0.7);
    pc_fragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Broken bits of cube. Their whole flight is a function of age, so they cost the CPU nothing. */
export const shardVert = /* glsl */ `
  in vec4 iStart; // xyz, birth
  in vec4 iVel;   // xyz, size
  in vec4 iTint;  // rgb, life
  uniform float uTime;
  uniform vec3 uLight;
  out vec3 vCol;
  out float vDist;
  void main() {
    float age = uTime - iStart.w;
    float t = age / iTint.w;
    if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
    vec3 axis = normalize(iVel.zxy + 0.01);
    float ang = age * (3.0 + iVel.w * 40.0) * (1.0 - 0.4 * t);
    float c = cos(ang), s = sin(ang);
    vec3 r = position * c + cross(axis, position) * s + axis * dot(axis, position) * (1.0 - c);
    vec3 n = normal * c + cross(axis, normal) * s + axis * dot(axis, normal) * (1.0 - c);
    float drag = (1.0 - exp(-3.4 * age)) / 3.4;
    vec3 p = iStart.xyz + iVel.xyz * drag - vec3(0.0, 0.5 * age * age, 0.0);
    float size = iVel.w * smoothstep(1.0, 0.45, t);
    vec4 mv = viewMatrix * vec4(p + r * size, 1.0);
    vCol = iTint.rgb * (0.55 + 0.6 * max(dot(n, uLight), 0.0));
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

export const shardFrag = /* glsl */ `
  precision highp float;
  in vec3 vCol;
  in float vDist;
  ${FOG}
  void main() {
    pc_fragColor = vec4(mix(vCol, uFogColor, fogAt(vDist)), 1.0);
    #include <colorspace_fragment>
  }
`;

export const bubbleVert = /* glsl */ `
  in vec4 iStart; // xyz, birth
  in vec4 iVel;   // xyz, size
  in float iLife;
  uniform float uTime, uScale;
  out float vFade;
  void main() {
    float age = uTime - iStart.w;
    float t = age / iLife;
    if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    float drag = (1.0 - exp(-2.6 * age)) / 2.6;
    vec3 p = iStart.xyz + iVel.xyz * drag;
    p.y += age * (0.55 + iVel.w * 5.0) * smoothstep(0.0, 0.8, age);
    p.x += sin(age * 4.0 + iStart.z * 9.0) * 0.05 * age;
    vFade = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.7, t);
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(iVel.w * uScale / -mv.z, 1.5, 90.0);
  }
`;

export const bubbleFrag = /* glsl */ `
  precision highp float;
  in float vFade;
  uniform vec3 uColor;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float ring = smoothstep(0.62, 0.9, r) * smoothstep(1.0, 0.92, r);
    float spec = smoothstep(0.3, 0.05, length(p - vec2(-0.34, -0.38)));
    pc_fragColor = vec4(uColor, (ring * 0.75 + spec * 0.95 + 0.1) * vFade);
    #include <colorspace_fragment>
  }
`;

/** Water seen in every direction, with slow bathymetric contour lines. */
export const waterVert = /* glsl */ `
  out vec2 vNdc;
  void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }
`;

export const waterFrag = /* glsl */ `
  precision highp float;
  in vec2 vNdc;
  uniform mat4 uInvProj, uCamWorld;
  uniform vec3 uTop, uMid, uDeep, uContour, uSun;
  uniform float uContourAlpha, uTime, uWin, uFlash;
  uniform vec2 uPar;

  vec3 h3(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx) * 2.0 - 1.0;
  }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    #define G(o) dot(h3(i + o), f - o)
    return mix(mix(mix(G(vec3(0,0,0)), G(vec3(1,0,0)), u.x), mix(G(vec3(0,1,0)), G(vec3(1,1,0)), u.x), u.y),
               mix(mix(G(vec3(0,0,1)), G(vec3(1,0,1)), u.x), mix(G(vec3(0,1,1)), G(vec3(1,1,1)), u.x), u.y), u.z);
  }
  void main() {
    vec4 e = uInvProj * vec4(vNdc, 1.0, 1.0);
    vec3 dir = normalize(mat3(uCamWorld) * normalize(e.xyz / e.w));
    float y = dir.y + vNdc.y * 0.28;
    vec3 col = y > 0.0 ? mix(uMid, uTop, smoothstep(0.0, 0.85, y)) : mix(uMid, uDeep, smoothstep(0.0, 0.85, -y));

    // Contours live on the sky sphere, so they turn with the view and anchor it.
    float h = noise(dir * 1.7 + vec3(0.0, uTime * 0.006, 0.0)) + 0.4 * noise(dir * 3.6 + 7.0);
    float c = h * 9.0;
    float fw = max(fwidth(c), 1e-4);
    float line = 1.0 - smoothstep(0.0, 1.25, abs(fract(c - 0.5) - 0.5) / fw);
    float major = 1.0 - smoothstep(0.0, 2.0, abs(fract(c / 5.0 - 0.5) - 0.5) * 5.0 / fw);
    col = mix(col, uContour, (line * 0.6 + major * 0.8) * uContourAlpha);
    col = mix(col, col * (1.0 + 0.12 * h), 0.8);

    float shafts = smoothstep(0.15, 1.0, dir.y + 0.45) * (0.5 + 0.5 * noise(vec3(dir.xz * 4.0 / (abs(dir.y) + 0.6), uTime * 0.12)));
    col += uSun * shafts * (0.05 + uWin * 0.3);
    col = mix(col, uSun, uFlash);
    col *= 1.0 - 0.16 * dot(vNdc, vNdc) * 0.5;
    col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    pc_fragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;
