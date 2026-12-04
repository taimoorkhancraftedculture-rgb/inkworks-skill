"""Narrated explainer: the hydraulic press on the sheet layout, timed to video/narration.json.

Each narration line gets its own stretch of the timeline (its spoken length from
video/durations.json plus a short gap). The start time of every line is written to
video/timeline.json so the voice-over can be laid on the exact frames.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.join(HERE, "..", "..", "video")
GAP = 0.7


def build(r, Script, c):
    dur = json.load(open(os.path.join(VIDEO, "durations.json")))
    d = r["drive"]
    thumb = lambda v: (d["x"] + 9 + (d["w"] - 18) * v / 100, d["y"] + d["h"] / 2)
    ch = r["chart"]
    chart_at = lambda deg: (ch["x"] + 52 + (ch["w"] - 58) * deg / 360, ch["y"] + 4 + (ch["h"] - 20) / 2)
    st = r["stage"]
    sp = lambda fx, fy: (st["x"] + st["w"] * fx, st["y"] + st["h"] * fy)
    s = Script(start=sp(0.62, 0.85))
    starts = {}

    def seg(key, lead=0.0):
        s.wait(lead)
        starts[key] = s.t
        return s.t

    def end(key, t0):
        s.t = max(s.t, t0 + dur[key] + GAP)

    # intro: it runs at the default pace, then slow the pumping right down for the walk-through
    t0 = seg("intro", 0.6)
    s.wait(5.0).move(thumb(45), 1.2).wait(0.2).drag(thumb(0), 1.0)
    s.wait(0.3).move(c(r["speeds"][0]), 1.0).wait(0.1).click()
    end("intro", t0)

    # parts: point at the tank, the pump and the ram while it keeps running slowly
    t0 = seg("parts")
    s.move(sp(0.36, 0.66), 1.2).wait(1.2)
    s.move(sp(0.47, 0.5), 1.0).wait(1.6)
    s.move(sp(0.62, 0.45), 1.0).wait(1.2)
    s.t = max(s.t, t0 + dur["parts"] + GAP - 1.0)
    s.move(c(r["play"]), 0.8).wait(0.1).click()                      # pause for the step-through
    end("parts", t0)

    # the two phases: click the stroke chart to jump there, then let it run through the phase
    # pumping is 20 strokes/min at 1/4 speed -> 30 degrees a second
    DEG_PER_S = 20 / 60 * 360 / 4
    for key, a, b in [("draw", 4, 176), ("push", 182, 356)]:
        t0 = seg(key)
        s.move(chart_at(a), 0.9).wait(0.1).click()
        s.t = max(s.t + 0.6, t0 + dur[key] + GAP - (b - a) / DEG_PER_S - 0.6)
        s.move(c(r["play"]), 0.8).wait(0.1).click()
        s.move((c(r["play"])[0] - 70, c(r["play"])[1] - 50), 0.6)
        s.t = max(s.t + 0.2, t0 + dur[key] + GAP - 0.9)
        s.move(c(r["play"]), 0.6).wait(0.1).click()                  # pause at the end of the phase
        end(key, t0)

    # Pascal: run again, point at the pressure gauge and the pressure plot
    t0 = seg("pascal")
    s.click()
    s.wait(0.4).move(c(r["gauge"]), 1.2).wait(2.5)
    s.move(c(r["plot"]), 1.2).wait(2.0)
    s.move(sp(0.64, 0.5), 1.2)
    end("pascal", t0)

    # trade-off: pump fast at full speed and watch the ram creep up
    t0 = seg("tradeoff")
    s.move(thumb(0), 1.1).wait(0.2).drag(thumb(100), 1.6)
    s.wait(0.2).move(c(r["speeds"][2]), 0.9).wait(0.1).click()
    s.wait(0.4).move(sp(0.66, 0.35), 1.2)
    end("tradeoff", t0)

    # load: add weight twice (1,000 -> 2,000 -> 3,000 kg)
    t0 = seg("load")
    s.move(c(r["actions"][0]), 1.1).wait(0.15).click()
    s.wait(1.6).click()
    s.wait(0.6).move(sp(0.66, 0.3), 1.2)
    end("load", t0)

    # release: open the release valve, ease the pumping off
    t0 = seg("release")
    s.move(c(r["actions"][1]), 1.1).wait(0.15).click()
    s.wait(0.6).move(thumb(100), 1.1).wait(0.2).drag(thumb(30), 1.2)
    end("release", t0)

    # outro: half speed, rest the cursor
    t0 = seg("outro")
    s.move(c(r["speeds"][1]), 1.0).wait(0.1).click()
    s.wait(0.3).move(sp(0.62, 0.9), 1.2)
    end("outro", t0)
    s.wait(1.5)

    json.dump({"starts": starts, "end": s.t}, open(os.path.join(VIDEO, "timeline.json"), "w"), indent=1)
    return s
