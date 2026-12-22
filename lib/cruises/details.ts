import { fetchLavoyageDetails } from "@/lib/lavoyage/details";

/* Единая точка входа для страницы круиза: подробности из локального снимка API ЛаВояж. */
export function getCruiseDetails(id: number, _shipId?: number) {
  return fetchLavoyageDetails(id);
}
