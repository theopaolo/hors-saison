// Keeps the picture in step with the screen: how many pixels the world gets, and how long each picture stays up.
const SIXTY = 1 / 60;

// Seconds between two refreshes, from the times of the frames while the game loads.
// A busy moment only makes a gap longer, so one of the shortest is right.
export function beatOf(times) {
  const gaps = times.slice(1).map((t, i) => (t - times[i]) / 1000).sort((a, b) => a - b);
  return gaps.length < 30 ? SIXTY : Math.min(Math.max(gaps[Math.floor(gaps.length / 10)], 1 / 240), SIXTY);
}

// A slow machine paints fewer pixels, step by step, and the picture settles there.
// least: the smallest share of the pixels, along one side. repaint: called when the share has changed.
export function createPace(beat, least, repaint) {
  const pace = { share: 1, hold: 0, feel }; // hold: milliseconds before the next picture may come
  let goal = beat; // seconds a picture may take
  let took = 0; // seconds a picture, lately
  let slow = 0;
  let first = 0; // what it took with every pixel
  let settled = false;

  function feel(frame) {
    took += (Math.min(frame, 0.2) - took) * 0.05;
    slow = Math.max(0, slow + (took > goal * 1.14 ? 1 : -1)); // the average: a screen that shows every other frame twice is slow too
    if (slow < 1 / goal || settled) return;
    slow = 0;
    first ||= took;
    if (goal < SIXTY && pace.share < 1) {
      // More than sixty pictures a second is worth one step of pixels. If that was not enough, each picture stays up for two refreshes or more: a steady sixty beats an uneven ninety.
      const refreshes = Math.min(Math.ceil(first / beat), Math.floor(0.0175 / beat));
      if (refreshes > 1) pace.hold = (refreshes - 0.5) * beat * 1000; // a time and not a count: the window may move to a slower screen
      goal = SIXTY;
      first = 0;
      pace.share = 1;
      return repaint();
    }
    // If the last step was no faster than the first, pixels were not the trouble (a screen held at 30, a busy processor): it gets them all back.
    settled = pace.share <= least;
    if (settled && took < first * 0.9) return;
    pace.share = settled ? 1 : Math.max(least, pace.share * 0.8);
    repaint();
  }
  return pace;
}
