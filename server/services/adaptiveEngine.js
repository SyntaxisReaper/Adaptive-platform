/**
 * Adaptive Engine — Business Logic
 * Implements the level transition rules from the TRD
 */

/**
 * Process an answer and update session state.
 * @param {Object} session  - Current session row from DB
 * @param {boolean} isCorrect
 * @returns {{ newLevel, newConsecCorrect, newConsecWrong, levelChanged, overloadRescue }}
 */
function processAnswer(session, isCorrect) {
  let { current_level, consecutive_correct, consecutive_wrong } = session;
  let levelChanged = false;
  let overloadRescue = false;
  let direction = null;

  if (isCorrect) {
    consecutive_wrong = 0;
    consecutive_correct += 1;

    // Level 1 → 2: single correct answer
    if (current_level === 1) {
      current_level = 2;
      consecutive_correct = 0;
      levelChanged = true;
      direction = 'up';
    }
    // Level 2 → 3: two consecutive correct answers
    else if (current_level === 2 && consecutive_correct >= 2) {
      current_level = 3;
      consecutive_correct = 0;
      levelChanged = true;
      direction = 'up';
    }
    // Level 3: no further advancement, just count
  } else {
    consecutive_correct = 0;
    consecutive_wrong += 1;

    if (consecutive_wrong >= 2) {
      current_level = Math.max(1, current_level - 1);
      consecutive_wrong = 0;
      overloadRescue = true;
      levelChanged = current_level !== session.current_level;
      direction = 'down';
    }
  }

  return {
    newLevel: current_level,
    newConsecCorrect: consecutive_correct,
    newConsecWrong: consecutive_wrong,
    levelChanged,
    overloadRescue,
    direction,
  };
}

/**
 * Determine if a response is hesitant.
 * Hesitation = time_taken_ms > 90th percentile of user's per-level averages.
 * For v1 we use a simple static threshold per level.
 */
function isHesitant(timeTakenMs, level) {
  const thresholds = { 1: 20000, 2: 30000, 3: 45000 }; // ms
  return timeTakenMs > (thresholds[level] || 30000);
}

module.exports = { processAnswer, isHesitant };
