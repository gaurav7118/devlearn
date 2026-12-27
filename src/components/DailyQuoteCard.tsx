import { RefreshCw } from "lucide-react";

type DailyQuoteCardProps = {
  quote: string;
  author: string;
  onRefresh: () => void;
};

export default function DailyQuoteCard({ quote, author, onRefresh }: DailyQuoteCardProps) {
  return (
    <section className="daily-quote panel">
      <div className="quote-mark">“</div>
      <div className="quote-content">
        <span className="eyebrow">A THOUGHT FOR TODAY</span>
        <blockquote>{quote}</blockquote>
        <small>— {author}</small>
      </div>
      <button className="quote-refresh" onClick={onRefresh} title="Get another quote" aria-label="Get another quote">
        <RefreshCw size={16} />
      </button>
    </section>
  );
}
