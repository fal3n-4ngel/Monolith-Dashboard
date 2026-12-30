import { ImageResponse } from "next/og";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#EFECE6",
          borderRadius: 7,
        }}
      >
        <svg width="32" height="32" viewBox="0 0 64 64" fill="none">
          <path
            d="M19 14.8C19 12.9 20.8 11.7 22.6 12.3L43 18.9C44.2 19.3 45 20.4 45 21.7V49.5C45 51.2 43.7 52.5 42 52.5H22C20.3 52.5 19 51.2 19 49.5V14.8Z"
            fill="#181817"
          />
          <rect x="27.5" y="40" width="17.5" height="6.5" fill="#F26522" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
