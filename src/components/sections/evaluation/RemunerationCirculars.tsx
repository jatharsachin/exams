// src/components/sections/evaluation/RemunerationCirculars.tsx
"use client";

import React from "react";
import { ExternalLink } from "lucide-react";

/** Official SPPU bills, forms and circulars used by the remuneration process. */
const FORM_LINKS = [
  {
    label: "TA / DA Form",
    url: "https://exam.unipune.ac.in/Docs/download_circular/TA-DA-Form.pdf",
  },
  {
    label: "Local Conveyance",
    url: "https://exam.unipune.ac.in/Docs/download_circular/localConveyance.pdf",
  },
  {
    label: "Remuneration Form",
    url: "https://exam.unipune.ac.in/Docs/download_circular/Remunaeartion.pdf",
  },
  {
    label: "Godown Bill Forms",
    url: "https://exam.unipune.ac.in/Docs/download_circular/Exam_godown_26-3-14.pdf",
  },
  {
    label: "Notification 20-12-2019 (Rates)",
    url: "https://exam.unipune.ac.in/Docs/download_circular/Notification%20(20-12-2019)%20Rates%20of%20Remuneration%20for%20Examination%20Work_20.122019.pdf",
  },
  {
    label: "CAP Scheme (AY 2019-20)",
    url: "https://exam.unipune.ac.in/Docs/download_circular/2.%20%20Central%20Assessment%20Programme%20Scheme%20-W.E.F.%20AY%202019-20%20(New)_08.072019.pdf",
  },
  {
    label: "Special Exam Form",
    url: "https://exam.unipune.ac.in/Docs/download_circular/Special%20Exam%20Form(1)_5-2-17.pdf",
  },
  {
    label: "Circular 446-2025 (Concessions)",
    url: "https://exam.unipune.ac.in/Docs/download_circular/Circular%20No.%20446-2025,%20Ref.No.1181_04122025.pdf",
  },
];

export default function RemunerationCirculars() {
  return (
    <div className="p-5 rounded-xl border border-slate-200 bg-white shadow-sm">
      <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
        Official Savitribai Phule Pune University Bill &amp; Exam Forms
        (Download Circulars)
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2">
        {FORM_LINKS.map((formLink) => (
          <a
            key={formLink.label}
            href={formLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-50 hover:bg-brand-50 border border-slate-200 hover:border-brand-300 text-[11px] font-bold text-slate-600 hover:text-brand-700 transition"
          >
            <ExternalLink size={12} className="shrink-0" />
            <span className="truncate">{formLink.label}</span>
          </a>
        ))}
      </div>
      <p className="text-[10px] text-slate-400 mt-2">
        Honorarium rates as per Savitribai Phule Pune University Notification
        20-12-2019 (Revised Rates of Remuneration for Examination Work, W.E.F. AY
        2019-20).
      </p>
    </div>
  );
}
