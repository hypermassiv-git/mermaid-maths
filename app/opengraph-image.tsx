import { shareImage } from "@/lib/brand";

export const alt = "Mermaid Maths: What you'd really lose in a Neverland liquidation";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return shareImage({ motif: "bubbles", name: "Mermaid Maths", tagline: "What you'd really lose in a Neverland liquidation", domain: "mermaid-maths.vercel.app" });
}
