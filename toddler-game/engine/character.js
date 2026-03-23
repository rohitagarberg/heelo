/**
 * character.js — Pixar-style toddler character built from primitives.
 * All body parts use MeshToonMaterial for cartoon look.
 * Animations are driven by sin(time) — no animation library needed.
 */

import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';
import { buildMaterial, degreesToRadians } from './utils.js';

// ─── Color palette for the character ────────────────────────────
const SKIN     = '#ffcc99';
const HAIR     = '#5d4037';
const SHIRT    = '#ff9800';
const TROUSERS = '#42a5f5';
const SHOES    = '#ef5350';
const EYE_WHITE = '#ffffff';
const PUPIL    = '#263238';
const CHEEK    = '#f48fb1';
const BACKPACK = '#ff9800';
const STRAP    = '#e65100';
const BELLY    = '#ffb74d';

export class Character {
  /**
   * @param {THREE.Scene} scene — the Three.js scene to add the character to
   */
  constructor(scene) {
    // Root group — move this to reposition the character
    this.group = new THREE.Group();
    this.group.castShadow = true;
    scene.add(this.group);

    // Store body parts so we can animate them
    this.parts = {};

    // Current animation name and time accumulator
    this.animation = 'idle';
    this.time = 0;
    this.blinkTimer = 0;

    // Build every body part
    this._build();

    // Drop shadow circle beneath the character
    this._buildShadow();
  }

  // ─── Build the character from primitives ────────────────────

  _build() {
    // --- Head ---
    const head = this._makeSphere(0.45, SKIN);
    head.position.set(0, 2.35, 0);
    this.parts.head = head;

    // --- Eyes ---
    const eyeGroup = new THREE.Group();

    // Left eye
    const leftEyeWhite = this._makeSphere(0.12, EYE_WHITE);
    leftEyeWhite.position.set(-0.15, 2.42, 0.38);
    eyeGroup.add(leftEyeWhite);
    const leftPupil = this._makeSphere(0.06, PUPIL);
    leftPupil.position.set(-0.15, 2.42, 0.46);
    eyeGroup.add(leftPupil);
    const leftShine = this._makeSphere(0.025, '#ffffff');
    leftShine.position.set(-0.12, 2.45, 0.49);
    eyeGroup.add(leftShine);

    // Right eye
    const rightEyeWhite = this._makeSphere(0.12, EYE_WHITE);
    rightEyeWhite.position.set(0.15, 2.42, 0.38);
    eyeGroup.add(rightEyeWhite);
    const rightPupil = this._makeSphere(0.06, PUPIL);
    rightPupil.position.set(0.15, 2.42, 0.46);
    eyeGroup.add(rightPupil);
    const rightShine = this._makeSphere(0.025, '#ffffff');
    rightShine.position.set(0.18, 2.45, 0.49);
    eyeGroup.add(rightShine);

    this.parts.eyeGroup = eyeGroup;
    this.parts.leftEyeWhite = leftEyeWhite;
    this.parts.rightEyeWhite = rightEyeWhite;
    this.parts.leftPupil = leftPupil;
    this.parts.rightPupil = rightPupil;

    // Eyelids (hidden by default, shown during blink)
    const leftLid = this._makeSphere(0.13, SKIN);
    leftLid.position.copy(leftEyeWhite.position);
    leftLid.visible = false;
    eyeGroup.add(leftLid);
    this.parts.leftLid = leftLid;

    const rightLid = this._makeSphere(0.13, SKIN);
    rightLid.position.copy(rightEyeWhite.position);
    rightLid.visible = false;
    eyeGroup.add(rightLid);
    this.parts.rightLid = rightLid;

    // --- Cheeks ---
    const leftCheek = this._makeSphere(0.1, CHEEK);
    leftCheek.scale.set(1, 0.6, 0.5);
    leftCheek.position.set(-0.3, 2.25, 0.32);
    eyeGroup.add(leftCheek);

    const rightCheek = this._makeSphere(0.1, CHEEK);
    rightCheek.scale.set(1, 0.6, 0.5);
    rightCheek.position.set(0.3, 2.25, 0.32);
    eyeGroup.add(rightCheek);

    // --- Smile ---
    const smileGeo = new THREE.TorusGeometry(0.12, 0.02, 8, 16, Math.PI);
    const smileMat = buildMaterial('#e65100');
    const smile = new THREE.Mesh(smileGeo, smileMat);
    smile.position.set(0, 2.2, 0.4);
    smile.rotation.x = Math.PI;
    eyeGroup.add(smile);

    // --- Hair ---
    const hairBase = this._makeSphere(0.48, HAIR);
    hairBase.position.set(0, 2.55, -0.05);
    hairBase.scale.set(1, 0.7, 1);
    this.group.add(hairBase);

    // Hair tufts on top
    for (let i = -1; i <= 1; i++) {
      const tuft = this._makeSphere(0.14, HAIR);
      tuft.position.set(i * 0.15, 2.85, -0.05 + Math.abs(i) * 0.05);
      this.group.add(tuft);
    }

    // --- Body (chubby oval) ---
    const body = this._makeSphere(0.5, SHIRT);
    body.scale.set(1, 1.2, 0.85);
    body.position.set(0, 1.45, 0);
    this.parts.body = body;

    // Belly highlight
    const belly = this._makeSphere(0.2, BELLY);
    belly.position.set(0, 1.35, 0.35);
    belly.scale.set(1, 1.1, 0.5);
    this.group.add(belly);

    // --- Arms ---
    // Left arm
    const leftArmPivot = new THREE.Group();
    leftArmPivot.position.set(-0.5, 1.75, 0);
    const leftArm = this._makeCylinder(0.09, 0.08, 0.55, SKIN);
    leftArm.position.set(0, -0.3, 0);
    leftArmPivot.add(leftArm);
    // Left hand
    const leftHand = this._makeSphere(0.1, SKIN);
    leftHand.position.set(0, -0.6, 0);
    leftArmPivot.add(leftHand);
    leftArmPivot.rotation.z = degreesToRadians(15);
    this.parts.leftArm = leftArmPivot;
    this.group.add(leftArmPivot);

    // Right arm
    const rightArmPivot = new THREE.Group();
    rightArmPivot.position.set(0.5, 1.75, 0);
    const rightArm = this._makeCylinder(0.09, 0.08, 0.55, SKIN);
    rightArm.position.set(0, -0.3, 0);
    rightArmPivot.add(rightArm);
    const rightHand = this._makeSphere(0.1, SKIN);
    rightHand.position.set(0, -0.6, 0);
    rightArmPivot.add(rightHand);
    rightArmPivot.rotation.z = degreesToRadians(-15);
    this.parts.rightArm = rightArmPivot;
    this.group.add(rightArmPivot);

    // --- Legs ---
    // Left leg
    const leftLegPivot = new THREE.Group();
    leftLegPivot.position.set(-0.18, 0.9, 0);
    const leftLeg = this._makeCylinder(0.1, 0.1, 0.5, TROUSERS);
    leftLeg.position.set(0, -0.25, 0);
    leftLegPivot.add(leftLeg);
    // Left shoe
    const leftShoe = this._makeSphere(0.13, SHOES);
    leftShoe.scale.set(1, 0.7, 1.4);
    leftShoe.position.set(0, -0.55, 0.05);
    leftLegPivot.add(leftShoe);
    this.parts.leftLeg = leftLegPivot;
    this.group.add(leftLegPivot);

    // Right leg
    const rightLegPivot = new THREE.Group();
    rightLegPivot.position.set(0.18, 0.9, 0);
    const rightLeg = this._makeCylinder(0.1, 0.1, 0.5, TROUSERS);
    rightLeg.position.set(0, -0.25, 0);
    rightLegPivot.add(rightLeg);
    const rightShoe = this._makeSphere(0.13, SHOES);
    rightShoe.scale.set(1, 0.7, 1.4);
    rightShoe.position.set(0, -0.55, 0.05);
    rightLegPivot.add(rightShoe);
    this.parts.rightLeg = rightLegPivot;
    this.group.add(rightLegPivot);

    // --- Backpack ---
    const backpack = this._makeBox(0.35, 0.4, 0.2, BACKPACK);
    backpack.position.set(0, 1.55, -0.4);
    this.group.add(backpack);
    // Straps
    const leftStrap = this._makeBox(0.06, 0.3, 0.05, STRAP);
    leftStrap.position.set(-0.12, 1.7, -0.25);
    this.group.add(leftStrap);
    const rightStrap = this._makeBox(0.06, 0.3, 0.05, STRAP);
    rightStrap.position.set(0.12, 1.7, -0.25);
    this.group.add(rightStrap);

    // Add head and eye group last so they render on top
    this.group.add(head);
    this.group.add(eyeGroup);
  }

  // ─── Drop shadow ──────────────────────────────────────────────

  _buildShadow() {
    const geo = new THREE.PlaneGeometry(1.0, 1.0);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.18,
      depthWrite: false
    });
    const shadow = new THREE.Mesh(geo, mat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    this.group.add(shadow);
    this.parts.shadow = shadow;
  }

  // ─── Primitive helpers ────────────────────────────────────────

  _makeSphere(radius, color) {
    const geo = new THREE.SphereGeometry(radius, 16, 12);
    const mat = buildMaterial(color);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  }

  _makeCylinder(rTop, rBottom, height, color) {
    const geo = new THREE.CylinderGeometry(rTop, rBottom, height, 12);
    const mat = buildMaterial(color);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  }

  _makeBox(w, h, d, color) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = buildMaterial(color);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  }

  // ─── Animation control ───────────────────────────────────────

  /** Set the active animation: 'walk', 'idle', 'celebrate', 'sit', 'dig', 'climb' */
  setAnimation(name) {
    if (this.animation !== name) {
      this.animation = name;
      this.time = 0;
    }
  }

  /** Call every frame with delta time in seconds */
  update(delta) {
    this.time += delta;
    const t = this.time;

    // Blink timer (every ~3 seconds)
    this.blinkTimer += delta;
    const isBlinking = this.blinkTimer > 3.0 && this.blinkTimer < 3.15;
    if (this.blinkTimer > 3.15) this.blinkTimer = 0;
    this.parts.leftLid.visible = isBlinking;
    this.parts.rightLid.visible = isBlinking;

    switch (this.animation) {
      case 'walk':    this._animWalk(t); break;
      case 'idle':    this._animIdle(t); break;
      case 'celebrate': this._animCelebrate(t); break;
      case 'sit':     this._animSit(t); break;
      case 'dig':     this._animDig(t); break;
      case 'climb':   this._animClimb(t); break;
      default:        this._animIdle(t); break;
    }
  }

  // ─── Individual animations ───────────────────────────────────

  /** Walk: legs/arms swing, body bounces, slight lean */
  _animWalk(t) {
    const speed = 6;
    const swing = Math.sin(t * speed);

    // Legs swing opposite to each other
    this.parts.leftLeg.rotation.x = swing * 0.4;
    this.parts.rightLeg.rotation.x = -swing * 0.4;

    // Arms swing opposite to legs
    this.parts.leftArm.rotation.x = -swing * 0.35;
    this.parts.rightArm.rotation.x = swing * 0.35;

    // Body bounces slightly
    this.parts.body.position.y = 1.45 + Math.abs(Math.sin(t * speed * 2)) * 0.04;
    this.parts.head.position.y = 2.35 + Math.abs(Math.sin(t * speed * 2)) * 0.04;

    // Slight forward lean
    this.group.rotation.x = degreesToRadians(3);

    // Reset any sit/other transforms
    this.parts.leftArm.rotation.z = degreesToRadians(15);
    this.parts.rightArm.rotation.z = degreesToRadians(-15);
  }

  /** Idle: gentle sway, occasional blink */
  _animIdle(t) {
    const sway = Math.sin(t * 1.5) * 0.03;

    // Gentle sway
    this.group.rotation.z = sway;
    this.group.rotation.x = 0;

    // Reset limbs to neutral
    this.parts.leftLeg.rotation.x = 0;
    this.parts.rightLeg.rotation.x = 0;
    this.parts.leftArm.rotation.x = 0;
    this.parts.rightArm.rotation.x = 0;
    this.parts.leftArm.rotation.z = degreesToRadians(15);
    this.parts.rightArm.rotation.z = degreesToRadians(-15);
    this.parts.body.position.y = 1.45;
    this.parts.head.position.y = 2.35;
  }

  /** Celebrate: arms raise and wave, body bounces fast */
  _animCelebrate(t) {
    const speed = 10;
    this.group.rotation.x = 0;
    this.group.rotation.z = 0;

    // Arms raise up and wave
    this.parts.leftArm.rotation.z = degreesToRadians(150) + Math.sin(t * speed) * 0.3;
    this.parts.rightArm.rotation.z = degreesToRadians(-150) + Math.sin(t * speed + 1) * 0.3;
    this.parts.leftArm.rotation.x = 0;
    this.parts.rightArm.rotation.x = 0;

    // Body bounces fast
    const bounce = Math.abs(Math.sin(t * speed)) * 0.1;
    this.parts.body.position.y = 1.45 + bounce;
    this.parts.head.position.y = 2.35 + bounce;

    // Legs neutral
    this.parts.leftLeg.rotation.x = 0;
    this.parts.rightLeg.rotation.x = 0;
  }

  /** Sit: legs forward, body tilts back slightly */
  _animSit(t) {
    this.group.rotation.x = degreesToRadians(-5);
    this.group.rotation.z = 0;

    // Legs extend forward
    this.parts.leftLeg.rotation.x = degreesToRadians(-70);
    this.parts.rightLeg.rotation.x = degreesToRadians(-70);

    // Arms rest at sides
    this.parts.leftArm.rotation.x = degreesToRadians(-20);
    this.parts.rightArm.rotation.x = degreesToRadians(-20);
    this.parts.leftArm.rotation.z = degreesToRadians(25);
    this.parts.rightArm.rotation.z = degreesToRadians(-25);

    this.parts.body.position.y = 1.45;
    this.parts.head.position.y = 2.35;
  }

  /** Dig: one arm swings in a digging arc */
  _animDig(t) {
    const speed = 4;
    this.group.rotation.x = degreesToRadians(10);
    this.group.rotation.z = 0;

    // Right arm digs
    this.parts.rightArm.rotation.x = degreesToRadians(-40) + Math.sin(t * speed) * 0.6;
    this.parts.rightArm.rotation.z = degreesToRadians(-15);

    // Left arm steady
    this.parts.leftArm.rotation.x = degreesToRadians(-10);
    this.parts.leftArm.rotation.z = degreesToRadians(20);

    // Slight body bob
    this.parts.body.position.y = 1.45 + Math.sin(t * speed) * 0.02;
    this.parts.head.position.y = 2.35 + Math.sin(t * speed) * 0.02;

    this.parts.leftLeg.rotation.x = 0;
    this.parts.rightLeg.rotation.x = 0;
  }

  /** Climb: alternating arm/leg raise */
  _animClimb(t) {
    const speed = 4;
    const phase = Math.sin(t * speed);
    this.group.rotation.x = degreesToRadians(5);
    this.group.rotation.z = 0;

    // Alternating limbs
    this.parts.leftArm.rotation.x = -phase * 0.6 - 0.3;
    this.parts.rightArm.rotation.x = phase * 0.6 - 0.3;
    this.parts.leftLeg.rotation.x = phase * 0.4;
    this.parts.rightLeg.rotation.x = -phase * 0.4;

    this.parts.leftArm.rotation.z = degreesToRadians(15);
    this.parts.rightArm.rotation.z = degreesToRadians(-15);

    // Slight upward bob
    this.parts.body.position.y = 1.45 + Math.abs(phase) * 0.04;
    this.parts.head.position.y = 2.35 + Math.abs(phase) * 0.04;
  }
}
