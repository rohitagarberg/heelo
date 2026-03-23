/**
 * engine.js — Core game engine: state machine, camera, render loop.
 * Loads scene JSON files and orchestrates all other modules.
 *
 * State machine:
 *   loading → walking → choice → cinematic → transitioning → (next scene or end)
 */

import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';
import { World } from './world.js';
import { Character } from './character.js';
import { Cinematics } from './cinematics.js';
import { UI } from './ui.js';
import { lerp, easeOut, clamp } from './utils.js';

export class Engine {
  /**
   * @param {string} canvasId — id of the <canvas> element to render into
   */
  constructor(canvasId) {
    // ── Renderer setup ──
    this.canvas = document.getElementById(canvasId);
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputEncoding = THREE.sRGBEncoding;

    // ── Scene and camera ──
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      50, window.innerWidth / window.innerHeight, 0.1, 100
    );
    // Default camera: behind and above the character, looking forward
    this.camera.position.set(0, 4, 20);
    this.camera.lookAt(0, 1.5, 0);

    // ── UI overlay ──
    this.ui = new UI();

    // ── State machine ──
    this.state = 'loading';
    this.sceneData = null;      // current scene JSON
    this.world = null;
    this.character = null;
    this.cinematics = null;

    // Walking state
    this._walkTarget = null;
    this._walkStart = null;
    this._walkProgress = 0;

    // Timing
    this._clock = new THREE.Clock();
    this._totalTime = 0;

    // ── Resize handler ──
    window.addEventListener('resize', () => this._onResize());

    // ── Animation loop (not started until start() is called) ──
    this._running = false;
  }

  // ═══════════════════════════════════════════════════════════════
  // PUBLIC API
  // ═══════════════════════════════════════════════════════════════

  /**
   * Load a scene from a JSON file path.
   * @param {string} jsonPath — path to the scene JSON file
   */
  async loadScene(jsonPath) {
    this.state = 'loading';
    this.ui.hideText();
    this.ui.hideChoices();
    this.ui.hidePlayAgain();

    // Clean up previous scene if any
    if (this.world) {
      this.world.dispose();
    }
    // Remove all objects from scene (except camera)
    while (this.scene.children.length > 0) {
      this.scene.remove(this.scene.children[0]);
    }

    // Fetch and parse the scene JSON
    try {
      const response = await fetch(jsonPath);
      this.sceneData = await response.json();
    } catch (err) {
      console.error(`Failed to load scene: ${jsonPath}`, err);
      return;
    }

    // Build the 3D world from the scene data
    this.world = new World(this.scene);
    this.world.build(this.sceneData);

    // Create the character
    this.character = new Character(this.scene);
    const start = this.sceneData.characterStart || [0, 0, 13];
    this.character.group.position.set(start[0], start[1], start[2]);

    // Create the cinematics system
    this.cinematics = new Cinematics({
      scene: this.scene,
      world: this.world,
      character: this.character,
      ui: this.ui
    });

    // Set camera behind character
    this._updateCamera(true);

    // Fade in from black
    await this.ui.fadeFromBlack();

    // Begin walking toward the obstacle
    this._startWalking();
  }

  /** Start the render loop */
  start() {
    if (this._running) return;
    this._running = true;
    this._clock.start();
    this._loop();
  }

  // ═══════════════════════════════════════════════════════════════
  // STATE TRANSITIONS
  // ═══════════════════════════════════════════════════════════════

  /** Begin the walking state — character walks toward obstacle */
  _startWalking() {
    this.state = 'walking';
    this.character.setAnimation('walk');

    const obstacle = this.sceneData.obstacle;
    if (!obstacle) {
      // No obstacle — skip to scene end
      this._startTransitioning();
      return;
    }

    this._walkStart = this.character.group.position.clone();
    this._walkTarget = new THREE.Vector3(
      obstacle.position[0],
      obstacle.position[1],
      obstacle.position[2]
    );
    this._walkProgress = 0;

    // Show a welcoming story text
    this.ui.setText(this.sceneData.obstacle.question ? '🚶 Let\'s go on an adventure!' : '');
  }

  /** Show the choice screen */
  _startChoice() {
    this.state = 'choice';
    this.character.setAnimation('idle');

    const obstacle = this.sceneData.obstacle;
    this.ui.setText(obstacle.question);

    // Small delay before showing cards
    setTimeout(() => {
      this.ui.showChoices(
        obstacle.question,
        obstacle.choices,
        (choiceId, cinematicKey) => this._startCinematic(cinematicKey)
      );
    }, 500);
  }

  /** Begin playing a cinematic sequence */
  _startCinematic(cinematicKey) {
    this.state = 'cinematic';
    this.ui.hideChoices();

    const steps = this.sceneData.cinematics[cinematicKey];
    if (!steps) {
      console.warn(`Cinematic "${cinematicKey}" not found`);
      this._startTransitioning();
      return;
    }

    this.cinematics.play(steps, () => {
      // Cinematic complete — transition to next scene
      this._startTransitioning();
    });
  }

  /** Character walks to scene end, then load next scene */
  _startTransitioning() {
    this.state = 'transitioning';

    const sceneEnd = this.sceneData.sceneEnd;
    if (!sceneEnd) {
      // No scene end — show play again
      this._showEnd();
      return;
    }

    // Show end-of-scene story text
    if (sceneEnd.story) {
      this.ui.setText(sceneEnd.story);
    }

    this.character.setAnimation('walk');
    this._walkStart = this.character.group.position.clone();
    this._walkTarget = new THREE.Vector3(
      sceneEnd.walkTo[0], sceneEnd.walkTo[1], sceneEnd.walkTo[2]
    );
    this._walkProgress = 0;

    const delay = (sceneEnd.transitionDelay || 2.5) * 1000;

    // After the walk, load next scene or show end
    setTimeout(async () => {
      if (this.sceneData.next) {
        await this.ui.fadeToBlack();
        // Load the next scene file (relative to scenes/ folder)
        const nextPath = 'scenes/' + this.sceneData.next;
        this.loadScene(nextPath);
      } else {
        this._showEnd();
      }
    }, delay);
  }

  /** Show the play-again button (last scene) */
  _showEnd() {
    this.character.setAnimation('celebrate');
    this.ui.setText('🎉 The End! Great job!');
    this.ui.showPlayAgain();
  }

  // ═══════════════════════════════════════════════════════════════
  // RENDER LOOP
  // ═══════════════════════════════════════════════════════════════

  _loop() {
    if (!this._running) return;
    requestAnimationFrame(() => this._loop());

    // Delta time clamped to 50ms max (prevents jumps on tab switch)
    const delta = clamp(this._clock.getDelta(), 0, 0.05);
    this._totalTime += delta;

    // ── Update by state ──
    switch (this.state) {
      case 'walking':
      case 'transitioning':
        this._updateWalking(delta);
        break;
      case 'cinematic':
        if (this.cinematics) this.cinematics.update(delta);
        break;
    }

    // ── Always update character and world ──
    if (this.character) this.character.update(delta);
    if (this.world) this.world.update(delta, this._totalTime);

    // ── Camera follows character ──
    this._updateCamera(false);

    // ── Render ──
    this.renderer.render(this.scene, this.camera);
  }

  // ═══════════════════════════════════════════════════════════════
  // WALKING UPDATE
  // ═══════════════════════════════════════════════════════════════

  _updateWalking(delta) {
    if (!this._walkTarget) return;

    // Walk speed: cover the distance over ~4 seconds
    const dist = this._walkStart.distanceTo(this._walkTarget);
    const speed = dist > 0 ? 1 / (dist / 3) : 1; // 3 units per second
    this._walkProgress += delta * speed;
    this._walkProgress = clamp(this._walkProgress, 0, 1);

    const t = easeOut(this._walkProgress);

    this.character.group.position.lerpVectors(this._walkStart, this._walkTarget, t);

    // Face the direction of travel
    const dir = new THREE.Vector3().subVectors(this._walkTarget, this._walkStart);
    if (dir.length() > 0.1) {
      const angle = Math.atan2(dir.x, dir.z);
      this.character.group.rotation.y = angle;
    }

    // When we arrive at the target
    if (this._walkProgress >= 1) {
      this._walkTarget = null;

      if (this.state === 'walking') {
        // Arrived at obstacle — show choices
        this._startChoice();
      }
      // If transitioning, the setTimeout in _startTransitioning handles the next step
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // CAMERA
  // ═══════════════════════════════════════════════════════════════

  _updateCamera(instant) {
    if (!this.character) return;

    const charPos = this.character.group.position;

    // Camera sits behind and above the character
    const targetCamPos = new THREE.Vector3(
      charPos.x,
      charPos.y + 4,
      charPos.z + 8
    );
    const targetLookAt = new THREE.Vector3(
      charPos.x,
      charPos.y + 1.5,
      charPos.z - 3
    );

    if (instant) {
      this.camera.position.copy(targetCamPos);
      this.camera.lookAt(targetLookAt);
    } else {
      // Smooth follow
      const speed = 0.03;
      this.camera.position.lerp(targetCamPos, speed);
      this.camera.lookAt(targetLookAt);
    }
  }

  // ═══════════════════════════════════════════════════════════════
  // RESIZE
  // ═══════════════════════════════════════════════════════════════

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }
}
