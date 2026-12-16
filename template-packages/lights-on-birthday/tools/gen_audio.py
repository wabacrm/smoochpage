#!/usr/bin/env python3
"""Synthesises the template's original music and sound effects from scratch (no samples).

All melodies, harmonies and sounds are composed procedurally for this template, so the
package owns them outright. Output: 44.1 kHz WAV, then MP3 via ffmpeg.
"""
from __future__ import annotations

import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

SR = 44100
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "media/audio")
TMP = OUT / "_wav"
rng = np.random.default_rng(20261215)

NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}


def hz(name: str) -> float:
    pitch, octave = name[:-1], int(name[-1])
    midi = 12 * (octave + 1) + NOTE[pitch]
    return 440.0 * 2 ** ((midi - 69) / 12)


def env_exp(n: int, decay: float, attack: float = 0.004) -> np.ndarray:
    t = np.arange(n) / SR
    a = np.clip(t / attack, 0, 1)
    return a * np.exp(-t / decay)


def music_box(freq: float, dur: float, vel: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    tone = (
        np.sin(2 * np.pi * freq * t)
        + 0.32 * np.sin(2 * np.pi * freq * 2.0 * t) * np.exp(-t / 0.35)
        + 0.12 * np.sin(2 * np.pi * freq * 5.4 * t) * np.exp(-t / 0.08)
    )
    return vel * tone * env_exp(n, 0.9)


def soft_pad(freqs: list[float], dur: float, vel: float = 1.0) -> np.ndarray:
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for f in freqs:
        for det in (-0.6, 0.6):
            out += np.sin(2 * np.pi * (f + det) * t) + 0.18 * np.sin(2 * np.pi * 2 * (f + det) * t)
    att = np.clip(t / 0.5, 0, 1)
    rel = np.clip((dur - t) / 0.6, 0, 1)
    return vel * out * att * rel / (2 * len(freqs))


def place(buf: np.ndarray, sig: np.ndarray, at: float, loop: bool) -> None:
    i = int(at * SR)
    n = len(buf)
    for k in range(0, len(sig), n):
        chunk = sig[k : k + n]
        end = i + len(chunk)
        if end <= n:
            buf[i:end] += chunk
        elif loop:
            first = n - i
            buf[i:] += chunk[:first]
            buf[: len(chunk) - first] += chunk[first:]
        else:
            buf[i:] += chunk[: n - i]
        i = 0 if loop else n


def lowpass(x: np.ndarray, cutoff: float) -> np.ndarray:
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def highpass(x: np.ndarray, cutoff: float) -> np.ndarray:
    return x - lowpass(x, cutoff)


def reverb(x: np.ndarray, mix: float = 0.22, loop: bool = False) -> np.ndarray:
    out = x.copy()
    for delay, gain in ((0.031, 0.5), (0.047, 0.42), (0.071, 0.35), (0.113, 0.26), (0.167, 0.18)):
        d = int(delay * SR)
        shifted = np.roll(x, d) if loop else np.concatenate([np.zeros(d), x[:-d]])
        out += mix * gain * shifted
    return out


def normalise(x: np.ndarray, peak_db: float) -> np.ndarray:
    peak = np.max(np.abs(x)) or 1.0
    return x / peak * 10 ** (peak_db / 20)


def write(name: str, x: np.ndarray, bitrate: str) -> Path:
    TMP.mkdir(parents=True, exist_ok=True)
    wav = TMP / f"{name}.wav"
    pcm = np.clip(x, -1, 1)
    with wave.open(str(wav), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((pcm * 32767).astype("<i2").tobytes())
    return wav


def encode(wav: Path, dest: Path, bitrate: str) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", str(wav), "-ac", "2", "-ar", "44100", "-codec:a", "libmp3lame", "-b:a", bitrate, "-map_metadata", "-1", str(dest)],
        check=True,
    )


# ---------------------------------------------------------------- music
def party_music_box() -> np.ndarray:
    """Original waltz for music box, 3/4 at 126 bpm, 24 bars, seamless loop."""
    beat = 60 / 126
    # (melody notes per bar as (beat offset, note, beats)), chord per bar
    bars = [
        ([(0, "E5", 1), (1, "G5", 1), (2, "C6", 1)], "C"),
        ([(0, "B5", 2), (2, "G5", 1)], "G"),
        ([(0, "A5", 1), (1, "F5", 1), (2, "A5", 1)], "F"),
        ([(0, "G5", 3)], "C"),
        ([(0, "E5", 1), (1, "G5", 1), (2, "D6", 1)], "G"),
        ([(0, "C6", 1.5), (1.5, "B5", 0.5), (2, "A5", 1)], "Am"),
        ([(0, "F5", 1), (1, "A5", 1), (2, "G5", 1)], "F"),
        ([(0, "E5", 2), (2, "D5", 1)], "G"),
        ([(0, "C5", 1), (1, "E5", 1), (2, "A5", 1)], "Am"),
        ([(0, "G5", 2), (2, "E5", 1)], "Em"),
        ([(0, "F5", 1), (1, "E5", 1), (2, "D5", 1)], "Dm"),
        ([(0, "E5", 1), (1, "G5", 2)], "G"),
        ([(0, "C6", 1), (1, "B5", 1), (2, "A5", 1)], "F"),
        ([(0, "G5", 1), (1, "E5", 1), (2, "C5", 1)], "C"),
        ([(0, "D5", 1), (1, "F5", 1), (2, "B5", 1)], "G"),
        ([(0, "C6", 3)], "C"),
    ]
    chords = {
        "C": ["C3", "E4", "G4"], "G": ["G2", "D4", "B4"], "F": ["F2", "C4", "A4"], "Am": ["A2", "E4", "C5"],
        "Em": ["E3", "G4", "B4"], "Dm": ["D3", "F4", "A4"],
    }
    total = len(bars) * 3 * beat
    buf = np.zeros(int(round(total * SR)))
    for b, (notes, ch) in enumerate(bars):
        t0 = b * 3 * beat
        root, *upper = chords[ch]
        place(buf, music_box(hz(root), 2.2, 0.55), t0, True)
        for k in (1, 2):
            for u in upper:
                place(buf, music_box(hz(u), 1.2, 0.17), t0 + k * beat, True)
        for off, note, _ in notes:
            place(buf, music_box(hz(note), 2.0, 0.85), t0 + off * beat, True)
        # tiny sparkle on the last beat of every 4th bar
        if b % 4 == 3:
            place(buf, music_box(hz("C7"), 0.8, 0.18), t0 + 2.5 * beat, True)
    buf = reverb(buf, 0.25, loop=True)
    return normalise(buf, -3.0)


def letter_lullaby() -> np.ndarray:
    """Original slow lullaby: warm pad with a celesta line, 4/4 at 72 bpm, 12 bars, seamless loop."""
    beat = 60 / 72
    prog = [["C3", "G3", "E4"], ["A2", "E3", "C4"], ["F2", "C3", "A3"], ["G2", "D3", "B3"]] * 3
    melody = [
        [(0, "E5"), (2, "G5")], [(0, "E5"), (1.5, "D5"), (2, "C5")], [(0, "A4"), (2, "C5")], [(0, "B4"), (2, "D5")],
        [(0, "G5"), (2, "E5")], [(0, "C5"), (2, "E5")], [(0, "F5"), (1, "E5"), (2, "C5")], [(0, "D5")],
        [(0, "E5"), (2, "G5")], [(0, "A5"), (2, "E5")], [(0, "F5"), (2, "A4")], [(0, "C5")],
    ]
    total = len(prog) * 4 * beat
    buf = np.zeros(int(round(total * SR)))
    for b, chord in enumerate(prog):
        t0 = b * 4 * beat
        place(buf, soft_pad([hz(n) for n in chord], 4 * beat + 0.6, 0.6), t0, True)
        for off, note in melody[b]:
            place(buf, music_box(hz(note), 2.6, 0.5), t0 + off * beat, True)
    buf = reverb(buf, 0.3, loop=True)
    return normalise(buf, -4.0)


# ---------------------------------------------------------------- sfx
def silence_pad(x: np.ndarray, tail: float = 0.05) -> np.ndarray:
    return np.concatenate([x, np.zeros(int(tail * SR))])


def gift_pop() -> np.ndarray:
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    noise = highpass(rng.standard_normal(n), 900) * env_exp(n, 0.03)
    blip = np.sin(2 * np.pi * (500 + 900 * t / 0.45) * t) * env_exp(n, 0.09)
    sparkle = sum(music_box(hz(nm), 0.45, 0.25) for nm in ("E6", "G6"))
    return normalise(silence_pad(0.7 * noise + 0.6 * blip + sparkle), -4)


def switch_click() -> np.ndarray:
    n = int(0.16 * SR)
    x = np.zeros(n)
    for at, g in ((0.0, 1.0), (0.055, 0.6)):
        i = int(at * SR)
        m = int(0.012 * SR)
        x[i : i + m] += highpass(rng.standard_normal(m), 2000) * env_exp(m, 0.003) * g
        x[i : i + m] += np.sin(2 * np.pi * 1800 * np.arange(m) / SR) * env_exp(m, 0.004) * g * 0.6
    return normalise(silence_pad(x), -5)


def light_swell() -> np.ndarray:
    dur = 1.8
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for f in (hz("C5"), hz("E5"), hz("G5"), hz("C6")):
        x += np.sin(2 * np.pi * f * (1 + 0.02 * t) * t)
    shimmer = sum(music_box(hz(nm), dur, 0.3) for nm in ("G6", "C7"))
    envl = np.clip(t / 0.9, 0, 1) * np.clip((dur - t) / 0.6, 0, 1)
    x = x * envl * (0.8 + 0.2 * np.sin(2 * np.pi * 7 * t)) / 4 + 0.6 * shimmer[:n]
    return normalise(reverb(x, 0.3), -6)


def cake_slice() -> np.ndarray:
    dur = 0.5
    n = int(dur * SR)
    t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    sweep = lowpass(noise, 3500) - lowpass(noise, 600)
    envl = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    return normalise(silence_pad(sweep * envl), -6)


def confetti_pop() -> np.ndarray:
    dur = 1.3
    n = int(dur * SR)
    m = int(0.06 * SR)
    pop = np.zeros(n)
    pop[:m] = highpass(rng.standard_normal(m), 600) * env_exp(m, 0.012)
    bells = np.zeros(n)
    for k, nm in enumerate(("C6", "E6", "G6", "C7", "E7")):
        place(bells, music_box(hz(nm), 1.0, 0.35), 0.06 + 0.07 * k, False)
    return normalise(reverb(pop + bells, 0.25), -5)


def candle_puff() -> np.ndarray:
    dur = 0.55
    n = int(dur * SR)
    t = np.arange(n) / SR
    breath = lowpass(rng.standard_normal(n), 1400) - lowpass(rng.standard_normal(n), 150) * 0.2
    envl = np.clip(t / 0.05, 0, 1) * np.exp(-t / 0.16)
    return normalise(silence_pad(breath * envl), -7)


def wish_chime() -> np.ndarray:
    dur = 2.2
    n = int(dur * SR)
    x = np.zeros(n)
    for k, nm in enumerate(("G5", "C6", "E6", "G6", "B6", "D7")):
        place(x, music_box(hz(nm), 1.8, 0.45), 0.09 * k, False)
    return normalise(reverb(x, 0.35), -5)


def polaroid_flip() -> np.ndarray:
    dur = 0.28
    n = int(dur * SR)
    t = np.arange(n) / SR
    paper = highpass(rng.standard_normal(n), 1500) * (np.exp(-t / 0.05) + 0.4 * np.exp(-((t - 0.12) ** 2) / 0.0006))
    return normalise(silence_pad(paper), -8)


def main() -> None:
    jobs = {
        "music/party-music-box": (party_music_box, "160k"),
        "music/letter-lullaby": (letter_lullaby, "160k"),
        "sfx/gift-pop": (gift_pop, "128k"),
        "sfx/switch-click": (switch_click, "128k"),
        "sfx/light-swell": (light_swell, "128k"),
        "sfx/cake-slice": (cake_slice, "128k"),
        "sfx/confetti-pop": (confetti_pop, "128k"),
        "sfx/candle-puff": (candle_puff, "128k"),
        "sfx/wish-chime": (wish_chime, "128k"),
        "sfx/polaroid-flip": (polaroid_flip, "128k"),
    }
    for rel, (fn, br) in jobs.items():
        x = fn()
        wav = write(rel.replace("/", "__"), x, br)
        encode(wav, OUT / f"{rel}.mp3", br)
        print(f"{rel}.mp3  {len(x) / SR:.2f}s")
    for f in TMP.glob("*.wav"):
        f.unlink()
    TMP.rmdir()


if __name__ == "__main__":
    main()
