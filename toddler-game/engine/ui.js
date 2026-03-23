// ═══════════════════════════════════════
// ui.js — All HTML/CSS overlay UI for the storybook
// Story bubble, choice screen, celebration, transitions, play-again
// ═══════════════════════════════════════

import * as THREE from 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.module.js';
import { createSparkleBurst, updateSparkles } from './utils.js';

export class UI {
  constructor() {
    this.overlay = null;         // The container div for all UI
    this.storyBubble = null;     // Story text bubble element
    this.choiceScreen = null;    // Choice overlay element
    this.transitionOverlay = null; // Black fade overlay
    this.playAgainBtn = null;    // Play-again button
    this.emojiPop = null;        // Large emoji pop element
    this.sparkles = [];          // 3D sparkle particles (updated by engine)

    this._createOverlay();
    this._createStoryBubble();
    this._createChoiceScreen();
    this._createTransitionOverlay();
    this._createPlayAgainButton();
    this._createEmojiPop();
  }

  // ── Create the main UI overlay container ──
  _createOverlay() {
    this.overlay = document.createElement('div');
    this.overlay.id = 'game-ui';
    this.overlay.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      pointer-events: none; z-index: 100;
      font-family: 'Nunito', 'Comic Sans MS', 'Segoe UI', sans-serif;
    `;
    document.body.appendChild(this.overlay);
  }

  // ── Story Bubble: white pill at top-center ──
  _createStoryBubble() {
    this.storyBubble = document.createElement('div');
    this.storyBubble.style.cssText = `
      position: absolute;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: white;
      border-radius: 30px;
      padding: 14px 32px;
      font-size: 22px;
      font-weight: 700;
      color: #333;
      box-shadow: 0 4px 20px rgba(0,0,0,0.15);
      opacity: 0;
      transition: opacity 0.3s ease;
      pointer-events: none;
      text-align: center;
      max-width: 80%;
      line-height: 1.4;
    `;
    this.overlay.appendChild(this.storyBubble);
  }

  // ── Set story bubble text with fade transition ──
  setStoryText(text, fadeMs = 300) {
    // Fade out
    this.storyBubble.style.transition = `opacity ${fadeMs}ms ease`;
    this.storyBubble.style.opacity = '0';

    setTimeout(() => {
      this.storyBubble.textContent = text;
      this.storyBubble.style.opacity = '1';
    }, fadeMs);
  }

  // ── Hide the story bubble ──
  hideStory() {
    this.storyBubble.style.opacity = '0';
  }

  // ── Choice Screen: dark overlay with question + two cards ──
  _createChoiceScreen() {
    this.choiceScreen = document.createElement('div');
    this.choiceScreen.style.cssText = `
      position: absolute; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0, 0, 0, 0.55);
      backdrop-filter: blur(4px);
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      pointer-events: auto;
      z-index: 200;
    `;
    this.overlay.appendChild(this.choiceScreen);
  }

  // ── Show choice screen with question and choice cards ──
  showChoices(obstacle, onChoice) {
    this.choiceScreen.innerHTML = '';
    this.choiceScreen.style.display = 'flex';

    // Question card
    const questionCard = document.createElement('div');
    questionCard.style.cssText = `
      background: white;
      border-radius: 20px;
      padding: 20px 36px;
      font-size: 24px;
      font-weight: 700;
      color: #333;
      box-shadow: 0 6px 30px rgba(0,0,0,0.2);
      margin-bottom: 30px;
      text-align: center;
      max-width: 85%;
      line-height: 1.3;
    `;
    questionCard.textContent = obstacle.question;
    this.choiceScreen.appendChild(questionCard);

    // Choice cards container
    const cardsRow = document.createElement('div');
    cardsRow.style.cssText = `
      display: flex;
      gap: 20px;
      justify-content: center;
      flex-wrap: wrap;
      padding: 0 20px;
    `;

    obstacle.choices.forEach(choice => {
      const card = document.createElement('div');
      const grad = choice.cardGradient || ['#ffffff', '#eeeeee'];
      card.style.cssText = `
        background: linear-gradient(135deg, ${grad[0]}, ${grad[1]});
        border: 3px solid ${choice.cardBorder || '#ccc'};
        border-radius: 24px;
        padding: 24px 20px;
        width: 140px;
        text-align: center;
        cursor: pointer;
        box-shadow: 0 4px 16px rgba(0,0,0,0.15);
        transition: transform 0.15s ease, box-shadow 0.15s ease;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
      `;

      // Emoji
      const emoji = document.createElement('div');
      emoji.style.cssText = 'font-size: 48px; margin-bottom: 10px;';
      emoji.textContent = choice.emoji;
      card.appendChild(emoji);

      // Label
      const label = document.createElement('div');
      label.style.cssText = `
        font-size: 17px;
        font-weight: 700;
        color: #333;
        white-space: pre-line;
        line-height: 1.3;
      `;
      label.textContent = choice.label;
      card.appendChild(label);

      // Hover and touch scale-up effects
      const scaleUp = () => {
        card.style.transform = 'scale(1.08)';
        card.style.boxShadow = '0 6px 24px rgba(0,0,0,0.25)';
      };
      const scaleDown = () => {
        card.style.transform = 'scale(1)';
        card.style.boxShadow = '0 4px 16px rgba(0,0,0,0.15)';
      };

      card.addEventListener('mouseenter', scaleUp);
      card.addEventListener('mouseleave', scaleDown);
      card.addEventListener('touchstart', scaleUp, { passive: true });
      card.addEventListener('touchend', scaleDown, { passive: true });

      // Click/tap handler
      card.addEventListener('click', () => {
        this.choiceScreen.style.display = 'none';
        onChoice(choice);
      });

      // Also handle touch on mobile
      card.addEventListener('touchend', (e) => {
        e.preventDefault();
        this.choiceScreen.style.display = 'none';
        onChoice(choice);
      });

      cardsRow.appendChild(card);
    });

    this.choiceScreen.appendChild(cardsRow);
  }

  // ── Hide choice screen ──
  hideChoices() {
    this.choiceScreen.style.display = 'none';
  }

  // ── Celebration: emoji pop-in above character ──
  _createEmojiPop() {
    this.emojiPop = document.createElement('div');
    this.emojiPop.style.cssText = `
      position: absolute;
      top: 30%;
      left: 50%;
      transform: translate(-50%, -50%) scale(0);
      font-size: 72px;
      transition: transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      pointer-events: none;
      z-index: 300;
    `;
    this.overlay.appendChild(this.emojiPop);
  }

  // ── Show celebration effects (sparkles + emoji pop) ──
  showCelebration(characterPosition, emoji = '🎉') {
    // Emoji pop-in
    this.emojiPop.textContent = emoji;
    this.emojiPop.style.transform = 'translate(-50%, -50%) scale(0)';
    requestAnimationFrame(() => {
      this.emojiPop.style.transform = 'translate(-50%, -50%) scale(1)';
    });

    // Hide emoji after 2 seconds
    setTimeout(() => {
      this.emojiPop.style.transform = 'translate(-50%, -50%) scale(0)';
    }, 2000);

    // Flag that sparkles should be created (engine will create 3D particles)
    this._pendingSparkle = characterPosition.clone();
  }

  // ── Check if there's a pending sparkle burst to create ──
  getPendingSparkle() {
    if (this._pendingSparkle) {
      const pos = this._pendingSparkle;
      this._pendingSparkle = null;
      return pos;
    }
    return null;
  }

  // ── Scene Transition: black overlay fades in/out ──
  _createTransitionOverlay() {
    this.transitionOverlay = document.createElement('div');
    this.transitionOverlay.style.cssText = `
      position: absolute; top: 0; left: 0; width: 100%; height: 100%;
      background: black;
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.5s ease;
      z-index: 500;
    `;
    this.overlay.appendChild(this.transitionOverlay);
  }

  // Fade to black, call the callback, then fade back in
  fadeTransition(callback) {
    this.transitionOverlay.style.pointerEvents = 'auto';
    this.transitionOverlay.style.opacity = '1';

    setTimeout(() => {
      if (callback) callback();
      setTimeout(() => {
        this.transitionOverlay.style.opacity = '0';
        setTimeout(() => {
          this.transitionOverlay.style.pointerEvents = 'none';
        }, 500);
      }, 200);
    }, 500);
  }

  // ── Play-Again Button: appears at the end of the last scene ──
  _createPlayAgainButton() {
    this.playAgainBtn = document.createElement('button');
    this.playAgainBtn.textContent = 'Play Again!';
    this.playAgainBtn.style.cssText = `
      position: absolute;
      bottom: 15%;
      left: 50%;
      transform: translateX(-50%) scale(0);
      background: linear-gradient(135deg, #66bb6a, #43a047);
      color: white;
      border: 4px solid #2e7d32;
      border-radius: 50px;
      padding: 18px 48px;
      font-size: 26px;
      font-weight: 700;
      cursor: pointer;
      box-shadow: 0 6px 24px rgba(0,0,0,0.25);
      transition: transform 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      pointer-events: auto;
      font-family: 'Nunito', 'Comic Sans MS', 'Segoe UI', sans-serif;
      -webkit-tap-highlight-color: transparent;
      z-index: 400;
    `;
    this.playAgainBtn.style.display = 'none';

    this.playAgainBtn.addEventListener('click', () => {
      window.location.reload();
    });

    // Touch support
    this.playAgainBtn.addEventListener('touchend', (e) => {
      e.preventDefault();
      window.location.reload();
    });

    // Hover effect
    this.playAgainBtn.addEventListener('mouseenter', () => {
      this.playAgainBtn.style.transform = 'translateX(-50%) scale(1.08)';
    });
    this.playAgainBtn.addEventListener('mouseleave', () => {
      this.playAgainBtn.style.transform = 'translateX(-50%) scale(1)';
    });

    this.overlay.appendChild(this.playAgainBtn);
  }

  // ── Show the play-again button ──
  showPlayAgain() {
    this.playAgainBtn.style.display = 'block';
    requestAnimationFrame(() => {
      this.playAgainBtn.style.transform = 'translateX(-50%) scale(1)';
    });
  }

  // ── Hide play-again button ──
  hidePlayAgain() {
    this.playAgainBtn.style.display = 'none';
    this.playAgainBtn.style.transform = 'translateX(-50%) scale(0)';
  }

  // ── Clean up all UI elements ──
  dispose() {
    if (this.overlay && this.overlay.parentNode) {
      this.overlay.parentNode.removeChild(this.overlay);
    }
  }
}
