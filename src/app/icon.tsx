import { ImageResponse } from "next/og";

export const size = { width: 512, height: 512 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#FFF6EA",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: 380,
            height: 380,
            borderRadius: 108,
            background: "#C43228",
            color: "#FFF6EA",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 230,
            fontFamily: "Georgia",
          }}
        >
          f
        </div>
      </div>
    ),
    { ...size },
  );
}
