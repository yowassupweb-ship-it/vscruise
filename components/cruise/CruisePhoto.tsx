"use client";

import Image from "next/image";
import { useState } from "react";
import CruiseScene from "./CruiseScene";
import photoAssets from "@/lib/cruises/photo-assets.json";

export default function CruisePhoto({ src, alt, priority = false, sizes }: { src?: string; alt: string; priority?: boolean; sizes: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = src ? (photoAssets as Record<string,string>)[src] || src : undefined;
  return <><div className="cruise-card__illustration" aria-hidden={!!src && !failed}><CruiseScene compact /><span>{failed || !src ? "Иллюстрация · фото недоступно" : "Иллюстрация"}</span></div>{resolved && !failed && <Image src={resolved} alt={alt} fill sizes={sizes} quality={70} preload={priority} onError={() => setFailed(true)} />}</>;
}
