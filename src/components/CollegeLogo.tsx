// src/components/CollegeLogo.tsx
"use client";

import React from "react";
import Image from "next/image";

interface LogoProps {
  className?: string;
  size?: number;
}

export default function CollegeLogo({ className = "", size = 44 }: LogoProps) {
  return (
    <Image
      src="/college-logo.png"
      alt="Hon. Balasaheb Jadhav College Logo"
      width={size}
      height={size}
      className={`rounded-full object-contain shrink-0 drop-shadow-md bg-white p-0.5 ${className}`}
      style={{ width: `${size}px`, height: `${size}px` }}
    />
  );
}
