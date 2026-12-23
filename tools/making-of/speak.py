# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = [
#   "kokoro-onnx==0.6.1",
#   "misaki==0.9.4", # without its [en] extra, which brings PyTorch for a tagger that is not used here
#   "num2words",
#   "spacy>=3.8,<3.9",
#   "soundfile",
#   "en_core_web_sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl",
# ]
# ///
"""uv run speak.py <voice> <in.json> <outdir>

Speaks [{id, text, speed}] with Kokoro (Apache 2.0) into <outdir>/<id>.wav, plus marks.json: when each word starts.
{word|phonemes} inside a text pins its pronunciation, in Kokoro's own phoneme alphabet.
The model (350 MB) is fetched once into MODELS, by default ~/.cache/kokoro-onnx.
"""
import hashlib, json, os, re, sys, urllib.request
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro
from misaki import en, espeak

BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/"
FILES = {
    "kokoro-v1.0.onnx": "beb0d1848dee9a49da392cc3df26958d46cfa35d321edf434f52949153f0df3a",
    "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
}


def fetch(name: str) -> str:
    path = Path(os.environ.get("MODELS", Path.home() / ".cache/kokoro-onnx")) / name
    if not path.exists():
        print(f"fetching {name}", flush=True)
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_suffix(".part")
        urllib.request.urlretrieve(BASE + name, part)
        part.rename(path)
    with open(path, "rb") as f:
        if hashlib.file_digest(f, "sha256").hexdigest() != FILES[name]:
            sys.exit(f"{path} is not the file this was written for: delete it and try again")
    return str(path)


# On its own, a line of a word or two ends in a stray "uh". So short lines are spoken with another sentence after them,
# which is then cut off in the silence between the two.
SHORT, AFTER = 45, " … ðˈɛn wiː kan mˈuːv ˌɒn tə ðə nˈɛkst wˈʌn."


def speak(said: str, speed: float):
    extra = AFTER if len(said) < SHORT else ""
    if len(said) < 17:
        speed *= 0.86  # one or two words on their own deserve a little weight
    audio, rate, spoken = kokoro.create_timed(said + extra, voice, speed, is_phonemes=True, sentence_pause=0, clause_pause=0)
    if len(spoken) != len(said + extra):
        sys.exit(f"{len(said + extra)} phonemes but {len(spoken)} timings in {said}")
    if extra:
        a, b, n = int(spoken[len(said) - 1].start * rate), int(spoken[len(said) + 3].start * rate), rate // 100
        level = [float(np.sqrt(np.mean(audio[i : i + n] ** 2))) for i in range(a, b, n)]
        cut = a + n * int(np.argmin(level))
        if min(level) > 0.02:
            print(f"no silence after {said}", flush=True)
        audio = audio[:cut].copy()
        audio[-2 * n :] *= np.linspace(1, 0, 2 * n)
    return audio, rate, spoken[: len(said)]


voice, src, out = sys.argv[1], sys.argv[2], Path(sys.argv[3])
kokoro = Kokoro(*(fetch(n) for n in FILES))
british = voice.startswith("b")
g2p = en.G2P(trf=False, british=british, fallback=espeak.EspeakFallback(british=british))
marks = []
for line in json.loads(Path(src).read_text()):
    text = re.sub(r"\{([^|}]+)\|[^}]+\}", r"\1", line["text"])
    _, tokens = g2p(re.sub(r"\{([^|}]+)\|([^}]+)\}", r"[\1](/\2/)", line["text"]))
    said, starts, find = "", [], 0  # what to say, and (place in the text, place in the phonemes) of each token
    for t in tokens:
        at = text.index(t.text, find)
        find = at + len(t.text)
        ph = kokoro.tokenizer.known(t.phonemes or "")
        if ph and re.search(r"\w", t.text):
            starts.append((at, len(t.text), len(said)))
        said += ph + (" " if t.whitespace else "")
    said = said.rstrip()
    audio, rate, spoken = speak(said, line["speed"])
    sf.write(out / f"{line['id']}.wav", audio, rate, subtype="PCM_16")
    marks.append({"id": line["id"], "text": text, "phonemes": said, "marks": [{"at": round(spoken[p].start, 4), "from": a, "len": n} for a, n, p in starts]})
(out / "marks.json").write_text(json.dumps(marks, ensure_ascii=False))
