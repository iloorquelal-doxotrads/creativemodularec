import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { appNavigation } from "@/config/navigation";
import { t } from "@/i18n";
import { ModulePlaceholder } from "../ModulePlaceholder";

const modules = appNavigation.filter((item) => item.slug !== "");

function findModule(slug: string) {
  return modules.find((item) => item.slug === slug);
}

export function generateStaticParams() {
  return modules.map((item) => ({ modulo: item.slug }));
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
