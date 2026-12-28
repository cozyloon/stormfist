// Checks the token that Google's own button hands to the page. Only the signature is trusted, never what the page says.
const CERTS = 'https://www.googleapis.com/oauth2/v3/certs', HOUR = 3600e3;
const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)), json = s => JSON.parse(new TextDecoder().decode(raw(s)));

/** client: this game's client ID. Returns a check: token in, and out comes a fingerprint of the Google account, or ''. */
export function makeGoogle({ client, now, load = async () => (await (await fetch(CERTS)).json()).keys }) {
  let keys = [], at = -Infinity;
  /** Google changes its keys now and then. An unknown one is looked up again, but at most once a minute. */
  async function keyOf(kid) { const find = () => keys.find(k => k.kid === kid); if (now() - at > 6 * HOUR || !find() && now() - at > 60e3) { keys = await load(); at = now(); } return find(); }
  return async token => {
    try {
      if (!client || typeof token !== 'string' || token.length > 4000) return ''; const [h, b, s, more] = token.split('.'); if (!s || more !== undefined) return ''; const head = json(h), c = json(b); if (head.alg !== 'RS256') return '';
      const k = await keyOf(head.kid); if (!k) return ''; const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: k.n, e: k.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
      if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, raw(s), new TextEncoder().encode(`${h}.${b}`))) return '';
      if (c.aud !== client || !['accounts.google.com', 'https://accounts.google.com'].includes(c.iss) || !(c.exp * 1000 > now()) || typeof c.sub !== 'string' || !c.sub) return '';
      const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('stormfist google ' + c.sub))); return Array.from(d.slice(0, 20), x => x.toString(16).padStart(2, '0')).join('');
    } catch { return ''; }
  };
}
