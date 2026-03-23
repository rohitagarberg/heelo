// ═══════════════════════════════════════
// world.js — Builds the 3D world from scene JSON
// Contains all prefab builders and scene setup
// ═══════════════════════════════════════

import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';
import { buildMaterial, randomBetween, hexToThreeColor } from './utils.js';

// ── PREFAB BUILDERS ──
// Each function returns a THREE.Group you can add to the scene

// Tree: brown trunk + 3-4 green sphere puffs
function buildTree(scale = 1) {
  const group = new THREE.Group();

  // Trunk
  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.3, 2, 8);
  const trunkMat = buildMaterial('#8d6e63');
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1;
  trunk.castShadow = true;
  group.add(trunk);

  // Leaf puffs — multiple green spheres
  const greens = ['#66bb6a', '#43a047', '#81c784', '#a5d6a7'];
  const puffPositions = [
    [0, 2.5, 0, 1.0],
    [-0.6, 2.2, 0.3, 0.75],
    [0.5, 2.3, -0.3, 0.7],
    [0, 2.9, 0.2, 0.6]   // top shine puff (lighter)
  ];

  puffPositions.forEach((p, i) => {
    const puffGeo = new THREE.SphereGeometry(0.7 * p[3], 12, 12);
    const puffMat = buildMaterial(greens[i % greens.length]);
    const puff = new THREE.Mesh(puffGeo, puffMat);
    puff.position.set(p[0], p[1], p[2]);
    puff.castShadow = true;
    group.add(puff);
  });

  group.scale.setScalar(scale);
  return group;
}

// Cloud: 7 white overlapping spheres
function buildCloud(scale = 1) {
  const group = new THREE.Group();
  const cloudMat = buildMaterial('#ffffff');
  cloudMat.transparent = true;
  cloudMat.opacity = 0.9;

  const positions = [
    [0, 0, 0, 1.0],
    [0.8, 0.1, 0, 0.85],
    [-0.7, 0.05, 0.1, 0.8],
    [1.3, -0.1, -0.1, 0.65],
    [-1.2, -0.1, 0.1, 0.7],
    [0.3, 0.3, -0.1, 0.6],
    [-0.3, 0.25, 0.15, 0.55]
  ];

  positions.forEach((p) => {
    const geo = new THREE.SphereGeometry(0.6 * p[3], 10, 10);
    const puff = new THREE.Mesh(geo, cloudMat.clone());
    puff.material.transparent = true;
    puff.material.opacity = 0.9;
    puff.position.set(p[0], p[1], p[2]);
    group.add(puff);
  });

  group.scale.setScalar(scale);
  return group;
}

// Flower: green stem + colored bloom + yellow center
function buildFlower(color = '#ff4081') {
  const group = new THREE.Group();

  // Stem
  const stemGeo = new THREE.CylinderGeometry(0.03, 0.04, 0.6, 6);
  const stemMat = buildMaterial('#4caf50');
  const stem = new THREE.Mesh(stemGeo, stemMat);
  stem.position.y = 0.3;
  group.add(stem);

  // Bloom petals (sphere)
  const bloomGeo = new THREE.SphereGeometry(0.15, 8, 8);
  const bloomMat = buildMaterial(color);
  const bloom = new THREE.Mesh(bloomGeo, bloomMat);
  bloom.position.y = 0.65;
  group.add(bloom);

  // Yellow center
  const centerGeo = new THREE.SphereGeometry(0.06, 8, 8);
  const centerMat = buildMaterial('#ffeb3b');
  const center = new THREE.Mesh(centerGeo, centerMat);
  center.position.set(0, 0.65, 0.12);
  group.add(center);

  return group;
}

// House: box body + cone roof + windows + door
function buildHouse(wallColor = '#ffccbc', roofColor = '#ef5350', scale = 1) {
  const group = new THREE.Group();

  // Walls
  const wallGeo = new THREE.BoxGeometry(3, 2.5, 3);
  const wallMat = buildMaterial(wallColor);
  const walls = new THREE.Mesh(wallGeo, wallMat);
  walls.position.y = 1.25;
  walls.castShadow = true;
  walls.receiveShadow = true;
  group.add(walls);

  // Roof (cone)
  const roofGeo = new THREE.ConeGeometry(2.5, 1.5, 4);
  const roofMat = buildMaterial(roofColor);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 3.25;
  roof.rotation.y = Math.PI / 4; // align with walls
  roof.castShadow = true;
  group.add(roof);

  // Door
  const doorGeo = new THREE.BoxGeometry(0.7, 1.2, 0.1);
  const doorMat = buildMaterial('#8d6e63');
  const door = new THREE.Mesh(doorGeo, doorMat);
  door.position.set(0, 0.6, 1.51);
  group.add(door);

  // Windows (two squares on front)
  const winGeo = new THREE.BoxGeometry(0.6, 0.6, 0.1);
  const winMat = buildMaterial('#bbdefb');
  const win1 = new THREE.Mesh(winGeo, winMat);
  win1.position.set(-0.8, 1.6, 1.51);
  group.add(win1);

  const win2 = new THREE.Mesh(winGeo.clone(), winMat.clone());
  win2.position.set(0.8, 1.6, 1.51);
  group.add(win2);

  group.scale.setScalar(scale);
  return group;
}

// Market stall: counter + awning + goods (colored spheres)
function buildStall(awningColor = '#ff7043', goods = []) {
  const group = new THREE.Group();

  // Counter
  const counterGeo = new THREE.BoxGeometry(3, 1, 1.2);
  const counterMat = buildMaterial('#8d6e63');
  const counter = new THREE.Mesh(counterGeo, counterMat);
  counter.position.y = 0.5;
  counter.castShadow = true;
  group.add(counter);

  // Awning (flat box angled slightly)
  const awningGeo = new THREE.BoxGeometry(3.5, 0.1, 1.8);
  const awningMat = buildMaterial(awningColor);
  const awning = new THREE.Mesh(awningGeo, awningMat);
  awning.position.set(0, 2.2, -0.2);
  awning.rotation.x = 0.15;
  awning.castShadow = true;
  group.add(awning);

  // Support poles
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6);
  const poleMat = buildMaterial('#a1887f');
  [-1.4, 1.4].forEach(x => {
    const pole = new THREE.Mesh(poleGeo, poleMat.clone());
    pole.position.set(x, 1.1, 0.5);
    group.add(pole);
  });

  // Goods on the counter (colored spheres)
  const goodColors = {
    apple: '#f44336', orange: '#ff9800', pear: '#cddc39',
    melon: '#66bb6a', grape: '#9c27b0', banana: '#ffeb3b'
  };

  goods.forEach((item, i) => {
    const goodGeo = new THREE.SphereGeometry(0.18, 8, 8);
    const color = goodColors[item] || '#ff9800';
    const goodMat = buildMaterial(color);
    const good = new THREE.Mesh(goodGeo, goodMat);
    good.position.set(-0.8 + i * 0.6, 1.2, 0.1);
    group.add(good);
  });

  return group;
}

// Boat: hull + cabin + mast + sail + flag
function buildBoat() {
  const group = new THREE.Group();

  // Hull (stretched cylinder on its side)
  const hullGeo = new THREE.CylinderGeometry(0.6, 0.8, 3.5, 8);
  const hullMat = buildMaterial('#8d6e63');
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.rotation.z = Math.PI / 2;
  hull.position.y = 0.3;
  hull.scale.set(1, 0.5, 1);
  hull.castShadow = true;
  group.add(hull);

  // Deck (flat box)
  const deckGeo = new THREE.BoxGeometry(3, 0.1, 1.4);
  const deckMat = buildMaterial('#a1887f');
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 0.55;
  group.add(deck);

  // Cabin
  const cabinGeo = new THREE.BoxGeometry(1, 0.7, 0.8);
  const cabinMat = buildMaterial('#ffccbc');
  const cabin = new THREE.Mesh(cabinGeo, cabinMat);
  cabin.position.set(-0.5, 0.95, 0);
  cabin.castShadow = true;
  group.add(cabin);

  // Mast
  const mastGeo = new THREE.CylinderGeometry(0.05, 0.05, 2, 6);
  const mastMat = buildMaterial('#6d4c41');
  const mast = new THREE.Mesh(mastGeo, mastMat);
  mast.position.set(0.4, 1.5, 0);
  group.add(mast);

  // Sail (triangle using ConeGeometry with 3 sides)
  const sailGeo = new THREE.ConeGeometry(0.8, 1.5, 3);
  const sailMat = buildMaterial('#ffffff');
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0.4, 1.9, 0);
  sail.rotation.z = Math.PI;
  sail.rotation.y = Math.PI / 6;
  group.add(sail);

  // Flag on top
  const flagGeo = new THREE.BoxGeometry(0.3, 0.2, 0.02);
  const flagMat = buildMaterial('#f44336');
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(0.55, 2.55, 0);
  group.add(flag);

  return group;
}

// Bridge plank: warm wooden box
function buildBridgePlank() {
  const geo = new THREE.BoxGeometry(2.2, 0.08, 0.28);
  const mat = buildMaterial('#c8915a');
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Bridge pillar: stone-colored cylinder
function buildBridgePillar() {
  const geo = new THREE.CylinderGeometry(0.15, 0.18, 1.5, 8);
  const mat = buildMaterial('#a0714a');
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

// Bridge rail: dark wood box
function buildBridgeRail() {
  const geo = new THREE.BoxGeometry(0.06, 0.5, 0.06);
  const mat = buildMaterial('#6d4c41');
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  return mesh;
}

// Ladder pole: wood cylinder
function buildLadderPole() {
  const geo = new THREE.CylinderGeometry(0.06, 0.06, 2, 6);
  const mat = buildMaterial('#a1887f');
  return new THREE.Mesh(geo, mat);
}

// Ladder rung: wood box
function buildLadderRung() {
  const geo = new THREE.BoxGeometry(0.5, 0.06, 0.06);
  const mat = buildMaterial('#bcaaa4');
  return new THREE.Mesh(geo, mat);
}

// Sun: glowing sphere + rotating rays
function buildSun(position = [15, 18, -30]) {
  const group = new THREE.Group();

  const sunGeo = new THREE.SphereGeometry(2, 16, 16);
  const sunMat = new THREE.MeshBasicMaterial({ color: 0xfff176 });
  const sun = new THREE.Mesh(sunGeo, sunMat);
  group.add(sun);

  // 12 rays around the sun
  for (let i = 0; i < 12; i++) {
    const rayGeo = new THREE.BoxGeometry(0.3, 1.5, 0.15);
    const rayMat = new THREE.MeshBasicMaterial({ color: 0xffee58, transparent: true, opacity: 0.7 });
    const ray = new THREE.Mesh(rayGeo, rayMat);
    const angle = (i / 12) * Math.PI * 2;
    ray.position.set(Math.cos(angle) * 3, Math.sin(angle) * 3, 0);
    ray.rotation.z = angle;
    group.add(ray);
  }

  group.position.set(position[0], position[1], position[2]);
  group.userData.isAnimated = true;
  group.userData.animationType = 'sun';
  return group;
}

// Playground slide: ramp + platform + ladder
function buildPlaygroundSlide() {
  const group = new THREE.Group();

  // Platform
  const platGeo = new THREE.BoxGeometry(1.2, 0.1, 1.2);
  const platMat = buildMaterial('#7e57c2');
  const platform = new THREE.Mesh(platGeo, platMat);
  platform.position.set(0, 1.5, 0);
  platform.castShadow = true;
  group.add(platform);

  // Slide ramp
  const rampGeo = new THREE.BoxGeometry(0.8, 0.08, 2.5);
  const rampMat = buildMaterial('#ffca28');
  const ramp = new THREE.Mesh(rampGeo, rampMat);
  ramp.position.set(0, 0.75, 1.3);
  ramp.rotation.x = 0.55;
  ramp.castShadow = true;
  group.add(ramp);

  // Ladder rungs (3 rungs)
  for (let i = 0; i < 3; i++) {
    const rung = buildLadderRung();
    rung.position.set(0, 0.4 + i * 0.45, -0.5);
    group.add(rung);
  }

  // Ladder poles
  [-0.25, 0.25].forEach(x => {
    const pole = buildLadderPole();
    pole.position.set(x, 0.75, -0.5);
    pole.scale.y = 0.8;
    group.add(pole);
  });

  return group;
}

// Playground swing: 2 chains + seat, with pendulum animation data
function buildPlaygroundSwing() {
  const group = new THREE.Group();

  // Top bar
  const barGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6);
  const barMat = buildMaterial('#78909c');
  const bar = new THREE.Mesh(barGeo, barMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 2.5;
  group.add(bar);

  // Support legs (A-frame)
  [-1.1, 1.1].forEach(x => {
    const legGeo = new THREE.CylinderGeometry(0.06, 0.08, 2.6, 6);
    const legMat = buildMaterial('#78909c');
    const leg = new THREE.Mesh(legGeo, legMat.clone());
    leg.position.set(x, 1.25, 0);
    group.add(leg);
  });

  // Swing seat assembly (animated as a group)
  const seatGroup = new THREE.Group();
  seatGroup.position.set(0, 2.5, 0); // pivot point at top bar

  // Chains (thin cylinders)
  [-0.2, 0.2].forEach(x => {
    const chainGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.8, 4);
    const chainMat = buildMaterial('#b0bec5');
    const chain = new THREE.Mesh(chainGeo, chainMat);
    chain.position.set(x, -0.9, 0);
    seatGroup.add(chain);
  });

  // Seat
  const seatGeo = new THREE.BoxGeometry(0.6, 0.06, 0.3);
  const seatMat = buildMaterial('#f44336');
  const seat = new THREE.Mesh(seatGeo, seatMat);
  seat.position.set(0, -1.85, 0);
  seatGroup.add(seat);

  group.add(seatGroup);
  group.userData.isAnimated = true;
  group.userData.animationType = 'swing';
  group.userData.swingPart = seatGroup;

  return group;
}

// Playground seesaw: triangle fulcrum + plank that tilts
function buildPlaygroundSeesaw() {
  const group = new THREE.Group();

  // Fulcrum (triangle prism approximated with cone 3 sides)
  const fulcrumGeo = new THREE.ConeGeometry(0.4, 0.6, 3);
  const fulcrumMat = buildMaterial('#78909c');
  const fulcrum = new THREE.Mesh(fulcrumGeo, fulcrumMat);
  fulcrum.position.y = 0.3;
  group.add(fulcrum);

  // Plank
  const plankGeo = new THREE.BoxGeometry(3, 0.1, 0.5);
  const plankMat = buildMaterial('#ffb74d');
  const plank = new THREE.Mesh(plankGeo, plankMat);
  plank.position.y = 0.6;
  plank.castShadow = true;
  group.add(plank);

  group.userData.isAnimated = true;
  group.userData.animationType = 'seesaw';
  group.userData.seesawPlank = plank;

  return group;
}

// Playground roundabout: flat spinning cylinder
function buildPlaygroundRoundabout() {
  const group = new THREE.Group();

  // Base pole
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.15, 0.4, 8);
  const poleMat = buildMaterial('#78909c');
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.y = 0.2;
  group.add(pole);

  // Spinning platform
  const platGeo = new THREE.CylinderGeometry(1.2, 1.2, 0.12, 16);
  const platMat = buildMaterial('#42a5f5');
  const platform = new THREE.Mesh(platGeo, platMat);
  platform.position.y = 0.45;
  platform.castShadow = true;
  group.add(platform);

  // Colored segments on top
  for (let i = 0; i < 4; i++) {
    const segGeo = new THREE.BoxGeometry(0.15, 0.04, 1);
    const colors = ['#f44336', '#ffeb3b', '#66bb6a', '#ce93d8'];
    const segMat = buildMaterial(colors[i]);
    const seg = new THREE.Mesh(segGeo, segMat);
    seg.position.y = 0.53;
    seg.rotation.y = (i / 4) * Math.PI * 2;
    platform.add(seg);
  }

  group.userData.isAnimated = true;
  group.userData.animationType = 'roundabout';
  group.userData.roundaboutPart = platform;

  return group;
}

// ── Dirt path along Z axis ──
function buildPath(width = 3.6, color = '#d4a96a', edgeColor = '#c8965a', length = 100) {
  const group = new THREE.Group();

  // Main path
  const pathGeo = new THREE.PlaneGeometry(width, length);
  const pathMat = buildMaterial(color);
  pathMat.side = THREE.DoubleSide;
  const path = new THREE.Mesh(pathGeo, pathMat);
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, 0.01, -length / 2 + 20);
  path.receiveShadow = true;
  group.add(path);

  // Edge lines
  [-1, 1].forEach(side => {
    const edgeGeo = new THREE.PlaneGeometry(0.2, length);
    const edgeMat = buildMaterial(edgeColor);
    edgeMat.side = THREE.DoubleSide;
    const edge = new THREE.Mesh(edgeGeo, edgeMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(side * (width / 2 + 0.1), 0.015, -length / 2 + 20);
    group.add(edge);
  });

  return group;
}

// ── Shimmering water plane ──
function buildWater(position, size, color = '#29b6f6') {
  const group = new THREE.Group();

  const waterGeo = new THREE.PlaneGeometry(size[0], size[1]);
  const waterMat = buildMaterial(color);
  waterMat.transparent = true;
  waterMat.opacity = 0.7;
  waterMat.side = THREE.DoubleSide;
  const water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(position[0], position[1], position[2]);
  group.add(water);

  // Shimmer highlights
  for (let i = 0; i < 8; i++) {
    const shimGeo = new THREE.PlaneGeometry(randomBetween(0.5, 2), randomBetween(0.1, 0.3));
    const shimMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.2
    });
    shimMat.side = THREE.DoubleSide;
    const shim = new THREE.Mesh(shimGeo, shimMat);
    shim.rotation.x = -Math.PI / 2;
    shim.position.set(
      position[0] + randomBetween(-size[0] / 3, size[0] / 3),
      position[1] + 0.02,
      position[2] + randomBetween(-size[1] / 3, size[1] / 3)
    );
    group.add(shim);
  }

  group.userData.isAnimated = true;
  group.userData.animationType = 'water';
  return group;
}


// ═══════════════════════════════════════
// WORLD CLASS — reads scene JSON and builds the 3D world
// ═══════════════════════════════════════
export class World {
  constructor(threeScene) {
    this.scene = threeScene;
    this.objectMap = new Map();    // id → THREE.Object3D for lookup
    this.animatedObjects = [];      // objects with per-frame animation
    this.clouds = [];               // clouds drift slowly
    this.groundMesh = null;
  }

  // ── Build the entire world from scene data ──
  build(sceneData) {
    const world = sceneData.world;

    // Sky color (set as scene background)
    this.scene.background = hexToThreeColor(world.skyColor);

    // Fog
    this.scene.fog = new THREE.Fog(
      hexToThreeColor(world.fogColor),
      30, 58
    );

    // Ground plane
    const groundGeo = new THREE.PlaneGeometry(120, 120);
    const groundMat = buildMaterial(world.groundColor);
    groundMat.side = THREE.DoubleSide;
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.y = 0;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    // === THREE-POINT LIGHTING ===

    // 1) Warm sun (directional light with shadows)
    const sunPos = world.sunPosition || [22, 20, -35];
    const sunLight = new THREE.DirectionalLight(0xfff3e0, world.sunIntensity || 2.6);
    sunLight.position.set(sunPos[0], sunPos[1], sunPos[2]);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 0.5;
    sunLight.shadow.camera.far = 80;
    sunLight.shadow.camera.left = -20;
    sunLight.shadow.camera.right = 20;
    sunLight.shadow.camera.top = 20;
    sunLight.shadow.camera.bottom = -20;
    this.scene.add(sunLight);

    // 2) Cool blue fill light (from the side)
    const fillLight = new THREE.DirectionalLight(0xbbdefb, 0.5);
    fillLight.position.set(-10, 8, 5);
    this.scene.add(fillLight);

    // 3) Warm rim light from behind
    const rimLight = new THREE.DirectionalLight(0xffe0b2, 0.4);
    rimLight.position.set(0, 5, 15);
    this.scene.add(rimLight);

    // Ambient light
    const ambient = new THREE.AmbientLight(0xffffff, world.ambientIntensity || 1.1);
    this.scene.add(ambient);

    // === Sun rays visual (optional) ===
    if (world.sunRays) {
      const sunVisual = buildSun(sunPos);
      this.scene.add(sunVisual);
      this.animatedObjects.push(sunVisual);
    }

    // === Place all objects from scene JSON ===
    if (sceneData.objects) {
      sceneData.objects.forEach((objDef, index) => {
        const obj = this._buildObject(objDef);
        if (obj) {
          const id = objDef.id || `obj_${objDef.type}_${index}`;
          obj.userData.objectId = id;
          this.objectMap.set(id, obj);
          this.scene.add(obj);

          // Track clouds for drifting
          if (objDef.type === 'cloud') {
            obj.userData.driftSpeed = objDef.driftSpeed || 0.008;
            this.clouds.push(obj);
          }

          // Track animated objects
          if (obj.userData.isAnimated) {
            this.animatedObjects.push(obj);
          }
        }
      });
    }
  }

  // ── Build a single object from its JSON definition ──
  _buildObject(def) {
    switch (def.type) {
      case 'tree':
        return this._positioned(buildTree(def.scale || 1), def.position);

      case 'cloud':
        return this._positioned(buildCloud(def.scale || 1), def.position);

      case 'flower':
        return this._positioned(buildFlower(def.color), def.position);

      case 'house':
        return this._positioned(
          buildHouse(def.wallColor, def.roofColor, def.scale || 1),
          def.position
        );

      case 'stall':
        return this._positioned(
          buildStall(def.awningColor, def.goods || []),
          def.position
        );

      case 'boat':
        return this._positioned(buildBoat(), def.position || [0, 0, 0]);

      case 'path':
        return buildPath(def.width, def.color, def.edgeColor, def.length);

      case 'water':
        return buildWater(def.position, def.size, def.color);

      case 'sun':
        return this._positioned(buildSun(def.position), [0, 0, 0]);

      case 'playground_slide':
        return this._positioned(buildPlaygroundSlide(), def.position);

      case 'playground_swing':
        return this._positioned(buildPlaygroundSwing(), def.position);

      case 'playground_seesaw':
        return this._positioned(buildPlaygroundSeesaw(), def.position);

      case 'playground_roundabout':
        return this._positioned(buildPlaygroundRoundabout(), def.position);

      // Generic primitives
      case 'box': {
        const s = def.size || [1, 1, 1];
        const geo = new THREE.BoxGeometry(s[0], s[1], s[2]);
        const mat = buildMaterial(def.color || '#888888');
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return this._positioned(mesh, def.position);
      }

      case 'sphere': {
        const geo = new THREE.SphereGeometry(def.radius || 0.5, 16, 16);
        const mat = buildMaterial(def.color || '#888888');
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        return this._positioned(mesh, def.position);
      }

      case 'cylinder': {
        const geo = new THREE.CylinderGeometry(
          def.radiusTop || 0.5,
          def.radiusBottom || 0.5,
          def.height || 1,
          16
        );
        const mat = buildMaterial(def.color || '#888888');
        const mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        return this._positioned(mesh, def.position);
      }

      default:
        console.warn(`Unknown object type: ${def.type}`);
        return null;
    }
  }

  // ── Position a THREE.Object3D from a [x, y, z] array ──
  _positioned(obj, pos) {
    if (pos && obj) {
      obj.position.set(pos[0], pos[1], pos[2]);
    }
    return obj;
  }

  // ── Spawn an object dynamically (used by cinematics) ──
  spawnObject(def) {
    let obj;

    // Handle prefab types
    if (def.type === 'prefab') {
      switch (def.prefab) {
        case 'boat': obj = buildBoat(); break;
        case 'tree': obj = buildTree(def.scale || 1); break;
        case 'bridge_plank': obj = buildBridgePlank(); break;
        case 'bridge_pillar': obj = buildBridgePillar(); break;
        case 'bridge_rail': obj = buildBridgeRail(); break;
        case 'ladder_pole': obj = buildLadderPole(); break;
        case 'ladder_rung': obj = buildLadderRung(); break;
        case 'playground_slide': obj = buildPlaygroundSlide(); break;
        case 'playground_swing': obj = buildPlaygroundSwing(); break;
        case 'playground_seesaw': obj = buildPlaygroundSeesaw(); break;
        case 'playground_roundabout': obj = buildPlaygroundRoundabout(); break;
        default:
          console.warn(`Unknown prefab: ${def.prefab}`);
          return null;
      }
    } else {
      // Build from primitive type
      obj = this._buildObject(def);
    }

    if (obj && def.id) {
      obj.userData.objectId = def.id;
      this.objectMap.set(def.id, obj);
    }

    if (obj) {
      this.scene.add(obj);
    }

    return obj;
  }

  // ── Get a spawned object by its id ──
  getObject(id) {
    return this.objectMap.get(id);
  }

  // ── Update animated objects each frame ──
  update(delta, time) {
    // Drift clouds
    this.clouds.forEach(cloud => {
      cloud.position.x += cloud.userData.driftSpeed;
      // Wrap around when too far
      if (cloud.position.x > 30) cloud.position.x = -30;
    });

    // Animate special objects
    this.animatedObjects.forEach(obj => {
      const anim = obj.userData.animationType;
      if (anim === 'sun') {
        obj.rotation.z += delta * 0.1; // slow ray rotation
      } else if (anim === 'swing') {
        const part = obj.userData.swingPart;
        if (part) part.rotation.z = Math.sin(time * 2) * 0.4;
      } else if (anim === 'seesaw') {
        const plank = obj.userData.seesawPlank;
        if (plank) plank.rotation.z = Math.sin(time * 1.5) * 0.15;
      } else if (anim === 'roundabout') {
        const part = obj.userData.roundaboutPart;
        if (part) part.rotation.y += delta * 0.8;
      } else if (anim === 'water') {
        // Shimmer effect — subtle vertical oscillation of children
        obj.children.forEach((child, i) => {
          if (i > 0) { // skip the main water plane
            child.material.opacity = 0.1 + Math.sin(time * 2 + i) * 0.1;
          }
        });
      }
    });
  }

  // ── Clean up everything — dispose all geometries and materials ──
  dispose() {
    this.objectMap.forEach(obj => {
      this.scene.remove(obj);
      obj.traverse(child => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach(m => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      });
    });
    this.objectMap.clear();
    this.animatedObjects = [];
    this.clouds = [];

    // Remove ground
    if (this.groundMesh) {
      this.scene.remove(this.groundMesh);
      this.groundMesh.geometry.dispose();
      this.groundMesh.material.dispose();
      this.groundMesh = null;
    }

    // Remove all lights
    const lightsToRemove = [];
    this.scene.traverse(child => {
      if (child.isLight) lightsToRemove.push(child);
    });
    lightsToRemove.forEach(l => this.scene.remove(l));

    // Clear fog and background
    this.scene.fog = null;
    this.scene.background = null;
  }
}
