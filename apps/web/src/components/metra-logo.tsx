import React from "react";

interface MetraLogoProps {
  variant?: "espresso" | "hueso" | "camel";
  height?: number;
  className?: string;
}

const COLOR_MAP = {
  espresso: "#2A211A",
  hueso: "#F3ECE0",
  camel: "#C69C6D",
} as const;

/**
 * Logotipo oficial METRA extraído 1:1 de metra-vectores-logo.vectorcraft (relación 7.965:1).
 */
export function MetraLogo({
  variant = "espresso",
  height = 20,
  className,
}: MetraLogoProps) {
  const fill = COLOR_MAP[variant];
  const mFill = variant === "espresso" ? COLOR_MAP.camel : fill;
  const width = Math.round(height * (959.67 / 120.49));

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox="0 0 959.67 120.49"
      role="img"
      aria-label="METRA"
      className={className}
    >
      <polygon
        points="261.015,38.428 261.015,52.807 331.260,52.807 331.260,78.426 261.015,78.426 261.015,93.632 353.574,93.632 353.574,118.093 231.265,118.093 231.265,13.966 353.574,13.966 353.574,38.428"
        fill={fill}
      />
      <polygon
        points="553.401,38.924 497.205,38.924 497.205,118.094 467.454,118.094 467.454,38.924 411.259,38.924 411.259,13.966 553.401,13.966"
        fill={fill}
      />
      <path
        d="M 642.490 62.229 L 690.422 62.229 C 702.716 62.229 718.190 64.235 718.190 49.832 C 718.190 37.701 701.402 38.924 695.380 38.924 L 642.490 38.924 Z M 722.817 83.715 L 744.139 118.094 L 709.099 118.094 L 690.423 87.186 L 642.490 87.186 L 642.490 118.094 L 612.740 118.094 L 612.740 13.966 L 703.645 13.966 C 729.925 13.966 747.940 21.050 747.940 49.832 C 747.940 68.675 738.354 77.600 722.817 83.715"
        fillRule="evenodd"
        fill={fill}
      />
      <path
        d="M 899.421 71.318 L 879.838 35.948 L 858.794 71.318 Z M 910.494 93.466 L 847.721 93.466 L 834.029 118.094 L 800.007 118.094 L 859.674 13.966 L 899.838 13.966 L 959.670 118.094 L 925.482 118.094 Z"
        fillRule="evenodd"
        fill={fill}
      />
      <path
        d="M 177.182 104.788 L 147.431 104.788 L 147.431 51.072 L 119.384 80.124 C 110.795 89.020 98.962 94.044 86.597 94.044 L 86.597 94.044 C 76.126 94.044 65.974 90.439 57.849 83.833 L 29.751 56.857 L 29.751 120.490 L 0.000 120.490 L 0.000 55.334 C 0.000 39.287 13.008 26.279 29.054 26.279 L 29.054 26.279 C 35.708 26.279 42.159 28.563 47.330 32.748 L 77.385 61.199 C 82.374 65.236 89.585 64.936 94.222 60.498 L 126.348 29.750 L 67.269 29.750 L 67.269 0.000 L 159.086 0.000 C 169.080 0.000 177.182 8.102 177.182 18.096 Z"
        fill={mFill}
      />
    </svg>
  );
}
