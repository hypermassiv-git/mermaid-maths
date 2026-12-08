export type DataMode = "live" | "mock";

export function getDataMode(): DataMode {
  return process.env.DATA_MODE === "live" ? "live" : "mock";
}
