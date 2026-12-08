/**
 * Icons and link-preview images for Hyper's three Neverland tools. This file is identical in
 * Wisdom of the Wind, Hook's Nook and Mermaid Maths: each app only picks its own motif, so the
 * family looks the same everywhere and keeps one trait of its own (wind, gold glints, bubbles).
 */
import { ImageResponse } from "next/og";

export type Motif = "wind" | "glint" | "bubbles";

const NIGHT = "#12002c";
const LAVENDER = "#e5cdfe";

/** The app's mark as an SVG string: the motif on the shared night-purple tile. */
export function iconSvg(motif: Motif, { rounded = true }: { rounded?: boolean } = {}): string {
  const tile = `<rect width="64" height="64" ${rounded ? 'rx="14"' : ""} fill="url(#bg)"/>`;
  const defs = `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#370f64"/><stop offset="1" stop-color="${NIGHT}"/></linearGradient>`;
  const marks: Record<Motif, { defs: string; body: string }> = {
    wind: {
      defs: "",
      body: `<g fill="none" stroke="#f6eeff" stroke-width="4.5" stroke-linecap="round">
        <path d="M11 25h27a7 7 0 1 0-7-7"/>
        <path d="M11 35h34a7 7 0 1 1-7 7"/>
        <path d="M17 45h12"/>
      </g>
      <circle cx="50" cy="20" r="2.6" fill="${LAVENDER}"/>`,
    },
    glint: {
      defs: `<linearGradient id="gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6d8"/><stop offset=".45" stop-color="#ffd77a"/><stop offset="1" stop-color="#e9a23b"/></linearGradient>`,
      body: `<path transform="translate(10 10) scale(1.6)" d="M12 0C12.8 7.2 16.8 11.2 24 12C16.8 12.8 12.8 16.8 12 24C11.2 16.8 7.2 12.8 0 12C7.2 11.2 11.2 7.2 12 0Z" fill="url(#gold)"/>
      <path transform="translate(44 8) scale(.5)" d="M12 0C12.8 7.2 16.8 11.2 24 12C16.8 12.8 12.8 16.8 12 24C11.2 16.8 7.2 12.8 0 12C7.2 11.2 11.2 7.2 12 0Z" fill="url(#gold)"/>`,
    },
    bubbles: {
      defs: `<radialGradient id="bub" cx=".34" cy=".3" r=".75"><stop offset="0" stop-color="#ffffff" stop-opacity=".75"/><stop offset=".45" stop-color="${LAVENDER}" stop-opacity=".22"/><stop offset="1" stop-color="${LAVENDER}" stop-opacity=".08"/></radialGradient>`,
      body: `<circle cx="28" cy="36" r="17" fill="url(#bub)" stroke="${LAVENDER}" stroke-opacity=".7" stroke-width="2"/>
      <circle cx="48" cy="17" r="7" fill="url(#bub)" stroke="${LAVENDER}" stroke-opacity=".7" stroke-width="1.6"/>
      <circle cx="49" cy="40" r="3.5" fill="url(#bub)" stroke="${LAVENDER}" stroke-opacity=".7" stroke-width="1.2"/>`,
    },
  };
  const m = marks[motif];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs>${defs}${m.defs}</defs>${tile}${m.body}</svg>`;
}

const svgUrl = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

/** A square PNG of the mark, for app/icon.tsx and app/apple-icon.tsx. */
export function iconImage(motif: Motif, px: number, opts?: { rounded?: boolean }) {
  return new ImageResponse(
    // eslint-disable-next-line @next/next/no-img-element
    <img src={svgUrl(iconSvg(motif, opts))} width={px} height={px} alt="" />,
    { width: px, height: px },
  );
}

/** Fetches one font weight from Google Fonts as TTF, cut down to the characters used. */
async function googleFont(family: string, weight: number, text: string): Promise<ArrayBuffer> {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}:wght@${weight}&text=${encodeURIComponent(text)}`)).text();
  const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
  if (!url) throw new Error(`No ${family} font file`);
  return (await fetch(url)).arrayBuffer();
}

/** Decorations in the motif, kept to the edges like the apps' own backgrounds. */
function motifMarks(motif: Motif) {
  if (motif === "wind") {
    const motes = [[90, 120, 6], [200, 470, 4], [1080, 140, 5], [1010, 500, 6], [150, 300, 3], [1140, 250, 4], [960, 80, 3], [260, 90, 3]];
    return motes.map(([x, y, r], i) => (
      <div key={i} style={{ position: "absolute", left: x, top: y, width: r * 2, height: r * 2, borderRadius: 999, background: LAVENDER, boxShadow: `0 0 ${r * 4}px ${r}px rgba(229,205,254,0.35)` }} />
    ));
  }
  if (motif === "glint") {
    const glints = [[80, 90, 46], [170, 430, 30], [1060, 110, 38], [1000, 460, 50], [120, 270, 22], [1120, 300, 24]];
    const star = iconSvg("glint").match(/<linearGradient id="gold"[\s\S]*?<\/linearGradient>/)![0];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><defs>${star}</defs><path d="M12 0C12.8 7.2 16.8 11.2 24 12C16.8 12.8 12.8 16.8 12 24C11.2 16.8 7.2 12.8 0 12C7.2 11.2 11.2 7.2 12 0Z" fill="url(#gold)"/></svg>`;
    // eslint-disable-next-line @next/next/no-img-element
    return glints.map(([x, y, s], i) => <img key={i} src={svgUrl(svg)} width={s} height={s} alt="" style={{ position: "absolute", left: x, top: y, opacity: 0.8 }} />);
  }
  const bubbles = [[90, 380, 70], [200, 110, 34], [1040, 90, 54], [1040, 495, 76], [150, 520, 26], [1130, 300, 30]];
  return bubbles.map(([x, y, s], i) => (
    <div
      key={i}
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: s,
        height: s,
        borderRadius: 999,
        backgroundImage: "radial-gradient(circle at 32% 30%, rgba(255,255,255,0.4), rgba(229,205,254,0.1) 45%, rgba(229,205,254,0.03) 70%)",
        border: "2px solid rgba(229,205,254,0.3)",
      }}
    />
  ));
}

export const shareImageSize = { width: 1200, height: 630 };

/** The link preview: shared backdrop, the mark, the Cinzel title, one line on what it does. */
export async function shareImage({ motif, name, tagline, domain }: { motif: Motif; name: string; tagline: string; domain: string }) {
  let fonts: { name: string; data: ArrayBuffer; weight: 400 | 600; style: "normal" }[] = [];
  try {
    fonts = [
      { name: "Cinzel", data: await googleFont("Cinzel", 400, name), weight: 400, style: "normal" },
      { name: "Quicksand", data: await googleFont("Quicksand", 600, tagline + domain), weight: 600, style: "normal" },
    ];
  } catch {
    // Without network the preview still renders, in the default font.
  }
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          backgroundColor: NIGHT,
          backgroundImage:
            "radial-gradient(ellipse 60% 40% at 12% 0%, rgba(126,99,255,0.2) 0%, transparent 70%), radial-gradient(ellipse 50% 35% at 80% 4%, rgba(180,82,255,0.24) 0%, transparent 70%), linear-gradient(116deg, #2e0958, #10002c 50%, #200041)",
          fontFamily: "Quicksand",
        }}
      >
        <div style={{ position: "absolute", left: 300, top: 90, width: 600, height: 300, borderRadius: 999, background: "rgba(154,92,255,0.25)", filter: "blur(80px)" }} />
        {motifMarks(motif)}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={svgUrl(iconSvg(motif))} width={112} height={112} alt="" style={{ borderRadius: 26 }} />
        <div
          style={{
            marginTop: 36,
            fontFamily: "Cinzel",
            fontSize: name.length > 14 ? 80 : 92,
            letterSpacing: "0.06em",
            backgroundImage: `linear-gradient(180deg, #ffffff 35%, ${LAVENDER})`,
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          {name}
        </div>
        <div style={{ marginTop: 18, fontSize: 36, color: "#d4cedc", maxWidth: 900, textAlign: "center" }}>{tagline}</div>
        <div style={{ position: "absolute", bottom: 40, fontSize: 26, color: LAVENDER }}>{domain}</div>
      </div>
    ),
    { ...shareImageSize, fonts },
  );
}
