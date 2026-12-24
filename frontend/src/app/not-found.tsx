import { SearchX } from "lucide-react";

import { ErrorPanel } from "@/components/molecules/error-panel";


export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <main className="min-h-dvh bg-paper">
      <ErrorPanel
        icon={SearchX}
        title="We can't find that page"
        links={[
          { href: "/dashboard", label: "Go to Home" },
          { href: "/login", label: "Log in" },
        ]}
      >
        The link may be old or mistyped.
      </ErrorPanel>
    </main>
  );
}
