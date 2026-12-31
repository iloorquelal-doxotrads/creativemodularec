"use client";

import dynamic from "next/dynamic";
import { PageLoading } from "@/components/ui/Card";

/** Solo en el teléfono: al abrir revisa si quedaron cambios sin mandar. */
export const VisitLoader = dynamic(() => import("./VisitWizard").then((m) => m.VisitWizard), { ssr: false, loading: () => <PageLoading /> });
