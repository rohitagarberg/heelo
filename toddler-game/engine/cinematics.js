// ═══════════════════════════════════════
// cinematics.js — Plays cinematic sequences from scene JSON
// Each cinematic is an array of steps that play automatically
// ═══════════════════════════════════════

import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';
import { easeOut, lerp, buildMaterial } from './utils.js';

export class Cinematics {
  constructor(world, character, ui) {
    this.world = world;       // World instance (for spawning objects)
    this.character = character; // Character instance
    this.ui = ui;             // UI instance (for story bubble + celebration)

    this.steps = [];           // Array of cinematic steps to play
    this.currentStep = -1;     // Index of current step
    this.stepTimer = 0;        // How long current step has been running
    this.isPlaying = false;    // Are we currently playing a cinematic?
    this.onComplete = null;    // Callback when entire cinematic finishes

    // Active animations for the current step
    this.activeSpawns = [];    // Objects being animated from→to
    this.sequentialSpawns = []; // For spawnSequential: items queued up
    this.seqIndex = 0;         // Current index in sequential spawn
    this.seqDelay = 0;         // Timer for staggering sequential spawns
    this.moveTarget = null;    // Target position for character movement
    this.moveObjectData = null; // Data for moving an existing object
    this.spawnAndMoveData = null; // Data for spawn-and-move action
  }

  // ── Start playing a cinematic sequence ──
  play(steps, onComplete) {
    this.steps = steps;
    this.currentStep = -1;
    this.isPlaying = true;
    this.onComplete = onComplete;
    this._nextStep();
  }

  // ── Advance to the next step ──
  _nextStep() {
    this.currentStep++;
    this.stepTimer = 0;

    // Clear per-step state
    this.activeSpawns = [];
    this.sequentialSpawns = [];
    this.seqIndex = 0;
    this.seqDelay = 0;
    this.moveTarget = null;
    this.moveObjectData = null;
    this.spawnAndMoveData = null;

    // If we've played all steps, cinematic is done
    if (this.currentStep >= this.steps.length) {
      this.isPlaying = false;
      if (this.onComplete) this.onComplete();
      return;
    }

    const step = this.steps[this.currentStep];

    // Show story text
    if (step.story) {
      this.ui.setStoryText(step.story);
    }

    // Set character animation
    if (step.characterAnimation) {
      this.character.setAnimation(step.characterAnimation);
    }

    // Hide character (for vehicle scenes)
    if (step.hideCharacter) {
      this.character.group.visible = false;
    }

    // Show character at a new position
    if (step.showCharacterAt) {
      this.character.group.visible = true;
      this.character.group.position.set(
        step.showCharacterAt[0],
        step.showCharacterAt[1],
        step.showCharacterAt[2]
      );
    }

    // Spawn objects that animate from→to
    if (step.spawn && !step.spawnSequential) {
      step.spawn.forEach(spawnDef => {
        this._spawnAnimated(spawnDef);
      });
    }

    // Spawn objects one by one with staggered delay
    if (step.spawn && step.spawnSequential) {
      this.sequentialSpawns = [...step.spawn];
      this.seqIndex = 0;
      this.seqDelay = 0;
    }

    // Spawn and move a single object
    if (step.spawnAndMove) {
      const def = step.spawnAndMove;
      const obj = this.world.spawnObject({
        id: def.id,
        type: def.type,
        prefab: def.prefab,
        position: def.from,
        color: def.color,
        size: def.size
      });
      if (obj) {
        obj.position.set(def.from[0], def.from[1], def.from[2]);
        this.spawnAndMoveData = {
          object: obj,
          from: new THREE.Vector3(def.from[0], def.from[1], def.from[2]),
          to: new THREE.Vector3(def.to[0], def.to[1], def.to[2]),
          progress: 0
        };
      }
    }

    // Move an already-spawned object
    if (step.moveObject) {
      const obj = this.world.getObject(step.moveObject.id);
      if (obj) {
        this.moveObjectData = {
          object: obj,
          from: obj.position.clone(),
          to: new THREE.Vector3(
            step.moveObject.to[0],
            step.moveObject.to[1],
            step.moveObject.to[2]
          ),
          progress: 0
        };
      }
    }

    // Move character to a position
    if (step.moveCharacterTo) {
      this.moveTarget = new THREE.Vector3(
        step.moveCharacterTo[0],
        step.moveCharacterTo[1],
        step.moveCharacterTo[2]
      );
    }

    // Celebration effects
    if (step.celebrate) {
      this.ui.showCelebration(this.character.group.position);
    }
  }

  // ── Spawn a single object with from→to animation ──
  _spawnAnimated(spawnDef) {
    const obj = this.world.spawnObject({
      id: spawnDef.id,
      type: spawnDef.type || 'cylinder',
      position: spawnDef.from,
      color: spawnDef.color,
      size: spawnDef.size,
      radius: spawnDef.size ? spawnDef.size[0] : undefined,
      radiusTop: spawnDef.size ? spawnDef.size[0] : undefined,
      radiusBottom: spawnDef.size ? spawnDef.size[1] : undefined,
      height: spawnDef.size ? spawnDef.size[2] : undefined
    });

    if (obj) {
      const from = new THREE.Vector3(spawnDef.from[0], spawnDef.from[1], spawnDef.from[2]);
      const to = new THREE.Vector3(spawnDef.to[0], spawnDef.to[1], spawnDef.to[2]);
      obj.position.copy(from);

      this.activeSpawns.push({
        object: obj,
        from: from,
        to: to,
        progress: 0
      });
    }
  }

  // ── Update each frame — advances animations and timers ──
  update(delta) {
    if (!this.isPlaying) return;

    const step = this.steps[this.currentStep];
    if (!step) return;

    this.stepTimer += delta;
    const duration = step.duration || 2.0;
    const t = Math.min(this.stepTimer / duration, 1);

    // Animate spawned objects from→to with ease-out
    this.activeSpawns.forEach(spawn => {
      spawn.progress = Math.min(spawn.progress + delta / duration, 1);
      const e = easeOut(spawn.progress);
      spawn.object.position.lerpVectors(spawn.from, spawn.to, e);
    });

    // Handle sequential spawning (one by one)
    if (this.sequentialSpawns.length > 0 && this.seqIndex < this.sequentialSpawns.length) {
      this.seqDelay += delta;
      const staggerTime = duration / this.sequentialSpawns.length;
      if (this.seqDelay >= staggerTime) {
        this.seqDelay = 0;
        this._spawnAnimated(this.sequentialSpawns[this.seqIndex]);
        this.seqIndex++;
      }
    }

    // Animate spawnAndMove
    if (this.spawnAndMoveData) {
      const data = this.spawnAndMoveData;
      data.progress = Math.min(data.progress + delta / duration, 1);
      const e = easeOut(data.progress);
      data.object.position.lerpVectors(data.from, data.to, e);
    }

    // Animate moveObject
    if (this.moveObjectData) {
      const data = this.moveObjectData;
      data.progress = Math.min(data.progress + delta / duration, 1);
      const e = easeOut(data.progress);
      data.object.position.lerpVectors(data.from, data.to, e);
    }

    // Move character toward target
    if (this.moveTarget) {
      const charPos = this.character.group.position;
      const dir = new THREE.Vector3().subVectors(this.moveTarget, charPos);
      const dist = dir.length();
      if (dist > 0.1) {
        dir.normalize();
        const speed = 3.0;
        charPos.add(dir.multiplyScalar(Math.min(speed * delta, dist)));
        // Face movement direction
        this.character.group.rotation.y = Math.atan2(dir.x, dir.z);
      }
    }

    // When the step's duration is up, move to the next step
    if (this.stepTimer >= duration) {
      this._nextStep();
    }
  }
}
