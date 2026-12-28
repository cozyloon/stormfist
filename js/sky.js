// Sky dome, sun, sky light, reflections and the sea of cloud under the mountain. One set of colours per battleground.
import { THREE, U, FOG, shader } from './gfx.js';

const MOODS = {
  temple: { zenith: 0x3a66a8, horizon: 0xf3bd88, sun: 0xffc488, power: 4.3, hemi: 1.35, ground: 0x6b5138, fog: 0xc3a897, glow: 0xe8863f, cloud: 0.42, mist: 0.0021, base: -9, fall: 0.055, el: 27, az: 52, exposure: 1.06, sea: 1 },
  harbour: { zenith: 0x1b2c4d, horizon: 0x4f6685, sun: 0xb4caf2, power: 3.0, hemi: 2.6, ground: 0x3a4250, fog: 0x43566f, glow: 0x5a78a8, cloud: 0.95, mist: 0.0060, base: -4, fall: 0.03, el: 48, az: 52, exposure: 1.18, sea: 0, wet: 1 },
  quarry: { zenith: 0x4a3a66, horizon: 0xe59a6c, sun: 0xffbe8a, power: 3.9, hemi: 1.7, ground: 0x7a3a24, fog: 0xa67c68, glow: 0xe8702f, cloud: 0.55, mist: 0.0038, base: -6, fall: 0.05, el: 24, az: 128, exposure: 1.22, sea: 0 },
};
const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';

export function makeSky(scene, renderer, q, id) {
  let m = MOODS[id]; const C = h => new THREE.Color(h), rad = Math.PI / 180;
  const colours = () => {
  U.uZenith.value.copy(C(m.zenith)); U.uHorizon.value.copy(C(m.horizon)); U.uSunCol.value.copy(C(m.sun)); U.uFog.value.copy(C(m.fog)); U.uGlow.value.copy(C(m.glow)).multiplyScalar(0.62); U.uCloud.value = m.cloud; U.uFogK.value.set(m.mist, m.base, m.fall);
  U.uSun.value.set(Math.sin(m.az * rad) * Math.cos(m.el * rad), Math.sin(m.el * rad), Math.cos(m.az * rad) * Math.cos(m.el * rad)); U.uWet.value = m.wet || 0;
  }; colours();

  const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 40, 24), shader('varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position, 1.); gl_Position = p.xyww; }', /* glsl */`
    uniform vec3 uZenith, uHorizon, uSunCol; uniform float uTime, uCloud; uniform sampler2D uNoise; varying vec3 vD; ${FOG}
    void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.), s = max(dot(d, uSun), 0.);
      vec3 c = mix(uHorizon, uZenith, 1. - pow(1. - y, 3.2)); c += uGlow*(pow(s, 5.)*.45 + pow(s, 42.)*.9) + uSunCol*(smoothstep(.99955, .99985, s)*14. + pow(s, 900.)*2.2);
      if (d.y > .005) { vec2 p = d.xz/(d.y + .13), w = uTime*vec2(.0022, .0010);
        float hi = texture2D(uNoise, p*vec2(.045,.12) + w*.6).g; c = mix(c, mix(uHorizon, vec3(1.), .5), smoothstep(.50,.80,hi)*.30*smoothstep(0.,.35,d.y));
        vec2 b = p*.075 + w; float n = texture2D(uNoise, b).r*.60 + texture2D(uNoise, b*3.1 + w).g*.27 + texture2D(uNoise, b*8. + w*2.).b*.13;
        vec2 l = normalize(uSun.xz + 1e-4)*.020; float n2 = texture2D(uNoise, b + l).r*.60 + texture2D(uNoise, b*3.1 + w + l*3.).g*.27 + .065;
        float cv = mix(.63, .28, uCloud), a = smoothstep(cv, cv + .17, n)*smoothstep(0., .13, d.y), lit = clamp(.55 + (n - n2)*4.2, 0., 1.);
        vec3 shade = mix(uHorizon*.50, uZenith*.75 + .12, .45), top = mix(uHorizon, uSunCol, .45)*1.12; c = mix(c, mix(shade, top, lit)*(1. - smoothstep(cv, cv + .5, n)*.30) + uGlow*pow(s, 7.)*(1. - a*.5)*.9, a*.93); }
      c = mix(c, airlight(d), smoothstep(.17, -.02, d.y)*.9); gl_FragColor = vec4(c, 1.);${END}`, {}, { side: THREE.BackSide, depthWrite: false }));
  dome.frustumCulled = false; dome.renderOrder = -10; scene.add(dome);

  const sun = new THREE.DirectionalLight(m.sun, m.power), hemi = new THREE.HemisphereLight(0xffffff, m.ground, m.hemi); sun.castShadow = true; scene.add(sun, sun.target, hemi);
  hemi.color.lerpColors(U.uZenith.value, U.uHorizon.value, 0.45).lerp(C(0xffffff), 0.25); sun.position.copy(U.uSun.value).multiplyScalar(70);
  let far = 1; const setShadow = Q => { const s = sun.shadow, c = s.camera; s.mapSize.set(Q.shadow, Q.shadow); if (s.map) { s.map.dispose(); s.map = null; } c.left = -34 * far; c.right = 34 * far; c.top = 26 * far; c.bottom = -26 * far; c.near = 10; c.far = 125; c.updateProjectionMatrix(); s.bias = -0.0004; s.normalBias = 0.045; s.radius = 1.3; }; setShadow(q);

  // what shiny things reflect: this sky, baked once into a small cube
  let pm = null, rt = null; const es = new THREE.Scene(), d2 = new THREE.Mesh(dome.geometry, dome.material); d2.frustumCulled = false; es.add(d2);
  function bake() { pm ||= new THREE.PMREMGenerator(renderer); const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; const o = pm.fromScene(es, 0, 0.1, 100, { size: 64 }); renderer.toneMapping = tm; if (rt) rt.dispose(); rt = o; scene.environment = o.texture; scene.environmentIntensity = 0.45; }

  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), shader('varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }', /* glsl */`uniform sampler2D uNoise; uniform float uTime; uniform vec3 uHorizon, uSunCol, uZenith; varying vec3 vP; ${FOG}
    void main(){ vec2 p = vP.xz, w = uTime*vec2(.0016,.0010); float n = texture2D(uNoise, p*.0031 + w).r*.55 + texture2D(uNoise, p*.0112 + w*2.).g*.3 + texture2D(uNoise, p*.034 + w*3.).b*.15; vec2 l = normalize(uSun.xz)*.03; float n2 = texture2D(uNoise, p*.0031 + w + l).r*.55 + texture2D(uNoise, p*.0112 + w*2. + l*1.6).g*.3 + .075;
      float lit = clamp(.5 + (n - n2)*3.6, 0., 1.), D = length(vP - cameraPosition); vec3 c = mix(mix(uHorizon, uZenith, .5)*.72, mix(uHorizon, uSunCol, .5)*1.12, lit*.85 + .12); c = mix(c, airlight(normalize(vP - cameraPosition)), smoothstep(90., 900., D)*.92);
      gl_FragColor = vec4(c, smoothstep(.22,.46,n)*smoothstep(16., 60., D));${END}`, {}, { transparent: true, depthWrite: false })); sea.position.y = -15; sea.renderOrder = 1; sea.visible = !!m.sea; scene.add(sea);

  /** Another battleground, another time of day. */
  function mood(k) { m = MOODS[k]; colours(); sun.color.set(m.sun); sun.intensity = m.power; hemi.groundColor.set(m.ground); hemi.intensity = m.hemi; hemi.color.lerpColors(U.uZenith.value, U.uHorizon.value, 0.45).lerp(C(0xffffff), 0.25); sun.position.copy(U.uSun.value).multiplyScalar(70); sea.visible = !!m.sea; bake(); }
  return { sun, mood, get exposure() { return m.exposure; }, bake, setShadow, /** How much ground the sun's shadows must cover, against the small battleground. */ reach(k) { if (far === k) return; far = k; const c = sun.shadow.camera; c.left = -34 * k; c.right = 34 * k; c.top = 26 * k; c.bottom = -26 * k; c.updateProjectionMatrix(); }, restore() { pm = rt = null; bake(); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } };
}
