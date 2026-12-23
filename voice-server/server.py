"""
Evera voice server: narrates stories with Chatterbox (free, open source, runs on this machine).

  ./run.sh                     start on http://127.0.0.1:8787
  POST /speak {lines, narrator, mood}
      -> {ready: false, done, total}                       still being read; ask again
      -> {ready: true, audio_base64, format, starts, duration}

Each line is read once and kept in cache/, so a story that shares lines with an earlier one is quick.
"""
import base64
import os
import queue
import subprocess
import tempfile
import threading
from pathlib import Path

import numpy as np
import soundfile as sf
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from speech import NARRATORS, assemble, engine_for, check_reference, fade, level, line_key, own_voice_id, prepare_reference, plausible, seed_for, settings, split_long

HERE = Path(__file__).parent
CACHE = HERE / "cache"
VOICES = HERE / "voices"
CACHE.mkdir(exist_ok=True)
OWN = VOICES / "own"
OWN.mkdir(parents=True, exist_ok=True)
MODELS = {"chatterbox": "chatterbox-en-1", "kokoro": "kokoro-82m-1"}
FORCED = os.environ.get("EVERA_ENGINE")
SR = 24000
ATTEMPTS = 3

app = FastAPI(title="Evera voice")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

_model = None
_model_lock = threading.Lock()
_jobs: "queue.Queue[tuple[str, str, dict, Path]]" = queue.Queue()
_queued: set[str] = set()
_queued_lock = threading.Lock()
_status = {"loaded": False, "error": None}


def cache_dir(narrator: str) -> Path:
    """Lines read in someone's own voice live in their own folder, so deleting the voice deletes them too."""
    vid = own_voice_id(narrator)
    d = CACHE / f"own-{vid}" if vid else CACHE
    d.mkdir(exist_ok=True)
    return d


def ref_path(s: dict):
    p = VOICES / s["ref"] if s.get("ref") else None
    return p if p and p.exists() else None


def ref_sig(s: dict) -> str:
    p = ref_path(s)
    return f"{p.name}:{p.stat().st_size}" if p else ""


def model():
    global _model
    with _model_lock:
        if _model is None:
            import torch
            from chatterbox.tts import ChatterboxTTS

            device = os.environ.get("EVERA_DEVICE") or ("mps" if torch.backends.mps.is_available() else "cuda" if torch.cuda.is_available() else "cpu")
            _model = ChatterboxTTS.from_pretrained(device=device)
            _status["loaded"] = True
            _status["device"] = device
        return _model


_quick: dict = {}


def quick(lang: str):
    """The quick engine, one pipeline per accent. Loads in a few seconds and reads faster than real time."""
    if lang not in _quick:
        from kokoro import KPipeline

        _quick[lang] = KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M")
        _status["quick"] = True
    return _quick[lang]


def read_quick(text: str, s: dict) -> np.ndarray:
    import librosa

    parts = [np.asarray(a, dtype=np.float32) for _, _, a in quick(s["lang"])(text, voice=s["voice"], speed=s["speed"])]
    clip = np.concatenate(parts) if parts else np.zeros(1, dtype=np.float32)
    clip, _ = librosa.effects.trim(clip, top_db=38)
    return fade(clip, SR)


def read_line(text: str, s: dict, key: str) -> np.ndarray:
    """One line of narration, trimmed. Retries with a new seed when the read is cut off or runs on."""
    if s["engine"] == "kokoro":
        return read_quick(text, s)
    import librosa
    import torch

    m = model()
    ref = ref_path(s)
    best = None
    for attempt in range(ATTEMPTS):
        torch.manual_seed(seed_for(key, attempt))
        wav = m.generate(text, audio_prompt_path=str(ref) if ref else None, exaggeration=s["exaggeration"], cfg_weight=s["cfg_weight"], temperature=s["temperature"])
        clip = wav.squeeze(0).detach().cpu().numpy().astype(np.float32)
        clip, _ = librosa.effects.trim(clip, top_db=38)
        if m.sr != SR:
            clip = librosa.resample(clip, orig_sr=m.sr, target_sr=SR)
        seconds = len(clip) / SR
        if plausible(seconds, text):
            best = clip
            break
        if best is None or abs(seconds - 0.4 * len(text.split())) < abs(len(best) / SR - 0.4 * len(text.split())):
            best = clip
    return fade(best, SR)


def worker():
    while True:
        key, text, s, folder = _jobs.get()
        try:
            path = folder / f"{key}.wav"
            if not path.exists() and folder.exists():
                clip = read_line(text, s, key)
                tmp = folder / f"{key}.tmp.wav"
                sf.write(tmp, clip, SR, subtype="PCM_16")
                tmp.rename(path)
            _status["error"] = None
        except Exception as e:  # keep serving; the app falls back to the device voice
            _status["error"] = f"{type(e).__name__}: {e}"
        finally:
            with _queued_lock:
                _queued.discard(key)
            _jobs.task_done()


threading.Thread(target=worker, daemon=True).start()


def encode(audio: np.ndarray) -> tuple[bytes, str]:
    """AAC in an m4a when macOS can make one (a tenth of the size), plain wav otherwise."""
    with tempfile.TemporaryDirectory() as d:
        wav = Path(d) / "a.wav"
        sf.write(wav, audio, SR, subtype="PCM_16")
        m4a = Path(d) / "a.m4a"
        try:
            subprocess.run(["afconvert", "-f", "m4af", "-d", "aac", "-b", "64000", str(wav), str(m4a)], check=True, capture_output=True, timeout=120)
            return m4a.read_bytes(), "m4a"
        except Exception:
            return wav.read_bytes(), "wav"


class Speak(BaseModel):
    lines: list[str]
    narrator: str = "aurora"
    mood: str = "tender"


@app.get("/health")
def health():
    return {"ok": True, "models": MODELS, "forced": FORCED, "queued": _jobs.qsize(), "narrators": {k: bool(ref_path(v)) for k, v in NARRATORS.items()}, **_status}


@app.post("/speak")
def speak(req: Speak):
    if req.narrator.startswith("me:") and not (own_voice_id(req.narrator) and (OWN / f"{own_voice_id(req.narrator)}.wav").exists()):
        raise HTTPException(404, "voice not found")
    s = settings(req.narrator, req.mood)
    s["engine"] = engine_for(req.narrator, FORCED)
    model_name = MODELS[s["engine"]]
    sig = ref_sig(s) if s["engine"] == "chatterbox" else ""
    folder = cache_dir(req.narrator)
    # every app line becomes one or more spoken pieces; the line starts where its first piece does
    pieces: list[tuple[int, str, str]] = []
    for i, line in enumerate(req.lines):
        for part in split_long(line) or ["."]:
            pieces.append((i, part, line_key(part, req.narrator, s, model_name, sig)))
    missing = [(k, t) for _, t, k in pieces if not (folder / f"{k}.wav").exists()]
    if missing:
        with _queued_lock:
            for k, t in missing:
                if k not in _queued:
                    _queued.add(k)
                    _jobs.put((k, t, s, folder))
        return {"ready": False, "done": len(pieces) - len(missing), "total": len(pieces), "error": _status["error"]}
    clips, owners = [], []
    for i, _, k in pieces:
        data, _sr = sf.read(folder / f"{k}.wav", dtype="float32")
        clips.append(level(data))
        owners.append(i)
    audio, starts, duration = assemble(clips, owners, SR, s["pause"])
    data, fmt = encode(audio)
    return {"ready": True, "format": fmt, "audio_base64": base64.b64encode(data).decode(), "starts": [starts[i] for i in range(len(req.lines))], "duration": duration}


class Voice(BaseModel):
    id: str
    audio_base64: str
    format: str = "m4a"


def decode(data: bytes, fmt: str) -> tuple[np.ndarray, int]:
    """A phone recording (m4a) or a wav, as mono samples."""
    with tempfile.TemporaryDirectory() as d:
        src = Path(d) / ("in.wav" if fmt == "wav" else "in.m4a")
        src.write_bytes(data)
        wav = src
        if fmt != "wav":
            wav = Path(d) / "out.wav"
            subprocess.run(["afconvert", "-f", "WAVE", "-d", "LEI16@24000", "-c", "1", str(src), str(wav)], check=True, capture_output=True, timeout=60)
        clip, sr = sf.read(wav, dtype="float32", always_2d=True)
        return clip.mean(axis=1), sr


@app.post("/voice")
def save_voice(req: Voice):
    """Keep someone's own voice sample. Only ever sent by that person, from the app's recording screen."""
    vid = own_voice_id(f"me:{req.id}")
    if not vid:
        raise HTTPException(400, "bad id")
    if len(req.audio_base64) > 12_000_000:
        raise HTTPException(413, "recording too large")
    try:
        clip, sr = decode(base64.b64decode(req.audio_base64), req.format)
    except Exception:
        raise HTTPException(422, "unreadable")
    import librosa

    clip, _ = librosa.effects.trim(clip, top_db=35)
    problem = check_reference(clip, sr)
    if problem:
        raise HTTPException(422, problem)
    sf.write(OWN / f"{vid}.wav", prepare_reference(clip, sr), sr, subtype="PCM_16")
    return {"ok": True, "id": vid, "seconds": round(len(clip) / sr, 1)}


@app.delete("/voice/{vid}")
def delete_voice(vid: str):
    """Remove a voice sample and everything recorded with it."""
    import shutil

    if not own_voice_id(f"me:{vid}"):
        raise HTTPException(400, "bad id")
    (OWN / f"{vid}.wav").unlink(missing_ok=True)
    shutil.rmtree(CACHE / f"own-{vid}", ignore_errors=True)
    return {"ok": True}


if __name__ == "__main__":
    import uvicorn

    # warm the engine the built-in narrators use; the other one loads the first time it is needed
    threading.Thread(target=model if FORCED == "chatterbox" else lambda: quick("a"), daemon=True).start()
    uvicorn.run(app, host=os.environ.get("EVERA_HOST", "127.0.0.1"), port=int(os.environ.get("EVERA_PORT", "8787")), log_level="warning")
