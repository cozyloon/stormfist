// The renderer and one battleground: loading, quality, screen size, and getting the picture back if the graphics chip drops it.
import { THREE, U } from './gfx.js';
import { TIERS, ORDER, guess, governor } from './quality.js';
import { makeTextures } from './textures.js';
import { makeSky } from './sky.js';
import { makeTemple } from './temple.js';
import { makePlace } from './places.js';
import { makePost } from './post.js';
import { makeArena } from './rules/arena.js';

/** progress(0..1, words) is called between pieces of work, so the loading bar can move. */
export async function makeStage(canvas, { want = 'auto', progress = () => {}, onTier = () => {} } = {}) {
  const rest = () => new Promise(r => setTimeout(r, 0)), data = await (await fetch('data/battlegrounds.json')).json(), A = makeArena(data, 'temple');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: want === 'low' || matchMedia('(pointer:coarse)').matches, powerPreference: 'high-performance', stencil: false });
  let auto = !TIERS[want], q = { ...TIERS[auto ? guess(renderer.getContext()) : want] }; const built = q;
  renderer.toneMapping = q.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1800);
  progress(0.05, 'Cutting stone'); await rest(); const gen = makeTextures(q, Math.min(8, renderer.capabilities.getMaxAnisotropy())); let r, n = 0; while (!(r = gen.next()).done) { progress(Math.min(0.5, 0.05 + ++n * 0.055), 'Cutting stone'); await rest(); } const T = r.value; U.uNoise.value = T.noise;
  progress(0.52, 'Lighting the sky'); await rest(); const sky = makeSky(scene, renderer, q, 'temple'); renderer.toneMappingExposure = sky.exposure;
  progress(0.6, 'Raising the temple'); await rest(); const grounds = { temple1: { A, id: 'temple', place: makeTemple(scene, A, T, q) } }; let now = grounds.temple1; let post = null; const need = () => { if (q.post && !post) { post = makePost(renderer, q); post.C.exposure.value = sky.exposure; } else if (post) post.setQuality(q); }; need();

  let W = 1, H = 1, px = 1; const info = { calls: 0, tris: 0 };
  const gov = governor(what => { if (what === 'scale') { size(); return true; } const i = ORDER.indexOf(q.name); if (i <= 0) return false; setTier(ORDER[i - 1]); onTier(q.name); return true; });
  function size() { const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight); W = w; H = h; px = Math.min(devicePixelRatio || 1, q.pr, Math.sqrt(q.maxPx / (w * h))) * gov.scale; renderer.setPixelRatio(px); renderer.setSize(w, h, false); if (post) post.resize(w * px, h * px); camera.aspect = w / h; camera.fov = w > h ? 62 : 75; camera.updateProjectionMatrix(); }
  function setTier(name) { const was = q; q = { ...TIERS[name] }; renderer.toneMapping = q.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; if (was.shadow !== q.shadow) sky.setShadow(q); need(); if (was.post !== q.post) scene.traverse(o => { if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true; }); size(); }
  size(); sky.bake();

  let lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; }); canvas.addEventListener('webglcontextrestored', () => { lost = false; sky.restore(); size(); });
  return {
    renderer, scene, camera, A, T, sky, arenas: data.arenas.map(({ id, name }) => ({ id, name })), get place() { return now.place; }, gov, info, built, get post() { return post; }, get q() { return q; }, get auto() { return auto; }, get lost() { return lost || renderer.getContext().isContextLost(); }, get size() { return [Math.round(W * px), Math.round(H * px)]; }, resize: size,
    /** The ground for so many fighters on each side. The larger one is only built when somebody first needs it. */
    ground(side, use = true, id = now.id) { const g = grounds[id + side] ||= (() => { const A = makeArena(data, id, side), place = id === 'temple' ? makeTemple(scene, A, T, q) : makePlace(id, scene, A, T, q); place.show(false); return { A, place, id }; })(); if (use && now !== g) { const other = now.id !== id; now.place.show(false); now = g; g.place.show(true); if (other) { sky.mood(id); renderer.toneMappingExposure = sky.exposure; if (post) post.C.exposure.value = sky.exposure; } sky.reach(side > 1 ? 1.25 : 1); } return g.A; },
    choose(name) { auto = !TIERS[name]; gov.set(1); gov.reset(); setTier(auto ? guess(renderer.getContext()) : name); },
    /** Build every shader before the first picture, for the surface it will really be drawn to. */
    async warm() { if (!renderer.compileAsync || lost || renderer.getContext().isContextLost()) return; const gone = new Promise(r => canvas.addEventListener('webglcontextlost', r, { once: true })); /* if the chip lets go meanwhile, nothing would ever answer */ renderer.setRenderTarget(q.post ? post.target : null); const p = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null); await Promise.race([gone, Promise.all([p, q.post ? post.warm() : 0])]); },
    render() { if (lost) return; renderer.info.reset(); if (q.post) post.render(scene, camera); else { renderer.setRenderTarget(null); renderer.render(scene, camera); } info.calls = renderer.info.render.calls; info.tris = renderer.info.render.triangles; },
  };
}
