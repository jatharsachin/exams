// src/components/SPPULogo.tsx
"use client";

import React from "react";
import Image from "next/image";

interface LogoProps {
  className?: string;
  size?: number;
}

export default function SPPULogo({ className = "", size = 44 }: LogoProps) {
  return (
    <Image
      src="/sppu-logo.png"
      alt="Savitribai Phule Pune University Logo"
      width={size}
      height={size}
      className={`object-contain shrink-0 drop-shadow-md p-0.5 ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}
