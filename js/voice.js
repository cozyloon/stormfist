// Talking to a teammate. The sound goes straight from browser to browser (WebRTC); the match server only carries the few
// messages that introduce the two to each other. No page in it, and the browser's parts are passed in, so tests can run it.
const STUN = [{ urls: 'stun:stun.cloudflare.com:3478' }], IDLE = 60e3, SLOW = 15e3, GAP = 6e3, LOUD = 0.012;
const MIC = { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } };
/** Where the voices come out. A browser that wants a tap first gets it with the next one. */
export function speakers(doc = globalThis.document) {
  const all = new Map(); let ear = true; const go = a => a.play()?.catch?.(() => {}), tap = () => { for (const a of all.values()) if (a.paused) go(a); }; for (const t of ['pointerdown', 'keydown', 'touchend']) doc?.addEventListener(t, tap, { passive: true, capture: true });
  return { play(id, stream) { let a = all.get(id); if (!a) { a = new Audio(); a.autoplay = true; all.set(id, a); } a.srcObject = stream; a.muted = !ear; go(a); }, stop(id) { const a = all.get(id); if (a) { a.pause(); a.srcObject = null; all.delete(id); } }, on(v) { ear = v; for (const a of all.values()) { a.muted = !v; if (v) go(a); } } };
}
/**
 * me(): my id in the party. send(data): to everybody in the party. out: see speakers. ear: is the speaker on at first.
 * change(): a button or somebody's mark may look different. blocked(id): these two networks do not let each other through.
 */
export function makeVoice({ me, send, out, change = () => {}, blocked = () => {}, ear = true, RTC = globalThis.RTCPeerConnection, media = c => navigator.mediaDevices.getUserMedia(c), join = t => new MediaStream([t]), now = Date.now }) {
  const all = new Map(), nonce = () => Math.random().toString(36).slice(2, 10); let mic = false, asking = false, track = null, turn = 0, key = nonce(), n = 0;
  const tell = ask => send({ i: me(), k: key, m: mic ? 1 : 0, e: ear ? 1 : 0, ...(ask ? { ask: 1 } : {}) }), to = (P, d) => send({ i: me(), k: key, to: P.id, s: P.s, ...d });
  /** Two riders need a line while one of them talks and the other listens. */
  const need = P => Boolean(P.k && ((mic && P.e) || (P.m && ear)));
  const put = P => { if (P.tx) P.tx.sender.replaceTrack(mic && P.e ? track : null).catch(() => {}); };
  function drop(P) { const pc = P.pc; clearTimeout(P.flush); P.pc = P.tx = null; P.found = []; P.early = []; P.live = false; P.gone = P.idle = 0; if (P.loud) { P.loud = 0; change(); } if (pc) { pc.onicecandidate = pc.ontrack = pc.onconnectionstatechange = null; pc.close(); out.stop(P.id); } }
  function fail(P) { drop(P); if (!need(P)) return; P.tries++; P.again = now() + Math.min(20000, 1000 * 2 ** P.tries); if (P.tries === 2) blocked(P.id); }
  function line(P, s) {
    drop(P); P.s = s; P.since = now(); const pc = P.pc = new RTC({ iceServers: STUN, bundlePolicy: 'max-bundle' });
    pc.onicecandidate = e => { if (P.pc !== pc || !e.candidate) return; P.found.push(e.candidate.toJSON()); if (P.found.length === 1) P.flush = setTimeout(() => { for (const c = P.found.splice(0); c.length;) to(P, { c: c.splice(0, 8) }); }, 60); };
    pc.ontrack = e => { if (P.pc === pc) out.play(P.id, join(e.track)); };
    pc.onconnectionstatechange = () => { if (P.pc !== pc) return; const c = pc.connectionState; if (c === 'connected') { P.live = true; P.tries = P.gone = 0; } else if (c === 'disconnected') P.gone ||= now(); else if (c === 'failed' || c === 'closed') fail(P); };
    return pc;
  }
  /** Of two riders the one with the lower id calls, so they never call each other at once. */
  async function call(P) { const pc = line(P, ++n); try { P.tx = pc.addTransceiver('audio', { direction: 'sendrecv' }); put(P); await pc.setLocalDescription(); if (P.pc === pc) to(P, { d: { type: 'offer', sdp: pc.localDescription.sdp } }); } catch { if (P.pc === pc) fail(P); } }
  async function described(P, d) {
    let pc = P.pc; try {
      if (d.d.type === 'offer') { if (me() < P.id) return; const early = P.early.filter(c => c.s === d.s); pc = line(P, d.s); P.early = early; await pc.setRemoteDescription(d.d); if (P.pc !== pc) return; P.tx = pc.getTransceivers()[0]; P.tx.direction = 'sendrecv'; put(P); await pc.setLocalDescription(); if (P.pc !== pc) return; to(P, { d: { type: 'answer', sdp: pc.localDescription.sdp } }); }
      else { if (!pc || d.s !== P.s || pc.signalingState !== 'have-local-offer') return; await pc.setRemoteDescription(d.d); if (P.pc !== pc) return; }
      for (const c of P.early.splice(0)) if (c.s === P.s) pc.addIceCandidate(c.c).catch(() => {});
    } catch { if (P.pc === pc) fail(P); }
  }
  function check(P) { const w = need(P); if (!w || P.pc) P.want = 0; if (w) { P.idle = 0; if (P.pc || now() < P.again) return; if (me() < P.id) call(P); else if (!P.want) P.want = now(); else if (now() - P.want > 2500) { P.want = now(); to(P, { r: 1 }); } /* the other one should have called by now */ } else if (P.pc) { P.idle ||= now(); if ((!mic && !ear) || now() - P.idle > IDLE) drop(P); } }
  const every = f => { for (const P of all.values()) f(P); }, news = () => { tell(); every(P => { put(P); check(P); }); change(); };
  const quiet = () => { if (track) { track.onended = null; track.stop(); } track = null; mic = asking = false; };
  const V = {
    get can() { return Boolean(RTC); }, get mic() { return mic; }, get asking() { return asking; }, get ear() { return ear; },
    /** Who shares the party with me now. */
    roster(ids) { let fresh = false; for (const id of ids) if (id !== me() && !all.has(id)) { all.set(id, { id, k: '', m: false, e: false, pc: null, tx: null, s: 0, tries: 0, again: 0, since: -1e9, want: 0, found: [], early: [], loud: 0, live: false }); fresh = true; } for (const [id, P] of all) if (!ids.includes(id)) { drop(P); all.delete(id); } if (fresh) tell(); },
    /** I am in, or back after a break: say how my buttons stand and ask for the others'. */
    hello() { tell(true); },
    hear(d) {
      const P = d && all.get(d.i); if (!P || !RTC || typeof d.k !== 'string') return; if (d.k !== P.k) { drop(P); P.k = d.k.slice(0, 12); P.tries = P.again = 0; } // they reloaded the page
      if ('m' in d) { const was = P.m + '' + P.e; P.m = Boolean(d.m); P.e = Boolean(d.e); if (d.ask) tell(); if (!P.m && !P.e) drop(P); /* they have hung up */ put(P); check(P); if (was !== P.m + '' + P.e) change(); return; } if (d.to !== me()) return; if (d.r) { if (me() < P.id && need(P) && now() - P.since > 2000) call(P); return; }
      if (d.d && typeof d.d.sdp === 'string' && (d.d.type === 'offer' || d.d.type === 'answer')) described(P, d);
      else if (Array.isArray(d.c)) for (const c of d.c.slice(0, 16)) if (P.pc?.remoteDescription && d.s === P.s) P.pc.addIceCandidate(c).catch(() => {}); else if (P.early.length < 40) P.early.push({ s: d.s, c });
    },
    /** Resolves to '' when done, or to the name of what went wrong. Off means off: the microphone is let go. */
    async setMic(v) {
      const t = ++turn; if (!v) { quiet(); news(); return ''; } if (mic || asking) return ''; asking = true; change(); let s;
      try { s = await media(MIC); } catch (e) { if (t === turn) { asking = false; change(); } return e?.name || 'Error'; } const got = s.getAudioTracks()[0];
      if (t !== turn) { got?.stop(); return ''; } track = got; track.onended = () => V.setMic(false); mic = true; asking = false; news(); return '';
    },
    setEar(v) { ear = v; out.on(v); news(); },
    /** Out of the party. stay: only moving to another one, so the microphone keeps its place. */
    clear(stay) { every(drop); all.clear(); key = nonce(); if (!stay) { turn++; quiet(); } change(); },
    /** 0 cannot be heard, 1 microphone on, 2 talking. */
    mark(id) { const P = all.get(id); return !P || !P.m ? 0 : P.loud ? 2 : 1; }, get heard() { if (ear) for (const P of all.values()) if (P.m && P.loud) return true; return false; },
    /** Call about four times a second. */
    tick() {
      const t = now(); every(P => { check(P); if (!P.pc) return; if ((!P.live && t - P.since > SLOW) || (P.gone && t - P.gone > GAP)) return fail(P); if (P.gone && P.pc.connectionState === 'connected') P.gone = 0;
        const l = P.live && P.m && ear ? P.tx?.receiver.getSynchronizationSources?.()[0]?.audioLevel || 0 : 0, was = Boolean(P.loud); if (l > LOUD) P.loud = t; else if (P.loud && t - P.loud > 600) P.loud = 0; if (was !== Boolean(P.loud)) change(); });
    },
    /** For tests: how each line stands. */ get lines() { return [...all.values()].map(P => ({ id: P.id, live: P.live, pc: P.pc })); },
  };
  return V;
}
