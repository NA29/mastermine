/** Shared by everything that sits inside the lattice. */
const LATTICE = /* glsl */ `
  uniform highp sampler3D uOcc;
  uniform vec3 uOccSize;
  uniform vec3 uCenter;
  uniform vec3 uLight;
  uniform float uPitch;
  uniform float uAoPower;
  uniform float uTime;
  uniform vec4 uVeil; // plane in front of which cubes dissolve, and their shade with them

  // World position to cell units; the texture has a one-cell empty border.
  vec3 toLattice(vec3 p) { return p / uPitch + uCenter; }
  float occ(vec3 q) { return texture(uOcc, (q + 1.5) / uOccSize).r * smoothstep(0.0, 1.0, dot(uVeil.xyz, (q - uCenter) * uPitch) + uVeil.w); }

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
  in vec4 iLook;  // flag, glow, tone (-1 a hint says mine, 1 safe, 2 wrong, 3 cool), random + how solid it is in whole 255ths
  out vec3 vN, vLocal, vWorld;
  out vec4 vLook;
  out float vDist;
  flat out vec4 vRot;
  flat out float vSolid;
  ${ROTATE}
  void main() {
    vLocal = position;
    vRot = iRot;
    vN = qrot(iRot, normal);
    vWorld = iPos.xyz + qrot(iRot, position * iPos.w);
    vLook = vec4(iLook.xyz, fract(iLook.w));
    vSolid = floor(iLook.w) / 255.0;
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
  flat in vec4 vRot;
  flat in float vSolid;
  uniform vec3 uCube, uShade, uSun, uRim, uFlag, uFlagInk, uGlow, uSafe, uDanger;
  uniform vec3 uMine, uFace;
  const float BEVEL = 0.375;
  uniform int uStyle; // 0 keys, 1 crate, 2 steel, 3 ice
  uniform float uSunPower, uAmbient, uRimPower, uWin;
  uniform vec4 uPulse[3]; // centre, radius
  uniform float uPulseFade[3];
  ${LATTICE}${FOG}${ROTATE}

  vec2 faceUv(vec3 p) {
    vec3 a = abs(p);
    return a.x > a.y && a.x > a.z ? vec2(-sign(p.x) * p.z, p.y) : a.z > a.y ? vec2(sign(p.z) * p.x, p.y) : vec2(p.x, -sign(p.y) * p.z);
  }

  // A pennant on a staff, drawn on every face so a flag reads from any side.
  float pennant(vec2 p) {
    float staff = max(abs(p.x + 0.15) - 0.022, abs(p.y) - 0.27);
    vec2 q = p - vec2(-0.13, 0.13);
    float flagShape = max(-q.x, max(abs(q.y) - 0.15 * (1.0 - q.x / 0.34), q.x - 0.34));
    return min(staff, flagShape);
  }

  float box(vec2 q, float x0, float y0, float x1, float y1) {
    vec2 d = abs(q - vec2(x0 + x1, y0 + y1) * 0.5) - vec2(x1 - x0, y1 - y0) * 0.5;
    return max(d.x, d.y);
  }
  // The same sunglasses and grin as the face between the counters, on its 40 grid.
  float face(vec2 p) {
    vec2 q = vec2(20.0 + abs(p.x) * 32.0, 20.0 - p.y * 32.0);
    float glasses = min(box(q, 20.0, 11.0, 33.0, 14.0), max(box(q, 22.0, 11.0, 30.0, 19.5), (abs(q.x - 26.0) + q.y - 22.3) * 0.7));
    float grin = min(box(q, 25.0, 23.0, 28.0, 26.6), max(box(q, 19.0, 25.0, 28.0, 28.2), (q.x + q.y - 54.6) * 0.7));
    return min(glasses, grin);
  }

  float line(float d, float half_) { float w = fwidth(d); return 1.0 - smoothstep(half_ - w, half_ + w, abs(d)); }
  float noise(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  // How light each spot of the material is, around 1, and how much it shines.
  vec2 material(vec2 p, float id) {
    vec2 a = abs(p);
    float m = max(a.x, a.y);
    if (uStyle == 1) {
      // Boards nailed inside a frame, with one brace across.
      float grain = 0.95 + 0.07 * sin(p.y * 90.0 + sin(p.x * 9.0 + id * 6.0) * 2.0);
      float boards = max(line(p.y + 0.105, 0.007), line(p.y - 0.105, 0.007));
      float c = (p.x + p.y) * 0.707, brace = step(abs(c), 0.075), frame = step(0.315, m);
      float k = mix(grain * 0.84 * (1.0 - 0.4 * boards), grain * 1.02, brace);
      k *= 1.0 - 0.45 * line(abs(c) - 0.075, 0.008) * (1.0 - frame);
      k = mix(k, 1.1 * (0.96 + 0.05 * sin((a.x > a.y ? p.x : p.y) * 80.0)), frame);
      return vec2(k * (1.0 - 0.5 * line(m - 0.315, 0.009)), 0.25);
    }
    if (uStyle == 2) {
      // Brushed plate, a pressed edge and four rivets.
      float brush = 0.97 + 0.05 * (noise(vec2(floor(p.y * 150.0), id)) + noise(vec2(floor(p.y * 47.0), id + 3.0)) - 1.0);
      vec2 r = a - 0.3;
      float rivet = length(r);
      float k = brush * mix(1.0, 1.16, step(0.375, m)) * (1.0 - 0.5 * line(m - 0.375, 0.011));
      k *= 1.0 - 0.6 * line(rivet - 0.05, 0.011);
      return vec2(k + 0.3 * (1.0 - smoothstep(0.034, 0.048, rivet)) * (0.5 + (p.y - sign(p.y) * 0.3) * 9.0), 2.4);
    }
    // Clear at the rim, clouded inside, with a crack or two.
    float c1 = p.x * 0.8 + p.y * 0.35 + 0.05 * sin(p.y * 17.0 + id * 9.0) + (id - 0.5) * 0.35;
    float c2 = p.y * 0.9 - p.x * 0.4 + 0.04 * sin(p.x * 21.0 + id * 5.0) - (id - 0.5) * 0.3;
    float crack = max(line(c1, 0.005) * step(p.y, 0.12), line(c2, 0.004) * step(c1, 0.0));
    return vec2(0.82 + 0.34 * smoothstep(0.24, 0.44, m) + 0.5 * crack, 2.6);
  }

  // A flat bevel along every edge, like the raised squares of the original. The cube itself is a plain box:
  // both faces at an edge lean the same way there, so the two strips read as one cut.
  vec3 bevelled(vec3 n) {
    vec3 a = abs(vLocal), flat_ = step(max(a.x, max(a.y, a.z)) - 0.001, a), r = a * (1.0 - flat_);
    float m = max(r.x, max(r.y, r.z)), w = max(fwidth(m), 1e-4);
    vec3 side = smoothstep(m - w, m, r) * (1.0 - flat_) * sign(vLocal);
    return normalize(n + qrot(vRot, side) * smoothstep(BEVEL - w * 0.5, BEVEL + w * 0.5, m));
  }

  void main() {
    vec3 N = normalize(vN), V = normalize(cameraPosition - vWorld);
    vec3 q = toLattice(vWorld);
    float ao = ambientOcclusion(q, N);
    float sh = lightThrough(q, N);
    // The shade between cubes belongs to the flat face; only the light turns with the bevel.
    N = bevelled(N);
    float cool = step(2.5, vLook.z);
    float tone0 = cool > 0.5 ? 0.0 : vLook.z;
    float flagAmt = max(vLook.x, cool);

    vec3 base = uCube * (1.0 + (vLook.w - 0.5) * 0.035);
    vec3 shade = uShade;
    float shine = 1.0;
    // Glass keeps its edges and whatever is painted on it.
    vec3 reach = abs(vLocal);
    float ink = mix(0.45, 0.6, flagAmt) * smoothstep(BEVEL - 0.006, BEVEL + 0.006, max(min(reach.x, reach.y), max(min(reach.y, reach.z), min(reach.x, reach.z))));
    if (uStyle > 0) {
      vec2 k = material(faceUv(vLocal), vLook.w);
      base *= mix(k.x, 1.0, flagAmt);
      shine = k.y;
    }
    if (flagAmt > 0.001) {
      vec3 paint = mix(uFlag, uFace, cool);
      base = mix(base, paint, flagAmt);
      shade = mix(shade, paint * 0.35, flagAmt);
      vec3 a = abs(vLocal);
      vec2 uv = faceUv(vLocal);
      // A wrong flag is crossed out once the mines are shown.
      vec2 x = abs(uv / 0.9);
      float front = vLocal.z > 0.0 && a.z >= max(a.x, a.y) ? 1.0 : 0.0;
      float d = cool > 0.5 ? face(uv / 0.9) : tone0 > 1.5 ? max(abs(x.x - x.y) - 0.055, max(x.x, x.y) - 0.27) : pennant(uv / 0.9);
      float soft = min(fwidth(d), 0.08);
      float drawn = (1.0 - smoothstep(-soft, soft, d)) * flagAmt * mix(1.0, front, cool);
      base = mix(base, mix(uFlagInk, uMine, cool), drawn);
      ink = max(ink, drawn * 0.85);
    }

    float ndl = dot(N, uLight);
    float wrap = clamp(ndl * 0.86 + 0.14, 0.0, 1.0);
    float up = N.y * 0.5 + 0.5;
    vec3 col = mix(shade, base, clamp(ao * (0.5 + 0.5 * up), 0.0, 1.0)) * uAmbient * mix(0.72, 1.12, up) * mix(0.55, 1.0, ao);
    col += base * uSun * uSunPower * wrap * sh;

    vec3 H = normalize(uLight + V);
    col += uSun * pow(max(dot(N, H), 0.0), 26.0) * 0.2 * sh * shine;
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.2);
    col += uRim * fres * uRimPower * mix(0.35, 1.0, ao);

    // Highlights.
    float warn = step(tone0, -0.5);
    vec3 tone = tone0 > 1.5 ? uDanger : abs(tone0) > 0.5 ? uSafe : uGlow;
    // Red belongs to flags. A hinted mine is a warning sign: the hint colour with a mine on it.
    if (warn > 0.5) {
      vec2 m = faceUv(vLocal);
      float r = length(m), spoke = min(min(abs(m.x), abs(m.y)), min(abs(m.x - m.y), abs(m.x + m.y)) * 0.707);
      float mine = min(r - 0.17, max(spoke - 0.024, r - 0.27));
      mine = max(mine, 0.045 - length(m - vec2(-0.06, 0.06)));
      tone = mix(uMine, tone, smoothstep(-0.5, 0.5, mine / max(fwidth(mine), 1e-4)));
    }
    float edge = smoothstep(0.3, 0.5, max(max(min(abs(vLocal.x), abs(vLocal.y)), min(abs(vLocal.y), abs(vLocal.z))), min(abs(vLocal.x), abs(vLocal.z))));
    float g = vLook.y;
    // Hint cubes are filled; a wrong flag keeps its cross readable and only glows at the rim.
    float solid = warn > 0.5 ? 0.92 : tone0 < 0.5 ? 0.2 : flagAmt > 0.5 ? 0.12 : 0.86;
    col = mix(col, tone * mix(1.0, 0.72 + 0.4 * wrap * sh, step(0.5, abs(tone0))), clamp(g * (solid + edge * 0.75), 0.0, 0.92));

    for (int i = 0; i < 3; i++) {
      float d = abs(distance(vWorld, uPulse[i].xyz) - uPulse[i].w);
      col += uGlow * exp(-d * d * 5.0) * uPulseFade[i] * 0.55;
    }
    col = mix(col, uFogColor, fogAt(vDist));
    pc_fragColor = vec4(col, mix(vSolid, 1.0, ink * (0.35 * smoothstep(0.0, 0.03, vSolid) + 0.65 * smoothstep(0.05, 0.3, vSolid))));
    #include <colorspace_fragment>
    // Colours are laid over what is behind them ready-mixed. Red glass has a light of its own: over a green room plain red would turn brown.
    pc_fragColor.rgb = pc_fragColor.rgb * pc_fragColor.a + uFlag * (0.24 * flagAmt * (1.0 - pc_fragColor.a) * smoothstep(0.05, 0.3, vSolid));
  }
`;

export const LIFT = 1.3;
export const numberVert = /* glsl */ `
  #define LIFT ${LIFT.toFixed(2)}
  in vec4 iPos;   // xyz, scale
  in vec4 iLook;  // value, emphasis (0.5 noticed, 1 in question), flip, unused
  uniform float uSize;
  uniform vec2 uDigit; // smallest share of that size, and the share per unit of distance that keeps a digit readable
  out vec2 vUv;
  out float vDist;
  flat out float vValue;
  flat out float vEmph;
  void main() {
    vUv = position.xy + 0.5;
    vValue = iLook.x;
    vEmph = iLook.y;
    vec4 mv = viewMatrix * vec4(iPos.xyz, 1.0);
    vec2 p = position.xy * uSize * iPos.w * clamp(-mv.z * uDigit.y, uDigit.x, 1.0);
    p.x *= cos(iLook.z);
    mv.xy += p;
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
    // The number being talked about stands in front of its neighbours, without changing size.
    vec4 nearer = projectionMatrix * vec4(mv.xy, mv.z + max(0.0, iLook.y * 2.0 - 1.0) * LIFT, 1.0);
    gl_Position.z = nearer.z / nearer.w * gl_Position.w;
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
  uniform vec3 uSafe;
  ${FOG}
  void main() {
    float n = floor(vValue + 0.5);
    vec2 cell = vec2(mod(n, uGrid.x), floor(n / uGrid.x));
    vec2 uv = (cell + vec2(vUv.x, 1.0 - vUv.y)) / uGrid;
    float d = texture(uAtlas, uv).r;
    float w = clamp(fwidth(d) * 0.75, 0.004, 0.2);
    float ink = smoothstep(0.75 - w, 0.75 + w, d);
    // A hairline, so that dark digits do not sink into the room. On the grey of the cubes it all but disappears.
    float rim = mix(0.65, 0.52, min(1.0, vEmph * 2.0));
    float halo = max(ink, smoothstep(rim - w, rim + w, d));
    // The number in question sits on a plate, in the colour hints have.
    float asked = clamp(vEmph * 2.0 - 1.0, 0.0, 1.0);
    vec2 b = abs(vUv - 0.5) - 0.26;
    float edge = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - 0.06;
    float plate = (1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge)) * asked;
    halo = max(halo, plate);
    if (halo < 0.03) discard;
    int k = int(clamp(n - 1.0, 0.0, 8.0));
    vec3 color = mix(uMono > 0.5 ? uColors[6] : uColors[k], vec3(0.012), asked);
    vec3 back = mix(uHalo, uSafe, asked);
    float f = min(0.55, fogAt(vDist) * 1.7) * (1.0 - vEmph * 0.8);
    vec3 col = mix(mix(back, uFogColor, f), mix(color, uFogColor, f * 0.75), ink);
    pc_fragColor = vec4(col, halo);
    #include <colorspace_fragment>
  }
`;

export const mineVert = /* glsl */ `
  in vec4 iPos;
  in vec4 iRot;
  in vec4 iLook; // unused, heat, unused, random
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
  uniform vec3 uMine, uSun, uDanger;
  ${LATTICE}${FOG}
  void main() {
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vWorld);
    vec3 base = uMine;
    float ndl = clamp(dot(N, uLight) * 0.6 + 0.4, 0.0, 1.0);
    vec3 col = base * (0.45 + 0.75 * ndl);
    vec3 H = normalize(uLight + V);
    float gloss = pow(max(dot(N, H), 0.0), 38.0);
    col += uSun * gloss * 0.6;
    float fres = pow(1.0 - max(dot(N, V), 0.0), 2.4);
    col += uSun * 0.3 * fres;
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
    float drag = (1.0 - exp(-1.6 * age)) / 1.6;
    vec3 p = iStart.xyz + iVel.xyz * drag - vec3(0.0, 5.5 * age * age, 0.0);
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

/** Puffs of smoke: solid discs that swell, rise and close up again. */
export const smokeVert = /* glsl */ `
  in vec4 iStart; // xyz, birth
  in vec4 iVel;   // xyz, size
  in float iLife;
  uniform float uTime, uScale;
  out float vAge;
  void main() {
    float age = uTime - iStart.w;
    float t = age / iLife;
    vAge = t;
    if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    vec3 p = iStart.xyz + iVel.xyz * (1.0 - exp(-4.0 * age)) / 4.0;
    p.y += age * 0.9;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float swell = smoothstep(0.0, 0.18, t) * (1.0 - t * t);
    gl_PointSize = clamp(iVel.w * swell * uScale / -mv.z, 0.0, 200.0);
  }
`;

export const smokeFrag = /* glsl */ `
  precision highp float;
  in float vAge;
  uniform vec3 uColor, uFlag, uFace;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    vec3 hot = mix(uFace, uFlag, smoothstep(0.05, 0.2, vAge) * 0.75);
    vec3 col = mix(hot, uColor, smoothstep(0.2, 0.36, vAge));
    // Two flat tones, lit from the same shoulder as the cubes.
    col *= length(p - vec2(-0.28, -0.32)) < 0.72 ? 1.35 : 1.0;
    pc_fragColor = vec4(col, 1.0 - smoothstep(1.0 - fwidth(r) * 1.5, 1.0, r));
    #include <colorspace_fragment>
  }
`;

/** The inside of a very large tiled box. It turns with the view, so the eye always knows which way is up. */
export const roomVert = /* glsl */ `
  out vec2 vNdc;
  void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }
`;

export const roomFrag = /* glsl */ `
  precision highp float;
  in vec2 vNdc;
  uniform mat4 uInvProj, uCamWorld;
  uniform vec3 uTop, uWall, uFloor, uJoint, uSun;
  uniform float uJointAlpha, uWin, uFlash;
  uniform int uRoom; // 0 tiles, 1 cloth, 2 warning tape along the floor, 3 one lamp, 4 squared paper, 5 radar
  void main() {
    vec4 e = uInvProj * vec4(vNdc, 1.0, 1.0);
    vec3 dir = mat3(uCamWorld) * normalize(e.xyz / e.w);
    vec3 a = abs(dir);
    float m = max(a.x, max(a.y, a.z));
    vec2 uv;
    vec3 col;
    if (a.y == m) { uv = dir.xz / m; col = dir.y > 0.0 ? uTop : uFloor; }
    else if (a.x == m) { uv = dir.zy / m; col = mix(uWall, uFloor, 0.35); }
    else { uv = dir.xy / m; col = uWall; }
    // Corners gather shade.
    vec2 b = 1.0 - abs(uv);
    col *= 1.0 - 0.2 * exp(-b.x * 7.0) - 0.2 * exp(-b.y * 7.0);

    vec2 c = (uv * 0.5 + 0.5) * 13.0;
    vec2 w = min(fwidth(c), vec2(0.08));
    vec2 f = abs(fract(c - 0.5) - 0.5) / max(w, vec2(1e-4));
    // Where two walls meet the tile coordinates jump, so that seam is drawn from the direction itself.
    float g = 1.0 - (a.x + a.y + a.z - m - min(a.x, min(a.y, a.z))) / m;
    float line = max(1.0 - smoothstep(0.6, 1.6, min(f.x, f.y)), 1.0 - smoothstep(1.0, 2.2, g / max(fwidth(g), 1e-5)));
    if (uRoom == 1) {
      // Baize has no joints, only a nap: short fibres lying every way.
      vec2 n = floor(uv * 420.0);
      float nap = fract(sin(dot(n, vec2(12.9898, 78.233))) * 43758.5453) + fract(sin(dot(floor(uv * vec2(90.0, 700.0)), vec2(39.346, 11.135))) * 24634.6345);
      col *= 0.955 + 0.045 * nap;
      line = 0.0;
    }
    if (uRoom == 4) {
      // Five small squares to a big one.
      vec2 s = c * 5.0, sw = max(fwidth(s), vec2(1e-4)), sf = abs(fract(s - 0.5) - 0.5) / sw;
      line = max(line, 0.34 * (1.0 - smoothstep(0.5, 1.3, min(sf.x, sf.y))) * (1.0 - smoothstep(0.2, 0.5, max(sw.x, sw.y))));
    }
    if (uRoom == 5) {
      // Range rings and bearings below, nothing but a faint grid elsewhere.
      line *= 0.3;
      if (a.y == m) {
        float r = length(uv) * 6.0, rw = max(fwidth(r), 1e-4);
        float ring = 1.0 - smoothstep(0.7, 1.7, abs(fract(r - 0.5) - 0.5) / rw);
        float t = min(min(abs(uv.x), abs(uv.y)), min(abs(uv.x - uv.y), abs(uv.x + uv.y)) * 0.707) * 6.0;
        line = max(ring, 0.6 * (1.0 - smoothstep(0.7, 1.7, t / max(fwidth(t), 1e-4)))) * step(r, 6.0);
      }
    }
    col = mix(col, uJoint, line * uJointAlpha);
    // Night: the lights are off but for one lamp above the block.
    if (uRoom == 3 && a.y == m && dir.y < 0.0) col += vec3(0.075, 0.07, 0.06) * exp(-dot(uv, uv) * 2.6);
    if (uRoom == 2 && a.y < m && uv.y < -11.0 / 13.0) {
      // Tape on the lowest course of tiles.
      float t = (uv.x + uv.y) * 13.0, e2 = fwidth(t);
      float stripe = smoothstep(-e2, e2, abs(fract(t * 0.5) - 0.5) - 0.25);
      col = mix(col, vec3(0.012), stripe);
    }

    col += col * 0.16 * smoothstep(1.3, 0.0, length(vNdc - vec2(-0.25, 0.35)));
    col = mix(col, col * 1.12, uWin);
    col = mix(col, uSun, uFlash);
    col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;
    pc_fragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;
