import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ContactRows } from "@/components/organisms/contact-rows";
import { LegalBox, LegalPage } from "@/components/templates/legal-page";
import { brand } from "@/config/brand";
import { features } from "@/config/features";
import { loadLegal } from "@/lib/legal";
import type { Locale } from "@/lib/locale";

import { DeletionRequestLive, DeletionStatusLive } from "./_components/deletion-forms-live";

const text = async () => loadLegal("deletion", (await getLocale()) as Locale);

export async function generateMetadata() {
  const { title, intro } = await text();
  return { title: `${title} · ${brand.name}`, description: intro };
}

/** Meta sends a person here with the code our server gave it. We cannot look the code up yet, so the page only repeats it. */
async function FromMeta({ searchParams }: Pick<PageProps<"/data-deletion">, "searchParams">) {
  const { code } = await searchParams;
  // Only the form that backend/app/api/v1/meta_callbacks.py makes, so a made-up link cannot put other words here.
  if (typeof code !== "string" || !/^[0-9a-f]{16}$/.test(code)) return null;
  const t = await getTranslations("Site");
  return (
    <p role="status" className="mb-6.5 rounded-site-box bg-site-quiet px-5 py-4 wrap-anywhere">
      {t.rich("askFromMeta", { code: () => <strong className="tabular">{code}</strong> })}
    </p>
  );
}

/** Public address: Meta's app settings point to it. The words are in `locales/<language>/legal/deletion.json`. */
export default async function DataDeletionPage({ searchParams }: PageProps<"/data-deletion">) {
  const t = await getTranslations("Site");
  const { sections, ...rest } = await text();
  const others = sections.filter((s) => s.id !== "other-ways");
  // With the forms on, "Check your request" comes before the last section. While they are off, the box itself
  // says how to ask, so the last section would only repeat it.
  const shown = features.deletionForm ? [...others, { id: "check", title: t("check_title"), blocks: [] }, ...sections.filter((s) => s.id === "other-ways")] : others;
  return (
    <LegalPage text={{ ...rest, sections: shown }} parts={{ check: <DeletionStatusLive /> }}>
      <Suspense>
        <FromMeta searchParams={searchParams} />
      </Suspense>
      <LegalBox title={t("askTitle")}>
        {features.deletionForm ? (
          <DeletionRequestLive />
        ) : (
          <>
            <p className="mb-4">{t("askHow")}</p>
            <ContactRows />
            <p className="text-site-small text-ink-muted">{t("askNote")}</p>
          </>
        )}
      </LegalBox>
    </LegalPage>
  );
}
