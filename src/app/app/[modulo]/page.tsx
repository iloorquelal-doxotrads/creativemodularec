import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { plannedModules } from "@/config/navigation";
import { t } from "@/i18n";
import { ModulePlaceholder } from "../ModulePlaceholder";

/** Módulos de fases futuras: solo estructura, sin datos. */
function findModule(slug: string) {
  return plannedModules.find((item) => item.slug === slug);
}

export function generateStaticParams() {
  return plannedModules.map((item) => ({ modulo: item.slug }));
}

export async function generateMetadata({ params }: PageProps<"/app/[modulo]">): Promise<Metadata> {
  const item = findModule((await params).modulo);
  return { title: item ? t(item.labelKey) : undefined };
}

export default async function ModulePage({ params }: PageProps<"/app/[modulo]">) {
  const item = findModule((await params).modulo);
  if (!item) notFound();
  return <ModulePlaceholder item={item} />;
}
