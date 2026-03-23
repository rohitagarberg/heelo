// ═══════════════════════════════════════
// character.js — Pixar-style toddler character
// Built entirely from Three.js primitives
// ═══════════════════════════════════════

import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';
import { buildMaterial } from './utils.js';

// Color palette for the character
const SKIN = '#ffcc99';
const HAIR_COLOR = '#5d4037';
const SHIRT_COLOR = '#ff9800';
const TROUSER_COLOR = '#42a5f5';
const SHOE_COLOR = '#ef5350';
const EYE_WHITE = '#ffffff';
const PUPIL_COLOR = '#2c2c2c';
const CHEEK_COLOR = '#ff8a80';
const BACKPACK_COLOR = '#ff9800';
const BELLY_HIGHLIGHT = '#ffb74d';

export class Character {
  constructor(threeScene) {
    this.scene = threeScene;
    this.group = new THREE.Group();
    this.time = 0;
    this.animation = 'idle';
    this.blinkTimer = 0;
    this.isBlinking = false;

    // Store body part references for animation
    this.parts = {};

    this._build();
    this.scene.add(this.group);
  }

  // ── Build the entire character from primitives ──
  _build() {
    // === HEAD ===
    const headGeo = new THREE.SphereGeometry(0.55, 16, 16);
    const headMat = buildMaterial(SKIN);
    this.parts.head = new THREE.Mesh(headGeo, headMat);
    this.parts.head.position.set(0, 2.15, 0);
    this.parts.head.castShadow = true;
    this.group.add(this.parts.head);

    // === EYES ===
    // Left eye
    this.parts.leftEye = this._buildEye(-0.2, 2.25, 0.42);
    // Right eye
    this.parts.rightEye = this._buildEye(0.2, 2.25, 0.42);

    // === CHEEKS (pink blush) ===
    const cheekGeo = new THREE.SphereGeometry(0.12, 8, 8);
    const cheekMat = buildMaterial(CHEEK_COLOR);
    cheekMat.transparent = true;
    cheekMat.opacity = 0.5;

    const leftCheek = new THREE.Mesh(cheekGeo, cheekMat);
    leftCheek.position.set(-0.35, 2.05, 0.38);
    leftCheek.scale.set(1, 0.7, 0.5);
    this.group.add(leftCheek);

    const rightCheek = new THREE.Mesh(cheekGeo.clone(), cheekMat.clone());
    rightCheek.material.transparent = true;
    rightCheek.material.opacity = 0.5;
    rightCheek.position.set(0.35, 2.05, 0.38);
    rightCheek.scale.set(1, 0.7, 0.5);
    this.group.add(rightCheek);

    // === SMILE (torus arc) ===
    const smileGeo = new THREE.TorusGeometry(0.12, 0.025, 8, 12, Math.PI);
    const smileMat = buildMaterial('#e65100');
    this.parts.smile = new THREE.Mesh(smileGeo, smileMat);
    this.parts.smile.position.set(0, 1.98, 0.48);
    this.parts.smile.rotation.x = Math.PI; // flip so it curves up as a smile
    this.group.add(this.parts.smile);

    // === HAIR ===
    const hairBaseGeo = new THREE.SphereGeometry(0.58, 16, 16);
    const hairMat = buildMaterial(HAIR_COLOR);
    const hairBase = new THREE.Mesh(hairBaseGeo, hairMat);
    hairBase.position.set(0, 2.3, -0.05);
    hairBase.scale.set(1, 0.85, 1);
    hairBase.castShadow = true;
    this.group.add(hairBase);

    // Hair tufts on top
    for (let i = 0; i < 3; i++) {
      const tuftGeo = new THREE.SphereGeometry(0.18, 8, 8);
      const tuft = new THREE.Mesh(tuftGeo, hairMat.clone());
      const angle = (i - 1) * 0.4;
      tuft.position.set(Math.sin(angle) * 0.2, 2.75 + Math.cos(angle) * 0.05, -0.05);
      tuft.castShadow = true;
      this.group.add(tuft);
    }

    // === BODY (chubby oval) ===
    const bodyGeo = new THREE.SphereGeometry(0.55, 16, 16);
    const bodyMat = buildMaterial(SHIRT_COLOR);
    this.parts.body = new THREE.Mesh(bodyGeo, bodyMat);
    this.parts.body.position.set(0, 1.3, 0);
    this.parts.body.scale.set(1, 1.2, 0.9);
    this.parts.body.castShadow = true;
    this.group.add(this.parts.body);

    // Belly highlight
    const bellyGeo = new THREE.SphereGeometry(0.2, 8, 8);
    const bellyMat = buildMaterial(BELLY_HIGHLIGHT);
    const belly = new THREE.Mesh(bellyGeo, bellyMat);
    belly.position.set(0, 1.2, 0.4);
    belly.scale.set(1, 1.2, 0.5);
    this.group.add(belly);

    // === ARMS ===
    const armGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.55, 8);
    const armMat = buildMaterial(SKIN);

    // Left arm pivot (for animation)
    this.parts.leftArm = new THREE.Group();
    this.parts.leftArm.position.set(-0.55, 1.55, 0);
    const leftArmMesh = new THREE.Mesh(armGeo, armMat);
    leftArmMesh.position.set(0, -0.28, 0);
    leftArmMesh.castShadow = true;
    this.parts.leftArm.add(leftArmMesh);

    // Left hand
    const handGeo = new THREE.SphereGeometry(0.1, 8, 8);
    const leftHand = new THREE.Mesh(handGeo, armMat.clone());
    leftHand.position.set(0, -0.55, 0);
    this.parts.leftArm.add(leftHand);

    this.parts.leftArm.rotation.z = 0.2; // slight outward angle
    this.group.add(this.parts.leftArm);

    // Right arm pivot
    this.parts.rightArm = new THREE.Group();
    this.parts.rightArm.position.set(0.55, 1.55, 0);
    const rightArmMesh = new THREE.Mesh(armGeo.clone(), armMat.clone());
    rightArmMesh.position.set(0, -0.28, 0);
    rightArmMesh.castShadow = true;
    this.parts.rightArm.add(rightArmMesh);

    const rightHand = new THREE.Mesh(handGeo.clone(), armMat.clone());
    rightHand.position.set(0, -0.55, 0);
    this.parts.rightArm.add(rightHand);

    this.parts.rightArm.rotation.z = -0.2;
    this.group.add(this.parts.rightArm);

    // === LEGS ===
    const legGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.5, 8);
    const legMat = buildMaterial(TROUSER_COLOR);

    // Left leg pivot
    this.parts.leftLeg = new THREE.Group();
    this.parts.leftLeg.position.set(-0.2, 0.7, 0);
    const leftLegMesh = new THREE.Mesh(legGeo, legMat);
    leftLegMesh.position.set(0, -0.25, 0);
    leftLegMesh.castShadow = true;
    this.parts.leftLeg.add(leftLegMesh);
    this.group.add(this.parts.leftLeg);

    // Right leg pivot
    this.parts.rightLeg = new THREE.Group();
    this.parts.rightLeg.position.set(0.2, 0.7, 0);
    const rightLegMesh = new THREE.Mesh(legGeo.clone(), legMat.clone());
    rightLegMesh.position.set(0, -0.25, 0);
    rightLegMesh.castShadow = true;
    this.parts.rightLeg.add(rightLegMesh);
    this.group.add(this.parts.rightLeg);

    // === SHOES ===
    const shoeGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const shoeMat = buildMaterial(SHOE_COLOR);

    const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
    leftShoe.position.set(0, -0.5, 0.05);
    leftShoe.scale.set(1, 0.7, 1.4);
    leftShoe.castShadow = true;
    this.parts.leftLeg.add(leftShoe);

    const rightShoe = new THREE.Mesh(shoeGeo.clone(), shoeMat.clone());
    rightShoe.position.set(0, -0.5, 0.05);
    rightShoe.scale.set(1, 0.7, 1.4);
    rightShoe.castShadow = true;
    this.parts.rightLeg.add(rightShoe);

    // === BACKPACK ===
    const bpGeo = new THREE.BoxGeometry(0.5, 0.5, 0.25);
    const bpMat = buildMaterial(BACKPACK_COLOR);
    const backpack = new THREE.Mesh(bpGeo, bpMat);
    backpack.position.set(0, 1.35, -0.5);
    backpack.castShadow = true;
    this.group.add(backpack);

    // Backpack straps
    const strapGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.5, 4);
    const strapMat = buildMaterial('#e65100');
    const leftStrap = new THREE.Mesh(strapGeo, strapMat);
    leftStrap.position.set(-0.15, 1.45, -0.32);
    leftStrap.rotation.x = 0.2;
    this.group.add(leftStrap);

    const rightStrap = new THREE.Mesh(strapGeo.clone(), strapMat.clone());
    rightStrap.position.set(0.15, 1.45, -0.32);
    rightStrap.rotation.x = 0.2;
    this.group.add(rightStrap);

    // === DROP SHADOW (transparent circle under character) ===
    const shadowGeo = new THREE.PlaneGeometry(1.2, 1.2);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.18,
      depthWrite: false
    });
    this.parts.shadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.parts.shadow.rotation.x = -Math.PI / 2;
    this.parts.shadow.position.set(0, 0.02, 0);
    this.group.add(this.parts.shadow);
  }

  // ── Build one eye (white + pupil + shine) ──
  _buildEye(x, y, z) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(x, y, z);

    // White of the eye
    const whiteGeo = new THREE.SphereGeometry(0.1, 8, 8);
    const whiteMat = buildMaterial(EYE_WHITE);
    const white = new THREE.Mesh(whiteGeo, whiteMat);
    white.scale.set(1, 1, 0.5);
    eyeGroup.add(white);

    // Dark pupil
    const pupilGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const pupilMat = buildMaterial(PUPIL_COLOR);
    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, 0, 0.04);
    pupil.scale.set(1, 1, 0.5);
    eyeGroup.add(pupil);
    eyeGroup.userData.pupil = pupil;

    // Tiny white shine dot
    const shineGeo = new THREE.SphereGeometry(0.025, 6, 6);
    const shineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const shine = new THREE.Mesh(shineGeo, shineMat);
    shine.position.set(0.03, 0.03, 0.06);
    eyeGroup.add(shine);

    // Eyelid for blinking (starts hidden above the eye)
    const lidGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const lidMat = buildMaterial(SKIN);
    const lid = new THREE.Mesh(lidGeo, lidMat);
    lid.scale.set(1, 0.01, 0.5); // flattened, nearly invisible
    lid.position.set(0, 0.05, 0.01);
    eyeGroup.add(lid);
    eyeGroup.userData.lid = lid;

    this.group.add(eyeGroup);
    return eyeGroup;
  }

  // ── Set which animation to play ──
  setAnimation(name) {
    this.animation = name;
  }

  // ── Call every frame to update animations ──
  update(delta) {
    this.time += delta;
    const t = this.time;

    // Blinking (every ~3 seconds)
    this.blinkTimer += delta;
    if (this.blinkTimer > 3) {
      this.blinkTimer = 0;
      this.isBlinking = true;
      setTimeout(() => { this.isBlinking = false; }, 150);
    }
    const lidScale = this.isBlinking ? 1.0 : 0.01;
    if (this.parts.leftEye.userData.lid) {
      this.parts.leftEye.userData.lid.scale.y = lidScale;
    }
    if (this.parts.rightEye.userData.lid) {
      this.parts.rightEye.userData.lid.scale.y = lidScale;
    }

    // Reset rotations before applying animation
    this.parts.leftArm.rotation.x = 0;
    this.parts.rightArm.rotation.x = 0;
    this.parts.leftLeg.rotation.x = 0;
    this.parts.rightLeg.rotation.x = 0;
    this.parts.body.rotation.z = 0;
    this.parts.body.rotation.x = 0;

    switch (this.animation) {
      case 'walk':
        this._animWalk(t);
        break;
      case 'idle':
        this._animIdle(t);
        break;
      case 'celebrate':
        this._animCelebrate(t);
        break;
      case 'sit':
        this._animSit(t);
        break;
      case 'dig':
        this._animDig(t);
        break;
      case 'climb':
        this._animClimb(t);
        break;
      default:
        this._animIdle(t);
    }
  }

  // ── Walk: arms and legs swing opposite, body bounces ──
  _animWalk(t) {
    const swing = Math.sin(t * 6) * 0.5;
    this.parts.leftArm.rotation.x = swing;
    this.parts.rightArm.rotation.x = -swing;
    this.parts.leftLeg.rotation.x = -swing * 0.7;
    this.parts.rightLeg.rotation.x = swing * 0.7;
    // Slight bounce
    this.group.position.y = (this.group.position.y || 0);
    this.parts.body.position.y = 1.3 + Math.abs(Math.sin(t * 6)) * 0.06;
    this.parts.head.position.y = 2.15 + Math.abs(Math.sin(t * 6)) * 0.06;
    // Slight forward lean
    this.parts.body.rotation.x = -0.05;
  }

  // ── Idle: gentle sway, blink handled above ──
  _animIdle(t) {
    this.parts.body.rotation.z = Math.sin(t * 1.5) * 0.03;
    this.parts.leftArm.rotation.x = Math.sin(t * 1.2) * 0.05;
    this.parts.rightArm.rotation.x = Math.sin(t * 1.2 + 0.5) * 0.05;
  }

  // ── Celebrate: arms wave, body bounces fast ──
  _animCelebrate(t) {
    // Arms raised and waving
    this.parts.leftArm.rotation.x = -2.5 + Math.sin(t * 12) * 0.3;
    this.parts.rightArm.rotation.x = -2.5 + Math.sin(t * 12 + 1) * 0.3;
    this.parts.leftArm.rotation.z = 0.5 + Math.sin(t * 8) * 0.2;
    this.parts.rightArm.rotation.z = -0.5 - Math.sin(t * 8) * 0.2;
    // Fast bounce
    this.parts.body.position.y = 1.3 + Math.abs(Math.sin(t * 10)) * 0.12;
    this.parts.head.position.y = 2.15 + Math.abs(Math.sin(t * 10)) * 0.12;
  }

  // ── Sit: legs forward, body tilts back slightly ──
  _animSit(t) {
    this.parts.leftLeg.rotation.x = -1.2;
    this.parts.rightLeg.rotation.x = -1.2;
    this.parts.body.rotation.x = 0.15;
    // Gentle idle sway while sitting
    this.parts.body.rotation.z = Math.sin(t * 1.5) * 0.02;
  }

  // ── Dig: one arm swings in a digging arc ──
  _animDig(t) {
    this.parts.rightArm.rotation.x = -0.8 + Math.sin(t * 4) * 0.8;
    this.parts.body.rotation.x = -0.1 + Math.sin(t * 4) * 0.05;
    // Slight leg bend
    this.parts.leftLeg.rotation.x = -0.2;
    this.parts.rightLeg.rotation.x = -0.15;
  }

  // ── Climb: alternating arm/leg raise ──
  _animClimb(t) {
    this.parts.leftArm.rotation.x = -1.5 + Math.sin(t * 3) * 0.5;
    this.parts.rightArm.rotation.x = -1.5 + Math.sin(t * 3 + Math.PI) * 0.5;
    this.parts.leftLeg.rotation.x = Math.sin(t * 3 + Math.PI) * 0.4;
    this.parts.rightLeg.rotation.x = Math.sin(t * 3) * 0.4;
  }

  // ── Remove character from the scene and clean up ──
  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((child) => {
      if (child.geometry) child.geometry.dispose();
      if (child.material) child.material.dispose();
    });
  }
}
