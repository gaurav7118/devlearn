import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import PageIntro from "../components/PageIntro";
import { unsubscribeFailedFromSearch } from "../lib/weeklyEmail";

/**
 * Landing page for weekly-email unsubscribe redirects from the Edge
 * Function (Supabase serves function HTML as text/plain, so the
 * confirmation lives here). The unsubscribe itself already happened
 * server-side before the redirect; this page only reports the result.
 * noindex: the prerendered HTML carries the meta tag, and this effect
 * covers arrivals through the SPA fallback.
 */
export default function UnsubscribedPage({
  setPage,
}: {
  setPage: (page: string) => void;
}) {
  const { search } = useLocation();
  const failed = unsubscribeFailedFromSearch(search);

  useEffect(() => {
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const created = !meta;
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "robots";
      document.head.appendChild(meta);
    }
    const previous = meta.content;
    meta.content = "noindex, nofollow";
    return () => {
      if (created) meta.remove();
      else meta.content = previous;
    };
  }, []);

  if (failed) {
    return (
      <>
        <PageIntro
          eyebrow="WEEKLY EMAIL"
          title="That link didn't work"
          subtitle="It may be old or incomplete, so nothing was changed."
        />
        <section className="panel unsubscribed" aria-label="Unsubscribe failed">
          <p>
            You can turn the weekly nudge off anytime in DevLearner Settings,
            or email{" "}
            <a href="mailto:support@devlearner.co.in">support@devlearner.co.in</a>{" "}
            and we'll do it for you.
          </p>
          <div className="unsubscribed-actions">
            <button type="button" className="primary-btn" onClick={() => setPage("settings")}>
              Open Settings
            </button>
            <button type="button" className="secondary-btn" onClick={() => setPage("overview")}>
              Go home
            </button>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageIntro
        eyebrow="WEEKLY EMAIL"
        title="You're unsubscribed"
        subtitle="No more weekly nudge emails. Your route is still there whenever you want it."
      />
      <section className="panel unsubscribed" aria-label="Unsubscribed">
        <p>
          Changed your mind later? You can turn the nudge back on anytime in
          Settings — one calm email a week, no streak guilt.
        </p>
        <div className="unsubscribed-actions">
          <button type="button" className="primary-btn" onClick={() => setPage("overview")}>
            Go home
          </button>
          <button type="button" className="secondary-btn" onClick={() => setPage("settings")}>
            Open Settings
          </button>
        </div>
      </section>
    </>
  );
}
