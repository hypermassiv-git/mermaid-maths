import { iconImage } from "@/lib/brand";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return iconImage("bubbles", 64);
}
