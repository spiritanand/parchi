import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

const fontPath = path.join(
  process.cwd(),
  "node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-normal.woff",
);

export function Mark({ px }: { px: number }) {
  const s = px / 64;
  return (
    <div
      style={{
        width: px,
        height: px,
        display: "flex",
        position: "relative",
        background: "#0e7490",
        borderRadius: 15 * s,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 11 * s,
          top: -5 * s,
          fontFamily: "Plex",
          fontWeight: 700,
          fontSize: 54 * s,
          lineHeight: 1,
          color: "#ffffff",
        }}
      >
        p
      </div>
      <div
        style={{
          position: "absolute",
          left: 45 * s,
          top: 28 * s,
          width: 9 * s,
          height: 9 * s,
          borderRadius: 999,
          background: "#a5f3fc",
        }}
      />
    </div>
  );
}

export async function renderMark(px: number) {
  return new ImageResponse(<Mark px={px} />, {
    width: px,
    height: px,
    fonts: [
      {
        name: "Plex",
        data: await readFile(fontPath),
        weight: 700,
        style: "normal",
      },
    ],
  });
}
