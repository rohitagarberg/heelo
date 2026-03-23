// ═══════════════════════════════════════
// utils.js — Helper functions used across the engine
// ═══════════════════════════════════════

import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';

// Linear interpolation between two values
// a=start, b=end, t=progress (0→1)
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Cubic ease-out: starts fast, slows down at the end
// Great for objects sliding into place
export function easeOut(t) {
  return 1 - Math.pow(1 - t, 3);
}

// Smooth ease in AND out (smoothstep)
// Good for gentle camera moves
export function easeInOut(t) {
  return t * t * (3 - 2 * t);
}

// Turn a hex color string like "#ff0000" into a THREE.Color
export function hexToThreeColor(hex) {
  return new THREE.Color(hex);
}

// Random float between a and b
export function randomBetween(a, b) {
  return a + Math.random() * (b - a);
}

// Clamp a value so it stays between min and max
export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

// Convert degrees to radians (Three.js uses radians)
export function degreesToRadians(d) {
  return d * (Math.PI / 180);
}

// Build a cartoon-style material with the given color
// Tries MeshToonMaterial first, falls back to MeshLambertMaterial
export function buildMaterial(color, type = 'toon') {
  const col = new THREE.Color(color);
  if (type === 'toon') {
    try {
      return new THREE.MeshToonMaterial({ color: col });
    } catch (e) {
      // Fallback if MeshToonMaterial is not supported
      return new THREE.MeshLambertMaterial({ color: col });
    }
  }
  return new THREE.MeshLambertMaterial({ color: col });
}

// Create a sparkle burst — 20 tiny octahedron particles
// that fly outward from a position and fade out
export function createSparkleBurst(scene, position) {
  const colors = ['#ffeb3b', '#ff4081', '#40c4ff', '#69f0ae', '#ff6e40'];
  const particles = [];

  for (let i = 0; i < 20; i++) {
    const geo = new THREE.OctahedronGeometry(0.15, 0);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colors[i % colors.length]),
      transparent: true,
      opacity: 1
    });
    const mesh = new THREE.Mesh(geo, mat);

    // Start at the burst position
    mesh.position.set(position.x, position.y + 1.5, position.z);

    // Each particle flies in a random direction
    const angle = (i / 20) * Math.PI * 2;
    const speed = randomBetween(3, 7);
    mesh.userData.velocity = new THREE.Vector3(
      Math.cos(angle) * speed * randomBetween(0.5, 1),
      randomBetween(4, 8),
      Math.sin(angle) * speed * randomBetween(0.5, 1)
    );
    mesh.userData.life = 0;
    mesh.userData.maxLife = randomBetween(1.5, 2.5);

    scene.add(mesh);
    particles.push(mesh);
  }

  return particles;
}

// Update sparkle particles each frame — apply gravity and fade out
export function updateSparkles(scene, particles, delta) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.userData.life += delta;

    // Gravity pulls particles down
    p.userData.velocity.y -= 12 * delta;

    // Move the particle
    p.position.x += p.userData.velocity.x * delta;
    p.position.y += p.userData.velocity.y * delta;
    p.position.z += p.userData.velocity.z * delta;

    // Spin for visual flair
    p.rotation.x += delta * 5;
    p.rotation.y += delta * 3;

    // Fade out over lifetime
    const progress = p.userData.life / p.userData.maxLife;
    p.material.opacity = 1 - progress;

    // Remove when life is over
    if (p.userData.life >= p.userData.maxLife) {
      scene.remove(p);
      p.geometry.dispose();
      p.material.dispose();
      particles.splice(i, 1);
    }
  }
}

// Animate a THREE.Vector3 position from current to target over time
// Returns true when the animation is complete
export function animatePosition(object, target, speed, delta) {
  const dx = target.x - object.position.x;
  const dy = target.y - object.position.y;
  const dz = target.z - object.position.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

  if (dist < 0.05) {
    object.position.set(target.x, target.y, target.z);
    return true; // arrived
  }

  const step = Math.min(speed * delta, dist);
  object.position.x += (dx / dist) * step;
  object.position.y += (dy / dist) * step;
  object.position.z += (dz / dist) * step;
  return false; // still moving
}
