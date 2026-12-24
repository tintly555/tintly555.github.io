// Suncourt. Two palm houses flank a sunken public garden. The two bridges
// are the fast upper route, with a shaded walk underneath both of them.
export function bright({ THREE, surfaces, mat, rngFor }) {
  const spawns = [];
  for (const i of [-1, 1]) for (const j of [-1, 1])
    spawns.push([36*i, 33*j, 0], [6*i, 35*j, 0], [31*i, 8*j, 0], [22*i, 14*j, 3.6]);
  return {
    id: "pvp_bright", name: "SUNCOURT", tag: "Botanical garden · palm houses, skywalks",
    half: 42, bounds: { x0: -42, x1: 42, z0: -42, z1: 42 }, spawns,
    preview: { eye: 1.7, path: [[0,33],[-16,31],[-15,8],[-6,0],[-8,-23],[0,-35],[14,-23],[14,22],[0,33]] },
    env: {
      air: 0.4,   // how strongly sunbeams show (clean air under glass); see LIGHTING in post-fx-shaders.js
      bg: 0xd9ebe9, fog: 0xc2dadd, fogNear: 54, fogFar: 240, camFar: 800, bright: true,
      hemi: [0xf3f8ff, 0x967a55, 1.25], ambient: [0xf1e5d5, .19],
      sun: [0xffedce, 5.8, [-60, 89, 40]], shadow: 64, shadowSize: 4096, envIntensity: .48,
      sky: { sun: [-60, 89, 40], zenith: 0x498ad7, horizon: 0xfff0d8, ground: 0x617a47, sunColor: 0xffefd8, cloud: .33 },
      look: { tint: 0xfff8ea, vignette: .24, bloom: .085, threshold: 1.65, saturation: 1.08, contrast: 1.06 },
    },
    build(kit) {
      const rng = rngFor(114), noise = kit.noise(57);
      const stone = mat("court-stone", surfaces.stone("court-stone", { base: [196,173,137], blocks: 5 }), { tile: 2.8 });
      const bridgeEdge = mat("court-bridge-edge", surfaces.stone("court-bridge-edge", { base: [124,114,97], blocks: 4 }), { tile: 2.8 });
      const cream = mat("court-trim", surfaces.concrete("court-trim", { base: [224,213,185], stain: .12 }), { tile: 3 });
      const iron = mat("court-iron", surfaces.steel("court-iron", { base: [38,91,83], rust: .05 }), { metal: .52, tile: 2 });
      const clay = mat("court-clay", surfaces.stone("court-clay", { base: [164,75,43], blocks: 8 }), { tile: 2 });
      const wood = mat("court-wood", surfaces.wood("court-wood", { base:[144,91,50], planks:5 }), { tile:2 });
      const bronze = mat("court-bronze", surfaces.steel("court-bronze", { base: [202,146,65], rust: .06 }), { metal: .62, rough: .36 });
      const glass = kit.nature().glass({ tint: 0xc6eee3, min: .09, max: .58 });
      const plants = [], sides = [-1,1], block = kit.solid;
      // The mounds stop before the masonry and the paths stay level.
      const lawn = (x,z) => Math.max(0, 1 - ((Math.abs(x)-10)/6)**2 - ((Math.abs(z)-21)/7)**2);
      kit.terrain({
        half: 42, margin: 10, cell: .5,
        height: (x,z) => lawn(x,z) * (1.75 + .35 * noise.fbm2(x/3,z/3,3)),
        splat(x,z) {
          const grass = Math.min(1, lawn(x,z)*4), grit = Math.min(1, Math.max(0, (Math.abs(x)-26)/2));
          return [grass, 0, grit, 1-grass-grit];
        },
        layers: [{kind:"meadow",tile:2.5},{kind:"forest",tile:3},{kind:"gravel",tile:2},
          {kind:"concrete",tile:3.3,opts:{palette:{c0:[132,124,106],c1:[180,169,147]}}}],
        surface: (x,z) => lawn(x,z) > .13 ? "grass" : Math.abs(x)>27 ? "gravel" : "concrete",
      });
      // Radial inlay set into the paving, with brass hour marks around the dial.
      const annulus = new THREE.RingGeometry(3.25, 7.4, 96, 1);
      const pos = annulus.attributes.position, uv = annulus.attributes.uv;
      for (let n=0;n<uv.count;n++) uv.setXY(n,pos.getX(n)/2.6,pos.getY(n)/2.6);
      annulus.rotateX(-Math.PI/2); annulus.translate(0,.018,0);
      kit.part(stone).parts.push(annulus);
      for (const r of [3.25,7.4]) {
        const edge = new THREE.RingGeometry(r-.085,r+.085,96);
        edge.rotateX(-Math.PI/2); edge.translate(0,.035,0);
        kit.part(bronze).parts.push(edge);
      }
      for (let k=0;k<48;k++) {
        const angle=k*Math.PI/24, d=k%4 ? .36 : 1.05;
        kit.part(iron).box(.105,.03,d,6.66*Math.sin(angle),.035,6.66*Math.cos(angle),angle);
      }
      function bench(x,z) {
        for (const dx of [-1.25,1.25]) block(.18,.4,.58,x+dx,0,z,iron);
        block(3.6,.14,.68,x,.4,z,wood);
        block(3.6,.46,.12,x,.54,z+Math.sign(z)*.28,wood);
      }
      function planter(x,z,w,d,h) {
        block(w,h-.15,d,x,0,z,clay);
        block(w+.18,.15,d+.18,x,h-.15,z,cream);
        for (let k=0;k<Math.ceil(w*d*.75);k++) plants.push({
          species: k%4 ? "fern" : "bush", x:x+(rng()-.5)*(w-.35), y:h-.04,
          z:z+(rng()-.5)*(d-.35), scale:.45+rng()*.35,
        });
      }
      for (const i of sides) {
        block(86,5,1,0,0,i*42.5,stone);
        block(86,.36,1,0,5,i*42.5,cream);
        block(1,9,84,i*42.5,0,0,stone);
        for (let x=-40; x<=40; x+=8) {
          block(1.3,5.7,.9,x,0,i*41.55,cream);
          // A pine's branches reach 9.3 m x scale: it stands that far behind the wall (outer face 43), or they come through it.
          const scale = .55+rng()*.3;
          plants.push({ species:"pine", x:x+rng()*4, z:i*(43.2+9.3*scale+rng()*.6), scale });
        }
        // Ground arcade, gallery and two flights. Stairs meet the deck edge exactly.
        block(6,.52,46,i*22,3.08,0,stone);
        for (const j of sides) {
          kit.stair({ x:i*22,z:j*27.32,dir:j<0?"+z":"-z",w:5,y0:0,y1:3.6,run:.36,m:stone });
          for (const x of [19.55,24.45]) for (const z of [5,14,22]) {
            block(.7,3.08,.7,i*x,0,j*z,cream);
            block(1,.38,1,i*x,2.7,j*z,clay);
          }
          block(.42,1,8,i*19.21,3.6,j*7,cream);
          block(.42,1,15,i*24.79,3.6,j*13,clay);
          planter(i*12,j*7,5,2,1.05);
          bench(i*12,j*5.45);
          // Shade and timber benches face the dial.
          for (const dx of [-2.8,2.8]) block(.17,3.15,.17,i*12+dx,0,j*6,iron);
          block(6.5,.17,.19,i*12,3.15,j*6,iron);
          for (let n=-7;n<=7;n++) block(.27,.11,3.6,i*12+n*.42,3.32,j*6,wood);
          plants.push({species:"palm",x:i*16,z:j*3,scale:.81});
          planter(i*13,j*33,2.4,7,1.65);
          planter(i*35,j*16,8,2,1.15);
          bench(i*30,j*31);
          for (let k=0;k<48;k++) plants.push({
            species: k%4?"fern":"jungleBush", x:i*(38.5+rng()*2.6),z:j*(1+rng()*39),scale:.55+rng()*.5,
          });
          plants.push({species:"broadleaf",x:i*10,z:j*21,scale:.82});
          for (let k=0;k<28;k++) plants.push({species:k%5 ? "fern":"bush",x:i*(6+rng()*8),z:j*(17+rng()*8),scale:.55+rng()*.4});
        }
        // Glazed, pitched palm houses. Sloped panes have matching stepped collision.
        for (let z=-40;z<=40;z+=8) {
          for (const x of [26,41.6]) {
            block(.42,9,.42,i*x,0,z,iron);
            block(.82,1.4,.82,i*x,0,z,stone);
          }
          for (const j of sides) {
            const a=[i*(34+8*j),9,z], b=[i*34,13,z];
            kit.part(iron).beam(a,b,.24);
            kit.beamCollider(a,b,.24,{surface:"metal"});
          }
          if (z<40) plants.push({species:"palm",x:i*(32+rng()*5),z:z+4,scale:.68});
        }
        for (const j of sides) {
          kit.part(glass).box(Math.sqrt(80),.075,80,i*(34+4*j),11,0,0,-i*j*Math.atan(.5));
          for (let k=0;k<16;k++) kit.hitbox(.5,.32,80,i*(34+j*(k+.5)*.5),12.84-(k+.5)*.25,0,"metal");
        }
        for (let k=-4;k<=4;k++) block(.13,.18,80,i*(34+2*k),12.92-Math.abs(k),0,iron);
        // A bridge and an open archway at each end of the sunken garden.
        block(38,.5,4,0,3.1,i*14,stone);
        // A darker lower fascia makes the raised deck edge read as a bridge, not a second floor clipping through the garden.
        for (const edge of sides) {
          kit.part(bridgeEdge).box(38,.22,.08,0,3.21,i*14+edge*2.02);
          kit.part(bridgeEdge).box(.08,.22,4.08,edge*19.02,3.21,i*14);
        }
        for (const j of sides) {
          block(.9,3.1,4,j*5,0,i*14,stone);
          block(1.45,.5,4,j*5,2.6,i*14,cream);
          for (const z of [12.2,15.8]) block(7,.93,.36,j*10,3.6,i*z,cream);
          block(1.1,6,1.1,j*4,0,i*30,stone);
          block(1.5,.52,1.5,j*4,5.48,i*30,cream);
        }
        block(11,.65,1.6,0,6,i*30,clay);
        for (let k=0;k<2;k++) {
          block(1.8,.38,1.8,i*4,5.1-.38*k,30,stone);
          block(1.8,.38,1.8,i*4,5.1-.38*k,-30,stone);
        }
        for (let x=-5;x<=5;x++) block(.17,.19,3,x,6.65,i*30,iron);
      }
      // Armillary sphere at the crossing. Keep the spaces between the bands open.
      block(5,.34,5,0,0,0,stone);
      block(3.5,1.35,3.5,0,.34,0,clay);
      block(4,.25,4,0,1.69,0,cream);
      for (let k=0;k<3;k++) {
        const ring = new THREE.TorusGeometry(3.6-k*.34,.13,8,80);
        ring.rotateX([0,.93,1.57][k]); ring.rotateY(.64+k); ring.translate(0,5.5,0);
        kit.autoCollide([ring],{cell:.25,surface:"metal",split:.5});
        kit.part(bronze).parts.push(ring);
      }
      kit.plants(plants, { variantsPer:3 });
    },
  };
}
