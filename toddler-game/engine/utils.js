/**
 * utils.js — Helper functions used across the engine.
 * Pure math utilities, color helpers, material builder, and sparkle effects.
 */

import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';

// ─── Math helpers ───────────────────────────────────────────────

/** Linear interpolation between a and b by factor t (0–1) */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Cubic ease-out: fast start, gentle stop */
export function easeOut(t) {
  return 1 - Math.pow(1 - t, 3);
}

/** Smooth-step ease in-out */
export function easeInOut(t) {
  return t * t * (3 - 2 * t);
}

/** Random float between a and b */
export function randomBetween(a, b) {
  return a + Math.random() * (b - a);
}

/** Clamp val between min and max */
export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/** Convert degrees to radians */
export function degreesToRadians(d) {
  return d * (Math.PI / 180);
}

// ─── Color helpers ──────────────────────────────────────────────

/** Convert a hex string like "#ff0000" to a THREE.Color */
export function hexToThreeColor(hex) {
  return new THREE.Color(hex);
}

// ─── Material builder ───────────────────────────────────────────

/**
 * Build a cartoon material.
 * Tries MeshToonMaterial first (Pixar flat look).
 * Falls back to MeshLambertMaterial if toon shading is unavailable.
 */
export function buildMaterial(color, type = 'toon') {
  const col = new THREE.Color(color);
  if (type === 'toon') {
    try {
      return new THREE.MeshToonMaterial({ color: col });
    } catch (_e) {
      // Fallback if toon material is not supported
      return new THREE.MeshLambertMaterial({ color: col });
    }
  }
  return new THREE.MeshLambertMaterial({ color: col });
}

// ─── Sparkle burst (3D confetti particles) ──────────────────────

/**
 * Create a burst of colorful octahedron particles at a world position.
 * Returns { group, update(delta), isDone() } — add group to scene,
 * call update each frame, remove when isDone() returns true.
 */
export function createSparkleBurst(position, scene) {
  const group = new THREE.Group();
  group.position.copy(position);
  scene.add(group);

  const colors = ['#ff4081', '#ffeb3b', '#4fc3f7', '#69f0ae', '#ce93d8'];
  const particles = [];

  for (let i = 0; i < 20; i++) {
    const geo = new THREE.OctahedronGeometry(randomBetween(0.08, 0.18), 0);
    const mat = buildMaterial(colors[i % colors.length]);
    const mesh = new THREE.Mesh(geo, mat);

    // Random outward velocity
    mesh.userData.vel = new THREE.Vector3(
      randomBetween(-3, 3),
      randomBetween(3, 7),
      randomBetween(-3, 3)
    );
    mesh.userData.life = 0;
    group.add(mesh);
    particles.push(mesh);
  }

  let elapsed = 0;
  const lifetime = 2.0; // seconds

  return {
    group,
    update(delta) {
      elapsed += delta;
      const progress = clamp(elapsed / lifetime, 0, 1);

      for (const p of particles) {
        p.userData.life += delta;
        // Move outward
        p.position.x += p.userData.vel.x * delta;
        p.position.y += p.userData.vel.y * delta;
        p.position.z += p.userData.vel.z * delta;
        // Gravity pulls down
        p.userData.vel.y -= 9.8 * delta;
        // Spin
        p.rotation.x += delta * 4;
        p.rotation.z += delta * 3;
        // Fade out by shrinking
        const fade = 1 - progress;
        p.scale.setScalar(fade);
      }
    },
    isDone() {
      return elapsed >= lifetime;
    },
    dispose() {
      for (const p of particles) {
        p.geometry.dispose();
        p.material.dispose();
      }
      scene.remove(group);
    }
  };
}
