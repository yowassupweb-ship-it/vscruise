/* Источник каталога: infoflot (основной сайт), lavoyage (витрина на API ЛаВояж)
   или combined (оба API в одном каталоге lightspeed). */
const value = (process.env.NEXT_PUBLIC_CRUISE_SOURCE || process.env.CRUISE_SOURCE || "infoflot").trim();
export const CRUISE_SOURCE = value === "lavoyage" || value === "combined" ? value : "infoflot";
export const IS_LAVOYAGE = CRUISE_SOURCE === "lavoyage";
export const IS_COMBINED = CRUISE_SOURCE === "combined";

/* В объединённом каталоге id ЛаВояж сдвигаются, чтобы не пересечься с id Infoflot. */
export const LAVOYAGE_ID_OFFSET = 1_000_000;
