/**
 * world.js — Builds the 3D world from a scene JSON definition.
 * Reads the scene config and creates sky, ground, lighting, fog, and all objects.
 * Includes built-in prefab builders for trees, clouds, flowers, houses, etc.
 */

import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';
import { buildMaterial, randomBetween, degreesToRadians } from './utils.js';

export class World {
  /**
   * @param {THREE.Scene} scene — the Three.js scene to populate
   */
  constructor(scene) {
    this.scene = scene;
    // Map of object id → THREE.Object3D for lookups during cinematics
    this.objectMap = new Map();
    // Track all geometries and materials for disposal
    this._disposables = [];
    // Animated objects (clouds that drift, swings that swing, etc.)
    this._animated = [];
  }

  // ─── Build the entire world from scene JSON ──────────────────

  /**
   * Parse scene data and create the 3D world.
   * @param {object} sceneData — parsed scene JSON
   */
  build(sceneData) {
    const world = sceneData.world;

    // Sky color (scene background)
    this.scene.background = new THREE.Color(world.skyColor);

    // Fog matching sky
    this.scene.fog = new THREE.Fog(
      new THREE.Color(world.fogColor),
      30, 58
    );

    // Ground plane
    this._buildGround(world.groundColor);

    // Three-point lighting
    this._buildLighting(world);

    // Spawn every object listed in the scene
    if (sceneData.objects) {
      for (const objDef of sceneData.objects) {
        this._spawnObject(objDef);
      }
    }
  }

  // ─── Ground ──────────────────────────────────────────────────

  _buildGround(color) {
    const geo = new THREE.PlaneGeometry(120, 120);
    const mat = buildMaterial(color);
    const ground = new THREE.Mesh(geo, mat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    this.scene.add(ground);
    this._track(geo, mat);
  }

  // ─── Lighting ────────────────────────────────────────────────

  _buildLighting(world) {
    // Ambient fill
    const ambient = new THREE.AmbientLight(0xffffff, world.ambientIntensity || 1.1);
    this.scene.add(ambient);

    // Warm sun (key light)
    const sun = new THREE.DirectionalLight(0xfff3e0, world.sunIntensity || 2.6);
    const sp = world.sunPosition || [22, 20, -35];
    sun.position.set(sp[0], sp[1], sp[2]);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.left = -30;
    sun.shadow.camera.right = 30;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 80;
    this.scene.add(sun);

    // Cool blue fill light (from the side)
    const fill = new THREE.DirectionalLight(0x90caf9, 0.6);
    fill.position.set(-15, 10, 10);
    this.scene.add(fill);

    // Warm rim light (from behind)
    const rim = new THREE.DirectionalLight(0xffe0b2, 0.5);
    rim.position.set(0, 8, 20);
    this.scene.add(rim);
  }

  // ─── Object spawner ──────────────────────────────────────────

  /**
   * Create a single scene object from its JSON definition.
   * @param {object} def — object definition from scene JSON
   * @returns {THREE.Object3D} the created object
   */
  _spawnObject(def) {
    let obj = null;

    switch (def.type) {
      case 'tree':    obj = this._prefabTree(def); break;
      case 'cloud':   obj = this._prefabCloud(def); break;
      case 'flower':  obj = this._prefabFlower(def); break;
      case 'house':   obj = this._prefabHouse(def); break;
      case 'stall':   obj = this._prefabStall(def); break;
      case 'boat':    obj = this._prefabBoat(def); break;
      case 'sun':     obj = this._prefabSun(def); break;
      case 'path':    obj = this._prefabPath(def); break;
      case 'water':   obj = this._prefabWater(def); break;
      case 'box':     obj = this._primBox(def); break;
      case 'sphere':  obj = this._primSphere(def); break;
      case 'cylinder': obj = this._primCylinder(def); break;
      case 'bridge_plank':  obj = this._prefabBridgePlank(def); break;
      case 'bridge_pillar': obj = this._prefabBridgePillar(def); break;
      case 'bridge_rail':   obj = this._prefabBridgeRail(def); break;
      case 'ladder_pole':   obj = this._prefabLadderPole(def); break;
      case 'ladder_rung':   obj = this._prefabLadderRung(def); break;
      case 'playground_slide':      obj = this._prefabSlide(def); break;
      case 'playground_swing':      obj = this._prefabSwing(def); break;
      case 'playground_seesaw':     obj = this._prefabSeesaw(def); break;
      case 'playground_roundabout': obj = this._prefabRoundabout(def); break;
      default:
        console.warn(`Unknown object type: ${def.type}`);
        return null;
    }

    if (obj) {
      if (def.position) {
        obj.position.set(def.position[0], def.position[1], def.position[2]);
      }
      this.scene.add(obj);
      // Store by id for cinematic lookups
      if (def.id) {
        this.objectMap.set(def.id, obj);
      }
    }
    return obj;
  }

  /**
   * Public method to spawn an object (used by cinematics).
   * Returns the created THREE.Object3D.
   */
  spawnObject(def) {
    return this._spawnObject(def);
  }

  // ─── Prefab: Tree ────────────────────────────────────────────

  _prefabTree(def) {
    const group = new THREE.Group();
    const s = def.scale || 1;

    // Trunk
    const trunkGeo = new THREE.CylinderGeometry(0.2 * s, 0.3 * s, 1.8 * s, 8);
    const trunkMat = buildMaterial('#8d6e63');
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 0.9 * s;
    trunk.castShadow = true;
    group.add(trunk);
    this._track(trunkGeo, trunkMat);

    // Leaf puffs (3-4 overlapping spheres)
    const greens = ['#66bb6a', '#81c784', '#a5d6a7', '#4caf50'];
    const puffPositions = [
      [0, 2.2, 0], [-0.5, 2.0, 0.3], [0.5, 2.0, -0.3], [0, 2.6, 0]
    ];
    for (let i = 0; i < puffPositions.length; i++) {
      const r = (i === 3 ? 0.5 : 0.65) * s;
      const pGeo = new THREE.SphereGeometry(r, 12, 10);
      const pMat = buildMaterial(greens[i]);
      const puff = new THREE.Mesh(pGeo, pMat);
      puff.position.set(
        puffPositions[i][0] * s,
        puffPositions[i][1] * s,
        puffPositions[i][2] * s
      );
      puff.castShadow = true;
      group.add(puff);
      this._track(pGeo, pMat);
    }

    return group;
  }

  // ─── Prefab: Cloud ───────────────────────────────────────────

  _prefabCloud(def) {
    const group = new THREE.Group();
    const s = def.scale || 1;

    // 7 overlapping white spheres
    const offsets = [
      [0, 0, 0, 1.0], [-1.1, 0.1, 0, 0.8], [1.1, 0.1, 0, 0.8],
      [-0.6, 0.3, 0, 0.7], [0.6, 0.3, 0, 0.7],
      [-0.5, -0.1, 0.3, 0.6], [0.5, -0.1, -0.3, 0.6]
    ];
    for (const [x, y, z, r] of offsets) {
      const geo = new THREE.SphereGeometry(r * s, 10, 8);
      const mat = buildMaterial('#ffffff');
      const puff = new THREE.Mesh(geo, mat);
      puff.position.set(x * s, y * s, z * s);
      group.add(puff);
      this._track(geo, mat);
    }

    // Cloud drifts slowly
    const speed = def.driftSpeed || 0.008;
    this._animated.push({
      object: group,
      update: (delta) => {
        group.position.x += speed * delta * 60;
        // Wrap around when it drifts too far
        if (group.position.x > 40) group.position.x = -40;
        if (group.position.x < -40) group.position.x = 40;
      }
    });

    return group;
  }

  // ─── Prefab: Flower ──────────────────────────────────────────

  _prefabFlower(def) {
    const group = new THREE.Group();
    const color = def.color || '#ff4081';

    // Thin green stem
    const stemGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6);
    const stemMat = buildMaterial('#4caf50');
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.25;
    group.add(stem);
    this._track(stemGeo, stemMat);

    // Bloom sphere
    const bloomGeo = new THREE.SphereGeometry(0.15, 10, 8);
    const bloomMat = buildMaterial(color);
    const bloom = new THREE.Mesh(bloomGeo, bloomMat);
    bloom.position.y = 0.55;
    group.add(bloom);
    this._track(bloomGeo, bloomMat);

    // Yellow center
    const centerGeo = new THREE.SphereGeometry(0.06, 8, 6);
    const centerMat = buildMaterial('#ffeb3b');
    const center = new THREE.Mesh(centerGeo, centerMat);
    center.position.set(0, 0.55, 0.12);
    group.add(center);
    this._track(centerGeo, centerMat);

    return group;
  }

  // ─── Prefab: House ───────────────────────────────────────────

  _prefabHouse(def) {
    const group = new THREE.Group();
    const s = def.scale || 1;
    const wallColor = def.wallColor || '#ffccbc';
    const roofColor = def.roofColor || '#ef5350';

    // Walls (box body)
    const wallGeo = new THREE.BoxGeometry(3 * s, 2.5 * s, 3 * s);
    const wallMat = buildMaterial(wallColor);
    const walls = new THREE.Mesh(wallGeo, wallMat);
    walls.position.y = 1.25 * s;
    walls.castShadow = true;
    group.add(walls);
    this._track(wallGeo, wallMat);

    // Roof (cone)
    const roofGeo = new THREE.ConeGeometry(2.5 * s, 1.5 * s, 4);
    const roofMat = buildMaterial(roofColor);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 3.25 * s;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    group.add(roof);
    this._track(roofGeo, roofMat);

    // Door
    const doorGeo = new THREE.BoxGeometry(0.6 * s, 1.2 * s, 0.1 * s);
    const doorMat = buildMaterial('#8d6e63');
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(0, 0.6 * s, 1.51 * s);
    group.add(door);
    this._track(doorGeo, doorMat);

    // Windows (two)
    for (const side of [-0.8, 0.8]) {
      const winGeo = new THREE.BoxGeometry(0.5 * s, 0.5 * s, 0.1 * s);
      const winMat = buildMaterial('#bbdefb');
      const win = new THREE.Mesh(winGeo, winMat);
      win.position.set(side * s, 1.6 * s, 1.51 * s);
      group.add(win);
      this._track(winGeo, winMat);
    }

    return group;
  }

  // ─── Prefab: Stall ──────────────────────────────────────────

  _prefabStall(def) {
    const group = new THREE.Group();
    const awningColor = def.awningColor || '#ff7043';

    // Counter (box)
    const counterGeo = new THREE.BoxGeometry(3, 1, 1.5);
    const counterMat = buildMaterial('#8d6e63');
    const counter = new THREE.Mesh(counterGeo, counterMat);
    counter.position.y = 0.5;
    counter.castShadow = true;
    group.add(counter);
    this._track(counterGeo, counterMat);

    // Awning (flat box)
    const awningGeo = new THREE.BoxGeometry(3.5, 0.1, 2);
    const awningMat = buildMaterial(awningColor);
    const awning = new THREE.Mesh(awningGeo, awningMat);
    awning.position.set(0, 2.2, 0);
    awning.castShadow = true;
    group.add(awning);
    this._track(awningGeo, awningMat);

    // Support poles
    for (const x of [-1.4, 1.4]) {
      const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6);
      const poleMat = buildMaterial('#8d6e63');
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(x, 1.1, 0.7);
      group.add(pole);
      this._track(poleGeo, poleMat);
    }

    // Goods (colored spheres on counter)
    const goodsColors = {
      apple: '#ef5350', orange: '#ff9800', pear: '#8bc34a',
      banana: '#ffeb3b', grape: '#9c27b0', melon: '#4caf50'
    };
    const goods = def.goods || [];
    for (let i = 0; i < goods.length; i++) {
      const color = goodsColors[goods[i]] || '#ffeb3b';
      const gGeo = new THREE.SphereGeometry(0.18, 10, 8);
      const gMat = buildMaterial(color);
      const good = new THREE.Mesh(gGeo, gMat);
      good.position.set(-0.8 + i * 0.8, 1.2, 0);
      group.add(good);
      this._track(gGeo, gMat);
    }

    return group;
  }

  // ─── Prefab: Boat ───────────────────────────────────────────

  _prefabBoat(def) {
    const group = new THREE.Group();

    // Hull (cylinder scaled wide and flat)
    const hullGeo = new THREE.CylinderGeometry(0.8, 0.6, 0.5, 8);
    const hullMat = buildMaterial('#8d6e63');
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.scale.set(2, 1, 1);
    hull.position.y = 0.25;
    hull.castShadow = true;
    group.add(hull);
    this._track(hullGeo, hullMat);

    // Cabin (box)
    const cabinGeo = new THREE.BoxGeometry(0.6, 0.5, 0.6);
    const cabinMat = buildMaterial('#ffccbc');
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.set(-0.5, 0.75, 0);
    group.add(cabin);
    this._track(cabinGeo, cabinMat);

    // Mast (cylinder)
    const mastGeo = new THREE.CylinderGeometry(0.04, 0.04, 1.8, 6);
    const mastMat = buildMaterial('#8d6e63');
    const mast = new THREE.Mesh(mastGeo, mastMat);
    mast.position.set(0.3, 1.4, 0);
    group.add(mast);
    this._track(mastGeo, mastMat);

    // Sail (triangle — cone with 3 sides)
    const sailGeo = new THREE.ConeGeometry(0.6, 1.2, 3);
    const sailMat = buildMaterial('#ffffff');
    const sail = new THREE.Mesh(sailGeo, sailMat);
    sail.position.set(0.3, 1.5, 0.3);
    sail.rotation.z = degreesToRadians(-10);
    group.add(sail);
    this._track(sailGeo, sailMat);

    // Flag (small box)
    const flagGeo = new THREE.BoxGeometry(0.3, 0.15, 0.02);
    const flagMat = buildMaterial('#ef5350');
    const flag = new THREE.Mesh(flagGeo, flagMat);
    flag.position.set(0.45, 2.3, 0);
    group.add(flag);
    this._track(flagGeo, flagMat);

    return group;
  }

  // ─── Prefab: Sun ─────────────────────────────────────────────

  _prefabSun(def) {
    const group = new THREE.Group();

    // Glowing sphere
    const sunGeo = new THREE.SphereGeometry(1.5, 16, 12);
    const sunMat = buildMaterial('#ffeb3b');
    const sun = new THREE.Mesh(sunGeo, sunMat);
    group.add(sun);
    this._track(sunGeo, sunMat);

    // 12 ray bars around the sun
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const rayGeo = new THREE.BoxGeometry(0.15, 0.8, 0.15);
      const rayMat = buildMaterial('#fff176');
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.position.set(Math.cos(angle) * 2.2, Math.sin(angle) * 2.2, 0);
      ray.rotation.z = angle;
      group.add(ray);
      this._track(rayGeo, rayMat);
    }

    // Slow rotation animation
    this._animated.push({
      object: group,
      update: (delta) => { group.rotation.z += delta * 0.1; }
    });

    return group;
  }

  // ─── Prefab: Path ───────────────────────────────────────────

  _prefabPath(def) {
    const group = new THREE.Group();
    const width = def.width || 3.6;
    const length = def.length || 100;
    const color = def.color || '#d4a96a';
    const edgeColor = def.edgeColor || '#c8965a';

    // Main path surface
    const pathGeo = new THREE.PlaneGeometry(width, length);
    const pathMat = buildMaterial(color);
    const path = new THREE.Mesh(pathGeo, pathMat);
    path.rotation.x = -Math.PI / 2;
    path.position.set(0, 0.01, -length / 2 + 20);
    path.receiveShadow = true;
    group.add(path);
    this._track(pathGeo, pathMat);

    // Edge strips
    for (const side of [-1, 1]) {
      const edgeGeo = new THREE.PlaneGeometry(0.3, length);
      const edgeMat = buildMaterial(edgeColor);
      const edge = new THREE.Mesh(edgeGeo, edgeMat);
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(side * (width / 2 + 0.15), 0.015, -length / 2 + 20);
      edge.receiveShadow = true;
      group.add(edge);
      this._track(edgeGeo, edgeMat);
    }

    return group;
  }

  // ─── Prefab: Water ──────────────────────────────────────────

  _prefabWater(def) {
    const size = def.size || [80, 6.5];
    const color = def.color || '#29b6f6';

    const geo = new THREE.PlaneGeometry(size[0], size[1]);
    const mat = buildMaterial(color);
    mat.transparent = true;
    mat.opacity = 0.7;
    const water = new THREE.Mesh(geo, mat);
    water.rotation.x = -Math.PI / 2;
    water.receiveShadow = true;

    // Gentle shimmer animation
    this._animated.push({
      object: water,
      update: (delta, time) => {
        mat.opacity = 0.6 + Math.sin(time * 2) * 0.1;
      }
    });

    this._track(geo, mat);
    return water;
  }

  // ─── Bridge/Ladder prefabs ───────────────────────────────────

  _prefabBridgePlank(def) {
    const size = def.size || [0.4, 0.08, 1.8];
    return this._simpleBox(size, def.color || '#d4a96a');
  }

  _prefabBridgePillar(def) {
    const size = def.size || [0.22, 0.26, 1.5];
    return this._simpleCylinder(size, def.color || '#a0714a');
  }

  _prefabBridgeRail(def) {
    const size = def.size || [0.06, 0.06, 3.5];
    return this._simpleBox(size, def.color || '#6d4c41');
  }

  _prefabLadderPole(def) {
    const size = def.size || [0.08, 0.08, 2];
    return this._simpleCylinder(size, def.color || '#a1887f');
  }

  _prefabLadderRung(def) {
    const size = def.size || [0.8, 0.06, 0.06];
    return this._simpleBox(size, def.color || '#a1887f');
  }

  // ─── Playground prefabs ──────────────────────────────────────

  _prefabSlide(def) {
    const group = new THREE.Group();
    const s = def.scale || 1;

    // Platform
    const platGeo = new THREE.BoxGeometry(1.2 * s, 0.1 * s, 1.2 * s);
    const platMat = buildMaterial('#ff9800');
    const plat = new THREE.Mesh(platGeo, platMat);
    plat.position.set(0, 1.8 * s, 0);
    plat.castShadow = true;
    group.add(plat);
    this._track(platGeo, platMat);

    // Ramp
    const rampGeo = new THREE.BoxGeometry(1 * s, 0.08 * s, 3 * s);
    const rampMat = buildMaterial('#f44336');
    const ramp = new THREE.Mesh(rampGeo, rampMat);
    ramp.position.set(0, 0.95 * s, 1.5 * s);
    ramp.rotation.x = degreesToRadians(30);
    ramp.castShadow = true;
    group.add(ramp);
    this._track(rampGeo, rampMat);

    // Ladder rungs
    for (let i = 0; i < 4; i++) {
      const rungGeo = new THREE.BoxGeometry(0.8 * s, 0.06 * s, 0.06 * s);
      const rungMat = buildMaterial('#a1887f');
      const rung = new THREE.Mesh(rungGeo, rungMat);
      rung.position.set(0, 0.5 * s + i * 0.4 * s, -0.6 * s);
      group.add(rung);
      this._track(rungGeo, rungMat);
    }

    // Support poles
    for (const x of [-0.5, 0.5]) {
      const poleGeo = new THREE.CylinderGeometry(0.05 * s, 0.05 * s, 2 * s, 6);
      const poleMat = buildMaterial('#78909c');
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.set(x * s, 0.9 * s, -0.6 * s);
      group.add(pole);
      this._track(poleGeo, poleMat);
    }

    return group;
  }

  _prefabSwing(def) {
    const group = new THREE.Group();
    const s = def.scale || 1;

    // Top bar
    const barGeo = new THREE.CylinderGeometry(0.04 * s, 0.04 * s, 2.5 * s, 6);
    const barMat = buildMaterial('#78909c');
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 2.5 * s;
    group.add(bar);
    this._track(barGeo, barMat);

    // Support legs (A-frame)
    for (const x of [-1.2, 1.2]) {
      for (const z of [-0.3, 0.3]) {
        const legGeo = new THREE.CylinderGeometry(0.04 * s, 0.04 * s, 2.6 * s, 6);
        const legMat = buildMaterial('#78909c');
        const leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(x * s, 1.25 * s, z * s);
        leg.rotation.z = (x > 0 ? -0.05 : 0.05);
        group.add(leg);
        this._track(legGeo, legMat);
      }
    }

    // Swing seat on chains
    const seatPivot = new THREE.Group();
    seatPivot.position.set(0, 2.5 * s, 0);

    // Chains (thin cylinders)
    for (const x of [-0.2, 0.2]) {
      const chainGeo = new THREE.CylinderGeometry(0.015 * s, 0.015 * s, 1.5 * s, 4);
      const chainMat = buildMaterial('#bdbdbd');
      const chain = new THREE.Mesh(chainGeo, chainMat);
      chain.position.set(x * s, -0.75 * s, 0);
      seatPivot.add(chain);
      this._track(chainGeo, chainMat);
    }

    // Seat
    const seatGeo = new THREE.BoxGeometry(0.6 * s, 0.06 * s, 0.3 * s);
    const seatMat = buildMaterial('#ff9800');
    const seat = new THREE.Mesh(seatGeo, seatMat);
    seat.position.set(0, -1.5 * s, 0);
    seatPivot.add(seat);
    this._track(seatGeo, seatMat);

    group.add(seatPivot);

    // Pendulum animation
    this._animated.push({
      object: seatPivot,
      update: (delta, time) => {
        seatPivot.rotation.z = Math.sin(time * 1.5) * 0.4;
      }
    });

    return group;
  }

  _prefabSeesaw(def) {
    const group = new THREE.Group();
    const s = def.scale || 1;

    // Triangle fulcrum
    const fulcrumGeo = new THREE.ConeGeometry(0.3 * s, 0.5 * s, 3);
    const fulcrumMat = buildMaterial('#78909c');
    const fulcrum = new THREE.Mesh(fulcrumGeo, fulcrumMat);
    fulcrum.position.y = 0.25 * s;
    fulcrum.castShadow = true;
    group.add(fulcrum);
    this._track(fulcrumGeo, fulcrumMat);

    // Plank
    const plank = new THREE.Group();
    const plankGeo = new THREE.BoxGeometry(3 * s, 0.08 * s, 0.4 * s);
    const plankMat = buildMaterial('#ff9800');
    const plankMesh = new THREE.Mesh(plankGeo, plankMat);
    plankMesh.castShadow = true;
    plank.add(plankMesh);
    plank.position.y = 0.55 * s;
    group.add(plank);
    this._track(plankGeo, plankMat);

    // Slow tilt animation
    this._animated.push({
      object: plank,
      update: (delta, time) => {
        plank.rotation.z = Math.sin(time * 0.8) * 0.15;
      }
    });

    return group;
  }

  _prefabRoundabout(def) {
    const group = new THREE.Group();
    const s = def.scale || 1;

    // Base post
    const postGeo = new THREE.CylinderGeometry(0.1 * s, 0.15 * s, 0.4 * s, 8);
    const postMat = buildMaterial('#78909c');
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 0.2 * s;
    group.add(post);
    this._track(postGeo, postMat);

    // Flat disc
    const discGeo = new THREE.CylinderGeometry(1.2 * s, 1.2 * s, 0.1 * s, 16);
    const discMat = buildMaterial('#4caf50');
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.y = 0.45 * s;
    disc.castShadow = true;
    group.add(disc);
    this._track(discGeo, discMat);

    // Continuous spin animation
    this._animated.push({
      object: disc,
      update: (delta) => { disc.rotation.y += delta * 0.5; }
    });

    return group;
  }

  // ─── Generic primitives ──────────────────────────────────────

  _primBox(def) {
    const size = def.size || [1, 1, 1];
    return this._simpleBox(size, def.color || '#8d6e63');
  }

  _primSphere(def) {
    const r = def.radius || 0.5;
    const geo = new THREE.SphereGeometry(r, 16, 12);
    const mat = buildMaterial(def.color || '#ffeb3b');
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    this._track(geo, mat);
    return mesh;
  }

  _primCylinder(def) {
    const rTop = def.radiusTop || 0.3;
    const rBottom = def.radiusBottom || 0.3;
    const h = def.height || 1;
    const geo = new THREE.CylinderGeometry(rTop, rBottom, h, 12);
    const mat = buildMaterial(def.color || '#a5d6a7');
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    this._track(geo, mat);
    return mesh;
  }

  // ─── Helpers ─────────────────────────────────────────────────

  _simpleBox(size, color) {
    const geo = new THREE.BoxGeometry(size[0], size[1], size[2]);
    const mat = buildMaterial(color);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    this._track(geo, mat);
    return mesh;
  }

  _simpleCylinder(size, color) {
    const geo = new THREE.CylinderGeometry(size[0], size[1], size[2], 10);
    const mat = buildMaterial(color);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    this._track(geo, mat);
    return mesh;
  }

  /** Track a geometry and material for later disposal */
  _track(geo, mat) {
    this._disposables.push(geo, mat);
  }

  // ─── Update animated objects each frame ──────────────────────

  update(delta, time) {
    for (const anim of this._animated) {
      anim.update(delta, time);
    }
  }

  // ─── Clean up all geometries and materials ───────────────────

  dispose() {
    for (const d of this._disposables) {
      if (d && typeof d.dispose === 'function') {
        d.dispose();
      }
    }
    this._disposables = [];
    this._animated = [];
    this.objectMap.clear();
  }
}
