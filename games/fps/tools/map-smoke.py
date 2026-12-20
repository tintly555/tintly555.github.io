"""Local GPU smoke test. Requires Python Playwright and a running static server at the repo root."""
import argparse
import sys

from playwright.sync_api import sync_playwright


# Start in the water, face the exit, press jump once and walk forward.
EXITS = {
    "crossfire_grid": [(32, 9.5, 0), (-43, 2.5, 0)],
    "crossfire": [(5, 63.7, 0)],
    "pvp_ruins": [(23, -84, 1.571), (-71, -4, 1.57)],
    "pvp_town": [(-50, 53, 0), (2, -.5, 0)],
    "pvp_bright": [],
}
JUMP = """([x,z,yaw,floating])=>{
  const a=__zn, g=a.ground(x,z), w=a.water.find(b=>b.wading(x,z,g));
  if (!w) throw Error('Dry starting point');
  a.tp(x,floating ? Math.max(g+.04,w.level()-.6) : g,z,yaw);
  a.player.onGround=!floating;
  a.state.jumpedSinceGround=floating;
  a.player.fallApexY=null;
  a.state.velX=a.state.velZ=0;
  a.state.spaceWasDown=false;
  a.keys.w=a.keys.space=true;
  const wall=a.state.lastWallJumpMs;
  let peak=-Infinity;
  for(let i=0;i<125;i++){
    a.stepPlayer();
    a.keys.space=false;
    peak=Math.max(peak,a.player.position.y-1.65-w.level());
  }
  a.keys.w=false;
  const p=a.player.position;
  return {peak, dry:!w.wading(p.x,p.z,p.y-1.65), kick:wall!==a.state.lastWallJumpMs};
}"""
POSE = """crouch=>{
  const a=__zn;
  a.keys.crouch=crouch;
  for(let i=0;i<36;i++) a.stepPlayer();
  const op=a.avatar;
  return ['Head','LeftFoot','RightFoot'].map(k=>{
    const p=op.importedOperator.bones[k].getWorldPosition(new a.THREE.Vector3());
    return op.group.worldToLocal(p).y;
  });
}"""


def run(page, url):
    errors = []
    page.on("pageerror", lambda error: errors.append(error.stack))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.goto(url.rstrip("/") + "/games/fps/?debug=1", wait_until="networkidle", timeout=90000)
    page.wait_for_function("!!window.__zn")
    ev = page.evaluate

    def start(name, tier=1, level=1):
        ev("args=>__zn.start(...args)", [name, tier, level])
        page.wait_for_function("id=>__zn.ready && __zn.map===id", arg=name, timeout=90000)
        ev("__zn.unpause()")
        page.wait_for_timeout(600)
        assert ev("!__zn.renderer.getContext().isContextLost() && __zn.player.health>0"), name
        assert ev("__zn.capture(320,190).length>2000"), name
        assert not errors, errors

    ev("document.querySelector('#btnCrossfire').click()")
    page.wait_for_function("""[...document.querySelectorAll('.pvp-map-cover')]
        .every(img=>img.naturalWidth===3520 && img.naturalHeight===2080)""")
    for width, height in [(390, 840), (1440, 900), (1000, 620)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(350)
        cards = ev("""[...document.querySelectorAll('.pvp-map-card')].map(e=>
            [e.clientWidth,e.scrollWidth,e.getBoundingClientRect().bottom])""")
        assert len(cards) == 5 and all(w and w >= sw and bottom <= height for w, sw, bottom in cards), cards
    print("PASS 5 covers, 3 viewport sizes")
    spawns = exits = 0
    for name, locations in EXITS.items():
        start(name, 2)
        code = ev("id=>__zn.makePvpShareCode('ABC9',id)", name)
        assert ev("v=>__zn.parsePvpShareCode(v)", code.lower()) == {"code": "ABC9", "variant": name}
        count, bad = ev("""()=>{const a=__zn;return [a.spawns.length,
            a.spawns.filter(([x,z,y])=>a.collidesAt(x,Math.max(y??-Infinity,a.ground(x,z)),z))]}""")
        assert count == 16 and not bad, (name, count, bad)
        spawns += count
        if name == "crossfire_grid":
            ev("__zn.tp(42,0,2,0,-.45); __zn.setViewMode(1)")
            standing, crouched = ev(POSE, False), ev(POSE, True)
            assert standing[0] - crouched[0] > .4, (standing, crouched)
            assert all(abs(standing[k]-crouched[k]) < .08 for k in (1,2)), (standing, crouched)
            ev(POSE, False)
            ev("__zn.setViewMode(0)")
            cached = ev("""async()=>{const s=__zn.sunShadow, map=s.map;
                for(let n=0;n<15;n++)await new Promise(requestAnimationFrame);
                return [map?.width,!s.needsUpdate && !s.autoUpdate && map===s.map]}""")
            # The sun is baked at 8192 (4096 on small GPUs, see bakedShadowSize in shadows.js).
            assert cached[0] in (4096, 8192) and cached[1], cached
            print("PASS planted feet, head %.2f to %.2f m, cached sun %s" % (standing[0], crouched[0], cached))
        for point in locations:
            for floating in [False, True]:
                result = ev(JUMP, [*point, floating])
                assert result["dry"] and not result["kick"] and result["peak"] > 1, (name, point, floating, result)
            exits += 1
        print("PASS", name, code, count, "spawns,", len(locations), "water exits")
    for level in [1, 21, 41, 61, 81, 101, 121, 141, 161, 181, 200]:
        if level in (1, 21):
            start("training", 2)
            assert not ev("Array.from({length:10},(_,i)=>__zn.collidesAt(-27.5,(i+1)*.29,14-.42*i)).some(Boolean)")
        start("gauntlet", 1, level)
        assert ev("__zn.course.path.length > 1 && __zn.course.checkpoints.length > 0"), level
        ev("__zn.goto(__zn.course.length*.45,1)")
        assert ev("__zn.capture(320,190).length>2000"), level
        print("PASS Gauntlet", level, ev("__zn.course.checkpoints.length"), "checkpoints")
    for name in ["arena", "boss_arena"]:
        start(name)
        print("PASS", name)
    assert not errors, errors
    print(f"PASS {spawns} spawns, {exits} exits from bed and floating, Training, 10 chapters, both arenas, 0 browser errors")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default="http://127.0.0.1:8001")
    parser.add_argument("--channel", default="chrome")
    args = parser.parse_args()
    flags = ["--enable-webgl", "--enable-gpu"]
    if sys.platform == "darwin":
        flags.append("--use-angle=metal")
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel, headless=True, args=flags)
        try:
            run(browser.new_page(), args.url)
        finally:
            browser.close()
