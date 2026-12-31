"use client";

import { useState } from "react";
import type { ShowContent } from "@/lib/visits/ideas";
import { ShowCase, type Likes } from "../ShowCase";

/** Muestrario suelto, sin una visita abierta: lo marcado no se guarda. */
export function Viewer({ content }: { content: ShowContent }) {
  const [likes, setLikes] = useState<Likes>({ styles: [], favorites: [], mixes: [], extras: [] });
  return <ShowCase room={null} likes={likes} onLikes={setLikes} content={content} />;
}
