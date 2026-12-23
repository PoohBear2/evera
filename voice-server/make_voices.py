"""
Makes the reference clip for each narrator in voices/. Run once: .venv-ref/bin/python make_voices.py

The clips come from Kokoro's built-in synthetic voices (Apache 2.0), read slowly and softly. Chatterbox then
takes the timbre from the clip and adds its own human pacing and breath. No real person's voice is copied.
"""
import sys
from pathlib import Path

import numpy as np
import soundfile as sf
from kokoro import KPipeline

# narrator -> (Kokoro language, voice or blend, speed)
VOICES = {
    "aurora": ("a", "af_heart", 0.86),
    "isla": ("b", "bf_emma,af_nicole", 0.82),
    "wren": ("a", "af_bella", 0.9),
    "rio": ("a", "af_sarah,af_heart", 0.88),
    "sol": ("b", "bm_george", 0.88),
    "atlas": ("a", "am_michael", 0.88),
}
TEXT = (
    "Take a slow breath with me. There is nowhere else you need to be right now. "
    "Let your shoulders soften, and let the day settle around you like warm light. "
    "Everything you have been hoping for is already on its way to you."
)

out = Path(__file__).parent / "voices"
out.mkdir(exist_ok=True)
pipes: dict[str, KPipeline] = {}
for name in sys.argv[1:] or VOICES:
    lang, voice, speed = VOICES[name]
    pipe = pipes.setdefault(lang, KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M"))
    audio = np.concatenate([np.asarray(a) for _, _, a in pipe(TEXT, voice=voice, speed=speed)])
    sf.write(out / f"{name}.wav", audio, 24000, subtype="PCM_16")
    print(name, voice, f"{len(audio) / 24000:.1f}s")
