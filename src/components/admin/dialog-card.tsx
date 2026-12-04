"use client";
import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

/** A dialog drawn as the boards draw it (boards 26b): a 22px card with a 16px title, a muted line and a row of buttons. Focus trap, Esc and return focus come from Radix. */
export function DialogCard({ open, onOpenChange, title, sub, children, className = "" }: { open: boolean; onOpenChange: (o: boolean) => void; title: string; sub?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className={`one-card dc-card ${className}`.trim()} aria-describedby={sub ? "dc-sub" : undefined}>
          <Dialog.Title className="dc-title">{title}</Dialog.Title>
          {sub ? <Dialog.Description id="dc-sub" className="dc-sub">{sub}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
