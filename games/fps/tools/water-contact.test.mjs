import { test } from "node:test";
import assert from "node:assert/strict";
import { waterAt, waterJumpSpeed, waterShot, wakeAt, wetObject } from "../js/water-contact.js";

function pool() {
  const events = [];
  return {
    events,
    level: () => 0,
    exitRise: 1.45,
    depth: () => 2,
    wading: (x, z, y) => Math.abs(x) < 4 && Math.abs(z) < 4 && y < .05,
    crossing(o, d, limit) {
      const t = -o.y / d.y;
      return t >= 0 && t <= limit && this.wading(o.x + t*d.x, o.z + t*d.z, 0) ? t : Infinity;
    },
    splash(...args) { events.push(args); },
  };
}

test("a bridge, dry bank and person in the same stream", () => {
  const water = pool();
  assert.equal(waterAt([water], 0, 1, 0), null);
  assert.equal(waterAt([water], 5, -1, 0), null);
  assert.equal(waterAt([water], 1, -1, 0), water);
});

test("jumps clear the rim from the bed and while floating at 30 and 120 Hz", () => {
  for (const dt of [1/30, 1/120]) for (const feet of [-.2,-1,-3.6]) {
    const water = pool();
    water.exitRise = x => 3.85 + x;
    let y = feet, peak = y, v = waterJumpSpeed(water, 2, feet, 0);
    while (v > 0) { v -= 14*dt; y += v*dt; peak = Math.max(peak, y); }
    assert.ok(peak >= 5.85);
  }
});

test("one entry and exit, spaced footsteps and no splashes when still", () => {
  const water = pool(), actor = {};
  for (let t=0;t<100;t++) wakeAt(actor, water, 0, 0, -8, t);
  assert.equal(water.events.length, 1);
  for (let k=1;k<=10;k++) wakeAt(actor, water, k*.1, 0, 0, 100+k);
  assert.equal(water.events.length, 3);
  assert.ok(water.events[1][1]*water.events[2][1] < 0);
  wakeAt(actor, null, 6, 0, 6, 111);
  wakeAt(actor, null, 7, 0, 6, 112);
  assert.equal(water.events.length, 4);
  assert.equal(water.events[3][0], 1);
});

test("a hit before the surface is dry and deeper hits lose energy", () => {
  const water = pool(), origin = {x:0,y:1,z:0}, dir = {x:0,y:-1,z:0};
  const shot = limit => waterShot([water], origin, dir, limit, 1, 1);
  assert.equal(shot(.7), null);
  assert.equal(water.events.length, 0);
  const shallow = shot(1.2), deep = shot(2.5);
  assert.ok(shallow.factor < 1 && deep.factor < shallow.factor);
  assert.equal(shot(10).stop, 3);
  assert.equal(water.events.length, 3);
});

test("shots fired underwater only disturb a surface they reach", () => {
  const water = pool(), dir = {x:0,y:1,z:0};
  const shot = y => waterShot([water], {x:0,y,z:0}, dir, 10, 1, 1);
  assert.equal(shot(-3).stop, 2);
  assert.equal(shot(0), null);
  assert.equal(water.events.length, 0);
  assert.equal(shot(-1).stop, Infinity);
  assert.equal(water.events.length, 1);
});

test("brass sinks to the bed, lighter fragments return to the surface", () => {
  for (const floats of [true,false]) {
    const water = pool(), p = {x:0,y:.03,z:0}, v = {x:1,y:-5,z:1};
    const item = {mesh:{position:p}, vel:v, spin:3};
    const dt = 1/60;
    for (let n=0;n<240;n++) {
      const y = p.y;
      p.y += v.y*dt;
      v.y -= dt*(floats ? 5.5 : 9.5);
      wetObject([water],item,y,dt,floats);
    }
    assert.equal(water.events.length, 1);
    assert.ok(Math.abs(p.y - (floats ? 0 : -1.98)) < .05);
    assert.ok(v.x < .01 && v.z < .01);
  }
});
