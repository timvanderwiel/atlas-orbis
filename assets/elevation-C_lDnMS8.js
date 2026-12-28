import{Dr as e,Gt as t}from"./index-DlBxnhra.js";var n={value:null},r={value:0};function i(i){new e().load(`./data/elevation.jpg`,e=>{e.minFilter=t,e.anisotropy=8,e.generateMipmaps=!0,n.value=e,r.value=1,i(e)})}var a=`
  uniform sampler2D uElev; uniform float uElevOn;
  vec2 llOf(vec3 n){ return vec2(degrees(asin(clamp(n.y, -1.0, 1.0))), 90.0 - degrees(atan(n.z, n.x))); }
  vec3 dirOf(float lat, float lng){ float phi = radians(90.0 - lat), th = radians(90.0 - lng);
    return vec3(sin(phi) * cos(th), cos(phi), sin(phi) * sin(th)); }
  float elevAt(float lat, float lng){ return texture2D(uElev, vec2(fract((lng + 180.0) / 360.0), (lat + 90.0) / 180.0)).r; }
  // returns (height 0..1, relief -1..1) lit by the direction L
  vec2 relief(vec3 wp, vec3 L){
    if (uElevOn < 0.5) return vec2(0.0);
    vec3 n = normalize(wp); vec2 ll = llOf(n);
    float d = 0.18;                                    // degrees between samples (~20 km)
    float h = elevAt(ll.x, ll.y);
    float he = elevAt(ll.x, ll.y + d / max(cos(radians(ll.x)), 0.2));
    float hn = elevAt(min(ll.x + d, 89.9), ll.y);
    vec3 east = normalize(dirOf(ll.x, ll.y + 0.5) - n), north = normalize(dirOf(ll.x + 0.5, ll.y) - n);
    vec3 bn = normalize(n - 9.0 * ((he - h) * east + (hn - h) * north));   // exaggerated slopes
    return vec2(h, clamp((dot(bn, L) - dot(n, L)) * 4.0, -1.0, 1.0));
  }
`,o={value:.45};window.__detail=o;var s=`
  uniform float uDetail;
  float dHash(vec3 p){ p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float dNoise(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(mix(dHash(i), dHash(i + vec3(1,0,0)), f.x), mix(dHash(i + vec3(0,1,0)), dHash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(dHash(i + vec3(0,0,1)), dHash(i + vec3(1,0,1)), f.x), mix(dHash(i + vec3(0,1,1)), dHash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  // value noise with its slope (derivative), for erosion-like layering
  vec4 dNoiseD(vec3 x){
    vec3 i = floor(x), f = fract(x);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0), du = 30.0 * f * f * (f * (f - 2.0) + 1.0);
    float a = dHash(i), b = dHash(i + vec3(1,0,0)), c = dHash(i + vec3(0,1,0)), d = dHash(i + vec3(1,1,0));
    float e = dHash(i + vec3(0,0,1)), f1 = dHash(i + vec3(1,0,1)), g = dHash(i + vec3(0,1,1)), h = dHash(i + vec3(1,1,1));
    float k1 = b - a, k2 = c - a, k3 = e - a, k4 = a - b - c + d, k5 = a - c - e + g, k6 = a - b - e + f1, k7 = -a + b + c - d + e - f1 - g + h;
    float v = a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z;
    vec3 dv = du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y);
    return vec4(v * 2.0 - 1.0, dv * 2.0);
  }
  // put the detail over a colour like an overlay layer: neutral detail leaves the original texture as it is,
  // lit slopes lift it and shaded ones deepen it, keeping its hue
  vec3 detailOverlay(vec3 base, vec2 fd, float k){
    float b = clamp(0.5 + (fd.y * 0.5 + (fd.x - 0.5)) * k, 0.0, 1.0);
    vec3 lo = 2.0 * base * b, hi = 1.0 - 2.0 * (1.0 - base) * (1.0 - b);
    return mix(lo, hi, step(0.5, base));
  }
  vec2 fineDetail(vec3 wp, vec3 L, float amp){
    vec3 n = normalize(wp);
    float px = max(length(fwidth(n)), 1e-7);           // how much of the globe one pixel covers
    float h = 0.0, f = 160.0, a = 1.0, wsum = 0.0;
    vec3 dsum = vec3(0.0);
    // each layer is turned against the last, so the noise grid never lines up into squares
    const mat3 rot = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
    vec3 q = n * f;
    for (int i = 0; i < 6; i++) {
      float k = smoothstep(5.0, 12.0, 1.0 / (f * px)); // a layer shows only once its bumps are ~6+ pixels wide
      vec4 nd = dNoiseD(q);
      dsum += nd.yzw;
      // erosion: where the layers above are steep, finer bumps are worn away; they survive on crests and in flats
      float v = nd.x / (1.0 + dot(dsum, dsum));
      h += k * a * v / f; wsum += k * a;
      f *= 2.03; q = rot * q * 2.03; a *= 0.5;
    }
    float g = clamp(0.5 + h * f * 0.0004, 0.0, 1.0);  // a soft tone from the height itself
    // broken up: a slow, large pattern makes some stretches rough and leaves others nearly smooth
    float dPatch = smoothstep(0.3, 0.75, dNoise(n * 22.0 + 7.3) * 0.65 + dNoise(n * 61.0 + 3.1) * 0.35);
    float pk = mix(0.12, 1.0, dPatch);
    h *= 100.0 * amp * uDetail * 14.0 * pk;                                   // height in world units
    // light it: tilt the surface by the slope of the detail (screen-space bump)
    vec3 dpx = dFdx(wp), dpy = dFdy(wp);
    vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
    float det = dot(dpx, r1);
    vec3 grad = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    vec3 bn = normalize(abs(det) * n - grad);
    float lit = clamp((dot(bn, L) - dot(n, L)) * 3.0, -1.0, 1.0);
    // far away nothing is left: both the grain and the light fade out with the layers (no pixel-sized speckle)
    float on = clamp(wsum * 2.0, 0.0, 1.0);
    return vec2(mix(0.5, g, on * pk), lit * on);
  }
`;export{a,r as i,s as n,i as o,n as r,o as t};