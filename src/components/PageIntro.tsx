import type { ReactNode } from "react";

type PageIntroProps = {
  eyebrow: string;
  title: string;
  subtitle: string;
  action?: ReactNode;
};

export default function PageIntro({ eyebrow, title, subtitle, action }: PageIntroProps) {
  return (
    <div className="page-intro">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
