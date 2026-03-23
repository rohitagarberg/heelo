/**
 * cinematics.js — Plays a sequence of cinematic steps from the scene JSON.
 * Each step can spawn objects, move the character, show story text, celebrate, etc.
 * All movements use cubic ease-out for smooth, cartoon-like motion.
 */

import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';
import { easeOut, lerp, createSparkleBurst } from './utils.js';

export class Cinematics {
  /**
   * @param {object} deps — engine dependencies
   * @param {THREE.Scene} deps.scene
   * @param {import('./world.js').World} deps.world
   * @param {import('./character.js').Character} deps.character
   * @param {import('./ui.js').UI} deps.ui
   */
  constructor({ scene, world, character, ui }) {
    this.scene = scene;
    this.world = world;
    this.character = character;
    this.ui = ui;

    // Active cinematic state
    this.steps = [];           // array of cinematic step objects
    this.currentStep = -1;     // index of current step
    this.stepTimer = 0;        // time elapsed in current step
    this.isPlaying = false;
    this.onComplete = null;    // callback when cinematic finishes

    // Active tweens for object/character movement
    this._tweens = [];
    // Active sparkle bursts
    this._sparkles = [];
  }

  /**
   * Start playing a cinematic sequence.
   * @param {Array} steps — array of cinematic step objects from scene JSON
   * @param {Function} onComplete — called when the last step finishes
   */
  play(steps, onComplete) {
    this.steps = steps;
    this.currentStep = -1;
    this.isPlaying = true;
    this.onComplete = onComplete;
    this._advanceStep();
  }

  /** Stop the cinematic */
  stop() {
    this.isPlaying = false;
    this._tweens = [];
  }

  /** Called every frame by the engine */
  update(delta) {
    if (!this.isPlaying) return;

    this.stepTimer += delta;

    // Update all active tweens
    this._updateTweens(delta);

    // Update sparkle bursts
    for (let i = this._sparkles.length - 1; i >= 0; i--) {
      this._sparkles[i].update(delta);
      if (this._sparkles[i].isDone()) {
        this._sparkles[i].dispose();
        this._sparkles.splice(i, 1);
      }
    }

    // Check if current step duration has elapsed
    const step = this.steps[this.currentStep];
    if (step && this.stepTimer >= step.duration) {
      this._advanceStep();
    }
  }

  // ─── Step management ─────────────────────────────────────────

  _advanceStep() {
    this.currentStep++;
    this.stepTimer = 0;
    this._tweens = [];

    // If we've run out of steps, the cinematic is complete
    if (this.currentStep >= this.steps.length) {
      this.isPlaying = false;
      if (this.onComplete) this.onComplete();
      return;
    }

    const step = this.steps[this.currentStep];

    // ── Story text ──
    if (step.story) {
      this.ui.setText(step.story);
    }

    // ── Character animation ──
    if (step.characterAnimation) {
      this.character.setAnimation(step.characterAnimation);
    }

    // ── Spawn objects ──
    if (step.spawn && step.spawn.length > 0) {
      if (step.spawnSequential) {
        // Stagger spawns evenly across the step duration
        const interval = step.duration / step.spawn.length;
        step.spawn.forEach((spawnDef, i) => {
          setTimeout(() => this._spawnAnimated(spawnDef), i * interval * 1000);
        });
      } else {
        // Spawn all at once
        for (const spawnDef of step.spawn) {
          this._spawnAnimated(spawnDef);
        }
      }
    }

    // ── Spawn and move (single object) ──
    if (step.spawnAndMove) {
      this._spawnAndMove(step.spawnAndMove);
    }

    // ── Move existing object ──
    if (step.moveObject) {
      this._moveExistingObject(step.moveObject);
    }

    // ── Move character to position ──
    if (step.moveCharacterTo) {
      const target = step.moveCharacterTo;
      const start = this.character.group.position.clone();
      this._tweens.push({
        elapsed: 0,
        duration: step.duration * 0.9, // finish slightly before step ends
        update: (t) => {
          const e = easeOut(t);
          this.character.group.position.x = lerp(start.x, target[0], e);
          this.character.group.position.y = lerp(start.y, target[1], e);
          this.character.group.position.z = lerp(start.z, target[2], e);
        }
      });
    }

    // ── Hide character (for vehicle scenes) ──
    if (step.hideCharacter) {
      this.character.group.visible = false;
    }

    // ── Show character at position ──
    if (step.showCharacterAt) {
      const pos = step.showCharacterAt;
      this.character.group.position.set(pos[0], pos[1], pos[2]);
      this.character.group.visible = true;
    }

    // ── Celebration effects ──
    if (step.celebrate) {
      // Sparkle burst from character
      const charPos = this.character.group.position.clone();
      charPos.y += 2; // burst from above head
      const sparkle = createSparkleBurst(charPos, this.scene);
      this._sparkles.push(sparkle);

      // Emoji pop on screen
      this.ui.showCelebrationEmoji('🎉');
    }
  }

  // ─── Spawn an object and animate it from→to ─────────────────

  _spawnAnimated(spawnDef) {
    // Determine type — if it's a prefab name, use that
    const def = {
      type: spawnDef.prefab || spawnDef.type,
      id: spawnDef.id,
      position: spawnDef.from,
      color: spawnDef.color,
      size: spawnDef.size,
      scale: spawnDef.scale
    };

    // Handle cylinder size [radiusTop, radiusBottom, height]
    if (spawnDef.type === 'cylinder' && spawnDef.size) {
      def.radiusTop = spawnDef.size[0];
      def.radiusBottom = spawnDef.size[1];
      def.height = spawnDef.size[2];
    }
    // Handle box size [w, h, d]
    if (spawnDef.type === 'box' && spawnDef.size) {
      def.size = spawnDef.size;
    }

    const obj = this.world.spawnObject(def);
    if (!obj) return;

    // Store by id
    if (spawnDef.id) {
      this.world.objectMap.set(spawnDef.id, obj);
    }

    // If there's a "to" position, animate from → to
    if (spawnDef.to) {
      const from = new THREE.Vector3(spawnDef.from[0], spawnDef.from[1], spawnDef.from[2]);
      const to = new THREE.Vector3(spawnDef.to[0], spawnDef.to[1], spawnDef.to[2]);
      const dur = 1.0; // animate over 1 second

      this._tweens.push({
        elapsed: 0,
        duration: dur,
        update: (t) => {
          const e = easeOut(t);
          obj.position.lerpVectors(from, to, e);
        }
      });
    }
  }

  // ─── Spawn and move in one step ──────────────────────────────

  _spawnAndMove(spawnDef) {
    const def = {
      type: spawnDef.prefab || spawnDef.type,
      id: spawnDef.id,
      position: spawnDef.from,
      color: spawnDef.color,
      scale: spawnDef.scale
    };

    const obj = this.world.spawnObject(def);
    if (!obj) return;

    if (spawnDef.id) {
      this.world.objectMap.set(spawnDef.id, obj);
    }

    if (spawnDef.to) {
      const from = new THREE.Vector3(spawnDef.from[0], spawnDef.from[1], spawnDef.from[2]);
      const to = new THREE.Vector3(spawnDef.to[0], spawnDef.to[1], spawnDef.to[2]);
      const step = this.steps[this.currentStep];
      const dur = step ? step.duration * 0.9 : 2.0;

      this._tweens.push({
        elapsed: 0,
        duration: dur,
        update: (t) => {
          const e = easeOut(t);
          obj.position.lerpVectors(from, to, e);
        }
      });
    }
  }

  // ─── Move an already-existing object ─────────────────────────

  _moveExistingObject(moveDef) {
    const obj = this.world.objectMap.get(moveDef.id);
    if (!obj) {
      console.warn(`moveObject: object "${moveDef.id}" not found`);
      return;
    }

    const from = obj.position.clone();
    const to = new THREE.Vector3(moveDef.to[0], moveDef.to[1], moveDef.to[2]);
    const step = this.steps[this.currentStep];
    const dur = step ? step.duration * 0.9 : 2.0;

    this._tweens.push({
      elapsed: 0,
      duration: dur,
      update: (t) => {
        const e = easeOut(t);
        obj.position.lerpVectors(from, to, e);
      }
    });
  }

  // ─── Tween system ────────────────────────────────────────────

  _updateTweens(delta) {
    for (let i = this._tweens.length - 1; i >= 0; i--) {
      const tw = this._tweens[i];
      tw.elapsed += delta;
      const t = Math.min(tw.elapsed / tw.duration, 1);
      tw.update(t);
      if (t >= 1) {
        this._tweens.splice(i, 1);
      }
    }
  }
}
