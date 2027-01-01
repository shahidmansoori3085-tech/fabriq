"use client";
import { useEffect } from "react";
import { markSource } from "@/lib/track";

/** On the public pages: counts where the reader came from, as the app's first page does. */
export function CountSource() {
  useEffect(() => { markSource(); }, []);
  return null;
}
