import PageIntro from "../components/PageIntro";

type Section = { heading: string; body: string[] };

const CONTACT = "support@devlearner.co.in";
const OPERATOR = "DevLearner, operated by Gaurav Shukla, Pune";
const EFFECTIVE = "27 December 2026";

const PRIVACY: Section[] = [
  {
    heading: "What DevLearner is",
    body: [
      "DevLearner helps developers create a personal learning roadmap: you answer a few questions, and it builds a week-by-week route from free learning resources. Your route, not everyone's roadmap.",
      `Operator: ${OPERATOR}, India. Contact: ${CONTACT}. Effective date: ${EFFECTIVE}.`,
    ],
  },
  {
    heading: "Local-first by default",
    body: [
      "You can use DevLearner fully without an account. Your onboarding answers, learner profile, generated path, skill and project completions, interview-practice ticks, notes, weekly review and preferences are stored locally in your browser on your device. In this mode that data is not sent to us.",
      "Local data stays on your device until you clear it (browser site-data settings) or export/delete it yourself. If you clear browser storage without a backup or account sync, that local data is gone — export a backup from Settings if it matters to you.",
    ],
  },
  {
    heading: "Optional account and sync",
    body: [
      "If you sign in with Google, GitHub, or an email magic link, authentication and database services are provided by Supabase. For email sign-in we process the email address you enter so Supabase can send the link. We then store the account identifiers Supabase provides (such as your email address and user id) and the data you sync: your learner profile, generated path, skill/project/interview-practice progress (core sync), and earlier workspace progress such as notes, projects and weekly review (legacy progress sync). Sync exists so your roadmap follows you across devices; a local plan is claimed to your account on first sign-in. If a device holds a different account\u2019s data, sync pauses and asks you to choose before anything is merged.",
      "If you save the weekly-email-nudge preference in Settings, that yes/no preference and its timestamp are stored locally in your browser. Email sending is not switched on yet, so no nudge emails are sent and no extra email address is collected for it; if sending launches, it will use only your signed-in account email and you will be asked to confirm first.",
      "Synced rows are protected by database row-level security so an account can only access its own data. We do not sell personal data, and we do not share it for third-party advertising.",
    ],
  },
  {
    heading: "Analytics and error tracking",
    body: [
      "Fonts are self-hosted with the app, so loading DevLearner does not contact Google Fonts or share your IP address with Google for typography. DevLearner uses Plausible Analytics for privacy-respecting, aggregate usage statistics (page views, referrers, device type) plus a small set of anonymous funnel events so we can tell whether onboarding and learning are working: onboarding started, onboarding completed, path saved, first skill completed, signed in (with only the sign-in provider name — Google, GitHub or email), and returned in week two. These events carry no name, email, roadmap content or other personal data, and the once-per-device events store only a yes/no flag in your browser. Plausible works without cookies and does not track you across sites. We use Sentry for error tracking: when the app crashes, Sentry receives the error, stack trace, browser/device type, app release and the page path (query strings and fragments — which can contain sign-in tokens — are stripped before sending) so we can fix it. It does not receive your learning content, notes or account password.",
      "Our hosting and database providers necessarily process technical data (such as IP address and request logs) to serve the site securely, under their own terms.",
    ],
  },
  {
    heading: "Third-party learning resources",
    body: [
      "Roadmaps link to free resources owned by others — YouTube videos, documentation, articles. Clicking a resource takes you to that provider, whose privacy policy then applies (for example, YouTube/Google may set cookies and measure views). We do not control those sites and receive no viewing data from them.",
    ],
  },
  {
    heading: "What we do not collect",
    body: [
      "The service is free and takes no payments, so we never ask for card or bank details. We do not collect precise location, contacts, photos, or sensitive personal data for the roadmap. Please do not put sensitive personal information into notes or other free-text fields.",
    ],
  },
  {
    heading: "Your rights and choices",
    body: [
      "Under India's Digital Personal Data Protection Act, 2023 and other applicable law, you may request access to, correction of, or deletion of personal data we hold about you, and you may withdraw consent for sync by signing out and asking us to delete your synced data.",
      `To exercise these rights, or to delete your account and synced data, contact ${CONTACT}. We will verify the request comes from the account holder and respond within a reasonable time, subject to legal retention duties. To remove local data yourself, clear this site's browser storage; to keep a copy first, use Export backup in Settings.`,
    ],
  },
  {
    heading: "Retention, security, children, transfers",
    body: [
      "Synced data is kept while your account exists or as needed for security/legal purposes, then deleted on request. We use reasonable safeguards including encrypted transport and provider access controls; no system is perfectly secure.",
      "DevLearner is intended for users aged 18 or older, or younger users only with parent/guardian consent where permitted by law.",
      "Our providers may process data outside India, subject to applicable legal requirements.",
    ],
  },
  {
    heading: "Changes and grievances",
    body: [
      "We may update this policy as the product changes; material changes will be posted here with a new effective date and, where appropriate, an in-product notice.",
      `Privacy questions or grievances: ${CONTACT}.`,
    ],
  },
];

const TERMS: Section[] = [
  {
    heading: "The service",
    body: [
      "DevLearner provides personalised developer learning roadmaps, progress tracking, interview-preparation guidance, and links to third-party free learning resources. It is an educational planning tool — not a course provider, employer, recruiter, or a guarantee of employment, certification, salary, or skill mastery. Time estimates are guidance, not promises.",
      `Operator: ${OPERATOR}, India. Contact: ${CONTACT}. Effective date: ${EFFECTIVE}.`,
    ],
  },
  {
    heading: "Eligibility and accounts",
    body: [
      "You must be 18 or older, or use DevLearner with parent/guardian consent where permitted by law. Sign-in is optional (Google, GitHub, or email magic link via Supabase); if you create an account, keep it secure and provide accurate information. You are responsible for activity under your account.",
    ],
  },
  {
    heading: "Free service; future paid features",
    body: [
      "DevLearner is currently free and takes no payments. If paid features are introduced later, pricing, billing, cancellation and refund terms will be shown clearly before purchase, and nothing will be charged without your explicit consent through a payment provider.",
    ],
  },
  {
    heading: "Third-party resources",
    body: [
      "Roadmaps link to external resources owned by their creators and publishers; all intellectual property in linked content belongs to them. We curate in good faith for quality and freshness but do not control their content, availability, pricing, or policies, and your use of them is under their terms. We aim to recommend free resources; if paid or affiliate recommendations are ever added, they will be disclosed.",
    ],
  },
  {
    heading: "Acceptable use",
    body: [
      "Do not misuse DevLearner: no unlawful activity, abusive scraping, malware, impersonation, spam, infringing others' rights, or attempting unauthorised access to accounts or data. We may suspend access for misuse.",
    ],
  },
  {
    heading: "Your content and our content",
    body: [
      "You retain rights in content you create (notes, project evidence links, feedback). You grant us a limited licence to store and process it to operate and improve the service; feedback may be used without obligation to compensate you.",
      "The DevLearner service, skill graph, roadmap logic, design, text and branding belong to the operator or its licensors, except third-party content. You may use your roadmap for personal learning; do not copy or resell the service or its content except as permitted by law or written permission.",
    ],
  },
  {
    heading: "Availability and changes",
    body: [
      "DevLearner is pre-launch and evolving: features may change, break, or be removed. We will try to give reasonable notice of material changes affecting saved data, and local backup export remains available in Settings.",
    ],
  },
  {
    heading: "Disclaimers and liability",
    body: [
      "The service is provided \"as is\" and \"as available\", without warranties of accuracy, completeness, fitness for a particular job outcome, or uninterrupted availability, to the extent permitted by law. Verify critical information from primary sources.",
      "To the maximum extent permitted by law, we are not liable for indirect, incidental, consequential, or lost-profit damages arising from use of DevLearner or third-party resources. Nothing limits liability that cannot be limited by law.",
    ],
  },
  {
    heading: "Ending use; governing law; contact",
    body: [
      `You may stop using DevLearner at any time and request account/data deletion via ${CONTACT} (see the Privacy Policy). We may suspend or terminate access for breach, abuse, legal requirement, or discontinuation, with notice where reasonable.`,
      "These terms are governed by the laws of India; courts in India will have jurisdiction, subject to consumer-protection rights that cannot be waived.",
      `Questions: ${CONTACT}.`,
    ],
  },
];

export default function LegalPage({ kind, setPage }: { kind: "privacy" | "terms"; setPage: (page: string) => void }) {
  const sections = kind === "privacy" ? PRIVACY : TERMS;
  const title = kind === "privacy" ? "Privacy Policy" : "Terms of Service";
  return (
    <>
      <PageIntro
        eyebrow="DEVLEARNER"
        title={title}
        subtitle="Written to match how DevLearner actually works today: local-first, optional sign-in sync, free resources, no payments."
      />
      <article className="panel legal-page">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph.slice(0, 40)}>{paragraph}</p>
            ))}
          </section>
        ))}
        <p className="legal-crosslink">
          {kind === "privacy" ? (
            <>See also our <button className="text-btn" onClick={() => setPage("terms")}>Terms of Service</button>.</>
          ) : (
            <>See also our <button className="text-btn" onClick={() => setPage("privacy")}>Privacy Policy</button>.</>
          )}
        </p>
      </article>
    </>
  );
}
