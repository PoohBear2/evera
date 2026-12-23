import numpy as np

from speech import engine_for
from speech import MAX_REF_SECONDS, check_reference, own_voice_id, prepare_reference
from speech import MAX_CHARS, assemble, fade, level, line_key, plausible, seed_for, settings, split_long


def test_short_line_is_untouched():
    assert split_long("I am  already here.") == ["I am already here."]
    assert split_long("   ") == []


def test_long_line_splits_at_sentences_and_keeps_every_word():
    text = " ".join(["The light came in slowly and I knew it was mine."] * 12)
    parts = split_long(text)
    assert len(parts) > 1 and all(len(p) <= MAX_CHARS for p in parts)
    assert " ".join(parts) == text
    assert all(p.endswith(".") for p in parts)


def test_unpunctuated_text_still_fits():
    text = "word " * 200
    parts = split_long(text)
    assert all(0 < len(p) <= MAX_CHARS for p in parts)
    assert " ".join(parts).split() == text.split()


def test_calm_is_slower_and_softer_than_bright():
    calm, bright = settings("isla", "calm"), settings("isla", "bright")
    assert calm["cfg_weight"] < bright["cfg_weight"] and calm["exaggeration"] < bright["exaggeration"]
    assert calm["pause"] > bright["pause"]
    assert settings("nobody", "nothing") == settings("aurora", "tender")


def test_key_changes_with_voice_settings_and_text():
    s = settings("aurora", "tender")
    k = line_key("hello", "aurora", s, "m")
    assert k == line_key("hello", "aurora", s, "m")
    assert k != line_key("hello!", "aurora", s, "m")
    assert k != line_key("hello", "isla", settings("isla", "tender"), "m")
    assert k != line_key("hello", "aurora", s, "m", ref_sig="other clip")
    assert seed_for(k) != seed_for(k, 1)


def test_plausible_rejects_cut_off_and_rambling_reads():
    text = "I remember the morning it finally felt real and I smiled."  # 11 words
    assert plausible(4.0, text)
    assert not plausible(0.8, text)
    assert not plausible(30.0, text)


def test_assemble_reports_where_each_line_starts():
    sr = 1000
    audio, starts, total = assemble([np.ones(1000), np.ones(500)], [0, 1], sr, pause=1.0, lead=0.5, tail=0.25)
    assert starts == {0: 0.5, 1: 2.5}
    assert total == 3.25 and len(audio) == 3250
    assert audio[499] == 0 and audio[500] == 1 and audio[1500] == 0 and audio[2500] == 1


def test_pieces_of_one_line_share_its_start_and_only_take_a_breath():
    sr = 1000
    _, starts, total = assemble([np.ones(1000), np.ones(1000), np.ones(1000)], [0, 0, 1], sr, pause=1.0, lead=0.0, tail=0.0, breath=0.2)
    assert starts == {0: 0.0, 1: 3.2}
    assert total == 4.2


def test_fade_softens_both_ends_only():
    c = fade(np.ones(1000, dtype=np.float32), 1000, ms=10)
    assert c[0] == 0 and c[-1] == 0 and c[500] == 1


def test_level_evens_out_quiet_and_loud_lines_without_clipping():
    rng = np.random.default_rng(1)
    quiet, loud = rng.normal(0, 0.02, 24000).astype(np.float32), rng.normal(0, 0.2, 24000).astype(np.float32)
    a, b = level(quiet), level(loud)
    rms = lambda x: float(np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2)))
    assert abs(rms(a) - rms(b)) < 0.02
    assert np.abs(a).max() <= 0.931 and np.abs(b).max() <= 0.931
    assert len(level(np.zeros(0))) == 0 and not level(np.zeros(100)).any()


def test_own_voice_ids_are_recognised_and_bad_ones_refused():
    assert own_voice_id("me:abc123def456") == "abc123def456"
    assert own_voice_id("aurora") is None
    for bad in ["me:", "me:short", "me:../../etc/passwd", "me:ABCDEFGHIJ", "me:abc 123 def"]:
        assert own_voice_id(bad) is None


def test_own_voice_reads_from_its_own_clip_and_follows_the_mood():
    calm, bright = settings("me:abc123def456", "calm"), settings("me:abc123def456", "bright")
    assert calm["ref"] == "own/abc123def456.wav"
    assert calm["cfg_weight"] < bright["cfg_weight"]
    # a bad id never reaches the file system: it falls back to a built-in narrator
    assert settings("me:../../x", "calm")["ref"] == "aurora.wav"


def test_voice_samples_are_checked_before_they_are_used():
    sr = 16000
    rng = np.random.default_rng(2)
    speech = rng.normal(0, 0.1, sr * 12).astype(np.float32).clip(-0.9, 0.9)
    assert check_reference(speech, sr) is None
    assert check_reference(speech[: sr * 3], sr) == "too_short"
    assert check_reference(np.zeros(sr * 12, dtype=np.float32), sr) == "too_quiet"
    assert check_reference(np.sign(speech), sr) == "too_loud"


def test_reference_is_capped_and_levelled():
    sr = 1000
    rng = np.random.default_rng(3)
    ref = prepare_reference(rng.normal(0, 0.02, sr * 60).astype(np.float32), sr)
    assert len(ref) == int(MAX_REF_SECONDS * sr)
    assert 0.06 < float(np.sqrt(np.mean(ref**2))) < 0.12


def test_built_in_narrators_use_the_quick_engine_and_own_voices_use_the_cloning_one():
    assert engine_for("aurora") == "kokoro"
    assert engine_for("me:abc123def456") == "chatterbox"
    assert engine_for("aurora", forced="chatterbox") == "chatterbox"
    assert engine_for("me:abc123def456", forced="kokoro") == "chatterbox"


def test_quick_engine_settings_follow_narrator_and_mood():
    calm, bright = settings("isla", "calm"), settings("isla", "bright")
    assert calm["voice"] == "bf_emma,af_nicole" and calm["lang"] == "b"
    assert calm["speed"] < bright["speed"] <= 1.0
    k = line_key("hello", "isla", calm, "kokoro-1")
    assert k != line_key("hello", "isla", bright, "kokoro-1")
    assert k != line_key("hello", "isla", calm, "chatterbox-en-1")
