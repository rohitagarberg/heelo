/**
 * ui.js — All HTML/CSS overlay UI for the storybook game.
 * Story bubble, choice cards, celebration emoji, scene transitions, play-again button.
 * All elements are created dynamically — no external HTML needed.
 */

export class UI {
  constructor() {
    // Create a container div for all UI overlays
    this.container = document.createElement('div');
    this.container.id = 'game-ui';
    this.container.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      pointer-events: none; z-index: 100; font-family: 'Nunito', 'Segoe UI', sans-serif;
    `;
    document.body.appendChild(this.container);

    // Build each UI element
    this._buildStoryBubble();
    this._buildChoiceScreen();
    this._buildCelebrationEmoji();
    this._buildTransitionOverlay();
    this._buildPlayAgainButton();
  }

  // ═══════════════════════════════════════════════════════════════
  // STORY BUBBLE — white pill at top center
  // ═══════════════════════════════════════════════════════════════

  _buildStoryBubble() {
    this.storyBubble = document.createElement('div');
    this.storyBubble.style.cssText = `
      position: absolute; top: 24px; left: 50%; transform: translateX(-50%);
      background: white; color: #333; font-size: 22px; font-weight: 700;
      padding: 14px 32px; border-radius: 40px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.15);
      opacity: 0; transition: opacity 0.3s ease;
      text-align: center; max-width: 85%; line-height: 1.4;
      pointer-events: none;
    `;
    this.container.appendChild(this.storyBubble);
  }

  /**
   * Show text in the story bubble with a fade transition.
   * @param {string} text — the story text to display
   * @param {number} fadeMs — crossfade duration in ms (default 300)
   */
  setText(text, fadeMs = 300) {
    // Fade out current text
    this.storyBubble.style.transition = `opacity ${fadeMs}ms ease`;
    this.storyBubble.style.opacity = '0';

    setTimeout(() => {
      this.storyBubble.textContent = text;
      this.storyBubble.style.opacity = '1';
    }, fadeMs);
  }

  /** Hide the story bubble */
  hideText() {
    this.storyBubble.style.opacity = '0';
  }

  // ═══════════════════════════════════════════════════════════════
  // CHOICE SCREEN — dark overlay with two choice cards
  // ═══════════════════════════════════════════════════════════════

  _buildChoiceScreen() {
    this.choiceOverlay = document.createElement('div');
    this.choiceOverlay.style.cssText = `
      position: absolute; top: 0; left: 0; width: 100%; height: 100%;
      background: rgba(0,0,0,0.5); backdrop-filter: blur(4px);
      display: none; flex-direction: column;
      align-items: center; justify-content: center; gap: 24px;
      pointer-events: auto;
    `;
    this.container.appendChild(this.choiceOverlay);

    // Question text
    this.questionText = document.createElement('div');
    this.questionText.style.cssText = `
      background: white; color: #333; font-size: 24px; font-weight: 800;
      padding: 18px 36px; border-radius: 20px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.2);
      text-align: center; max-width: 85%;
    `;
    this.choiceOverlay.appendChild(this.questionText);

    // Cards container
    this.cardsRow = document.createElement('div');
    this.cardsRow.style.cssText = `
      display: flex; gap: 20px; flex-wrap: wrap; justify-content: center;
    `;
    this.choiceOverlay.appendChild(this.cardsRow);
  }

  /**
   * Show the choice screen with a question and choice cards.
   * @param {string} question — the question to display
   * @param {Array} choices — array of choice objects from scene JSON
   * @param {Function} onChoice — callback fired with the choice id when tapped
   */
  showChoices(question, choices, onChoice) {
    this.questionText.textContent = question;
    this.cardsRow.innerHTML = '';

    for (const choice of choices) {
      const card = document.createElement('div');
      const grad = choice.cardGradient || ['#fff', '#eee'];
      const border = choice.cardBorder || '#ccc';

      card.style.cssText = `
        background: linear-gradient(135deg, ${grad[0]}, ${grad[1]});
        border: 3px solid ${border};
        border-radius: 20px; padding: 24px 20px;
        width: 150px; text-align: center; cursor: pointer;
        box-shadow: 0 6px 24px rgba(0,0,0,0.15);
        transition: transform 0.15s ease;
        user-select: none; -webkit-user-select: none;
      `;

      // Emoji
      const emoji = document.createElement('div');
      emoji.style.cssText = 'font-size: 48px; margin-bottom: 8px;';
      emoji.textContent = choice.emoji || '⭐';
      card.appendChild(emoji);

      // Label
      const label = document.createElement('div');
      label.style.cssText = `
        font-size: 16px; font-weight: 800; color: #333;
        white-space: pre-line; line-height: 1.3;
      `;
      label.textContent = choice.label || 'Choose';
      card.appendChild(label);

      // Hover / touch scale
      const scaleUp = () => { card.style.transform = 'scale(1.1)'; };
      const scaleDown = () => { card.style.transform = 'scale(1.0)'; };
      card.addEventListener('mouseenter', scaleUp);
      card.addEventListener('mouseleave', scaleDown);
      card.addEventListener('touchstart', scaleUp, { passive: true });
      card.addEventListener('touchend', scaleDown, { passive: true });

      // Click / tap handler
      card.addEventListener('click', () => {
        this.hideChoices();
        onChoice(choice.id, choice.cinematic);
      });
      card.addEventListener('touchend', (e) => {
        e.preventDefault();
        this.hideChoices();
        onChoice(choice.id, choice.cinematic);
      });

      this.cardsRow.appendChild(card);
    }

    this.choiceOverlay.style.display = 'flex';
  }

  /** Hide the choice screen */
  hideChoices() {
    this.choiceOverlay.style.display = 'none';
  }

  // ═══════════════════════════════════════════════════════════════
  // CELEBRATION EMOJI — large emoji that pops in above character
  // ═══════════════════════════════════════════════════════════════

  _buildCelebrationEmoji() {
    this.celebEmoji = document.createElement('div');
    this.celebEmoji.style.cssText = `
      position: absolute; top: 30%; left: 50%;
      transform: translate(-50%, -50%) scale(0);
      font-size: 80px; transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
      pointer-events: none; opacity: 0;
    `;
    this.container.appendChild(this.celebEmoji);
  }

  /**
   * Pop a large emoji on screen, then fade out.
   * @param {string} emoji — emoji character to show (default 🎉)
   */
  showCelebrationEmoji(emoji = '🎉') {
    this.celebEmoji.textContent = emoji;
    this.celebEmoji.style.opacity = '1';
    this.celebEmoji.style.transform = 'translate(-50%, -50%) scale(0)';

    // Pop in
    requestAnimationFrame(() => {
      this.celebEmoji.style.transform = 'translate(-50%, -50%) scale(1)';
    });

    // Fade out after 1.5s
    setTimeout(() => {
      this.celebEmoji.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
      this.celebEmoji.style.opacity = '0';
      this.celebEmoji.style.transform = 'translate(-50%, -50%) scale(1.3)';

      // Reset for next use
      setTimeout(() => {
        this.celebEmoji.style.transition = 'transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1)';
      }, 500);
    }, 1500);
  }

  // ═══════════════════════════════════════════════════════════════
  // SCENE TRANSITION — black overlay fade in / fade out
  // ═══════════════════════════════════════════════════════════════

  _buildTransitionOverlay() {
    this.transOverlay = document.createElement('div');
    this.transOverlay.style.cssText = `
      position: absolute; top: 0; left: 0; width: 100%; height: 100%;
      background: black; opacity: 0; pointer-events: none;
      transition: opacity 0.5s ease;
    `;
    this.container.appendChild(this.transOverlay);
  }

  /** Fade to black over 0.5s. Returns a promise that resolves when done. */
  fadeToBlack() {
    return new Promise(resolve => {
      this.transOverlay.style.opacity = '1';
      setTimeout(resolve, 500);
    });
  }

  /** Fade from black to transparent over 0.5s. Returns a promise. */
  fadeFromBlack() {
    return new Promise(resolve => {
      this.transOverlay.style.opacity = '0';
      setTimeout(resolve, 500);
    });
  }

  // ═══════════════════════════════════════════════════════════════
  // PLAY AGAIN BUTTON — shown at the end of the last scene
  // ═══════════════════════════════════════════════════════════════

  _buildPlayAgainButton() {
    this.playAgainBtn = document.createElement('div');
    this.playAgainBtn.style.cssText = `
      position: absolute; bottom: 15%; left: 50%; transform: translateX(-50%);
      background: linear-gradient(135deg, #ff9800, #ff5722);
      color: white; font-size: 28px; font-weight: 800;
      padding: 20px 48px; border-radius: 50px;
      box-shadow: 0 6px 30px rgba(255, 87, 34, 0.4);
      cursor: pointer; display: none; pointer-events: auto;
      transition: transform 0.15s ease;
      user-select: none; -webkit-user-select: none;
    `;
    this.playAgainBtn.textContent = '🔄 Play Again!';

    this.playAgainBtn.addEventListener('mouseenter', () => {
      this.playAgainBtn.style.transform = 'translateX(-50%) scale(1.1)';
    });
    this.playAgainBtn.addEventListener('mouseleave', () => {
      this.playAgainBtn.style.transform = 'translateX(-50%) scale(1.0)';
    });
    this.playAgainBtn.addEventListener('click', () => {
      window.location.reload();
    });
    this.playAgainBtn.addEventListener('touchend', (e) => {
      e.preventDefault();
      window.location.reload();
    });

    this.container.appendChild(this.playAgainBtn);
  }

  /** Show the play again button */
  showPlayAgain() {
    this.playAgainBtn.style.display = 'block';
  }

  /** Hide the play again button */
  hidePlayAgain() {
    this.playAgainBtn.style.display = 'none';
  }

  // ═══════════════════════════════════════════════════════════════
  // CLEANUP
  // ═══════════════════════════════════════════════════════════════

  /** Remove all UI elements from the DOM */
  dispose() {
    if (this.container.parentNode) {
      this.container.parentNode.removeChild(this.container);
    }
  }
}
