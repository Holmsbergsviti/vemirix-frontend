"use client";

/**
 * A styled confirmation dialog that replaces the browser's native
 * `window.confirm`.
 *
 * It is promise-based so a call site reads almost exactly like the native one
 * it replaces:
 *
 *   const confirm = useConfirm();
 *   if (!(await confirm({ title: "Remove domain?", message: "…" }))) return;
 *
 * One `<ConfirmProvider>` near the top of the tree renders a single dialog; the
 * `useConfirm` hook anywhere beneath it opens that dialog and resolves the
 * promise with the user's answer (true = confirmed, false = cancelled).
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/ui/icons";
import { Button } from "@/components/ui/primitives";

export interface ConfirmOptions {
  /** The question, as a short heading. */
  title: string;
  /** One or two sentences on what happens. */
  message?: string;
  /** Defaults to "Confirm" (or "Remove" for a danger dialog). */
  confirmLabel?: string;
  /** Defaults to "Cancel". */
  cancelLabel?: string;
  /** "danger" for a destructive action (red), "default" otherwise. */
  tone?: "danger" | "default";
}

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = createContext<Confirm | null>(null);

/** Open a styled confirmation dialog and await the user's answer. */
export function useConfirm(): Confirm {
  const confirm = useContext(ConfirmContext);
  if (!confirm) {
    throw new Error("useConfirm must be used within a <ConfirmProvider>.");
  }
  return confirm;
}

interface Pending extends ConfirmOptions {
  resolve: (value: boolean) => void;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);

  const confirm = useCallback<Confirm>((options) => {
    return new Promise<boolean>((resolve) => {
      setPending({ ...options, resolve });
    });
  }, []);

  const settle = useCallback(
    (value: boolean) => {
      setPending((current) => {
        current?.resolve(value);
        return null;
      });
    },
    [],
  );

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {pending && (
        <ConfirmModal
          options={pending}
          onConfirm={() => settle(true)}
          onCancel={() => settle(false)}
        />
      )}
    </ConfirmContext.Provider>
  );
}

function ConfirmModal({
  options,
  onConfirm,
  onCancel,
}: {
  options: ConfirmOptions;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const danger = options.tone === "danger";
  const dialogRef = useRef<HTMLDivElement>(null);

  const buttons = useCallback(
    () => Array.from(dialogRef.current?.querySelectorAll("button") ?? []),
    [],
  );

  // Focus the confirm button (the last of the two) on open, and return focus to
  // whatever was focused before (the button that opened the dialog) on close.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const bs = buttons();
    bs[bs.length - 1]?.focus();
    return () => opener?.focus?.();
  }, [buttons]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onCancel();
      } else if (e.key === "Enter") {
        e.preventDefault();
        onConfirm();
      } else if (e.key === "Tab") {
        // Keep focus inside the dialog's two buttons.
        const bs = buttons();
        if (bs.length === 0) return;
        e.preventDefault();
        const active = document.activeElement;
        const i = bs.indexOf(active as HTMLButtonElement);
        const next = e.shiftKey
          ? bs[(i - 1 + bs.length) % bs.length]
          : bs[(i + 1) % bs.length];
        next?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onCancel, onConfirm, buttons]);

  // Lock background scroll while the dialog is open.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center px-4 py-6"
      role="presentation"
    >
      <div
        className="fade-in absolute inset-0 bg-black/55 backdrop-blur-[2px]"
        onClick={onCancel}
        aria-hidden="true"
      />

      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={options.message ? "confirm-message" : undefined}
        className="confirm-pop relative w-full max-w-[400px] overflow-hidden rounded-[var(--radius-card)] border border-ink-750 bg-ink-900 shadow-2xl"
      >
        <div className="flex gap-3.5 px-5 pb-4 pt-5">
          <span
            className={
              danger
                ? "flex size-9 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-sev-critical)_14%,transparent)] text-[var(--color-sev-critical)]"
                : "flex size-9 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-iris-500)_16%,transparent)] text-iris-300"
            }
          >
            <Icon.Alert width={17} height={17} />
          </span>
          <div className="min-w-0 flex-1 pt-0.5">
            <h2
              id="confirm-title"
              className="text-[15px] font-semibold leading-snug text-fog-100"
            >
              {options.title}
            </h2>
            {options.message && (
              <p
                id="confirm-message"
                className="mt-1.5 text-[13.5px] leading-relaxed text-fog-400"
              >
                {options.message}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-ink-800 bg-ink-900/60 px-5 py-3.5">
          <Button variant="secondary" size="sm" onClick={onCancel}>
            {options.cancelLabel ?? "Cancel"}
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            size="sm"
            onClick={onConfirm}
          >
            {options.confirmLabel ?? (danger ? "Remove" : "Confirm")}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
