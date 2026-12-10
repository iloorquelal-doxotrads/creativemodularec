import { appNavigation } from "@/config/navigation";
import { ModulePlaceholder } from "./ModulePlaceholder";

export const metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return <ModulePlaceholder item={appNavigation[0]} />;
}
