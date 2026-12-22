import { shareImage } from "@/lib/brand";

export const alt = "Mermaid Maths: Know your liquidation risk on Neverland";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return shareImage({ motif: "bubbles", name: "Mermaid Maths", tagline: "Know your liquidation risk on Neverland", domain: "mermaidmaths.neverland.money" });
}
