import { fetchCruiseDetails } from "./api";
import { IS_COMBINED, IS_LAVOYAGE, LAVOYAGE_ID_OFFSET } from "./source";
import { fetchLavoyageDetails } from "@/lib/lavoyage/details";

/* Единая точка входа для страницы круиза: подробности из Infoflot, из
   локального снимка API ЛаВояж или из обоих источников (combined). */
export function getCruiseDetails(id: number, shipId?: number) {
  if (IS_LAVOYAGE) return fetchLavoyageDetails(id);
  if (IS_COMBINED && id >= LAVOYAGE_ID_OFFSET) return fetchLavoyageDetails(id - LAVOYAGE_ID_OFFSET);
  return fetchCruiseDetails(id, shipId);
}
