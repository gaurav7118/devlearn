import type { ReactNode } from "react";

type StatProps = {
  icon: ReactNode;
  label: string;
  value: string;
  sub: string;
  color: string;
  onClick?: () => void;
};

export default function Stat({ icon, label, value, sub, color, onClick }: StatProps) {
  const content = (<>
      <div className={`stat-icon ${color}`}>{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{sub}</small>
    </>);
  return onClick ? (
    <button type="button" className="stat-card stat-card-btn" onClick={onClick} aria-label={`${label}: ${value}. ${sub}`}>
      {content}
    </button>
  ) : (
    <div className="stat-card">{content}</div>
  );
}
