import { CLIMBER_PICTURE, LADDER } from './ladder';
import { QUESTION_BANK } from './question-bank';
import { pickRoundQuestions } from './question-picking';
import type { AgeGroup } from './question';
import {
  endTexts,
  isLongPicture,
  LADDER_SHOWN_MILLISECONDS,
  RIGHT_ANSWER_SHOWN_MILLISECONDS,
  skyOfStep,
  SUSPENSE_MILLISECONDS,
  WRONG_ANSWER_SHOWN_MILLISECONDS,
} from './quiz-flow';
import {
  answerInSlot,
  canUseLifeline,
  currentQuestion,
  isRoundWon,
  lockAnswer,
  nextStep,
  revealAnswer,
  rightSlot,
  selectAnswer,
  startRound,
  useLifeline,
  type Lifeline,
  type Round,
} from './quiz-round';
import { loadSeenQuestionIds, markQuestionSeen } from './seen-questions';
import { playSound } from './sounds';

const AGE_CHOICES: { ageGroup: AgeGroup; picture: string; label: string }[] = [
  { ageGroup: 'age-3-4', picture: '🐣', label: 'גיל 3 עד 4' },
  { ageGroup: 'age-5-6', picture: '🐰', label: 'גיל 5 עד 6' },
  { ageGroup: 'age-7-8', picture: '🦉', label: 'גיל 7 עד 8' },
];

const LIFELINE_BUTTONS: { lifeline: Lifeline; picture: string; label: string }[] = [
  { lifeline: 'removeTwo', picture: '✂️', label: 'להוריד שתיים' },
  { lifeline: 'balloon', picture: '🎈', label: 'בלון הצלה' },
  { lifeline: 'swap', picture: '🔄', label: 'שאלה אחרת' },
];

/**
 * By the place on the screen, so that a child can name an answer without reading it. An answer with a picture gets no
 * shape: beside a question about shapes or stars the child would point at the shape instead of the picture.
 */
const SLOT_SHAPES: string[] = [
  '<path d="M12 21C5 15.500 2 12 2 8.200C2 5.300 4.300 3 7.100 3C9 3 11 4.100 12 5.900C13 4.100 15 3 16.900 3C19.700 3 22 5.300 22 8.200C22 12 19 15.500 12 21Z"/>',
  '<path d="M12 1.500L15.200 8.200L22.500 9.100L17.100 14.200L18.500 21.500L12 17.900L5.500 21.500L6.900 14.200L1.500 9.100L8.800 8.200Z"/>',
  '<rect x="3" y="3" width="18" height="18" rx="2"/>',
  '<path d="M12 2.500L22.500 21H1.500Z"/>',
];

export function startQuizScreen(rootElement: HTMLElement): void {
  let pendingTimeout: number | undefined;
  let ageGroup: AgeGroup = 'age-3-4';

  /** At most one thing is scheduled at a time, and every move to another screen drops it. */
  function schedule(milliseconds: number, action: () => void): void {
    window.clearTimeout(pendingTimeout);
    pendingTimeout = window.setTimeout(action, milliseconds);
  }

  function show(screenElement: HTMLElement, sky: string): void {
    window.clearTimeout(pendingTimeout);
    document.body.dataset.sky = sky;
    rootElement.replaceChildren(screenElement);
  }

  function showStart(): void {
    const ageButtons = AGE_CHOICES.map((choice) =>
      button('age-button', () => startNewRound(choice.ageGroup), [
        element('span', 'age-picture', [choice.picture]),
        element('span', '', [choice.label]),
      ]),
    );
    show(
      element('main', 'screen start-screen', [
        element('div', 'start-art', [
          element('span', 'start-moon', ['🌙']),
          element('span', 'start-climber', [CLIMBER_PICTURE]),
        ]),
        element('h1', 'start-title', ['מטפסים לירח']),
        element('p', 'start-explanation', ['מבוגר מקריא, הילדים עונים']),
        element('div', 'age-buttons', ageButtons),
      ]),
      'day',
    );
  }

  function startNewRound(chosenAgeGroup: AgeGroup): void {
    ageGroup = chosenAgeGroup;
    const roundQuestions = pickRoundQuestions(QUESTION_BANK[ageGroup], loadSeenQuestionIds(), Math.random);
    playSound('lifeline');
    showNewQuestion(startRound(roundQuestions, Math.random));
  }

  function showNewQuestion(round: Round): void {
    markQuestionSeen(currentQuestion(round).id);
    showQuestion(round, '');
  }

  function showQuestion(round: Round, message: string): void {
    const isPictured = currentQuestion(round).pictures !== undefined;
    const answerButtons = [0, 1, 2, 3].map((slot) => answerButton(round, slot));
    const lifelineButtons = LIFELINE_BUTTONS.map(({ lifeline, picture, label }) => {
      const lifelineElement = button('lifeline-button',() => takeLifeline(round, lifeline), [
        element('span', 'lifeline-picture', [picture]),
        element('span', '', [label]),
      ]);
      lifelineElement.disabled = !canUseLifeline(round, lifeline);
      lifelineElement.classList.toggle('lifeline-inflated', lifeline === 'balloon' && round.isBalloonInflated);
      return lifelineElement;
    });
    const confirmButton = button('main-button confirm-button', () => finishAnswer(lockAnswer(round)), [
      'זו התשובה!',
    ]);
    confirmButton.disabled = round.phase !== 'choosing' || round.selectedSlot === null;
    const targetStep = LADDER[round.stepIndex];
    const homeButton = button('round-button', () => showLeaveQuestion(round), ['🏠']);
    // While an answer is being revealed a timer drives the screen, and leaving would drop it.
    homeButton.disabled = round.phase !== 'choosing';

    show(
      element('main', `screen question-screen${isPictured ? ' pictured' : ''}`, [
        element('header', 'question-header', [
          homeButton,
          element('div', 'step-label', [`שאלה ${round.stepIndex + 1} מתוך ${LADDER.length}`]),
          element('div', 'step-target', [targetStep?.picture ?? '']),
        ]),
        element('section', 'question-card', [currentQuestion(round).text]),
        element('div', 'answer-grid', answerButtons),
        element('p', 'question-message', [message]),
        element('div', 'lifelines', lifelineButtons),
        confirmButton,
      ]),
      skyOfStep(round.stepIndex),
    );
  }

  function answerButton(round: Round, slot: number): HTMLButtonElement {
    const { text, picture } = answerInSlot(round, slot);
    const answerElement = button(
      `answer-button answer-slot-${slot}`,
      () => {
        playSound('select');
        showQuestion(selectAnswer(round, slot), '');
      },
      [
        picture === null
          ? slotShape(slot)
          : element('span', isLongPicture(picture) ? 'answer-picture answer-picture-long' : 'answer-picture', [picture]),
        element('span', 'answer-text', [text]),
      ],
    );
    const isRevealed = round.phase === 'right' || round.phase === 'wrong';
    answerElement.classList.toggle('answer-selected', round.selectedSlot === slot);
    answerElement.classList.toggle('answer-locked', round.phase === 'locked' && round.selectedSlot === slot);
    answerElement.classList.toggle('answer-removed', round.removedSlots.includes(slot));
    answerElement.classList.toggle('answer-right', isRevealed && rightSlot(round) === slot);
    answerElement.classList.toggle('answer-wrong', round.phase === 'wrong' && round.selectedSlot === slot);
    answerElement.classList.toggle('answer-dimmed', isRevealed && rightSlot(round) !== slot);
    answerElement.disabled = round.phase !== 'choosing' || round.removedSlots.includes(slot);
    return answerElement;
  }

  function takeLifeline(round: Round, lifeline: Lifeline): void {
    playSound('lifeline');
    const updatedRound = useLifeline(round, lifeline, Math.random);
    if (lifeline === 'swap') showNewQuestion(updatedRound);
    else showQuestion(updatedRound, lifeline === 'balloon' ? 'הבלון מוכן: אפשר לטעות פעם אחת' : '');
  }

  function finishAnswer(lockedRound: Round): void {
    playSound('lock');
    showQuestion(lockedRound, '');
    schedule(SUSPENSE_MILLISECONDS, () => {
      const revealedRound = revealAnswer(lockedRound);
      switch (revealedRound.phase) {
        case 'right':
          playSound('right');
          showQuestion(revealedRound, 'נכון!');
          schedule(RIGHT_ANSWER_SHOWN_MILLISECONDS, () => {
            if (isRoundWon(revealedRound)) showEnd(revealedRound);
            else showLadder(revealedRound);
          });
          break;
        case 'wrong':
          playSound('wrong');
          showQuestion(revealedRound, 'זו לא התשובה');
          schedule(WRONG_ANSWER_SHOWN_MILLISECONDS, () => showEnd(revealedRound));
          break;
        default:
          playSound('lifeline');
          showQuestion(revealedRound, 'הבלון הציל אתכם! נסו שוב');
      }
    });
  }

  function showLadder(round: Round): void {
    const goOn = () => showNewQuestion(nextStep(round, Math.random));
    const rows = LADDER.map((step, stepIndex) => {
      const row = element('li', 'ladder-row', [
        element('span', 'ladder-climber', stepIndex === round.stepIndex ? [CLIMBER_PICTURE] : []),
        element('span', 'ladder-picture', [step.picture]),
        element('span', 'ladder-name', [step.name]),
        element('span', 'ladder-flag', step.keptText !== null ? ['🚩'] : []),
      ]);
      row.classList.toggle('ladder-row-passed', stepIndex < round.stepIndex);
      row.classList.toggle('ladder-row-current', stepIndex === round.stepIndex);
      return row;
    });
    show(
      element('main', 'screen ladder-screen', [
        element('ol', 'ladder', rows.reverse()),
        button('main-button', goOn, ['ממשיכים']),
      ]),
      skyOfStep(round.stepIndex),
    );
    schedule(LADDER_SHOWN_MILLISECONDS, goOn);
  }

  function showEnd(round: Round): void {
    const { picture, title, lines } = endTexts(round);
    const isWon = isRoundWon(round);
    if (isWon) playSound('win');
    const celebration = isWon
      ? Array.from({ length: 18 }, (_, index) => {
          const star = element('span', 'falling-star', [index % 3 === 0 ? '🎉' : '⭐']);
          star.style.insetInlineStart = `${(index * 37) % 95}%`;
          star.style.animationDelay = `${(index % 9) * 0.3}s`;
          return star;
        })
      : [];
    show(
      element('main', 'screen end-screen', [
        ...celebration,
        element('div', 'end-card', [
          element('div', 'end-art', [element('span', '', [picture]), element('span', '', [CLIMBER_PICTURE])]),
          element('h1', 'end-title', [title]),
          ...lines.map((line) => element('p', 'end-line', [line])),
          button('main-button', () => startNewRound(ageGroup), ['עוד סיבוב']),
          button('quiet-button', showStart, ['למסך הראשי']),
        ]),
      ]),
      isWon ? 'night' : skyOfStep(round.stepIndex),
    );
  }

  /** A child's finger reaches the home button by accident, so leaving a round takes a second touch. */
  function showLeaveQuestion(round: Round): void {
    show(
      element('main', 'screen end-screen', [
        element('div', 'end-card', [
          element('h1', 'end-title', ['לעזוב את הסיבוב?']),
          button('main-button', () => showQuestion(round, ''), ['ממשיכים לשחק']),
          button('quiet-button', showStart, ['יוצאים']),
        ]),
      ]),
      skyOfStep(round.stepIndex),
    );
  }

  showStart();
}

function element<TagName extends keyof HTMLElementTagNameMap>(
  tagName: TagName,
  className: string,
  children: (Node | string)[],
): HTMLElementTagNameMap[TagName] {
  const createdElement = document.createElement(tagName);
  createdElement.className = className;
  createdElement.append(...children);
  return createdElement;
}

function slotShape(slot: number): HTMLSpanElement {
  const shape = element('span', 'answer-shape', []);
  shape.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${SLOT_SHAPES[slot]}</svg>`;
  return shape;
}

function button(className: string, onClick: () => void, children: (Node | string)[]): HTMLButtonElement {
  const buttonElement = element('button', className, children);
  buttonElement.type = 'button';
  buttonElement.addEventListener('click', onClick);
  return buttonElement;
}
