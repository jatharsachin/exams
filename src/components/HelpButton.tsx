// src/components/HelpButton.tsx
"use client";

/**
 * In-app help (X6): the "?" button on every screen.
 *
 * Opens a short Marathi + English explanation of the current screen and where
 * it sits in the SPPU exam cycle. Press "?" anywhere (outside a text field) or
 * Esc to close.
 */

import React, { useEffect, useState } from "react";
import { HelpCircle } from "lucide-react";
import { Button, Dialog } from "@/ui";
import { helpFor } from "@/lib/help-content";

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export default function HelpButton({ screenKey }: { screenKey: string }) {
  const [open, setOpen] = useState(false);
  const entry = helpFor(screenKey);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }
      if (event.key === "?" && !isTyping(event.target)) {
        event.preventDefault();
        setOpen((current) => !current);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Help for this screen"
        title="Help for this screen (?)"
        className="fixed bottom-20 right-3 z-30 flex h-9 w-9 items-center justify-center rounded-full border border-brand-200 bg-white text-brand-700 shadow-lg transition hover:bg-brand-50 md:bottom-4 print:hidden"
      >
        <HelpCircle size={18} />
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={entry.title}
        subtitle={`SPPU exam cycle · ${entry.stage}`}
        size="md"
        footer={
          <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
            Close (Esc)
          </Button>
        }
      >
        <div className="space-y-3">
          <p lang="mr" className="text-sm leading-relaxed text-navy-900">
            {entry.mr}
          </p>
          <p className="border-t border-slate-100 pt-2 text-xs leading-relaxed text-slate-600">
            {entry.en}
          </p>
          <p className="text-[10px] text-slate-400">
            Press <kbd className="rounded border border-slate-300 px-1">?</kbd> on any
            screen for help · <kbd className="rounded border border-slate-300 px-1">Esc</kbd> to close.
          </p>
        </div>
      </Dialog>
    </>
  );
}
