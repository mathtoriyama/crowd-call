// Parse pasted text locally. Leave all rendering to the caller (use textContent).
window.parseRounds = function parseRounds(text) {
  const rounds = [], invalid = [];
  const lines = String(text).split(/\r\n?|\n|[\u2028\u2029]/)
    .map(s => s.replace(/\s+/g, " ").trim().replace(/^#{1,6}\s*/, ""));
  const answer = /^(.+?)\s*\(\s*(\d{1,3})(?:\s*(?:points?|pts?))?\s*\)$/i;
  const heading = /^(?:q(?:uestion)?\s*)?\d{1,4}\s*[.)]\s*(.+)$/i;
  // In a numbered list, ignore page text before the first heading.
  const numbered = lines.some(s => heading.test(s) && !answer.test(s));
  const noise = /^(?:advertisement\b|sponsored content\b|skip ad\b|image(?:$|†)|(?:image|photo|credit|source|via)\s*:|https?:\/\/|ABC$|©|this article (?:contains|has been)\b)|\b(?:Getty Images|Giphy)\b|\s\/\s(?:Disney|ABC|BuzzFeed)\b/i;
  let current, broken, blank = true, skipped = 0;
  function finish() {
    if (!current) return;
    if (broken || current.a.length < 2) { skipped++; invalid.push(current.q.slice(0,100)); }
    else rounds.push(current);
  }
  for (const line of lines) {
    if (!line) { blank = true; continue; }
    const scored = line.replace(/^(?:[-*•]|\d{1,2}[.)])\s+/, "").match(answer);
    if (numbered && current?.a.length && /^(?:comments$|this article (?:contains|has been)\b)/i.test(line)) {
      finish();
      current = null;
      continue;
    }
    if (!scored && noise.test(line)) continue;
    const title = line.match(heading);
    if (scored) {
      if (!current) continue;
      const label = scored[1].trim(), points = Number(scored[2]);
      if (!label || /\(\s*\d+\s*\)/.test(label) || label.length > 64 || points < 1 || points > 100 ||
          current.a.length >= 10 || current.a.some(([s]) => s.toLowerCase() === label.toLowerCase())) {
        broken = true;
      } else current.a.push([label, points]);
    } else if (title || (!numbered && (line.endsWith("?") ||
               (blank && !/[()]|\d$/.test(line))))) {
      finish();
      const q = (title ? title[1] : line).trim();
      current = { q, a: [] };
      broken = !q || q.length > 180;
    } else if (current) {
      // A damaged row must never leave an apparently complete, lower-value board.
      broken = true;
    }
    blank = false;
  }
  finish();
  return { rounds, skipped, invalid };
};
