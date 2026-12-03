"""Narrated explainer: the engine on the sheet layout, timed to video/narration.json.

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
    chart_at = lambda deg, row: (ch["x"] + 52 + (ch["w"] - 58) * deg / 720, ch["y"] + 4 + (ch["h"] - 20) / 4 * (row + 0.5))
    st = r["stage"]
    s = Script(start=(st["w"] * 0.69, st["h"] * 0.78))
    starts = {}

    def seg(key, lead=0.0):
        s.wait(lead)
        starts[key] = s.t
        return s.t

    def end(key, t0):
        s.t = max(s.t, t0 + dur[key] + GAP)

    # intro: camera settles, then idle the engine and pick the slowest speed for the step-through
    t0 = seg("intro", 0.6)
    s.wait(3.6).move(thumb(15), 1.2).wait(0.2).drag(thumb(0), 0.9)
    s.wait(0.4).move(c(r["speeds"][0]), 1.0).wait(0.1).click()
    s.t = max(s.t + 0.4, t0 + dur["intro"] - 0.8)
    s.move(c(r["play"]), 0.8).wait(0.1).click()                      # pause for the step-through
    end("intro", t0)

    # the four strokes: click cylinder 1's row on the firing chart to jump there (it pauses),
    # talk, then let it run through the stroke at 1/200 (idle is 800 rpm -> 24 crank degrees a second)
    DEG_PER_S = 800 / 60 * 360 / 200
    strokes = [("suck", 4, 178), ("squeeze", 184, 328), ("bang", 336, 560), ("blow", 542, 716)]
    for key, a, b in strokes:
        t0 = seg(key)
        s.move(chart_at(a, 0), 0.9).wait(0.1).click()
        s.t = max(s.t + 0.8, t0 + dur[key] + GAP - (b - a) / DEG_PER_S)
        s.move(c(r["play"]), 0.8).wait(0.1).click()
        s.move((c(r["play"])[0] - 60, c(r["play"])[1] - 40), 0.6)
        s.t = max(s.t + 0.2, t0 + dur[key] + GAP - 0.9)
        s.move(c(r["play"]), 0.6).wait(0.1).click()                  # pause at the end of the stroke
        end(key, t0)

    # crankshaft: back to 1/60 so the whole engine runs
    t0 = seg("crank")
    s.move(c(r["speeds"][1]), 1.0).wait(0.1).click()
    s.wait(0.3).move(c(r["play"]), 0.8).wait(0.1).click()
    s.wait(0.6).move((st["x"] + st["w"] * 0.5, st["y"] + st["h"] * 0.72), 1.4)
    end("crank", t0)

    # firing order: scrub the chart across the cycle, then play again
    t0 = seg("order")
    s.move(chart_at(40, 0), 1.1).wait(0.15).drag(chart_at(700, 0), 4.5)   # it plays on after the scrub
    end("order", t0)

    # throttle: floor it and let the rpm climb
    t0 = seg("throttle")
    s.move(thumb(0), 1.1).wait(0.2).drag(thumb(85), 2.0)
    end("throttle", t0)

    # camshafts and belt: orbit out and back, casing off to see them clearly
    t0 = seg("cams")
    s.move(c(r["toggles"]["casing"]), 1.0).wait(0.1).click()
    s.wait(0.4).move((770, 650), 1.0).wait(0.15).drag((585, 625), 2.0)
    s.wait(1.0).drag((772, 651), 2.0)
    end("cams", t0)

    # outro: casing back on, ease the throttle, rest the cursor
    t0 = seg("outro")
    s.move(c(r["toggles"]["casing"]), 1.0).wait(0.1).click()
    s.wait(0.3).move((1180, 760), 1.2)
    end("outro", t0)
    s.wait(1.5)

    json.dump({"starts": starts, "end": s.t}, open(os.path.join(VIDEO, "timeline.json"), "w"), indent=1)
    return s
