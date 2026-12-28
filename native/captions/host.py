"""Local native messaging host. One request in flight, no audio or text files."""
import os, sys, struct, json, base64
from pathlib import Path

ROOT = Path(__file__).resolve().parent
os.environ.update(HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")
bins = list((Path(sys.prefix)/"Lib/site-packages/nvidia").glob("*/bin"))
if os.name == "nt":
    bins.extend([Path(sys.prefix), Path(sys.prefix)/"Scripts"])
    handles = [os.add_dll_directory(str(d)) for d in bins]
    os.environ["PATH"] = os.pathsep.join([*map(str,bins), os.environ["PATH"]])

import numpy as np
import ctranslate2
import sentencepiece as sp
from faster_whisper import WhisperModel

MX = "Conversación informal en México. ¿Qué onda, güey? La neta, qué chido. Órale, no manches, ahorita, chamba, qué padre, compa, ¿jalas?, al chile, morra, chela, platicar, va."

class Engine:
    def __init__(self):
        self.asr = WhisperModel(str(ROOT/"whisper"), device="cuda", compute_type="float16", local_files_only=True)
        self.translator = None

    def spanish(self, text):
        if self.translator is None:
            folder = ROOT/"spanish"
            self.src = sp.SentencePieceProcessor(model_file=str(folder/"source.spm"))
            self.dst = sp.SentencePieceProcessor(model_file=str(folder/"target.spm"))
            self.translator = ctranslate2.Translator(str(folder), device="cuda", compute_type="float16")
        tokens = self.src.encode(text, out_type=str) + ["</s>"]
        result = self.translator.translate_batch([tokens], beam_size=3, max_decoding_length=150)
        return self.dst.decode(result[0].hypotheses[0])

    def caption(self, samples, mode="auto", target="original", final=True):
        if len(samples) < 4800 or np.max(np.abs(samples)) < .004:
            return {"text": "", "language": ""}
        # Whisper speech translation targets English. Use local OPUS for the
        # second leg only when the requested output is Spanish.
        lang = {"mx":"es", "en":"en"}.get(mode)
        task = "translate" if target in ("en","es") and lang != target else "transcribe"
        options = dict(language=lang, task=task, beam_size=4 if final else 2, temperature=0.0,
                       condition_on_previous_text=False, without_timestamps=True,
                       vad_filter=True, vad_parameters=dict(min_speech_duration_ms=140, min_silence_duration_ms=350),
                       max_new_tokens=96, repetition_penalty=1.08)
        if mode == "mx" and task == "transcribe":
            options["initial_prompt"] = MX
        segments, info = self.asr.transcribe(samples, **options)
        if info.duration_after_vad < .14:
            return {"text":"", "language":""}
        if target == "es" and info.language == "es" and task == "translate":
            options.update(task="transcribe",language="es",initial_prompt=MX)
            segments, info = self.asr.transcribe(samples, **options)
        text = " ".join(s.text.strip() for s in segments if s.avg_logprob > -1.15 and s.no_speech_prob < .75).strip()
        if text and target == "es" and info.language != "es":
            text = self.spanish(text)
        return {"text":text, "language":info.language}

def send(message):
    payload = json.dumps(message).encode()
    sys.stdout.buffer.write(struct.pack("<I",len(payload))+payload)
    sys.stdout.buffer.flush()

def main():
    try:
        engine = Engine()
        # Prime CUDA kernels with silence before accepting any real samples.
        segments, _ = engine.asr.transcribe(np.zeros(16000, dtype=np.float32),
            language="es", beam_size=1, temperature=0.0, max_new_tokens=3)
        list(segments)
        send({"ready": True})
    except Exception:
        send({"error":"GPU model unavailable. Check the NVIDIA driver and run caption setup."})
        return
    while header := sys.stdin.buffer.read(4):
        size, = struct.unpack("<I",header)
        if not 0 < size < 500000:
            return
        try:
            msg = json.loads(sys.stdin.buffer.read(size))
            pcm = np.frombuffer(base64.b64decode(msg.pop("pcm"),validate=True), dtype="<i2")
            send(engine.caption(pcm.astype(np.float32)/32768.,msg.get("mode"),msg.get("target"),msg.get("final")))
            del pcm, msg
        except Exception:
            send({"error":"Caption processing failed. Check GPU memory and local model files."})
            return

if __name__ == "__main__":
    main()

