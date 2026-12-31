import { useState } from "react";
import { ArrowRight, Route, Share2 } from "lucide-react";
import DifferenceDemo from "../components/DifferenceDemo";
import { HOW_IT_WORKS } from "../components/DashboardPage";

const SHARE_URL = "https://devlearner.co.in/";
const SHARE_TEXT =
  "DevLearner — your route, not everyone's roadmap. A personal, week-by-week learning roadmap for developers, built around your experience, stack and weekly time. Free resources only.";

/**
 * The public landing page, reachable after a route exists and
 * deliberately distinct from the Home workspace: centred hero,
 * difference demo early, how-it-works, final CTA. Returning
 * learners never saw it again once Home became their dashboard, so
 * the brand, More menu and footer all lead here. Visiting changes
 * nothing: the saved route is untouched and one tap away.
 */
export default function AboutPage({
  setPage,
  hasSavedRoute,
}: {
  setPage: (page: string) => void;
  hasSavedRoute: boolean;
}) {
  const [shareNote, setShareNote] = useState("");

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: "DevLearner", text: SHARE_TEXT, url: SHARE_URL });
        return;
      }
      await navigator.clipboard.writeText(`${SHARE_TEXT} ${SHARE_URL}`);
      setShareNote("Link copied — paste it anywhere to share DevLearner.");
    } catch {
      // Share sheet dismissed or clipboard blocked: say where to copy from.
      setShareNote(`Copy this link to share: ${SHARE_URL}`);
    }
  };

  return (
    <section className="guest-landing about-page" aria-label="About DevLearner">
      <div className="about-hero">
        <div className="eyebrow">DEVLEARNER · PERSONAL ROADMAP ENGINE</div>
        <h1>Your route, not everyone&apos;s roadmap.</h1>
        <p className="about-promise">
          A route that knows where you&apos;re starting from — ready in seconds,
          re-plans when life happens.
        </p>
        <p className="guest-lede">
          Tell DevLearner where you are starting from and where you want to reach.
          It builds a week-by-week route around your experience, stack and weekly
          time — free resources only, honest time estimates, no “job-ready in 30 days”.
        </p>
        <div className="about-actions">
          {hasSavedRoute ? (
            <button type="button" className="primary-btn guest-cta" onClick={() => setPage("overview")}>
              Back to my route <ArrowRight size={15} />
            </button>
          ) : (
            <button type="button" className="primary-btn guest-cta" onClick={() => setPage("mypath")}>
              Start — 6 questions <ArrowRight size={15} />
            </button>
          )}
          <button type="button" className="secondary-btn guest-cta" onClick={() => setPage("sample-route")}>
            <Route size={15} /> See an example route
          </button>
          <button type="button" className="secondary-btn guest-cta" onClick={share}>
            <Share2 size={15} /> Share DevLearner
          </button>
        </div>
        {shareNote && (
          <p className="guest-note about-share-note" role="status">
            {shareNote}
          </p>
        )}
        {hasSavedRoute && (
          <p className="guest-note about-saved-note">
            Your saved route stays exactly as it is — this page is just the promise
            you started with.
          </p>
        )}
      </div>

      <DifferenceDemo hideReliability />

      <div className="about-section">
        <span className="eyebrow">HOW IT WORKS</span>
        <h2>From six answers to a route you can actually follow.</h2>
        <div className="guest-steps">
          {HOW_IT_WORKS.map((step, index) => (
            <div className="guest-step" key={step.title}>
              <span className="guest-step-num">{index + 1}</span>
              <b>{step.title}</b>
              <p>{step.text}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="about-final">
        <h2>Ready when you are.</h2>
        <p>Free resources only · honest timelines · skip what you already know · forgiving re-plans</p>
        <div className="about-actions">
          {hasSavedRoute ? (
            <button type="button" className="primary-btn guest-cta" onClick={() => setPage("overview")}>
              Back to my route <ArrowRight size={15} />
            </button>
          ) : (
            <button type="button" className="primary-btn guest-cta" onClick={() => setPage("mypath")}>
              Build my route — 6 questions <ArrowRight size={15} />
            </button>
          )}
          <button type="button" className="secondary-btn guest-cta" onClick={share}>
            <Share2 size={15} /> Share DevLearner
          </button>
        </div>
      </div>

      <p className="guest-legal about-legal">
        <button className="text-btn" onClick={() => setPage("privacy")}>Privacy Policy</button>
        <span aria-hidden="true">·</span>
        <button className="text-btn" onClick={() => setPage("terms")}>Terms of Service</button>
      </p>
    </section>
  );
}
