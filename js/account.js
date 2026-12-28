// "Continue with Google". Google's own script draws the button and gives the page a token. The game's server checks it.
import { GOOGLE } from './config.js';
export const canGoogle = !!GOOGLE;
/** The first name in Google's token, only to suggest it. Nothing is stored unless the player confirms it. */
export function firstName(token) { try { const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')), x => x.charCodeAt(0)))); return String(c.given_name || c.name || '').replace(/[^\p{L}\p{M}\p{N} _.\-]/gu, '').trim().slice(0, 14); } catch { return ''; } }
let script = null, told = () => {}, ready = false;
const load = () => script ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client?hl=en'; s.async = true; s.onload = ok; s.onerror = () => { script = null; s.remove(); no(new Error('blocked')); }; document.head.append(s); });
/** Puts the button into a box. then(token) is called once the player has chosen an account. */
export async function googleButton(box, then) {
  told = then; await load(); const G = window.google.accounts.id; if (!ready) { ready = true; G.initialize({ client_id: GOOGLE, callback: r => told(r.credential), ux_mode: 'popup', auto_select: false }); }
  box.innerHTML = ''; G.renderButton(box, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'rectangular', logo_alignment: 'left', locale: 'en', width: Math.round(Math.max(200, Math.min(box.clientWidth || 320, 360))) });
}
