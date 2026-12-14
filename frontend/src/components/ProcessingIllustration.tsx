import React from "react";

interface ProcessingIllustrationProps {
  stage: string;
  paused: boolean;
}

export function ProcessingIllustration({ stage, paused }: ProcessingIllustrationProps) {
  return (
    <div className={`processing-illustration${paused ? " is-paused" : ""}`} data-stage={stage} aria-hidden="true">
      <svg viewBox="0 0 176 132" focusable="false">
        <g className="paper-stack">
          <rect className="paper paper-back" x="27" y="27" width="112" height="78" rx="3" />
          <rect className="paper paper-middle" x="21" y="21" width="112" height="78" rx="3" />
          <rect className="paper paper-front" x="15" y="15" width="112" height="78" rx="3" />
        </g>
        <g className="paper-lines">
          <path d="M29 34h62M29 45h78M29 56h68M29 67h50" />
        </g>
        <path className="paper-margin" d="M29 27v53" />
        <path className="scan-line" d="M23 31h96" />
        <path className="stack-shadow" d="M30 109h108" />
      </svg>
    </div>
  );
}
