/**
 * Shareable route/proof card (Week 3, pre-announcement plan item 8).
 *
 * Pure derivation from the learner's real route and progress — no
 * invented users, testimonials, XP or ranking. The card is built and
 * rendered entirely on the device: it carries no name or email, and
 * nothing is uploaded. Sharing is the learner's explicit tap via the
 * native share sheet, copy, or a downloaded image.
 */

export const PROOF_CARD_URL =
  "https://devlearner.co.in/?utm_source=proof_card&utm_medium=share&utm_campaign=route_card";

export interface ProofCardInput {
  /** Human goal title, e.g. "AI Engineer job". */
  goalTitle: string;
  weeklyHours: number;
  totalWeeks: number;
  /** Weeks of work remaining at the learner's pace (0 when done). */
  remainingWeeks: number;
  skillsDone: number;
  /** In-route skills marked already known. */
  skillsKnown: number;
  /** Skills skipped at route generation because already known. */
  skippedAtStart: number;
  skillsTotal: number;
  projectsDone: number;
  projectsTotal: number;
  /** Titles of proof projects actually completed, in route order. */
  shippedProjectTitles: string[];
  /** Skills + projects combined, 0-100 (pathProgress percent). */
  percent: number;
  /** Forgiving weekly streak; shown only when real (> 0). */
  streak: number;
  /** Formatted projected finish, e.g. "14 Jun 2027"; null when done. */
  finishDateLabel: string | null;
  allDone: boolean;
}

export interface ProofCardStat {
  value: string;
  label: string;
}

export interface ProofCardData {
  goalTitle: string;
  headline: string;
  subline: string;
  percent: number;
  stats: ProofCardStat[];
  /** Up to three shipped proof-project titles; empty when none yet. */
  shippedProjectTitles: string[];
  /** Honest line under the stats (shipped proof, or route-ready). */
  proofLine: string;
  shareText: string;
  shareUrl: string;
}

const clampCount = (value: number): number =>
  Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;

export const deriveProofCard = (input: ProofCardInput): ProofCardData => {
  const weeklyHours = Math.max(1, clampCount(input.weeklyHours));
  const totalWeeks = Math.max(1, clampCount(input.totalWeeks));
  const remainingWeeks = clampCount(input.remainingWeeks);
  const skillsDone = clampCount(input.skillsDone);
  const skillsTotal = clampCount(input.skillsTotal);
  const skippedKnown = clampCount(input.skippedAtStart) + clampCount(input.skillsKnown);
  const projectsDone = clampCount(input.projectsDone);
  const projectsTotal = clampCount(input.projectsTotal);
  const streak = clampCount(input.streak);
  const percent = Math.min(100, clampCount(input.percent));
  const shipped = input.shippedProjectTitles.filter(Boolean).slice(0, 3);
  const started = skillsDone > 0 || projectsDone > 0;

  const headline = input.allDone
    ? "Route complete — proof shipped"
    : started
      ? `${percent}% through my route`
      : "My route is ready";
  const subline = input.allDone
    ? `${input.goalTitle} · ${weeklyHours} hrs/week, done at my pace`
    : started
      ? `${input.goalTitle} · ${weeklyHours} hrs/week at my pace`
      : `${input.goalTitle} · built around my ${weeklyHours} hrs/week`;

  const stats: ProofCardStat[] = [
    { value: `${weeklyHours} hrs/week`, label: "my pace" },
    started || percent > 0
      ? { value: `${skillsDone}/${skillsTotal}`, label: "skills done" }
      : { value: String(skillsTotal), label: "skills in my route" },
  ];
  if (skippedKnown > 0) {
    stats.push({ value: String(skippedKnown), label: "skipped — already known" });
  } else if (streak > 0) {
    // Real streak beats route length; four-stat cap keeps values
    // from colliding at social-preview size.
    stats.push({ value: `${streak} ${streak === 1 ? "week" : "weeks"}`, label: "weekly streak" });
  } else {
    stats.push({ value: String(totalWeeks), label: totalWeeks === 1 ? "week route" : "weeks route" });
  }
  if (projectsDone > 0) {
    stats.push({
      value: `${projectsDone}/${projectsTotal}`,
      label: projectsDone === 1 ? "proof project shipped" : "proof projects shipped",
    });
  } else if (input.finishDateLabel && !input.allDone) {
    stats.push({ value: input.finishDateLabel, label: "finish estimate" });
  } else {
    stats.push({ value: String(projectsTotal), label: "proof projects planned" });
  }

  const proofLine = input.allDone
    ? "Every skill and proof project on this route is complete."
    : shipped.length > 0
      ? `Proof shipped: ${shipped.join(" · ")}`
      : started
        ? remainingWeeks > 0
          ? `~${remainingWeeks} ${remainingWeeks === 1 ? "week" : "weeks"} of route left — proof projects ahead.`
          : "Proof projects ahead on this route."
        : `${totalWeeks}-week route, ${projectsTotal} proof ${projectsTotal === 1 ? "project" : "projects"} planned — starting now.`;

  const shareLines = [
    input.allDone
      ? `I finished my DevLearner route: ${input.goalTitle} at ${weeklyHours} hrs/week — ${skillsDone}/${skillsTotal} skills, ${projectsDone}/${projectsTotal} proof projects shipped.`
      : started
        ? `I'm ${percent}% through my DevLearner route (${input.goalTitle}) at ${weeklyHours} hrs/week — ${skillsDone}/${skillsTotal} skills done${skippedKnown > 0 ? `, ${skippedKnown} skipped as already known` : ""}${projectsDone > 0 ? `, ${projectsDone} proof ${projectsDone === 1 ? "project" : "projects"} shipped` : ""}.`
        : `My DevLearner route is ready: ${input.goalTitle}, ${skillsTotal} skills${skippedKnown > 0 ? ` (${skippedKnown} skipped — already known)` : ""} at ${weeklyHours} hrs/week over ~${totalWeeks} weeks.`,
    "Your route, not everyone's roadmap:",
  ];

  return {
    goalTitle: input.goalTitle,
    headline,
    subline,
    percent,
    stats,
    shippedProjectTitles: shipped,
    proofLine,
    shareText: shareLines.join("\n"),
    shareUrl: PROOF_CARD_URL,
  };
};

const escapeXml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Word-wrap for SVG text (no layout engine): break on spaces. */
const wrapText = (value: string, maxChars: number, maxLines: number): string[] => {
  const words = value.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > maxChars && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = next;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.join(" ").length > lines.join(" ").length) {
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/…?$/, "")}…`;
  }
  return lines;
};

/**
 * The share image as a standalone SVG (1200×630, the social-preview
 * size). Dark brand full-bleed #0b1020 with the white D + blue bar
 * mark (same geometry as public/devlearn-icon-v2.svg), so it reads
 * the same from the light and dark app themes and at small sizes.
 * Rasterised to PNG on-device by the share component.
 */
export const buildProofCardSvg = (card: ProofCardData): string => {
  const width = 1200;
  const height = 630;
  const pad = 72;
  const barWidth = width - pad * 2;
  const barFill = Math.round((barWidth * card.percent) / 100);
  const proofLines = wrapText(card.proofLine, 74, 2);
  const statWidth = barWidth / card.stats.length;
  const stats = card.stats
    .map((stat, index) => {
      const x = pad + index * statWidth;
      const labelLines = wrapText(stat.label, 22, 2);
      return [
        `<text x="${x}" y="452" font-size="40" font-weight="800" fill="#ffffff">${escapeXml(stat.value)}</text>`,
        ...labelLines.map(
          (line, lineIndex) =>
            `<text x="${x}" y="${486 + lineIndex * 26}" font-size="21" fill="#a7b3c9">${escapeXml(line)}</text>`,
        ),
      ].join("");
    })
    .join("");
  const proof = proofLines
    .map(
      (line, index) =>
        `<text x="${pad}" y="${548 + index * 30}" font-size="24" fill="#c9d6ea">${escapeXml(line)}</text>`,
    )
    .join("");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="${width}" height="${height}" fill="#0b1020"/>`,
    `<g font-family="Manrope, 'Segoe UI', Arial, sans-serif">`,
    // Brand mark: blue bar + white D (icon geometry, scaled to ~64px).
    `<g transform="translate(${pad} 56) scale(0.125)"><path d="M151 143h93c85 0 137 47 137 113s-52 113-137 113h-93V143zm83 177c48 0 76-22 76-64s-28-64-76-64h-23v128h23z" fill="#ffffff"/><path d="M112 119h34v274h-34z" fill="#62a8ff"/></g>`,
    `<text x="${pad + 84}" y="102" font-size="34" font-weight="800" fill="#ffffff">DevLearner</text>`,
    `<text x="${width - pad}" y="102" font-size="22" fill="#a7b3c9" text-anchor="end">Your route, not everyone's roadmap</text>`,
    `<text x="${pad}" y="232" font-size="64" font-weight="800" fill="#ffffff">${escapeXml(card.headline)}</text>`,
    `<text x="${pad}" y="284" font-size="30" fill="#c9d6ea">${escapeXml(card.subline)}</text>`,
    `<rect x="${pad}" y="322" width="${barWidth}" height="14" rx="7" fill="#26364d"/>`,
    barFill > 0
      ? `<rect x="${pad}" y="322" width="${Math.max(14, barFill)}" height="14" rx="7" fill="#62a8ff"/>`
      : "",
    stats,
    proof,
    `<text x="${pad}" y="606" font-size="20" fill="#7f8fa8">devlearner.co.in</text>`,
    `</g></svg>`,
  ].join("");
};
