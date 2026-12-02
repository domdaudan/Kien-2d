"""Local TTS through VoiceStudio (OmniVoice) plus word timings through faster-whisper. Runs INSIDE VoiceStudio's own
Python environment (it has torch, omnivoice and faster_whisper); voice.py starts it as a subprocess, so the skill's
scripts never import torch themselves.

    <voicestudio>/.venv-test/bin/python vs_tts.py <voicestudio_dir> <jobs.json>

jobs.json: {"whisper": "small", "jobs": [
  {"text": "...", "out": "/abs/out.wav", "language": "vi", "seed": 42,
   "instruct": "female, young adult, moderate pitch"}            # voice design (makes a new voice)
  {"text": "...", "out": "/abs/out.wav", "ref_audio": "/abs/ref.wav", "ref_text": "...", "seed": 42}   # clone a voice
]}
For every job it writes out.wav (24 kHz mono, watermarked as synthetic by VoiceStudio) and out.json: the words of
`text` with start/end seconds, aligned from whisper's word timestamps (words whisper misheard are interpolated).
Prints one JSON line per job: {"ok": true, "out": ...} or {"ok": false, "error": ...}.
"""
import difflib
import json
import os
import re
import sys
import unicodedata

VS = sys.argv[1]
JOBS = json.load(open(sys.argv[2], encoding='utf-8'))
sys.path[:0] = [VS, os.path.join(VS, 'backend')]
os.environ.setdefault('PYTORCH_ENABLE_MPS_FALLBACK', '1')
os.environ.setdefault('HF_HUB_OFFLINE', '1')

import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402
import torch  # noqa: E402
from omnivoice.models.omnivoice import OmniVoice  # noqa: E402
from omnivoice.utils.dtype import tts_dtype_name  # noqa: E402

try:
    from services.watermark import mark_synthetic  # noqa: E402
except Exception:  # an older VoiceStudio without the watermark service
    def mark_synthetic(a, sr, context=''):
        return a


def norm(w):
    w = unicodedata.normalize('NFC', w.lower())
    return re.sub(r"[^\w]", '', w)


def align(text, wwords, total):
    """Script words of `text` timed from whisper's words: matched tokens take whisper's times, the rest are spread
    evenly between their timed neighbours."""
    toks = [t for t in re.findall(r"\S+", text)]
    script = [{'w': re.sub(r"^[^\w]+|[^\w]+$", '', t), 'p': re.sub(r"^.*?[\w]+", '', t) if re.search(r"\w", t) else t, 's': None, 'e': None} for t in toks]
    script = [s for s in script if s['w']]
    a = [norm(s['w']) for s in script]
    b = [norm(w['w']) for w in wwords]
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            script[blk.a + k]['s'] = wwords[blk.b + k]['s']
            script[blk.a + k]['e'] = wwords[blk.b + k]['e']
    # anchors at both ends
    first = wwords[0]['s'] if wwords else 0.05
    last = wwords[-1]['e'] if wwords else total
    n = len(script)
    i = 0
    while i < n:
        if script[i]['s'] is not None:
            i += 1
            continue
        j = i
        while j < n and script[j]['s'] is None:
            j += 1
        t0 = script[i - 1]['e'] if i > 0 else first
        t1 = script[j]['s'] if j < n else last
        weights = [max(1, len(script[k]['w'])) for k in range(i, j)]
        tot = sum(weights)
        cur = t0
        for k, wgt in zip(range(i, j), weights):
            d = (t1 - t0) * wgt / tot
            script[k]['s'] = round(cur, 3)
            script[k]['e'] = round(cur + d * 0.9, 3)
            cur += d
        i = j
    return [{'w': s['w'], 's': round(float(s['s']), 3), 'e': round(float(s['e']), 3), 'p': s['p']} for s in script]


def main():
    device = 'mps' if torch.backends.mps.is_available() else 'cpu'
    model = OmniVoice.from_pretrained('k2-fsa/OmniVoice', device_map=device, dtype=getattr(torch, tts_dtype_name(device)))
    sr = model.sampling_rate
    from faster_whisper import WhisperModel
    wm = WhisperModel(JOBS.get('whisper', 'small'), device='cpu', compute_type='int8')
    for job in JOBS['jobs']:
        try:
            torch.manual_seed(job.get('seed', 42))
            kw = dict(text=job['text'], language=job.get('language', 'vi'), num_step=job.get('num_step', 32))
            if job.get('speed'):
                kw['speed'] = job['speed']
            if job.get('instruct'):
                kw['instruct'] = job['instruct']
            else:
                kw['ref_audio'] = job['ref_audio']
                kw['ref_text'] = job['ref_text']
            audio = model.generate(**kw)[0]
            audio = mark_synthetic(audio, sr, context='batch_tts')
            x = audio.detach().float().cpu().numpy().squeeze()
            if not (np.isfinite(x).all() and np.max(np.abs(x)) > 0.001):
                raise RuntimeError('silent or invalid audio')
            sf.write(job['out'], x, sr, subtype='PCM_16')
            # hand whisper the samples at 16 kHz (its file decoder trips on some PyAV versions)
            x16 = torch.nn.functional.interpolate(torch.from_numpy(x).float()[None, None], size=int(len(x) * 16000 / sr), mode='linear', align_corners=False)[0, 0].numpy()
            segs, _ = wm.transcribe(x16, language=job.get('language', 'vi'), word_timestamps=True, beam_size=5,
                                    condition_on_previous_text=False, vad_filter=True)
            ww = [{'w': w.word.strip(), 's': w.start, 'e': w.end} for s in segs for w in (s.words or []) if w.word.strip()]
            words = align(job['text'], ww, len(x) / sr)
            heard = ' '.join(w['w'] for w in ww)
            json.dump({'words': words, 'heard': heard}, open(os.path.splitext(job['out'])[0] + '.json', 'w', encoding='utf-8'), ensure_ascii=False)
            print(json.dumps({'ok': True, 'out': job['out'], 'heard': heard}, ensure_ascii=False), flush=True)
        except Exception as exc:  # report and carry on with the next job
            print(json.dumps({'ok': False, 'out': job.get('out'), 'error': str(exc)}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    main()
