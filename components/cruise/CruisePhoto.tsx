"use client";

import Image from "next/image";
import { useState } from "react";
import CruiseScene from "./CruiseScene";
import photoAssets from "@/lib/cruises/photo-assets.json";
import { withBasePath } from "@/lib/basePath";
import { skipImageOptimizer } from "@/lib/cruises/photo";

export default function CruisePhoto({ src, alt, priority = false, sizes }: { src?: string; alt: string; priority?: boolean; sizes: string }) {
  const [failed, setFailed] = useState(false);
  const raw = src ? (photoAssets as Record<string,string>)[src] || src : undefined;
  const resolved = raw && raw.startsWith("/") ? withBasePath(raw) : raw;
  /* Запасная картинка (SVG-сцена, 1,8 КБ разметки) только когда фото нет или оно не загрузилось. Раньше она лежала под каждым фото:
     на главной это 22 копии и 39 КБ HTML, которые никто не видел (под загруженным фото её не видно, пока грузится, виден фон). */
  if (!resolved || failed) return <div className="cruise-card__illustration"><CruiseScene compact /><span>Иллюстрация · фото недоступно</span></div>;
  return <>{<Image src={resolved} alt={alt} fill sizes={sizes} quality={70} preload={priority} unoptimized={skipImageOptimizer(resolved)} onError={() => setFailed(true)} />}</>;
}
