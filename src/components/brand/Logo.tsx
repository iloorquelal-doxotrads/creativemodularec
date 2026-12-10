import Image from "next/image";
import { brandLogos } from "@/config/brand";

type LogoProps = {
  /** "full": cubo con texto. "symbol": solo el cubo (tamaños pequeños). */
  variant?: "full" | "symbol";
  /** Alto en píxeles. El ancho se calcula para conservar la proporción original. */
  height?: number;
  className?: string;
  priority?: boolean;
};

/** Proporción del logo oficial (ancho / alto). No modificar. */
const LOGO_RATIO = 1081 / 1240;

/**
 * Logo oficial de CreativeModularEC. Siempre se muestra completo y sin deformar:
 * no se recolorea, no se recorta y no se estira.
 */
export function Logo({ variant = "full", height = 48, className, priority }: LogoProps) {
  const src = variant === "full" ? brandLogos.full : brandLogos.symbol;
  return (
    <Image
      src={src}
      alt="CreativeModularEC"
      width={Math.round(height * LOGO_RATIO)}
      height={height}
      className={className}
      priority={priority}
      unoptimized
    />
  );
}
