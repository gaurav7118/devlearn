import { useEffect, useRef, useState } from "react";
import { Check, Copy, Download, Share2, X } from "lucide-react";
import { useDialogFocus } from "../hooks/useDialogFocus";
import { trackProofCardShared } from "../lib/analytics";
import { buildProofCardSvg, type ProofCardData } from "../lib/proofCard";

/**
 * One-tap shareable route/proof card: preview first, so the learner
 * sees exactly what leaves the device, then native share (image file
 * where supported, else text + link), copy, or download the image.
 * The PNG is rasterised on-device from the SVG in lib/proofCard and
 * pre-generated when the preview opens, so the share tap stays inside
 * the browser's user-activation window. No name/email on the card,
 * nothing uploaded.
 */

const CARD_FILENAME = "devlearner-route-card.png";

const renderCardPng = (card: ProofCardData): Promise<Blob | null> =>
  new Promise((resolve) => {
    const svgUrl = URL.createObjectURL(
      new Blob([buildProofCardSvg(card)], { type: "image/svg+xml;charset=utf-8" }),
    );
    const image = new Image();
    image.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 1200;
        canvas.height = 630;
        const context = canvas.getContext("2d");
        if (!context) {
          resolve(null);
          return;
        }
        context.drawImage(image, 0, 0, 1200, 630);
        canvas.toBlob((blob) => resolve(blob), "image/png");
      } catch {
        resolve(null);
      } finally {
        URL.revokeObjectURL(svgUrl);
      }
    };
    image.onerror = () => {
      URL.revokeObjectURL(svgUrl);
      resolve(null);
    };
    image.src = svgUrl;
  });

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API blocked (permissions/insecure context): fall back
    // to the legacy selection copy so the tap still does something.
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    } catch {
      return false;
    }
  }
};

type Props = {
  card: ProofCardData;
  /** Entry-point styling: dashboard text button or roadmap action. */
  buttonClassName?: string;
};

export default function ProofCardShare({ card, buttonClassName = "secondary-btn" }: Props) {
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const pngRef = useRef<Blob | null>(null);
  const dialogRef = useDialogFocus<HTMLDivElement>(open, () => setOpen(false));

  useEffect(() => {
    if (!open) return;
    setFeedback("");
    let cancelled = false;
    void renderCardPng(card).then((blob) => {
      if (!cancelled) pngRef.current = blob;
    });
    return () => {
      cancelled = true;
    };
  }, [open, card]);

  const share = async () => {
    setBusy(true);
    try {
      const file = pngRef.current
        ? new File([pngRef.current], CARD_FILENAME, { type: "image/png" })
        : null;
      const nav = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (file && nav.canShare?.({ files: [file] }) && nav.share) {
        await nav.share({ title: "My DevLearner route", text: card.shareText, url: card.shareUrl, files: [file] });
        trackProofCardShared("share");
        setFeedback("Shared — nice proof.");
        return;
      }
      if (nav.share) {
        await nav.share({ title: "My DevLearner route", text: card.shareText, url: card.shareUrl });
        trackProofCardShared("share");
        setFeedback("Shared — nice proof.");
        return;
      }
      // No native share sheet (most desktop browsers): copy instead,
      // and say so plainly rather than failing silently.
      const copied = await copyText(`${card.shareText}\n${card.shareUrl}`);
      if (copied) {
        trackProofCardShared("copy");
        setFeedback("No share sheet here — text + link copied instead.");
      } else {
        setFeedback("Sharing isn't available here — download the image instead.");
      }
    } catch (error) {
      // User dismissed the share sheet: not an error, no event.
      if (error instanceof DOMException && error.name === "AbortError") return;
      setFeedback("Share didn't go through — copy or download instead.");
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    const copied = await copyText(`${card.shareText}\n${card.shareUrl}`);
    if (copied) {
      trackProofCardShared("copy");
      setFeedback("Copied — paste it anywhere.");
    } else {
      setFeedback("Copy was blocked by the browser — download the image instead.");
    }
  };

  const download = async () => {
    setBusy(true);
    try {
      const blob = pngRef.current ?? (await renderCardPng(card));
      if (!blob) {
        setFeedback("Couldn't build the image here — copy the text instead.");
        return;
      }
      pngRef.current = blob;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = CARD_FILENAME;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      trackProofCardShared("download");
      setFeedback("Image downloaded — attach it to your post.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" className={buttonClassName} onClick={() => setOpen(true)}>
        <Share2 size={15} /> Share route card
      </button>
      {open && (
        <div
          className="modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <div
            className="modal proof-card-modal"
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="proof-card-title"
          >
            <div className="modal-head">
              <h3 id="proof-card-title">Your route card</h3>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setOpen(false)}
                aria-label="Close route card preview"
              >
                <X size={17} />
              </button>
            </div>
            <p className="proof-card-note">
              Exactly this card — your real route numbers, no name or email.
              Nothing is uploaded; sharing is your tap.
            </p>
            <div className="proof-card-preview" role="img" aria-label={`${card.headline}. ${card.subline}. ${card.proofLine}`}>
              <div className="proof-card-brand">
                <svg viewBox="0 0 512 512" aria-hidden="true" className="proof-card-mark">
                  <path d="M151 143h93c85 0 137 47 137 113s-52 113-137 113h-93V143zm83 177c48 0 76-22 76-64s-28-64-76-64h-23v128h23z" fill="#ffffff" />
                  <path d="M112 119h34v274h-34z" fill="#62a8ff" />
                </svg>
                <strong>DevLearner</strong>
                <span>Your route, not everyone&apos;s roadmap</span>
              </div>
              <p className="proof-card-headline">{card.headline}</p>
              <p className="proof-card-subline">{card.subline}</p>
              <div className="proof-card-track" aria-hidden="true">
                <span style={{ width: `${card.percent}%` }} />
              </div>
              <div className="proof-card-stats">
                {card.stats.map((stat) => (
                  <div key={`${stat.value}-${stat.label}`}>
                    <b>{stat.value}</b>
                    <span>{stat.label}</span>
                  </div>
                ))}
              </div>
              <p className="proof-card-proof">{card.proofLine}</p>
              <p className="proof-card-url">devlearner.co.in</p>
            </div>
            <div className="proof-card-actions">
              <button type="button" className="primary-btn" onClick={share} disabled={busy}>
                <Share2 size={15} /> Share
              </button>
              <button type="button" className="secondary-btn" onClick={copy} disabled={busy}>
                <Copy size={15} /> Copy text + link
              </button>
              <button type="button" className="secondary-btn" onClick={download} disabled={busy}>
                <Download size={15} /> Download image
              </button>
            </div>
            {feedback && (
              <p className="proof-card-feedback" role="status">
                <Check size={14} /> {feedback}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
