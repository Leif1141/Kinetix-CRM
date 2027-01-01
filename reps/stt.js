// Speech-to-text that runs on the phone. Loaded as a worker so the app stays responsive.
// The speech model is served from this app's own folder (models/), so nothing depends on a model host.
const LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0';
// Small English-only model: about 40 MB and roughly twice as fast as the base model.
const MODEL = 'whisper-tiny.en';
let pipe = null, loading = null;

function load() {
  if (!loading) loading = (async () => {
    const T = await import(LIB);
    // The library's download path, pointed at this app's own models/ folder instead of the model host.
    T.env.allowLocalModels = false; T.env.allowRemoteModels = true;
    T.env.remoteHost = new URL('models/', self.location.href).href; T.env.remotePathTemplate = '{model}/';
    const seen = {};
    const prog = p => {
      if (p.status !== 'progress' || !p.file || !p.file.endsWith('.onnx') || !p.total) return;
      seen[p.file] = [p.loaded, p.total];
      const v = Object.values(seen);
      postMessage({ type: 'progress', pct: Math.round(v.reduce((a, x) => a + x[0], 0) / v.reduce((a, x) => a + x[1], 0) * 100) });
    };
    // The three parts are loaded one by one: with a local model folder the library's one-call pipeline skips the tokenizer and processor.
    const [tokenizer, processor, model] = await Promise.all([
      T.AutoTokenizer.from_pretrained(MODEL),
      T.AutoProcessor.from_pretrained(MODEL),
      T.AutoModelForSpeechSeq2Seq.from_pretrained(MODEL, { dtype: 'q8', device: 'wasm', progress_callback: prog }),
    ]);
    pipe = new T.AutomaticSpeechRecognitionPipeline({ task: 'automatic-speech-recognition', model, tokenizer, processor });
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
      const out = await p(part, MODEL.endsWith('.en') ? {} : { language: lang === 'de' ? 'german' : 'english', task: 'transcribe' });
      text.push((out.text || '').trim());
    }
    postMessage({ id, ok: true, text: text.join(' ').trim() });
  } catch (err) {
    postMessage({ id, ok: false, error: String((err && err.message) || err) });
  }
};
