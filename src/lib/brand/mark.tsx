import { ImageResponse } from "next/og";

const BRAND = "#0e7490";
const TEETH = 4;

export function Mark({ px }: { px: number }) {
  const s = px / 64;
  const paper = { left: 16, top: 9, width: 32, height: 43 };
  const tooth = paper.width / TEETH;
  const side = tooth / Math.SQRT2;
  const line = (top: number, width: number, color: string, height = 3.5) => (
    <div
      style={{
        position: "absolute",
        left: (paper.left + 6) * s,
        top: top * s,
        width: width * s,
        height: height * s,
        borderRadius: 999,
        background: color,
      }}
    />
  );
  return (
    <div
      style={{
        width: px,
        height: px,
        display: "flex",
        position: "relative",
        background: BRAND,
        borderRadius: 15 * s,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: paper.left * s,
          top: paper.top * s,
          width: paper.width * s,
          height: paper.height * s,
          borderTopLeftRadius: 3 * s,
          borderTopRightRadius: 3 * s,
          background: "#ffffff",
        }}
      />
      {line(16, 20, "#94a3b8")}
      {line(23, 14, "#94a3b8")}
      {line(30, 17, "#94a3b8")}
      {line(39, 20, BRAND, 4.5)}
      {Array.from({ length: TEETH }, (_, i) => (
        <div
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed row of identical notches
          key={i}
          style={{
            position: "absolute",
            left: (paper.left + i * tooth + (tooth - side) / 2) * s,
            top: (paper.top + paper.height - side / 2) * s,
            width: side * s,
            height: side * s,
            transform: "rotate(45deg)",
            background: BRAND,
          }}
        />
      ))}
    </div>
  );
}

export async function renderMark(px: number) {
  return new ImageResponse(<Mark px={px} />, { width: px, height: px });
}
