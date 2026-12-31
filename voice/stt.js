// Speech-to-text that runs on the phone. Loaded as a worker so the app stays responsive.
// The library and the speech model are downloaded once and then kept by the browser.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0';
const MODEL = 'onnx-community/whisper-base';
let pipe = null, loading = null;

function load() {
  if (!loading) loading = (async () => {
    const T = await import(LIB);
    T.env.allowLocalModels = false;
    const seen = {};
    pipe = await T.pipeline('automatic-speech-recognition', MODEL, {
      dtype: 'q8', device: 'wasm',
      progress_callback: p => {
        if (p.status !== 'progress' || !p.file || !p.file.endsWith('.onnx') || !p.total) return;
        seen[p.file] = [p.loaded, p.total];
        const v = Object.values(seen);
        postMessage({ type: 'progress', pct: Math.round(v.reduce((a, x) => a + x[0], 0) / v.reduce((a, x) => a + x[1], 0) * 100) });
      },
    });
    return pipe;
  })().catch(e => { loading = null; throw e; });
  return loading;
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
    out.push(audio.subarray(a * WIN, cut * WIN + WIN / 2)); a = cut;
  }
  if (z - a + 1 >= 3) out.push(audio.subarray(a * WIN, (z + 1) * WIN));
  return out;
}

onmessage = async e => {
  const { id, cmd, audio, lang } = e.data;
  try {
    const p = await load();
    if (cmd === 'load') return postMessage({ id, ok: true });
    const text = [];
    for (const part of pieces(audio)) {
      const out = await p(part, { language: lang === 'de' ? 'german' : 'english', task: 'transcribe' });
      text.push((out.text || '').trim());
    }
    postMessage({ id, ok: true, text: text.join(' ').trim() });
  } catch (err) {
    postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};
