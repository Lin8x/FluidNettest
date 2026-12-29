// What the Wi-Fi survey screen has open, kept while you visit other screens.
import type { WifiNet } from "../core/wifi";

export type WifiSeg = "nearby" | "survey" | "plan" | "report";
export type SurveyMode = "view" | "tap" | "walk";
export type PlanTool = "select" | "ap" | "wall" | "scale";

class WifiUi {
  seg = $state<WifiSeg>("nearby");
  siteId = $state("");
  floorId = $state("");
  snapId = $state("");
  compareId = $state("");
  viz = $state("signal");
  net = $state("*");
  band = $state("all");
  thr = $state<Record<string, number>>({});
  colorBlind = $state(false);
  onlyBad = $state(false);
  mode = $state<SurveyMode>("view");
  speed = $state(false);
  pviz = $state("signal");
  pband = $state("all");
  tool = $state<PlanTool>("select");
  model = $state("ceil-6");
  material = $state<"drywall" | "glass" | "wood" | "brick" | "concrete" | "metal" | "lead" | "outer">("drywall");
  /** The last nearby scan, kept between visits. */
  nearby = $state<WifiNet[] | null>(null);
  nearbyTime = $state(0);
  /** Scanning, and "Keep updating", which carries on while you visit other screens. */
  scanning = $state(false);
  auto = $state(false);
  timer: ReturnType<typeof setInterval> | undefined;
}

export const wui = new WifiUi();
