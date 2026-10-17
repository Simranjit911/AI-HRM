import { redirect } from "next/navigation";

interface LegacyPageProps {
  params: Promise<{ id: string }>;
}

export default async function LegacyAdminEmployeeDetailPage(props: LegacyPageProps) {
  const { id } = await props.params;
  redirect(`/employees/${id}`);
}
