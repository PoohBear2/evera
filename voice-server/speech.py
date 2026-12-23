"""Pure helpers for the voice server: no model, no audio libraries beyond numpy. Covered by test_speech.py."""
import hashlib
import re

import numpy as np

# How each narrator and mood shapes the read. Chatterbox: lower cfg_weight = slower, more deliberate;
# lower exaggeration = calmer. `ref` is an optional reference clip in voices/ that sets the timbre.
NARRATORS = {
    "aurora": {"ref": "aurora.wav", "exaggeration": 0.42, "cfg_weight": 0.32, "temperature": 0.7},
    "isla": {"ref": "isla.wav", "exaggeration": 0.34, "cfg_weight": 0.26, "temperature": 0.65},
    "wren": {"ref": "wren.wav", "exaggeration": 0.5, "cfg_weight": 0.36, "temperature": 0.75},
    "rio": {"ref": "rio.wav", "exaggeration": 0.44, "cfg_weight": 0.34, "temperature": 0.7},
    "sol": {"ref": "sol.wav", "exaggeration": 0.38, "cfg_weight": 0.3, "temperature": 0.7},
    "atlas": {"ref": "atlas.wav", "exaggeration": 0.4, "cfg_weight": 0.32, "temperature": 0.7},
}
MOODS = {
    "tender": {"exaggeration": 0.0, "cfg_weight": 0.0, "pause": 0.85, "speed": 1.0},
    "calm": {"exaggeration": -0.06, "cfg_weight": -0.04, "pause": 1.05, "speed": 0.95},
    "bright": {"exaggeration": 0.08, "cfg_weight": 0.04, "pause": 0.65, "speed": 1.04},
    "grounded": {"exaggeration": 0.0, "cfg_weight": 0.02, "pause": 0.8, "speed": 0.98},
}
# The quick engine (Kokoro): narrator -> (language, built-in synthetic voice or blend, base speed).
# These are the same voices the Chatterbox reference clips are made from, so a narrator sounds alike on both.
QUICK = {
    "aurora": ("a", "af_heart", 0.86),
    "isla": ("b", "bf_emma,af_nicole", 0.82),
    "wren": ("a", "af_bella", 0.9),
    "rio": ("a", "af_sarah,af_heart", 0.88),
    "sol": ("b", "bm_george", 0.88),
    "atlas": ("a", "am_michael", 0.88),
}


def engine_for(narrator: str, forced: str | None = None) -> str:
    """
    Which model reads. A person's own voice can only be made by Chatterbox (it learns a voice from a sample).
    Built-in narrators use the quick engine, which starts speaking in seconds, unless Chatterbox is forced.
    """
    if own_voice_id(narrator):
        return "chatterbox"
    return "chatterbox" if forced == "chatterbox" else "kokoro"
MAX_CHARS = 260


OWN = {"exaggeration": 0.42, "cfg_weight": 0.3, "temperature": 0.7}
OWN_ID = re.compile(r"^[a-z0-9]{8,40}$")
MIN_REF_SECONDS, MAX_REF_SECONDS = 8.0, 25.0


def own_voice_id(narrator: str) -> str | None:
    """'me:<id>' is someone's own recorded voice. Returns the id, or None for a built-in narrator or a bad id."""
    if not narrator.startswith("me:"):
        return None
    vid = narrator[3:]
    return vid if OWN_ID.match(vid) else None


def settings(narrator: str, mood: str) -> dict:
    vid = own_voice_id(narrator)
    n = {**OWN, "ref": f"own/{vid}.wav"} if vid else NARRATORS.get(narrator, NARRATORS["aurora"])
    m = MOODS.get(mood, MOODS["tender"])
    lang, voice, speed = QUICK.get(narrator, QUICK["aurora"])
    return {
        "lang": lang,
        "voice": voice,
        "speed": round(speed * m["speed"], 3),
        "ref": n["ref"],
        "exaggeration": round(min(1.0, max(0.2, n["exaggeration"] + m["exaggeration"])), 3),
        "cfg_weight": round(min(1.0, max(0.1, n["cfg_weight"] + m["cfg_weight"])), 3),
        "temperature": n["temperature"],
        "pause": m["pause"],
    }


def check_reference(clip: np.ndarray, sr: int) -> str | None:
    """Why a voice sample cannot be used, or None when it is good enough to learn a voice from."""
    clip = np.asarray(clip, dtype=np.float32)
    if len(clip) / sr < MIN_REF_SECONDS:
        return "too_short"
    frame = max(1, int(0.05 * sr))
    usable = clip[: len(clip) // frame * frame].reshape(-1, frame)
    loud = np.sqrt(np.mean(usable**2, axis=1)) > 0.01
    if loud.mean() < 0.25:  # mostly silence: the microphone heard almost nothing
        return "too_quiet"
    if float(np.mean(np.abs(clip) > 0.98)) > 0.02:
        return "too_loud"
    return None


def prepare_reference(clip: np.ndarray, sr: int) -> np.ndarray:
    """The part of a sample the model learns from: at most MAX_REF_SECONDS, at an even level."""
    return fade(level(np.asarray(clip, dtype=np.float32)[: int(MAX_REF_SECONDS * sr)], target_rms=0.1), sr)


def split_long(text: str, limit: int = MAX_CHARS) -> list[str]:
    """Break a long line at sentence ends (then commas) so the model never gets more than it reads reliably."""
    text = " ".join(text.split())
    if len(text) <= limit:
        return [text] if text else []
    parts, cur = [], ""
    for piece in re.split(r"(?<=[.!?…])\s+", text):
        if len(piece) > limit:
            piece_parts = re.split(r"(?<=[,;:])\s+", piece)
        else:
            piece_parts = [piece]
        for p in piece_parts:
            while len(p) > limit:  # no punctuation at all: cut at a space
                cut = p.rfind(" ", 0, limit)
                cut = cut if cut > 0 else limit
                if cur:
                    parts.append(cur)
                    cur = ""
                parts.append(p[:cut].strip())
                p = p[cut:].strip()
            if cur and len(cur) + 1 + len(p) > limit:
                parts.append(cur)
                cur = p
            else:
                cur = f"{cur} {p}".strip()
    if cur:
        parts.append(cur)
    return parts


def line_key(text: str, narrator: str, s: dict, model: str, ref_sig: str = "") -> str:
    how = [s.get("voice", ""), str(s.get("speed", ""))] if model.startswith("kokoro") else [str(s["exaggeration"]), str(s["cfg_weight"]), str(s["temperature"])]
    raw = "|".join([model, narrator, ref_sig, *how, text])
    return hashlib.sha1(raw.encode()).hexdigest()[:20]


def seed_for(key: str, attempt: int = 0) -> int:
    return (int(key[:8], 16) + attempt * 7919) % (2**31)


def plausible(seconds: float, text: str) -> bool:
    """Catches the two ways a neural read goes wrong: cut off early, or rambling on after the text ends."""
    words = max(1, len(text.split()))
    return 0.16 * words <= seconds <= 0.95 * words + 2.5


def assemble(clips: list[np.ndarray], owners: list[int], sr: int, pause: float, lead: float = 0.35, tail: float = 0.8, breath: float = 0.3):
    """
    Join spoken pieces into one recording. owners[j] is the story line piece j belongs to: pieces of the same
    line get a short breath between them, different lines get the mood's full pause.
    Returns (audio, {line: start time}, total seconds).
    """
    out = [np.zeros(int(lead * sr), dtype=np.float32)]
    starts: dict[int, float] = {}
    samples = len(out[0])
    for j, c in enumerate(clips):
        c = np.asarray(c, dtype=np.float32)
        starts.setdefault(owners[j], round(samples / sr, 3))
        gap = tail if j == len(clips) - 1 else (breath if owners[j + 1] == owners[j] else pause)
        silence = np.zeros(int(gap * sr), dtype=np.float32)
        out += [c, silence]
        samples += len(c) + len(silence)
    audio = np.concatenate(out)
    return audio, starts, round(len(audio) / sr, 3)


def fade(clip: np.ndarray, sr: int, ms: int = 12) -> np.ndarray:
    n = min(int(sr * ms / 1000), len(clip) // 2)
    if n <= 0:
        return clip
    clip = clip.copy()
    ramp = np.linspace(0.0, 1.0, n, dtype=np.float32)
    clip[:n] *= ramp
    clip[-n:] *= ramp[::-1]
    return clip


def level(clip: np.ndarray, target_rms: float = 0.085, ceiling: float = 0.93) -> np.ndarray:
    """Bring every line to the same gentle loudness so no line jumps out or sinks below the soundscape."""
    clip = np.asarray(clip, dtype=np.float32)
    if not len(clip):
        return clip
    loud = clip[np.abs(clip) > 0.01]  # ignore the silences inside the line
    rms = float(np.sqrt(np.mean(loud**2))) if len(loud) else 0.0
    peak = float(np.max(np.abs(clip)))
    if rms <= 0 or peak <= 0:
        return clip
    return clip * min(target_rms / rms, ceiling / peak)
