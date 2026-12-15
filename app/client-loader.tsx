"use client";

import { useEffect } from "react";
import * as vehicleFit from "../lib/vehicle-fit";

export default function ClientLoader() {
  useEffect(() => {
    let cancelled = false;
    const scripts: HTMLScriptElement[] = [];
    Object.assign(window, {TekotoVehicleFit: vehicleFit});
    const journeyWindow=window as Window & {TekotoJourneyBooting?:boolean;render?:()=>void};
    journeyWindow.TekotoJourneyBooting=true;
    (window as Window & {TekotoJourneyBooting?:boolean}).TekotoJourneyBooting = true;
    (async () => {
      for (const src of ["/model.js", "/vans.js", "/van-fit.js", "/app.js?v=20261119-freight", "/launch-overrides.js?v=20261124-three-pages", "/campaign-journey.js?v=20261129-fit", "/vehicle-fit-form.js?v=20261129-fit"]) {
        if (cancelled) return;
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement("script");
          script.src = src;
          script.onload = () => resolve();
          script.onerror = () => reject(new Error(`Unable to load ${src}`));
          scripts.push(script);
          document.body.appendChild(script);
        });
      }
      journeyWindow.TekotoJourneyBooting=false;
      if(!cancelled)journeyWindow.render?.();
      (window as Window & {TekotoJourneyBooting?:boolean}).TekotoJourneyBooting = false;
      window.dispatchEvent(new Event('tekoto:journey-ready'));
    })().catch(error => console.error(error));
    return () => { cancelled = true; for (const script of scripts) script.remove(); };
  }, []);
  return null;
}
