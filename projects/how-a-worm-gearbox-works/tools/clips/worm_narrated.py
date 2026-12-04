"""Narrated explainer: the worm gearbox on the sheet layout, timed to video/narration.json.

Each narration line gets its own stretch of the timeline (its spoken length from
video/durations.json plus a short gap). The start time of every line is written to
video/timeline.json so the voice-over can be laid on the exact frames.
The camera moves in to the mesh for the three steps and back out after, with page JavaScript.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.join(HERE, "..", "..", "video")
GAP = 0.7

# camera tween helper, installed in the page by the first js event
CAM = """(() => {
  const S = window.__sheet, c = S.kit.camera, ct = S.kit.controls, T = S.kit.THREE;
  if (!window.__cam0) window.__cam0 = { p: c.position.clone(), t: ct.target.clone() };
  window.__camTo = (pos, tgt, dur) => {
    const p0 = c.position.clone(), t0 = ct.target.clone(), p1 = new T.Vector3(...pos), t1 = new T.Vector3(...tgt);
    const start = performance.now();
    const tick = () => {
      const k = Math.min(1, (performance.now() - start) / (dur * 1000)), e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
      ct.target.lerpVectors(t0, t1, e); c.position.lerpVectors(p0, p1, e);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
})()"""
ZOOM_IN = """(() => { const T = window.__sheet.kit.THREE, c0 = window.__cam0, t1 = new T.Vector3(0, 1.35, 0.2);
  const p1 = t1.clone().addScaledVector(new T.Vector3(1.3, 1.1, 4.6).normalize(), c0.p.distanceTo(c0.t) * 0.42);
  window.__camTo(p1.toArray(), t1.toArray(), 2.2); })()"""
ZOOM_OUT = "window.__camTo(window.__cam0.p.toArray(), window.__cam0.t.toArray(), 2.2)"


def build(r, Script, c):
    dur = json.load(open(os.path.join(VIDEO, "durations.json")))
    d = r["drive"]
    thumb = lambda v: (d["x"] + 9 + (d["w"] - 18) * v / 100, d["y"] + d["h"] / 2)
    ch = r["chart"]
    chart_at = lambda deg: (ch["x"] + 52 + (ch["w"] - 58) * deg / 1080, ch["y"] + 4 + (ch["h"] - 20) / 6)
    st = r["stage"]
    sp = lambda fx, fy: (st["x"] + st["w"] * fx, st["y"] + st["h"] * fy)
    labels = c(r["toggles"]["callouts"])
    s = Script(start=sp(0.62, 0.88))
    starts = {}

    def seg(key, lead=0.0):
        s.wait(lead)
        starts[key] = s.t
        return s.t

    def end(key, t0):
        s.t = max(s.t, t0 + dur[key] + GAP)

    # intro: it runs at the default pace
    t0 = seg("intro", 0.6)
    s.wait(3.0).move(sp(0.55, 0.45), 1.6).wait(1.0).move(sp(0.6, 0.8), 1.4)
    end("intro", t0)

    # parts: motor, worm, wheel, drum and load; slow the motor right down for the close-up
    t0 = seg("parts")
    s.js(CAM)                                      # the opening camera move is over: remember the view
    s.move(sp(0.8, 0.66), 1.1).wait(0.8)            # motor
    s.move(sp(0.52, 0.63), 1.0).wait(1.0)           # worm
    s.move(sp(0.55, 0.3), 1.0).wait(1.2)            # wheel
    s.move(sp(0.3, 0.4), 1.0).wait(0.6)             # drum
    s.move(sp(0.27, 0.68), 0.8).wait(0.4)           # load
    s.move(thumb(50), 1.2).wait(0.15).drag(thumb(0), 1.0)
    end("parts", t0)

    # the three steps: labels off, zoom to the mesh, click the mesh chart to start each step
    t0 = seg("enter")
    s.move(labels, 0.9).wait(0.1).click()
    s.js(ZOOM_IN)
    s.move(chart_at(3), 1.1).wait(0.1).click()
    s.move(sp(0.6, 0.86), 1.0)
    end("enter", t0)
    for key, a in [("drive", 362), ("leave", 722)]:
        t0 = seg(key)
        s.move(chart_at(a), 0.9).wait(0.1).click()
        s.move(sp(0.6, 0.86), 1.0)
        end(key, t0)

    # ratio: zoom back out, labels on, motor fast, watch the wheel and the load
    t0 = seg("ratio")
    s.js(ZOOM_OUT)
    s.move(labels, 1.0).wait(0.1).click()
    s.move(thumb(0), 1.1).wait(0.2).drag(thumb(40), 1.3)
    s.wait(0.3).move(c(r["gauge"]), 1.0).wait(1.2)
    s.move(sp(0.45, 0.3), 1.2)
    end("ratio", t0)

    # torque: point at the readouts, then add weight (250 -> 500 kg)
    t0 = seg("torque")
    s.move(c(r["readouts"]), 1.2).wait(2.2)
    s.move(c(r["actions"][0]), 1.2).wait(0.15).click()
    s.wait(0.4).move(sp(0.27, 0.62), 1.2)
    end("torque", t0)

    # self-locking: pause; the load hangs where it is
    t0 = seg("lock")
    s.move(c(r["play"]), 1.1).wait(0.1).click()
    s.wait(0.4).move(sp(0.28, 0.6), 1.3)
    end("lock", t0)

    # lower: run the motor in reverse until the load is down (the page resumes by itself)
    t0 = seg("lower")
    s.move(c(r["actions"][1]), 1.0).wait(0.1).click()
    s.wait(0.5).move(sp(0.3, 0.7), 1.2)
    s.t = max(s.t, t0 + 6.0)
    end("lower", t0)

    # outro
    t0 = seg("outro")
    s.move(sp(0.62, 0.9), 1.4)
    end("outro", t0)
    s.wait(1.5)

    json.dump({"starts": starts, "end": s.t}, open(os.path.join(VIDEO, "timeline.json"), "w"), indent=1)
    return s
