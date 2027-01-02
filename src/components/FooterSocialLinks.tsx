import type { ReactNode } from "react";

/**
 * Footer social links (icon-only).
 *
 * lucide-react no longer ships brand icons, so the glyphs are inline
 * SVGs drawn in the same stroke style as the rest of the icon set
 * (24px grid, 2px stroke, round caps/joins). X has no outline form,
 * so its glyph is the solid letterform, sized to sit with the others.
 *
 * Only profiles with live content are linked visibly (decision
 * 2027-01-02): Instagram, X and LinkedIn. YouTube joins this list
 * when the first video publishes — linking a near-empty channel
 * reads as a dead brand. The full profile list (incl. YouTube,
 * Facebook, GitHub, dev.to, Hashnode) stays in the hidden JSON-LD
 * sameAs in scripts/prerender.mjs for Google. URLs here must match
 * that list exactly — tests/footerSocialLinks.test.mjs guards it.
 * Note the LinkedIn slug is "devlearner", not "devlearnerin" like
 * the other profiles (verified live 2027-01-02).
 */
const SOCIAL_LINKS = [
  { label: "Instagram", href: "https://www.instagram.com/devlearnerin/" },
  { label: "X", href: "https://x.com/devlearnerin" },
  { label: "LinkedIn", href: "https://www.linkedin.com/company/devlearner" },
] as const;

type SocialLabel = (typeof SOCIAL_LINKS)[number]["label"];

const GLYPHS: Record<SocialLabel, ReactNode> = {
  Instagram: (
    <>
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </>
  ),
  X: (
    <path
      fill="currentColor"
      stroke="none"
      d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.451-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644Z"
    />
  ),
  LinkedIn: (
    <>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </>
  ),
};

export default function FooterSocialLinks() {
  return (
    <span className="footer-social">
      {SOCIAL_LINKS.map(({ label, href }) => (
        <a
          key={label}
          className="footer-social-link"
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`DevLearner on ${label}`}
          title={`DevLearner on ${label}`}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            {GLYPHS[label]}
          </svg>
        </a>
      ))}
    </span>
  );
}
