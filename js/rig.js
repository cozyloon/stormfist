// Skeletons with analytic two-bone inverse kinematics. Bones are kept flat in model space, which makes IK simple and exact.
import { THREE, mat } from './gfx.js';
import { clamp } from './math.js';
const V = () => new THREE.Vector3(), X = V(), Y = V(), Z = V(), D = V(), A = V(), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion();

let bodyM = null; export const flap = { value: 0 }, trim = { value: new THREE.Color('#957040') };
/** One material for every living thing. hide = { value: height } makes a private copy that is cut off above that height, for first person. aM: 0 skin, 1 cloth, 2 hair, 3 fur, 4 gloss, 5 eye. */
export function bodyMaterial(own) {
  const hide = own && { value: 99 }, hot = own ? own.trim : trim, none = { value: 0 }; if (bodyM && !hide) return bodyM; const m = mat({ vertexColors: true, roughness: 0.7 }, {
    key: 'body', uniforms: { uFlap: flap, uTrim: hot, uHide: hide || { value: 99 }, uIce: own ? own.ice : none, uHit: own ? own.hit : none, uDyed: own ? own.dyed : none, uFrom: own ? own.from : { value: Array.from({ length: 7 }, () => new THREE.Vector3()) }, uTo: own ? own.to : { value: Array.from({ length: 7 }, () => new THREE.Vector3()) } }, vHead: 'uniform float uDyed; uniform vec3 uFrom[7], uTo[7]; attribute float aM; uniform float uFlap; varying float vM; varying vec3 vR;', vPos: '/* an outfit: each cloth colour moves to its new one, and mixtures of two move with both */ if (uDyed > .5 && aM > .5 && (aM < 1.5 || aM > 3.5 && aM < 4.5)) { vec3 d = vec3(0.); float n = 1e-9; for (int i = 0; i < 7; i++) { vec3 e = vColor.rgb - uFrom[i]; float w = dot(e, e) + 1e-6; w = 1./(w*w); d += (uTo[i] - uFrom[i])*w; n += w; } vColor.rgb = max(vColor.rgb + d/n, 0.); } vM = aM; vR = position; { float c = step(.5, aM)*step(aM, 1.5); /* a riding jacket is held still by its armour: only the sleeves ripple, or the cloth would swallow the plates and show them again */ if (aM > 1.01) c *= step(1.1, aM)*smoothstep(.22, .29, abs(position.x)); transformed += normal*c*uFlap*(sin(position.y*31. + uTime*23. + position.x*17.)*.0045 + sin(position.y*13. - uTime*15.)*.004); }',
    fHead: 'uniform vec3 uTrim; uniform float uHide, uIce, uHit; varying float vM; varying vec3 vR; vec3 bN; float bR; float h3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }',
    fColor: /* glsl */`if (vR.y > uHide) discard; { float m = floor(vM + .5); vec3 c = diffuseColor.rgb; vec4 a = texture2D(uNoise, vR.xy*1.9 + vR.z*1.3), b = texture2D(uNoise, vR.zy*6.1 + vR.x*4.7); bN = vec3(0.);
      if (m < .5) { vec3 f = vR - vec3(0., 1.53, 0.); if (f.y > -.02 && f.z > .035) { // brows, lashes, lips and a little warmth, drawn on
          float ax = abs(f.x), w = fwidth(f.y) + .0004, t = clamp((ax - .0125)/.036, 0., 1.), by = .1045 + .0085*sin(t*2.1) - t*.002; float brow = smoothstep(w, -w, abs(f.y - by) - mix(.0030, .0009, t*t))*smoothstep(.0115, .015, ax)*smoothstep(.052, .047, ax); c = mix(c, vec3(.018,.010,.008), brow*.85);
          vec2 e = vec2((ax - .0315)/.0168, (f.y - .0832 - (ax - .03)*.10)/.0088); float r = length(e); c = mix(c, vec3(.012,.007,.006), smoothstep(1.42, 1.12, r)*smoothstep(-.05, .45, e.y)*.92); c *= 1. - .22*smoothstep(1.9, 1., r);
          vec2 l = vec2(f.x/.0205, (f.y - .0200)/.0098); float lm = l.x*l.x + abs(l.y)*(1. + l.x*l.x*.4), bow = smoothstep(1.05, .85, lm); c = mix(c, c*vec3(.80,.46,.44), bow*.85); c *= 1. - .55*smoothstep(.0012 + w*.5, 0., abs(f.y - .0198 + l.x*l.x*.0012))*smoothstep(1.05, .8, abs(l.x)); c *= mix(vec3(1.), vec3(1.10,.90,.86), smoothstep(.022, .004, length(vec2(ax - .043, f.y - .052)))*.6); }
        c *= .90 + .22*a.r; c *= mix(vec3(1.), vec3(1.10,.93,.90), b.g*.5); bR = mix(.46,.62,b.b); bN = (b.rgb - .5)*.10; }
      else if (m < 1.5) { float weave = sin(vR.y*1100.)*sin((vR.x + vR.z)*1100.); vec4 f = texture2D(uNoise, vec2(vR.x*1.1 + vR.z*1.4, vR.y*.55)*1.7); c *= .80 + .34*f.r + weave*.025; bR = .9; bN = vec3(f.r - .5, (a.g - .5)*.8, f.g - .5)*.75; }
      if (vM > 1.15 && vM < 1.45 && vR.z > -.05) { // a jacket that wraps left over right: dark facing with a fine gold edge, and the vest inside the V
        float d = 1.425 - vR.y, xa = .058 - d*.40, xb = -.058 + d*.40, w = fwidth(vR.x) + .0006, x = vR.x; vec3 dark = vec3(.020,.014,.013)*(.8 + .5*a.r);
        float inV = smoothstep(xb - w, xb + w, x)*smoothstep(xa + w, xa - w, x), b1 = smoothstep(xa - w, xa + w, x)*smoothstep(xa + .027 + w, xa + .027 - w, x), b2 = smoothstep(xb + w, xb - w, x)*smoothstep(xb - .027 - w, xb - .027 + w, x)*smoothstep(xa + w, xa - w, x);
        float e1 = smoothstep(.0022 + w, .0022 - w*.5, abs(x - xa - .027)) + smoothstep(.0022 + w, .0022 - w*.5, abs(x - xa)), e2 = (smoothstep(.0022 + w, .0022 - w*.5, abs(x - xb + .027)) + smoothstep(.0022 + w, .0022 - w*.5, abs(x - xb)))*step(x, xa); c = mix(c, dark, clamp(inV + b1 + b2, 0., 1.)); c = mix(c, uTrim*(.8 + .4*b.r), clamp(e1 + e2, 0., 1.)*.9); }
      else if (m > 1.5 && m < 2.5) { float s = texture2D(uNoise, vec2((vR.x + vR.z*.7)*9., vR.y*1.6)).a; c *= .6 + .9*s; bR = .38; bN = vec3(s - .5, 0., 0.)*.5; }
      else if (m > 2.5 && m < 3.5) { float s = texture2D(uNoise, vec2(vR.x*7. + vR.y*9., vR.z*2.6 + vR.y*2.)).a; c *= .72 + .5*s; c *= .86 + .3*a.g; bR = .82; bN = vec3(s - .5, (b.g - .5), s - .5)*.42; }
      else if (m > 3.5) { bR = m < 4.5 ? .28 : .05; if (m > 4.5) { vec2 e = vec2(abs(vR.x) - .0305, vR.y - 1.6130); float r = length(e), w = fwidth(r) + .0002; vec3 ir = mix(vec3(.10,.035,.010), vec3(.30,.12,.03), smoothstep(.0028,.0058,r))*(.75 + .5*b.r); c = mix(c, vec3(.03,.012,.008), smoothstep(.0074 + w, .0074 - w, r)); c = mix(c, ir, smoothstep(.0066 + w, .0066 - w, r)); c = mix(c, vec3(.004), smoothstep(.0030 + w, .0030 - w, r)); c *= mix(.45, 1., smoothstep(.0075, .001, e.y)); c += vec3(.8)*smoothstep(.0014, .0008, length(vec2(vR.x*sign(1.) - (vR.x > 0. ? .0325 : -.0285), e.y - .0026))); } }
      c *= mix(1., .70, uWet*step(.5, m)*step(m, 3.5)); bR = mix(bR, bR*.5, uWet*step(m, 3.5)); if (uIce > .01) { float fr = texture2D(uNoise, vR.xy*2.3 + vR.z*1.7).r*.6 + texture2D(uNoise, vR.zy*7. + vR.x*5.).g*.4; float k = smoothstep(1. - uIce, 1.25 - uIce, fr + .25); c = mix(c, vec3(.42,.66,.78)*(.7 + .6*fr), k*.86); bR = mix(bR, .16, k); bN += (fr - .5)*k; } diffuseColor.rgb = c; }`,
    fRough: 'roughnessFactor = bR;', fNormal: 'normal = normalize(normal + mat3(viewMatrix)*bN);',
    // soft light through skin, and a rim of sky light that lifts figures off the background
    fLight: '{ vec3 L = normalize((viewMatrix*vec4(uSun, 0.)).xyz); float nl = dot(normal, L), rim = pow(1. - max(dot(normal, geometryViewDir), 0.), 3.5); reflectedLight.directDiffuse += diffuseColor.rgb*uSunCol*step(vM, .5)*vec3(.9,.28,.14)*smoothstep(-.35, .25, nl)*(1. - smoothstep(.0,.5,nl))*.35; reflectedLight.indirectDiffuse += vec3(1.,.82,.6)*uHit*(.04 + rim*.6); reflectedLight.indirectDiffuse += (diffuseColor.rgb*.8 + .02)*(uHorizon*.35 + uSunCol*max(0., dot(-geometryViewDir, L))*.7)*rim; }',
  }); return hide ? m : (bodyM = m);
}

/** joints: [[x, y, z], ...] in the pose the mesh was modelled in. */
export function makeRig(geometry, joints, material = bodyMaterial()) {
  const root = new THREE.Group(), bones = joints.map(j => { const b = new THREE.Bone(); b.position.set(...j); root.add(b); return b; });
  const mesh = new THREE.SkinnedMesh(geometry, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh); root.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); const up = root.updateMatrixWorld; root.updateMatrixWorld = function (f) { if (root.visible) up.call(root, f); }; // hidden figures cost nothing
  const rest = joints.map(j => new THREE.Vector3(...j));
  const basis = (dir, pole) => { Y.copy(dir).normalize(); X.crossVectors(Y, pole).normalize(); if (X.lengthSq() < 0.5) X.set(1, 0, 0); Z.crossVectors(X, Y); return m4.makeBasis(X, Y, Z); };
  const cache = new Map();
  const R = {
    root, bones, mesh, rest,
    /** Place bone i relative to an already placed parent p. */
    follow(i, p, q) { const b = bones[i], o = bones[p]; b.position.copy(rest[i]).sub(rest[p]).applyQuaternion(o.quaternion).add(o.position); if (q) b.quaternion.copy(q); else b.quaternion.copy(o.quaternion); return b; },
    /** Bend bones a-b so that joint c reaches target; pole is the way the middle joint points. */
    reach(a, b, c, target, pole) {
      const l1 = rest[a].distanceTo(rest[b]), l2 = rest[b].distanceTo(rest[c]), P = bones[a].position; D.copy(target).sub(P); let d = D.length(); const full = (l1 + l2) * 0.998; let stretch = 1; if (d > full) stretch = Math.min(d / full, 1.06); d = clamp(d, Math.abs(l1 - l2) + 0.01, full * stretch); D.normalize();
      const L1 = l1 * stretch, L2 = l2 * stretch, cs = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), sn = Math.sqrt(1 - cs * cs); A.copy(pole).addScaledVector(D, -pole.dot(D)).normalize();
      let r = cache.get(a); if (!r) { const u = rest[b].clone().sub(rest[a]), w = rest[c].clone().sub(rest[b]), ax = rest[c].clone().sub(rest[a]).normalize(), pl = u.clone().addScaledVector(ax, -u.dot(ax)); if (pl.length() < 0.02) pl.copy(pole); r = { u: new THREE.Quaternion().setFromRotationMatrix(basis(u, pl)).invert(), w: new THREE.Quaternion().setFromRotationMatrix(basis(w, pl)).invert() }; cache.set(a, r); }
      bones[b].position.copy(P).addScaledVector(D, cs * L1).addScaledVector(A, sn * L1); bones[c].position.copy(P).addScaledVector(D, d);
      const u = V().copy(bones[b].position).sub(P), w = V().copy(bones[c].position).sub(bones[b].position);
      bones[a].quaternion.setFromRotationMatrix(basis(u, A)).multiply(r.u); bones[b].quaternion.setFromRotationMatrix(basis(w, A)).multiply(r.w);
    },
  };
  return R;
}
export { q0 };
