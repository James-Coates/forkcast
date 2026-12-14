import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#C43228",
          color: "#FFF6EA",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 110,
          fontFamily: "Georgia",
        }}
      >
        f
      </div>
    ),
    { ...size },
  );
}
