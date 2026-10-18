import { redirect } from "next/navigation";
import { buildQueryString } from "@/lib/route-redirect";

interface LegacyPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * There is no standalone leave-type route. Leave types are managed as part of
 * the leave workflows; direct visits go to the leave management page.
 */
export default async function LegacyLeaveTypePage(props: LegacyPageProps) {
  const params = props.searchParams ? await props.searchParams : undefined;
  redirect(`/leaves${buildQueryString(params)}`);
}
