import { redirect } from "next/navigation";
import { buildQueryString } from "@/lib/route-redirect";

interface LegacyPageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * The standalone leave types page has been retired.
 * Leave-type data and configuration remain available to the leave workflows
 * (application form, balances, AI policy management); direct visits are
 * redirected to the leave management page.
 */
export default async function LegacyLeaveTypesPage(props: LegacyPageProps) {
  const params = props.searchParams ? await props.searchParams : undefined;
  redirect(`/leaves${buildQueryString(params)}`);
}
