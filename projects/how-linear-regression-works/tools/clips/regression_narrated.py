"""Narrated explainer: linear regression on the sheet layout, timed to video/narration.json.

Each narration line gets its own stretch of the timeline (its spoken length from
video/durations.json plus a short gap). The start time of every line is written to
video/timeline.json so the voice-over can be laid on the exact frames.
Pauses are clicked at the frame the fit reaches the end of a phase (1/4 speed = 7.5 degrees a second).
The camera moves in to the error bowl and back out with page JavaScript.
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.join(HERE, "..", "..", "video")
GAP = 0.6
Q = 7.5          # degrees per second at 1/4 speed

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
ZOOM_IN = """(() => { const T = window.__sheet.kit.THREE, c0 = window.__cam0, t1 = new T.Vector3(2.3, 1.05, 0.4);
  const p1 = t1.clone().addScaledVector(new T.Vector3(0.9, 1.25, 4.6).normalize(), c0.p.distanceTo(c0.t) * 0.5);
  window.__camTo(p1.toArray(), t1.toArray(), 2.2); })()"""
ZOOM_OUT = "window.__camTo(window.__cam0.p.toArray(), window.__cam0.t.toArray(), 2.2)"
# the graph board would slide over the left-hand panel in the close-up, so it steps out while zoomed
BOARD = "window.__sheet.model.root.children[0].visible = %s"


def build(r, Script, c):
    dur = json.load(open(os.path.join(VIDEO, "durations.json")))
    d = r["drive"]
    thumb = lambda v: (d["x"] + 9 + (d["w"] - 18) * v / 100, d["y"] + d["h"] / 2)
    ch = r["chart"]
    chart_at = lambda deg: (ch["x"] + 52 + (ch["w"] - 58) * deg / 360, ch["y"] + 4 + (ch["h"] - 20) / 2)
    st = r["stage"]
    sp = lambda fx, fy: (st["x"] + st["w"] * fx, st["y"] + st["h"] * fy)
    play = c(r["play"])
    labels = c(r["toggles"]["callouts"])
    sp_quarter, sp_full = c(r["speeds"][0]), c(r["speeds"][2])
    s = Script(start=sp(0.55, 0.85))
    starts = {}

    def seg(key, lead=0.0):
        s.wait(lead)
        starts[key] = s.t
        return s.t

    def end(key, t0):
        s.t = max(s.t, t0 + dur[key] + GAP)

    def at_time(t):
        s.t = max(s.t, t)

    # intro: one whole fit at full speed as a teaser
    t0 = seg("intro", 0.5)
    s.move(sp_full, 1.0).wait(0.1).click()
    s.wait(0.6)
    s.js(CAM)                                       # the opening camera move is over: remember the view
    s.move(sp(0.44, 0.45), 1.6).wait(1.4).move(sp(0.62, 0.55), 1.6)
    end("intro", t0)

    # data: slow to 1/4, jump to the start of a fit, watch the houses appear, pause on the flat guess
    t0 = seg("data")
    s.move(sp_quarter, 1.0).wait(0.1).click()
    s.move(chart_at(1), 1.0).wait(0.1).click(0.1)
    t_go = s.t - 0.1                                # theta = 1 from the pointer-down
    s.move(sp(0.43, 0.47), 1.2).wait(0.6).move(play, 1.4)
    at_time(t_go + (44 - 1) / Q)
    s.click()                                       # pause at theta ~44: all houses, the flat line
    s.move(sp(0.42, 0.58), 1.0)
    end("data", t0)

    # measure: resume; residuals and squares one house at a time; pause just before Descend
    t0 = seg("measure")
    s.move(play, 0.8).wait(0.1).click()
    t_go = s.t - 0.12
    s.move(sp(0.40, 0.55), 1.4).wait(1.0).move(sp(0.47, 0.5), 2.0).move(play, 1.6)
    at_time(t_go + (118 - 44) / Q)
    s.click()
    s.move(c(r["gauge"]), 1.2).wait(1.0).move(c(r["readouts"]), 1.2)
    end("measure", t0)

    # bowl: zoom in on the error bowl
    t0 = seg("bowl")
    s.move(labels, 0.8).wait(0.1).click()
    s.js(ZOOM_IN).wait(0.5).js(BOARD % "false")
    s.move(sp(0.62, 0.42), 1.4).wait(1.2).move(sp(0.6, 0.52), 1.4)
    end("bowl", t0)

    # descend: zoom back out so the line and the bowl both show; play the 20 steps at 1/4 speed
    t0 = seg("descend")
    s.js(ZOOM_OUT)
    s.events.append((s.t + 1.5, "js", BOARD % "true"))   # back once the camera has pulled out
    s.move(labels, 1.0).wait(0.1).click()
    s.move(play, 1.0).wait(0.1).click()
    t_go = s.t - 0.12
    s.move(sp(0.64, 0.56), 1.6).wait(1.6).move(sp(0.45, 0.45), 1.6).wait(1.5).move(sp(0.64, 0.6), 1.6)
    end("descend", t0)

    t0 = seg("bottom")
    s.move(sp(0.66, 0.62), 1.2).wait(1.0).move(c(r["plot"]), 1.4)
    end("bottom", t0)

    # predict: starts when the fit reaches 300 degrees; pause just before it wraps round
    at_time(t_go + (300 - 118) / Q)
    t0 = seg("predict")
    s.move(sp(0.48, 0.42), 1.4).wait(1.4).move(c(r["readouts"]), 1.4).move(play, 1.4)
    at_time(t_go + (356 - 118) / Q)
    s.click()
    end("predict", t0)

    # learning rate: zoom to the bowl and drag the slider; the whole descent redraws for each step size
    t0 = seg("rate")
    s.move(labels, 1.0).wait(0.1).click()
    s.js(ZOOM_IN).wait(0.5).js(BOARD % "false")
    s.move(thumb(42), 1.0).wait(1.2).drag(thumb(4), 1.4)
    at_time(t0 + 6.2)
    s.drag(thumb(97), 1.6).wait(2.4).drag(thumb(42), 1.0)
    end("rate", t0)

    # outlier: zoom out, add the cheap big house; the line is pulled down towards it
    t0 = seg("outlier")
    s.js(ZOOM_OUT)
    s.events.append((s.t + 1.5, "js", BOARD % "true"))   # back once the camera has pulled out
    s.move(labels, 0.9).wait(0.1).click()
    s.move(c(r["actions"][1]), 1.1).wait(0.1).click()
    s.move(sp(0.49, 0.53), 1.4).wait(0.8).move(sp(0.45, 0.45), 1.2)
    end("outlier", t0)

    # outro: run the fit again at full speed, with the outlier in
    t0 = seg("outro")
    s.move(sp_full, 1.0).wait(0.1).click()
    s.move(play, 0.8).wait(0.1).click()
    s.move(sp(0.55, 0.88), 1.2)
    end("outro", t0)
    s.wait(1.6)

    json.dump({"starts": starts, "end": s.t}, open(os.path.join(VIDEO, "timeline.json"), "w"), indent=1)
    return s
