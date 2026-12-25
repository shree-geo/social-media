import { Dashboard } from "./dashboard";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = () => pageTitle("home");

export default function DashboardPage() {
  return (
    <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">
      <Dashboard />
    </main>
  );
}
