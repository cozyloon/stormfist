// Stands in for Google in tests: its own key, and tokens signed with it.
export async function fakeGoogle() {
  const alg = { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, K = await crypto.subtle.generateKey(alg, true, ['sign', 'verify']), pub = { ...await crypto.subtle.exportKey('jwk', K.publicKey), kid: 'k1' }, b64 = x => Buffer.from(typeof x === 'string' || x instanceof Uint8Array ? x : JSON.stringify(x)).toString('base64url');
  return { load: async () => [pub], async token(sub, o = {}, head = {}) { const s = b64({ alg: 'RS256', kid: 'k1', ...head }) + '.' + b64({ iss: 'https://accounts.google.com', aud: 'test', sub, exp: Date.now() / 1000 + 3600, ...o }); return s + '.' + b64(new Uint8Array(await crypto.subtle.sign(alg.name, K.privateKey, new TextEncoder().encode(s)))); } };
}
