// Every spark, flame and puff of dust in one draw call.
import { THREE, U, AURA, DYE } from './gfx.js';
const KIND = { dust: 0, flame: 1, ember: 2, air: 3, drop: 4, mist: 5, chip: 6, flash: 7, wave: 8, bolt: 9, stone: 10 };
const PLAIN = new Set(['dust', 'flash', 'wave']);
export function makeEffects(scene, max) {
  const n = max, X = new Float32Array(n * 3), Vv = new Float32Array(n * 3), life = new Float32Array(n), span = new Float32Array(n), size = new Float32Array(n), grow = new Float32Array(n), kind = new Uint8Array(n), seed = new Float32Array(n), aP = new Float32Array(n * 4), aQ = new Float32Array(n * 4); const tint = new Uint8Array(n); let next = 0, live = 0, seat = 0;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const P = new THREE.InstancedBufferAttribute(aP, 4), Qq = new THREE.InstancedBufferAttribute(aQ, 4); P.setUsage(THREE.DynamicDrawUsage); Qq.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', P); g.setAttribute('aQ', Qq); g.instanceCount = 0;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uSunCol: U.uSunCol, uHorizon: U.uHorizon, uAura: AURA },
    vertexShader: 'attribute vec4 aP, aQ; varying vec2 p; varying vec4 q0; void main(){ p = position.xy; q0 = aQ; float K = mod(aQ.z, 20.); float a = aQ.y*6.28 + aQ.x*(aQ.y - .5)*3.; vec2 r = mat2(cos(a), sin(a), -sin(a), cos(a))*p*aP.w; vec4 v = viewMatrix*vec4(aP.xyz, 1.); v.xy += K > 1.5 && K < 2.5 ? p*aP.w : r; gl_Position = projectionMatrix*v; }',
    fragmentShader: DYE + /* glsl */`uniform vec3 uSunCol, uHorizon; varying vec2 p; varying vec4 q0; vec4 q; float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1.,0.)), f.x), mix(h1(i + vec2(0.,1.)), h1(i + 1.), f.x), f.y); }
      void main(){ float seat = floor(q0.z/20. + .01); q = vec4(q0.xy, q0.z - seat*20., q0.w); float r = length(p), t = q.x, n = n2(p*2.1 + q.y*37.)*.6 + n2(p*4.7 + q.y*71. + t*1.5)*.4; vec3 c; float a;
        if (q.z < .5) { a = smoothstep(1., .15, r + (n - .5)*.7)*(1. - t)*smoothstep(0., .12, t)*.34; c = (uHorizon*.45 + uSunCol*.30)*vec3(.95,.86,.74)*a; }
        else if (q.z < 1.5) { float d = smoothstep(.95, .1, r + (n - .45)*.9 + t*.35); a = d*(1. - t)*.35; c = mix(vec3(.75,.10,.015), vec3(1.,.58,.16), d*(1. - t*.8))*d*(1. - t)*(1. - t)*2.6; }
        else if (q.z < 2.5) { a = 0.; c = vec3(1.,.42,.10)*smoothstep(1.,.0,r)*(1. - t)*5.; }
        else if (q.z > 9.5) { float d = max(abs(p.x)*1.2 + abs(p.y)*.6, abs(p.y)*1.1); a = step(d, .66)*(1. - t*t*t); c = mix(vec3(.13,.10,.07), vec3(.36,.29,.21), step(.0, p.x*.7 + p.y))*a*(uSunCol*.5 + uHorizon*.35); }
        else if (q.z > 8.5) { a = 0.; c = vec3(.55,.72,1.)*smoothstep(1.,0.,r)*(1. - t)*6.; }
        else if (q.z > 7.5) { float w = smoothstep(.10,.0,abs(r - .86)); a = 0.; c = vec3(1.,.93,.82)*w*(1. - t)*(1. - t)*1.1; }
        else if (q.z > 6.5) { float s = max(0., 1. - abs(p.x)*abs(p.y)*26.)*smoothstep(1.,.1,r), k = (1. - t)*(1. - t); a = 0.; c = vec3(1.,.90,.72)*(s*s*1.5 + smoothstep(.45,0.,r)*3.)*k; }
        else if (q.z > 5.5) { float d = max(abs(p.x)*1.5 + abs(p.y)*.7, abs(p.y)); a = step(d, .62)*(1. - t*t); c = mix(vec3(.42,.66,.80), vec3(.95,1.,1.), step(.0, p.x + p.y*.4))*a*(uSunCol*.25 + .55); }
        else if (q.z > 4.5) { a = smoothstep(1., .1, r + (n - .5)*.75)*(1. - t)*smoothstep(0., .1, t)*.30; c = (uHorizon*.55 + uSunCol*.18 + .12)*vec3(.92,.98,1.)*a; }
        else if (q.z > 3.5) { float d = length(p*vec2(1.25,1.)); a = smoothstep(.95,.7,d)*(1. - t*t)*.85; c = (mix(vec3(.10,.34,.42), vec3(.55,.80,.86), smoothstep(.2,.9,d)) + smoothstep(.34,.1,length(p - vec2(-.25,.35)))*1.3)*a*(uSunCol*.2 + .5); }
        else { float w = smoothstep(.2,.0,abs(r - .78 + (n - .5)*.25)); a = w*(1. - t)*.12; c = vec3(.8,.93,1.)*a*1.3; }
        gl_FragColor = vec4(dye(c, seat), a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 7; scene.add(m);
  const R = (a, b) => a + Math.random() * (b - a);
  function add(k, x, y, z, vx, vy, vz, sz, gr, sec) { const i = next; next = (next + 1) % n; X[i * 3] = x; X[i * 3 + 1] = y; X[i * 3 + 2] = z; Vv[i * 3] = vx; Vv[i * 3 + 1] = vy; Vv[i * 3 + 2] = vz; life[i] = 0; span[i] = sec; size[i] = sz; grow[i] = gr; kind[i] = KIND[k]; tint[i] = PLAIN.has(k) ? 0 : seat * 20; seed[i] = Math.random(); }
  const few = n < 500 ? 0.5 : 1; // seat: whose the next things are, 0 for nobody or the seat plus one. They take the colour that player bought
  return {
    get seat() { return seat; }, set seat(v) { seat = v; },
    dust(x, y, z, amount = 6, push = 1.6, dx = 0, dz = 0) { for (let i = 0; i < amount * few; i++) { const a = R(0, 6.28), s = R(0.3, 1) * push; add('dust', x + Math.cos(a) * 0.12, y + 0.06, z + Math.sin(a) * 0.12, Math.cos(a) * s + dx, R(0.15, 0.6), Math.sin(a) * s + dz, R(0.12, 0.24), R(0.5, 0.9), R(0.35, 0.8)); } },
    fire(p, vx, vy, vz, amount = 2, sz = 0.15) { for (let i = 0; i < Math.max(1, amount * few); i++) add('flame', p.x + R(-0.04, 0.04), p.y + R(-0.04, 0.04), p.z + R(-0.04, 0.04), vx + R(-0.6, 0.6), vy + R(-0.5, 0.6), vz + R(-0.6, 0.6), sz * R(0.7, 1.2), R(0.25, 0.6), R(0.16, 0.36)); if (Math.random() < 0.6 * few) add('ember', p.x, p.y, p.z, vx * 0.6 + R(-1.4, 1.4), vy * 0.6 + R(-0.2, 1.6), vz * 0.6 + R(-1.4, 1.4), R(0.012, 0.024), 0, R(0.4, 1)); },
    ember(x, y, z) { add('ember', x + R(-0.3, 0.3), y, z + R(-0.3, 0.3), R(-0.2, 0.4), R(0.7, 1.5), R(-0.2, 0.4), R(0.01, 0.018), 0, R(0.9, 1.9)); },
    /** Water thrown about: drops that fall and a little mist. */
    water(x, y, z, amount = 6, push = 2.5, vx = 0, vy = 0, vz = 0) { for (let i = 0; i < amount * few; i++) { const a = R(0, 6.28), s = R(0.2, 1) * push; add('drop', x + R(-0.06, 0.06), y + R(-0.06, 0.06), z + R(-0.06, 0.06), Math.cos(a) * s + vx, R(-0.2, 1) * push + vy, Math.sin(a) * s + vz, R(0.016, 0.045), 0, R(0.3, 0.65)); } },
    mist(x, y, z, amount = 3, push = 0.8, sz = 0.22, sec = 0.7) { for (let i = 0; i < Math.max(1, amount * few); i++) { const a = R(0, 6.28); add('mist', x + R(-0.15, 0.15), y + R(-0.1, 0.1), z + R(-0.15, 0.15), Math.cos(a) * push * R(0.3, 1), R(0, 0.7) * push, Math.sin(a) * push * R(0.3, 1), sz * R(0.6, 1.2), R(0.5, 1.1), sec * R(0.6, 1.2)); } },
    chips(x, y, z, amount = 8, push = 3) { for (let i = 0; i < amount * few; i++) { const a = R(0, 6.28), s = R(0.2, 1) * push; add('chip', x, y, z, Math.cos(a) * s, R(-0.1, 1.1) * push, Math.sin(a) * s, R(0.02, 0.055), 0, R(0.35, 0.7)); } },
    /** Broken stone. */
    stones(x, y, z, amount = 8, push = 3, vx = 0, vz = 0) { for (let i = 0; i < amount * few; i++) { const a = R(0, 6.28), s = R(0.2, 1) * push; add('stone', x + R(-0.1, 0.1), y + R(-0.1, 0.1), z + R(-0.1, 0.1), Math.cos(a) * s + vx, R(0.1, 1.1) * push, Math.sin(a) * s + vz, R(0.025, 0.085), 0, R(0.4, 0.9)); } },
    sparks(x, y, z, amount = 6, push = 4, vx = 0, vz = 0, kind = 'ember') { for (let i = 0; i < amount * few; i++) { const a = R(0, 6.28), s = R(0.3, 1) * push; add(kind, x, y, z, Math.cos(a) * s + vx, R(-0.4, 0.8) * push, Math.sin(a) * s + vz, R(0.014, 0.03), 0, R(0.18, 0.5)); } },
    flash(x, y, z, sz = 0.5, sec = 0.11) { add('flash', x, y, z, 0, 0, 0, sz, sz * 1.5, sec); }, shock(x, y, z, sz = 0.3, sec = 0.22) { add('wave', x, y, z, 0, 0, 0, sz * 0.4, sz * 5.5, sec); },
    ring(x, y, z, s = 0.5) { add('air', x, y, z, 0, 0, 0, s * 0.4, s * 5, 0.3); },
    update(dt) { live = 0; const d = Math.exp(-2.6 * dt); for (let i = 0; i < n; i++) { if (!span[i]) continue; life[i] += dt; const t = life[i] / span[i]; if (t >= 1) { span[i] = 0; continue; } const k = kind[i], j = i * 3; Vv[j] *= d; Vv[j + 2] *= d; Vv[j + 1] = Vv[j + 1] * d + (k === 1 ? 3.4 : k === 2 ? 0.6 : k === 4 || k === 6 || k === 10 ? -11 : k === 5 ? 0.5 : k === 9 ? -5 : 0.1) * dt; X[j] += Vv[j] * dt; X[j + 1] += Vv[j + 1] * dt; X[j + 2] += Vv[j + 2] * dt; const o = live++ * 4; aP[o] = X[j]; aP[o + 1] = X[j + 1]; aP[o + 2] = X[j + 2]; aP[o + 3] = size[i] + grow[i] * life[i]; aQ[o] = t; aQ[o + 1] = seed[i]; aQ[o + 2] = k + tint[i]; } g.instanceCount = live; m.visible = live > 0; P.clearUpdateRanges(); Qq.clearUpdateRanges(); P.addUpdateRange(0, live * 4); Qq.addUpdateRange(0, live * 4); P.needsUpdate = Qq.needsUpdate = true; },
    get live() { return live; },
  };
}
