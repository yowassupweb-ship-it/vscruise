import type { ReactNode } from "react";
import PageTrail from "./PageTrail";
import { JsonLd, breadcrumbs, webPageNode } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";

export default function CruiseInfoPage({ path, title, description, children, type }: {
  path: string; title: string; description: string; children: ReactNode; type?: string;
}) {
  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@graph": [
        webPageNode({ path, name: title, description, type }),
        breadcrumbs([{ name: "Главная", url: `${SITE_URL}/` }, { name: title, url: new URL(path, SITE_URL).href }]),
      ] }} />
      <article className="container prose-page">
        <h1>{title}</h1>
        {children}
      </article>
      <PageTrail items={[{ label: "Главная", href: "/" }, { label: title }]} />
    </>
  );
}
