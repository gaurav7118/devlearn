import type { ReactNode } from "react";

type StatProps = {
  icon: ReactNode;
  label: string;
  value: string;
  sub: string;
  color: string;
};

export default function Stat({ icon, label, value, sub, color }: StatProps) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`}>{icon}</div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{sub}</small>
    </div>
  );
}
