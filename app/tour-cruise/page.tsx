import { notFound, permanentRedirect, redirect } from "next/navigation";

import { getCatalog } from "@/lib/cruises/server";
import type { Params } from "@/lib/cruises/filters";

/* Старый адрес действующего сайта: /tour-cruise?id=N. Номера на старом сайте - его собственные (id 14606 там
   «Мустай Карим» 16.11.2026, а в Infoflot тот же номер - круиз 2013 года), поэтому подставлять N в /kruiz/N вслепую нельзя.
   Заезд есть в нашем каталоге под тем же номером - 301 на него; иначе заезд уже ушёл или номер чужой - на каталог (302),
   чтобы человек не попал на 404 или на чужой круиз. */
export default async function OldCruiseUrl({ searchParams }: { searchParams: Promise<Params> }) {
  const raw = (await searchParams).id;
  const id = Number(Array.isArray(raw) ? raw[0] : raw);
  if (!Number.isInteger(id) || id <= 0) notFound();
  if ((await getCatalog()).get(id)) permanentRedirect(`/kruiz/${id}`);
  redirect("/kruizy");
}
