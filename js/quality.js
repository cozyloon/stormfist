// Quality presets, automatic choice, and stepping down when the device cannot keep up.
export const TIERS = {
  low:    { name: 'low',    maxPx: 0.95e6, pr: 1.25, tex: 256, shadow: 1536, post: false, ao: false, msaa: 0, body: 0.0245, face: 0.0132, bits: 160, sides: 0, hq: false },
  medium: { name: 'medium', maxPx: 1.45e6, pr: 1.25, tex: 512, shadow: 2048, post: true,  ao: false, msaa: 2, body: 0.0175, face: 0.0092, bits: 400, sides: 1, hq: true },
  high:   { name: 'high',   maxPx: 3.2e6,  pr: 1.5,  tex: 512, shadow: 3072, post: true,  ao: true,  msaa: 4, body: 0.0140, face: 0.0073, bits: 900, sides: 1, hq: true },
};
export const ORDER = ['low', 'medium', 'high'];

/** First guess from the hardware. Frame timing corrects it during play. */
export function guess(gl) {
  const ua = navigator.userAgent, touch = navigator.maxTouchPoints > 1, phone = /Android|iPhone|iPad|Mobile/i.test(ua) || (touch && matchMedia('(pointer:coarse)').matches);
  const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'), gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  if (/SwiftShader|llvmpipe|Software|Basic Render/i.test(gpu)) return 'low';
  if (phone) return (/Apple/i.test(gpu) || /Adreno \(TM\) (6[5-9]|7|8)|Mali-G(7[1-9]|[67]1\d)|Immortalis|Xclipse/i.test(gpu)) && mem >= 4 ? 'medium' : 'low';
  if (/RTX|GTX|Radeon (RX|Pro)|Apple M|Arc\(?/i.test(gpu)) return 'high';
  return cores >= 4 ? 'medium' : 'low';
}

/** Watches frame times: trims the resolution first, then drops a tier. */
export function governor(apply) {
  let avg = 16, slow = 0, fast = 0, scale = 1, warm = 0;
  return {
    get scale() { return scale; }, get ms() { return avg; }, reset() { warm = 0; slow = fast = 0; }, set(s) { scale = s; },
    frame(ms, auto) {
      if (ms > 250) return; if (warm < 90) { warm++; avg = ms; return; } avg += (ms - avg) * 0.05; if (!auto) return;
      if (avg > 31) { slow++; fast = 0; } else if (avg < 20) { fast++; slow = Math.max(0, slow - 1); } else slow = Math.max(0, slow - 1);
      if (slow > 70) { slow = 0; warm = 40; if (scale > 0.72) { scale = Math.max(0.7, scale - 0.12); apply('scale'); } else if (apply('down')) scale = 1; }
      if (fast > 900 && scale < 1) { fast = 0; scale = Math.min(1, scale + 0.1); apply('scale'); }
    },
  };
}
