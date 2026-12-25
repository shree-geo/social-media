"use client";

import * as RadixToast from "@radix-ui/react-toast";
import { AlertCircle, CheckCircle2, Info, X, type LucideIcon } from "lucide-react";
import { useErrorWords } from "@/hooks/use-error-words";
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

/**
 * Short messages that confirm something happened ("Saved") or that something failed in the
 * background. They close themselves and can be dismissed; errors stay a little longer.
 * Mounted once in app/providers.tsx. Call `toast()` after a dialog has closed: an open Modal
 * blocks clicks outside it, including on the toast's close button.
 */

type Tone = "success" | "info" | "error";
type ToastInput = { tone?: Tone; title: string; description?: string };
type Item = ToastInput & { id: number; tone: Tone };

const TONES: Record<Tone, { box: string; icon: LucideIcon; ms: number }> = {
  success: { box: "border-success/30 bg-success-soft text-success", icon: CheckCircle2, ms: 5000 },
  info: { box: "border-primary/20 bg-primary-soft text-primary", icon: Info, ms: 5000 },
  error: { box: "border-danger/30 bg-danger-soft text-danger", icon: AlertCircle, ms: 8000 },
};

const ToastContext = createContext<(input: ToastInput) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const w = useErrorWords();
  const [items, setItems] = useState<Item[]>([]);
  const toast = useCallback((input: ToastInput) => {
    const item: Item = { ...input, tone: input.tone ?? "success", id: Date.now() + Math.random() };
    setItems((list) => [...list.slice(-2), item]);
  }, []);
  const remove = (id: number) => setItems((list) => list.filter((i) => i.id !== id));
  const value = useMemo(() => toast, [toast]);

  return (
    <ToastContext.Provider value={value}>
      <RadixToast.Provider label={w.notifications} swipeDirection="down">
        {children}
        {items.map((item) => {
          const { box, icon: Icon, ms } = TONES[item.tone];
          return (
            <RadixToast.Root
              key={item.id}
              duration={ms}
              type={item.tone === "error" ? "foreground" : "background"}
              onOpenChange={(open) => !open && remove(item.id)}
              className={`flex items-start gap-3 rounded-control border px-4 py-3 shadow-lg ${box}`}
            >
              <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1 text-sm">
                <RadixToast.Title className="font-semibold">{item.title}</RadixToast.Title>
                {item.description && (
                  <RadixToast.Description className="mt-0.5 text-ink">{item.description}</RadixToast.Description>
                )}
              </div>
              <RadixToast.Close
                aria-label={w.dismiss}
                className="-m-1 grid size-8 shrink-0 place-items-center rounded-control hover:bg-surface/50"
              >
                <X className="size-4" aria-hidden />
              </RadixToast.Close>
            </RadixToast.Root>
          );
        })}
        <RadixToast.Viewport className="fixed inset-x-4 bottom-20 z-toast flex flex-col gap-2 outline-none md:right-auto md:bottom-4 md:left-4 md:w-[24rem]" />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}
