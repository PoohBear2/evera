# Evera voice server

Free, human-sounding narration for Evera, using [Chatterbox](https://github.com/resemble-ai/chatterbox)
(open source, MIT). It runs on your own machine: no account, no key, no per-character cost.

## Run it

```bash
voice-server/run.sh
```

The first run creates a Python environment and downloads the model (about 3 GB). Then put this in `.env.local`
at the project root and restart `expo start`:

```
EXPO_PUBLIC_VOICE_SERVER_URL=http://localhost:8787
```

The iOS simulator reaches the server at `localhost`. For a real phone, start it with `EVERA_HOST=0.0.0.0`
and use this Mac's network address in the URL.

## How it works

- The app posts a story's lines, the narrator and the mood to `POST /speak`.
- Each line is read separately (that keeps the read stable and gives exact line timings for the on-screen text),
  checked for the two usual neural-voice failures (cut off early, rambling on) and re-read if needed.
- Lines are kept in `cache/`, so anything read once is instant afterwards. Delete the folder to re-record.
- While a story is being recorded the server answers `{ready: false, done, total}`; the app shows the progress,
  and asks ahead of time for today's moment so it is usually ready before it is tapped.
- If the server is not running, the app falls back to the on-device voice.

## Voices

Each narrator has a reference clip in `voices/` that sets the timbre, and an entry in `speech.py` that sets how
expressive and how slow the read is; each mood (tender, calm, bright, grounded) nudges those and the pause
between lines. The clips are made by `make_voices.py` from Kokoro's built-in synthetic voices (Apache 2.0), so
no real person's voice is copied. To re-make them:

```bash
cd voice-server && uv venv --python 3.11 .venv-ref && uv pip install --python .venv-ref/bin/python -r requirements-ref.txt && .venv-ref/bin/python make_voices.py
```

To use a different voice, replace `voices/<narrator>.wav` with a clean 10 to 20 second recording. Only use a
voice you have the right to use: your own, or one recorded for you with consent. Without a clip a narrator
falls back to Chatterbox's built-in voice, which is male.

Every recording carries Resemble AI's inaudible Perth watermark, which marks it as AI-generated.

## Your own voice

The app's onboarding offers to record a short passage (10 to 30 seconds) and narrate in the listener's own voice.

- `POST /voice {id, audio_base64, format}` checks the sample (long enough, not silent, not clipped), trims and
  levels it, and keeps it at `voices/own/<id>.wav`. A refused sample answers 422 with the reason.
- `POST /speak` with `narrator: "me:<id>"` reads in that voice. Its lines are cached in `cache/own-<id>/`.
- `DELETE /voice/<id>` removes the sample and everything recorded with it. The app calls this when the voice is
  deleted, replaced, or the account is deleted.

The id is a random 20-character name the app makes up; it is the only thing protecting a sample, which is fine on
your own machine. Before hosting this for other people, put real sign-in in front of these three routes, and say
in the privacy policy that a voice sample is stored.

## Tests

```bash
voice-server/.venv/bin/python -m pytest voice-server/test_speech.py
```

## Shipping

This server is for development and for pre-recording. For a released app, host the same server on a GPU machine
and point `EXPO_PUBLIC_VOICE_SERVER_URL` at it. Chatterbox was retired by its authors in August 2026: it still
works and stays MIT-licensed, but it gets no further updates.
