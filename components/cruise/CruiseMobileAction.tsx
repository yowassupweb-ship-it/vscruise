"use client";
import Price from "@/components/cruise/Price";


import { useEffect, useState } from "react";

import type { CruiseLeadContext } from "@/lib/cruiseLead";
import CruiseLeadButton from "./CruiseLeadButton";

export default function CruiseMobileAction({ price, actionLabel, lead }: { price: number; actionLabel: string; lead: CruiseLeadContext }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const panel = document.getElementById("cr-booking");
    const action = document.getElementById("cr-booking-action");
    if (!panel || !action) return;
    const update = () => {
      const booking = panel.getBoundingClientRect();
      setVisible(action.getBoundingClientRect().bottom <= 0 && booking.top >= window.innerHeight);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  return visible ? <div className="cr-mobile-action" aria-label="Заявка на этот круиз">
    <div><b>от <Price value={price}/></b></div>
    <CruiseLeadButton href="#cr-booking" className="btn" context={lead}>{actionLabel}</CruiseLeadButton>
  </div> : null;
}
