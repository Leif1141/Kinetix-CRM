// Speech-to-text that runs on the phone. Loaded as a worker so the app stays responsive.
// The library and the speech model are downloaded once and then kept by the browser.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0';
// Two models. 'v' writes down exactly what was said, with every "um", "uh" and repeated word, and times each word.
// 'w' is the small general model: it tidies speech up and leaves hesitation sounds out.
const MODELS = {
  v: { id: 'onnx-community/cohere-transcribe-2.0-nano-ONNX', dtype: 'q4f16' },
  w: { id: 'onnx-community/whisper-base', dtype: 'q8' },
};
const loading = {};
let one = false;   // set by the app when running on several cores has failed

function load(eng) {
  if (!loading[eng]) loading[eng] = (async () => {
    const T = await import(LIB);
    T.env.allowLocalModels = false;
    // Several processor cores where the page is allowed to use them (see the service worker), otherwise one.
    T.env.backends.onnx.wasm.numThreads = self.crossOriginIsolated && !one ? Math.max(1, Math.min(4, navigator.hardwareConcurrency || 2)) : 1;
    const seen = {};
    return T.pipeline('automatic-speech-recognition', MODELS[eng].id, {
      dtype: MODELS[eng].dtype, device: 'wasm',
      progress_callback: p => {
        if (p.status !== 'progress' || !p.file || !/\.onnx(_data)?$/.test(p.file) || !p.total) return;
        seen[p.file] = [p.loaded, p.total];
        const v = Object.values(seen);
        postMessage({ type: 'progress', pct: Math.round(v.reduce((a, x) => a + x[0], 0) / v.reduce((a, x) => a + x[1], 0) * 100) });
      },
    });
  })().catch(e => { delete loading[eng]; throw e; });
  return loading[eng];
}

// The model reads at most 30 seconds at a time. Silence at both ends is dropped, and longer speech is cut
// into pieces of 18 to 28 seconds at the quietest moment in that range, which is normally a pause between sentences.
const RATE = 16000, WIN = RATE / 5;
function pieces(audio) {
  const lv = [];
  for (let i = 0; i + WIN <= audio.length; i += WIN) { let q = 0; for (let j = i; j < i + WIN; j++) q += audio[j] * audio[j]; lv.push(q / WIN); }
  if (!lv.length) return [];
  const floor = Math.max(...lv) / 3000;   // 35 dB below the loudest moment
  let a = 0, z = lv.length - 1;
  while (a < z && lv[a] < floor) a++;
  while (z > a && lv[z] < floor) z--;
  a = Math.max(0, a - 1); z = Math.min(lv.length - 1, z + 1);
  const out = [];
  while (z - a + 1 > 28 * 5) {
    let cut = a + 18 * 5;
    for (let k = a + 18 * 5; k <= a + 28 * 5; k++) if (lv[k] < lv[cut]) cut = k;
    out.push({ at: a / 5, audio: audio.subarray(a * WIN, cut * WIN + WIN / 2) }); a = cut;
  }
  if (z - a + 1 >= 3) out.push({ at: a / 5, audio: audio.subarray(a * WIN, (z + 1) * WIN) });
  return out;
}

// Brings a piece to a steady level, so a quiet recording is read as well as a loud one.
function level(a) {
  let pk = 0; for (let i = 0; i < a.length; i++) { const v = Math.abs(a[i]); if (v > pk) pk = v; }
  if (pk < 1e-4 || pk > 0.5) return a;
  const out = new Float32Array(a.length), g = 0.7 / pk; for (let i = 0; i < a.length; i++) out[i] = a[i] * g;
  return out;
}

// One job at a time, in the order they arrive: stretches of speech are sent while the speaker is still talking.
let chain = Promise.resolve();
onmessage = e => { chain = chain.then(() => job(e.data)); };
async function job(data) {
  const { id, cmd, audio, lang } = data, eng = data.eng === 'v' ? 'v' : 'w';
  if (data.one) one = true;
  try {
    const p = await load(eng);
    if (cmd === 'load') return postMessage({ id, ok: true });
    const text = [], words = [], parts = pieces(audio);
    for (let i = 0; i < parts.length; i++) {
      postMessage({ type: 'step', i: i + 1, n: parts.length });
      const part = parts[i];
      if (eng === 'v') {
        const out = await p(level(part.audio), { language: lang === 'de' ? 'de' : 'en', return_timestamps: 'word' });
        text.push((out.text || '').trim());
        for (const c of out.chunks || []) if (c.timestamp && c.timestamp[0] != null) words.push([c.text.trim(), Math.round((part.at + c.timestamp[0]) * 100) / 100, Math.round((part.at + (c.timestamp[1] ?? c.timestamp[0])) * 100) / 100]);
      } else {
        const out = await p(part.audio, { language: lang === 'de' ? 'german' : 'english', task: 'transcribe' });
        text.push((out.text || '').trim());
      }
    }
    postMessage({ id, ok: true, text: text.join(' ').trim(), words });
  } catch (err) {
    postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};
