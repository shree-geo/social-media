"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { CountBadge } from "@/components/atoms/count-badge";
import { PageFrame } from "@/components/molecules/page-frame";
import { PageHeader } from "@/components/molecules/panel";
import { Tab, TabList, TabPanel, Tabs } from "@/components/molecules/tabs";
import { useWaitingRequests } from "@/hooks/use-waiting-requests";

import { ContactList } from "./_components/contact-list";
import { DeletionList } from "./_components/deletion-list";

type RequestTab = "contact" | "deletion";

export function RequestsView({ initialTab }: { initialTab: RequestTab }) {
  const t = useTranslations("AdminForms");
  const [tab, setTab] = useState<RequestTab>(initialTab);
  const waiting = useWaitingRequests();
  return (
    <PageFrame as="div" width="full">
      <PageHeader title={t("rq_title")} description={t("rq_desc")} />
      <Tabs value={tab} onValueChange={(value) => setTab(value as RequestTab)}>
        <TabList label={t("rq_which")} className="mb-4">
          <Tab value="contact">
            {t("rq_contact")}
            <CountBadge count={waiting?.contact} />
          </Tab>
          <Tab value="deletion">
            {t("rq_deletion")}
            <CountBadge count={waiting?.deletion} />
          </Tab>
        </TabList>
        <TabPanel value={tab}>{tab === "contact" ? <ContactList /> : <DeletionList />}</TabPanel>
      </Tabs>
    </PageFrame>
  );
}
