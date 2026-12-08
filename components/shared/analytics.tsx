"use client";

import { useEffect } from "react";
import { siteOrigin } from "../../config/site";

export function Analytics() {
  useEffect(() => {
    if (location.origin !== siteOrigin || document.querySelector("[data-toolbox-telemetry]")) return;
    const script = document.createElement("script");
    script.src = "https://vibefriends.com/telemetry/v1.js";
    script.defer = true;
    script.dataset.toolboxTelemetry = "true";
    script.dataset.vcProductId = "cmuh8urlx00000agmjso6gzh7";
    script.dataset.vcAuthKey = "vc_web_frSn6eeP05UN0qcg7d62ukzJzH97w32iD9TBi4eEKtY";
    document.head.append(script);
  }, []);
  return null;
}
