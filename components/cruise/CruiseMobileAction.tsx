"use client";
import Price from "@/components/cruise/Price";


import { useEffect, useState } from "react";

export default function CruiseMobileAction({ price }: { price: number }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const panel = document.getElementById("cr-booking");
    if (!panel || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(!entry.isIntersecting));
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);
  return visible ? <div className="cr-mobile-action" aria-label="Заявка на этот круиз">
    <div><b>от <Price value={price}/></b></div>
    <a href="#cr-booking" className="btn" onClick={() => { requestAnimationFrame(() => document.getElementById("lf-name")?.focus({ preventScroll: true })); }}>Оставить заявку</a>
  </div> : null;
}
