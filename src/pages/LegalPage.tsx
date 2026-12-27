import PageIntro from "../components/PageIntro";
import { PRIVACY_SECTIONS, TERMS_SECTIONS } from "../data/legalContent";

export default function LegalPage({ kind, setPage }: { kind: "privacy" | "terms"; setPage: (page: string) => void }) {
  const sections = kind === "privacy" ? PRIVACY_SECTIONS : TERMS_SECTIONS;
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
