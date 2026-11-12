import type { Metadata } from "next";

import NotFound from "@/components/NotFound/NotFound";

export const metadata: Metadata = {
  title: "Страница не найдена",
  robots: { index: false, follow: false },
  alternates: { canonical: null },
};

export default function NotFoundPage() {
  return <NotFound />;
}
