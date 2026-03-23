// ═══════════════════════════════════════
// engine.js — Core game loop, state machine, camera, renderer
// This is the main entry point that ties everything together
// ═══════════════════════════════════════

import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';
import { World } from './world.js';
import { Character } from './character.js';
import { Cinematics } from './cinematics.js';
import { UI } from './ui.js';
import { clamp, createSparkleBurst, updateSparkles } from './utils.js';

// Engine states
const STATE = {
  LOADING: 'loading',
  WALKING: 'walking',
  CHOICE: 'choice',
  CINEMATIC: 'cinematic',
  TRANSITIONING: 'transitioning',
  ENDED: 'ended'
};

export class Engine {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.state = STATE.LOADING;
    this.sceneData = null;
    this.time = 0;

    // Three.js core
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputEncoding = THREE.sRGBEncoding;

    // Scene
    this.scene = new THREE.Scene();

    // Camera — slightly above and behind the character, looking forward
    this.camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );

    // Subsystems
    this.world = null;
    this.character = null;
    this.cinematics = null;
    this.ui = new UI();

    // Sparkle particles (3D celebration effects)
    this.sparkles = [];

    // Walking state
    this.walkTarget = null;

    // Resize handler
    window.addEventListener('resize', () => this._onResize());

    // Clock for delta time
    this.clock = new THREE.Clock();
  }

  // ── Load a scene from a JSON file path ──
  async loadScene(jsonPath) {
    this.state = STATE.LOADING;
    this.ui.hideStory();
    this.ui.hideChoices();
    this.ui.hidePlayAgain();

    try {
      const response = await fetch(jsonPath);
      if (!response.ok) throw new Error(`Failed to load scene: ${jsonPath}`);
      this.sceneData = await response.json();
    } catch (err) {
      console.error('Scene load error:', err);
      this.ui.setStoryText('Could not load scene!');
      return;
    }

    // Clean up previous scene if any
    if (this.world) this.world.dispose();
    if (this.character) this.character.dispose();
    this.sparkles = [];

    // Build the new world
    this.world = new World(this.scene);
    this.world.build(this.sceneData);

    // Create the character
    this.character = new Character(this.scene);
    const startPos = this.sceneData.characterStart || [0, 0, 13];
    this.character.group.position.set(startPos[0], startPos[1], startPos[2]);

    // Set up cinematics system
    this.cinematics = new Cinematics(this.world, this.character, this.ui);

    // Position camera behind and above the character
    this._updateCamera(true);

    // Start walking toward the obstacle
    if (this.sceneData.obstacle) {
      const obstPos = this.sceneData.obstacle.position;
      this.walkTarget = new THREE.Vector3(obstPos[0], obstPos[1], obstPos[2]);
      this.character.setAnimation('walk');
      this.state = STATE.WALKING;

      // Show an intro story if there is one
      if (this.sceneData.obstacle.question) {
        this.ui.setStoryText('Let\'s go on an adventure!');
      }
    } else {
      // No obstacle — go straight to scene end
      this.state = STATE.TRANSITIONING;
      this._handleSceneEnd();
    }
  }

  // ── Start the render loop ──
  start() {
    this.clock.start();
    this._loop();
  }

  // ── Main animation loop (called every frame) ──
  _loop() {
    requestAnimationFrame(() => this._loop());

    // Delta time, clamped to avoid huge jumps
    const delta = clamp(this.clock.getDelta(), 0, 0.05);
    this.time += delta;

    // Update subsystems
    if (this.character) this.character.update(delta);
    if (this.world) this.world.update(delta, this.time);

    // Update sparkle particles
    if (this.sparkles.length > 0) {
      updateSparkles(this.scene, this.sparkles, delta);
    }

    // Check if UI wants to create a sparkle burst
    const sparklePos = this.ui.getPendingSparkle();
    if (sparklePos) {
      const newSparkles = createSparkleBurst(this.scene, sparklePos);
      this.sparkles.push(...newSparkles);
    }

    // State machine
    switch (this.state) {
      case STATE.WALKING:
        this._updateWalking(delta);
        break;
      case STATE.CINEMATIC:
        this._updateCinematic(delta);
        break;
      case STATE.TRANSITIONING:
        this._updateTransitioning(delta);
        break;
    }

    // Smooth camera follow
    this._updateCamera(false);

    // Render
    this.renderer.render(this.scene, this.camera);
  }

  // ── WALKING state: character walks toward obstacle ──
  _updateWalking(delta) {
    if (!this.walkTarget) return;

    const charPos = this.character.group.position;
    const dir = new THREE.Vector3().subVectors(this.walkTarget, charPos);
    dir.y = 0; // Stay on ground
    const dist = dir.length();

    if (dist < 0.3) {
      // Arrived at obstacle — show choices
      this.character.setAnimation('idle');
      this.character.group.position.set(
        this.walkTarget.x,
        this.walkTarget.y,
        this.walkTarget.z + 2 // stop a bit before the obstacle
      );
      this.state = STATE.CHOICE;
      this._showChoices();
      return;
    }

    // Move character forward
    dir.normalize();
    const speed = 2.5;
    charPos.add(dir.multiplyScalar(Math.min(speed * delta, dist)));

    // Face movement direction
    this.character.group.rotation.y = Math.atan2(dir.x, dir.z);
  }

  // ── Show the choice cards ──
  _showChoices() {
    if (!this.sceneData.obstacle) return;

    this.ui.setStoryText(this.sceneData.obstacle.question);

    this.ui.showChoices(this.sceneData.obstacle, (choice) => {
      // A choice was made — start the corresponding cinematic
      this.ui.hideStory();
      const cinematicKey = choice.cinematic;
      const steps = this.sceneData.cinematics[cinematicKey];

      if (steps) {
        this.state = STATE.CINEMATIC;
        this.cinematics.play(steps, () => {
          // Cinematic finished — transition to next scene
          this._handleSceneEnd();
        });
      }
    });
  }

  // ── CINEMATIC state: cinematics system is driving ──
  _updateCinematic(delta) {
    if (this.cinematics) {
      this.cinematics.update(delta);
    }
  }

  // ── Handle scene ending — walk to end position, then load next ──
  _handleSceneEnd() {
    const sceneEnd = this.sceneData.sceneEnd;

    if (sceneEnd) {
      // Show ending story text
      if (sceneEnd.story) {
        this.ui.setStoryText(sceneEnd.story);
      }

      // Walk character to end position
      this.character.setAnimation('walk');
      this.walkTarget = new THREE.Vector3(
        sceneEnd.walkTo[0],
        sceneEnd.walkTo[1],
        sceneEnd.walkTo[2]
      );
      this.state = STATE.TRANSITIONING;
      this._transitionTimer = 0;
      this._transitionDelay = sceneEnd.transitionDelay || 2.5;
      this._transitionStarted = false;
    } else {
      // No scene end defined — show play again
      this._showEnd();
    }
  }

  // ── TRANSITIONING state: walk to end, then fade to next scene ──
  _updateTransitioning(delta) {
    if (!this.walkTarget) return;

    const charPos = this.character.group.position;
    const dir = new THREE.Vector3().subVectors(this.walkTarget, charPos);
    dir.y = 0;
    const dist = dir.length();

    if (dist > 0.3) {
      dir.normalize();
      const speed = 2.5;
      charPos.add(dir.multiplyScalar(Math.min(speed * delta, dist)));
      this.character.group.rotation.y = Math.atan2(dir.x, dir.z);
    } else {
      // Arrived at end position
      this.character.setAnimation('idle');
      this._transitionTimer = (this._transitionTimer || 0) + delta;

      if (!this._transitionStarted && this._transitionTimer >= (this._transitionDelay || 2.5)) {
        this._transitionStarted = true;

        // Load next scene or show play-again
        const nextScene = this.sceneData.next;
        if (nextScene) {
          this.ui.fadeTransition(() => {
            this.loadScene('scenes/' + nextScene);
          });
        } else {
          this._showEnd();
        }
      }
    }
  }

  // ── Show the end screen ──
  _showEnd() {
    this.state = STATE.ENDED;
    this.character.setAnimation('celebrate');
    this.ui.setStoryText('The End! Great job! ⭐');
    this.ui.showCelebration(this.character.group.position, '⭐');
    this.ui.showPlayAgain();
  }

  // ── Camera follows the character smoothly ──
  _updateCamera(instant) {
    if (!this.character) return;

    const charPos = this.character.group.position;

    // Camera offset: behind, above, and slightly to the right
    const targetPos = new THREE.Vector3(
      charPos.x,
      charPos.y + 4.5,
      charPos.z + 8
    );

    // Camera looks at a point slightly above the character
    const lookTarget = new THREE.Vector3(
      charPos.x,
      charPos.y + 1.5,
      charPos.z
    );

    if (instant) {
      // Snap camera immediately (used on scene load)
      this.camera.position.copy(targetPos);
      this.camera.lookAt(lookTarget);
    } else {
      // Smooth follow with lerp
      this.camera.position.lerp(targetPos, 0.03);
      this.camera.lookAt(lookTarget);
    }
  }

  // ── Handle window resize ──
  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }
}
