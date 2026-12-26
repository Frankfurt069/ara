"""Short German calls: soldiers shouting to each other, the player's own words, and the control room on the radio.
Files in public/audio/voices/, ids "voice.enemy.<a|b|c>.call.*", "voice.enemy.radio.*", "voice.player.call.*", "voice.radio.*".
voices.py writes them into voices.json together with the cries; wiring: src/audio/voices/.

  $PV tools/audio/callouts.py say [seconds] [name]   speak what is still missing into WORK/raw, stops after some seconds, call it again to go on
  $PV tools/audio/callouts.py hear                   let the recogniser listen to the finished files again
  $PV tools/audio/voices.py calls                    shape the takes into the finished files, then the lists

Nobody was recorded or copied. Kokoro-82M (Apache-2.0) speaks the IPA below with mixtures of its synthetic speakers; whisper is only the listener that picks
the take which is understood best. $PV: a venv with onnxruntime, faster-whisper, pyworld, scipy; the listener's
model (npm @tabatajahoda/clapia-whisper-small-p0..3, parts joined to model.bin) lies in NIGHT/w/p0/package. `voices.py calls` needs $PV as well (pyworld). A spoken sentence is not a shout: `shout` raises and widens the melody, opens the throat, pushes 1 to 4 kHz and evens the level.
"""
import json, re, sys, time
from pathlib import Path
import numpy as np

NIGHT = Path("/tmp/claude-0/s/922367658858/scratchpad/work/night/voices"); VOICE = NIGHT.parent.parent / "audio-voices"; RAWS = NIGHT / "raw"
STYLES = {"a": dict(am_onyx=1, bm_george=1, am_eric=.5), "b": dict(am_puck=1, bm_lewis=1, am_liam=.5), "c": dict(am_fenrir=1, bm_daniel=1), "player": dict(am_michael=1, am_fenrir=.6, bm_george=.6), "hq": dict(bf_emma=1, af_heart=.7, bf_isabella=.4)}
SPEED = dict(a=1.12, b=1.18, c=1.15, player=1.15, hq=1.08)
ENEMY = {
    "contact": [("Kontakt!", "kɔntˈakt!"), ("Da vorne ist einer!", "dɑː fˈɔɐnə ɪst ˈaɪnɐ!"), ("Feind gesichtet!", "fˈaɪnt ɡəzˈɪçtət!")],
    "update": [("Da drüben!", "dɑː dʁˈyːbn!"), ("Er ist da vorne!", "ˈeːɐ ɪst dɑː fˈɔɐnə!")],
    "lost": [("Ich sehe ihn nicht mehr!", "ɪç zˈeːə iːn nɪçt mˈeːɐ!"), ("Ich habe ihn verloren!", "ɪç hˈɑːbə iːn fɛɐlˈoːɾən!")],
    "mandown": [("Mann am Boden!", "mˈan am bˈoːdən!"), ("Wir haben einen verloren!", "viːɐ hˈɑːbən ˈaɪnən fɛɐlˈoːɾən!")],
    "covering": [("Ich gebe dir Deckung!", "ɪç ɡˈeːbə diːɐ dˈɛkʊŋ!")],
    "flanking": [("Ich komme von der Seite!", "ɪç kˈɔmə fɔn deːɐ zˈaɪtə!"), ("Ich gehe hinter ihn!", "ɪç ɡˈeːə hˈɪntɐ iːn!")],
    "inposition": [("Bin in Position!", "bɪn ɪn pozitsjˈoːn!"), ("Bin bereit!", "bɪn bəʁˈaɪt!")],
    "pushing": [("Vorwärts!", "fˈoːɐvɛɐts!"), ("Los, los, los!", "lˈoːs, lˈoːs, lˈoːs!")],
    "shaken": [("Zurück, zurück!", "tsuʁˈyːk, tsuʁˈyːk!"), ("In Deckung!", "ɪn dˈɛkʊŋk!")],
    "smoke": [("Nebel raus!", "nˈeːbəl, rˈaʊs!")],
    "flush": [("Granate raus!", "ɡranˈɑːtɛ, rˈaʊs!")],
    "grenade": [("Vorsicht, Granate!", "fˈoːɐzɪçt, ɡɾanˈɑːtə!"), ("Achtung, Granate!", "ˈaxtʊŋ, ɡʁanˈɑːtə!")],
    "reload": [("Nachladen!", "nˈɑːxlɑːdən!"), ("Magazin ist leer!", "maɡatsˈiːn ɪst lˈeːɾ!")]}
PLAYER = {
    "reload": [("Ich muss nachladen!", "ɪç mʊs nˈɑːxlɑːdən!"), ("Nachladen!", "nˈɑːxlɑːdən!")], "empty": [("Magazin ist leer!", "maɡatsˈiːn ɪst lˈeːɾ!")], "last": [("Mein letztes Magazin!", "maɪn lˈɛtstəs maɡatsˈiːn!")],
    "frag": [("Granate raus!", "ɡranˈɑːtɛ, rˈaʊs!"), ("Achtung, Granate!", "ˈaxtʊŋ, ɡʁanˈɑːtə!")], "smoke": [("Nebel kommt!", "nˈeːbəl kˈɔmt!")],
    "kill": [("Einer am Boden.", "ˈaɪnɐ am bˈoːdən."), ("Der steht nicht mehr auf.", "deːɐ ʃtˈeːt nɪçt mˈeːɐ ˈaʊf."), ("Er liegt am Boden.", "eːɐ lˈiːkt am bˈoːdən.")], "hit": [("Ich bin getroffen!", "ɪç bɪn ɡətʁˈɔfən!")]}
HQ = {
    "start": [("Hier Leitstelle. Die Schicht beginnt gleich. Stellung beziehen.", "hiːɐ lˈaɪtʃtɛlə. diː ʃˈɪçt bəɡˈɪnt ɡlˈaɪç. ʃtˈɛlʊŋ bətsˈiːən."), ("Alle in Stellung. Sie kommen gleich.", "ˈalə ɪn ʃtˈɛlʊŋ. ziː kˈɔmən ɡlˈaɪç.")],
    "round": [("Sie kommen. Stellung halten!", "ziː kˈɔmən. ʃtˈɛlʊŋ hˈaltən!"), ("Der Feind kommt.", "deːɐ fˈaɪnt kˈɔmt."), ("Neue Schicht, neue Gegner.", "nˈɔɪə ʃˈɪçt, nˈɔɪə ɡˈeːɡnɐ.")],
    "akkord": [("Achtung! Viele Gegner im Laufschritt.", "ˈaxtʊŋ! fˈiːlə ɡˈeːɡnɐ ɪm lˈaʊfʃʁɪt.")], "schwerlast": [("Achtung! Gepanzerte Gegner.", "ˈaxtʊŋ! ɡəpˈantsɐtə ɡˈeːɡnɐ.")],
    "last": [("Nur noch ein Gegner.", "nuːɐ nɔx ˈaɪn ɡˈeːɡnɐ."), ("Einer ist noch da.", "ˈaɪnɐ ɪst nɔx dˈɑː.")],
    "clear": [("Schicht überstanden. Nachschub ist da.", "ʃˈɪçt yːbɐʃtˈandən. nˈɑːxʃuːp ɪst dˈɑː."), ("Der Bereich ist sicher. Gut gemacht.", "deːɐ bərˈaɪç ɪst zˈɪçɐ. ɡˈuːt ɡəmˈaxt.")],
    "flawless": [("Kein Kratzer. Gute Arbeit.", "kaɪn kʁˈatsɐ. ɡˈuːtə ˈaʁbaɪt.")],
    "respawn": [("Ablösung ist da. Weitermachen.", "ˈaplˌøːzʊŋ ɪst dˈɑː. vˈaɪtɐmaxən.")], "lastlife": [("Das ist die letzte Ablösung.", "das ɪst diː lˈɛtstə ˈapløːzʊŋ.")],
    "down": [("Mann am Boden. Ersatz kommt.", "mˈan am bˈoːdən. ɛɐzˈats kˈɔmt.")],
    "over": [("Feierabend. Gute Arbeit.", "fˈaɪɐ ˈɑːbənt. ɡˈuːtə ˈaʁbaɪt.")], "won": [("Einsatz geschafft. Gut gemacht.", "ˈaɪnzats ɡəʃˈaft. ɡˈuːt ɡəmˈaxt.")], "lost": [("Einsatz gescheitert. Alle zurück.", "ˈaɪnzats ɡəʃˈaɪtɐt. ˈalə tsuʁˈyk.")],
    "ahead": [("Wir sind vorne.", "viːɐ zɪnt fˈɔɐnə.")], "behind": [("Wir liegen hinten.", "viːɐ lˈiːɡən hˈɪntən.")], "minute": [("Noch eine Minute.", "nɔx ˈaɪnə minˈuːtə.")]}
TAKES = Path(__file__).with_name("callouts_takes.json")  # which take was understood, and how well
LINES = [(w, k, i, t, p) for i in range(3) for k, v in HQ.items() for (t, p) in v[i: i + 1] for w in ["hq"]] + [("player", k, i, *v[i]) for i in range(3) for k, v in PLAYER.items() if i < len(v)] + [(w, k, i, *v[i]) for i in range(3) for k, v in ENEMY.items() if i < len(v) for w in "abc"]
# The same sentence with other sounds or pace: German r, ch and long a are not at home in these speakers.
WAYS = [([], 1.0), ([("ɑː", "aː")], .95), ([("ʁ", "ɹ"), ("x", "χ")], .92), ([("ʁ", "r"), ("ɐ", "ɑ"), ("ɑː", "ˈɑː")], 1.05), ([("ə", "ɛ"), ("ç", "ʃ")], .9)]
plain = lambda s: re.sub(r"[^a-zäöüß ]", "", s.lower().replace("-", " ")).strip()
def alike(a, b):
    from difflib import SequenceMatcher
    return SequenceMatcher(None, plain(a).replace(" ", ""), plain(b).replace(" ", "")).ratio()

_asr = None
def hear(x, sr=24000):
    """What a German recogniser understands."""
    global _asr
    from scipy import signal
    if _asr is None: from faster_whisper import WhisperModel; _asr = WhisperModel(str(NIGHT / "w/p0/package"), device="cpu", compute_type="int8", cpu_threads=2)
    y = signal.resample_poly(np.pad(x, sr // 4), 16000, sr).astype(np.float32); s, _ = _asr.transcribe(y / np.abs(y).max() * .7, language="de", beam_size=2, chunk_length=6, condition_on_previous_text=False, without_timestamps=True)
    return " ".join(t.text.strip() for t in s)

def say(limit=80, only=""):
    import onnxruntime as ort
    t0 = time.time(); RAWS.mkdir(parents=True, exist_ok=True); done = json.loads(TAKES.read_text()) if TAKES.exists() else {}
    vocab = json.loads((VOICE / "npm/konnx/kokoro_onnx/config.json").read_text())["vocab"]; o = ort.SessionOptions(); o.intra_op_num_threads = 2; o.log_severity_level = 3; net = ort.InferenceSession(str(VOICE / "npm/kokoro-q8.onnx"), o)
    load = lambda n: np.fromfile(next(p for p in (VOICE / f"npm/kjs/package/voices/{n}.bin", NIGHT / f"female/package/voices/{n}.bin") if p.exists()), np.float32).reshape(-1, 256)
    style = {w: sum(g * load(n) for n, g in m.items()) / sum(m.values()) for w, m in STYLES.items()}; left = 0
    for who, kind, i, text, ipa in LINES:
        name = f"{who}_{kind}_{i + 1}"; d = done.get(name, dict(text=text, ok=0, tries=0, heard="", way=0))
        if d["text"] != text: d = dict(text=text, ok=0, tries=0, heard="", way=0)
        if only not in name or d["ok"] > .87 or d["tries"] >= (3 if d["ok"] > .74 else len(WAYS)): continue
        while d["ok"] <= .87 and d["tries"] < (3 if d["ok"] > .74 else len(WAYS)):
            if time.time() - t0 > limit: left += 1; break
            swaps, pace = WAYS[d["tries"]]; p = ipa
            for a, b in swaps: p = p.replace(a, b)
            p = p.replace("ˈˈ", "ˈ"); ids = [0] + [vocab[c] for c in p] + [0]
            x = net.run(None, dict(input_ids=np.array([ids], np.int64), style=style[who][len(ids) - 2][None].astype(np.float32), speed=np.array([SPEED[who] * pace], np.float32)))[0][0]
            h = hear(x); v = alike(h, text)
            if v > d["ok"]: d.update(ok=round(v, 3), heard=h, way=d["tries"]); np.save(RAWS / f"{name}.npy", x)
            d["tries"] += 1; done[name] = d; TAKES.write_text(json.dumps(done, indent=0, ensure_ascii=False) + "\n"); print(name, "|", text, "|", h, round(v, 2), flush=True)
    print("left", left); return left

# ---------- shaping (needs pyworld) ----------
def shout(x, hz=215, wide=1.35, throat=1.06, push=9, pace=1.0, seed=0):
    """24 kHz speech to the same words called out loud. hz: middle pitch, wide: melody, throat: formants, push: dB between 1 and 4 kHz."""
    import pyworld as pw
    sr = 24000; y = np.asarray(x, np.float64); f0, t = pw.harvest(y, sr, f0_floor=65, f0_ceil=420, frame_period=5); f0 = pw.stonemask(y, f0, t, sr); sp = pw.cheaptrick(y, f0, t, sr); ap = pw.d4c(y, f0, t, sr); v = f0 > 0
    mid = np.exp(np.log(f0[v]).mean()) if v.any() else 120; r = np.random.default_rng(seed); wob = np.convolve(r.standard_normal(len(f0) + 8), np.ones(9) / 9, "valid")[: len(f0)] * .035
    f = np.where(v, hz * (np.maximum(f0, 1) / mid) ** wide, 0); soft = hz * np.exp(np.tanh(np.log(np.maximum(f, 1) / hz) / .42) * .42); f = np.where(f > 0, soft * (1 + wob), 0) # a shout never sinks to a murmur
    k = np.arange(sp.shape[1]) * sr / 2 / (sp.shape[1] - 1); sp = np.stack([np.interp(k / throat, k, s) for s in sp]); ap = np.stack([np.interp(k / throat, k, s) for s in ap])
    gain = np.interp(k, [0, 250, 700, 1300, 2600, 4200, 7000, 12000], np.array([-.7, -.45, 0, .55, 1, .8, .5, .4]) * push); sp = sp * 10 ** (gain / 10); ap = np.clip(ap ** .8, 0, 1)
    out = pw.synthesize(f, np.ascontiguousarray(sp), np.ascontiguousarray(ap), sr, frame_period=5 / pace); return out.astype(np.float32)

if __name__ == "__main__":
    a = sys.argv[1:]
    if a[:1] == ["say"]: sys.exit(3 if say(float(a[1]) if len(a) > 1 else 80, a[2] if len(a) > 2 else "") else 0)
    elif a[:1] == ["hear"]:
        import subprocess
        for f in sorted((Path(__file__).resolve().parents[2] / "public/audio/voices").glob("*.ogg")):
            m = re.match(r"(hq|player_call|call_[abc]|radio)_(.+)", f.stem)
            if not m or (len(a) > 1 and a[1] not in f.stem): continue
            x = np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", str(f), "-ac", "1", "-ar", "24000", "-f", "f32le", "-"], capture_output=True).stdout, np.float32); print(f.stem, round(len(x) / 24000, 2), "|", hear(x), flush=True)
    else: print(__doc__)
