import { redirect } from "next/navigation";
import { buildQueryString } from "@/lib/route-redirect";

interface LegacyPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export default async function LegacyLeaveCalendarPage(props: LegacyPageProps) {
  const params = props.searchParams ? await props.searchParams : undefined;
  redirect(`/leaves/calendar${buildQueryString(params)}`);
}
