import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function DashboardRouteLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading page">
      <div className="flex flex-col gap-2"><Skeleton className="h-8 w-64" /><Skeleton className="h-4 w-96 max-w-full" /></div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <Card key={index}><CardHeader className="gap-2"><Skeleton className="h-4 w-28" /><Skeleton className="h-3 w-40" /></CardHeader><CardContent><Skeleton className="h-8 w-20" /></CardContent></Card>)}
      </div>
      <Card><CardContent className="flex flex-col gap-3 p-6">{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-10 w-full rounded-lg" />)}</CardContent></Card>
    </div>
  );
}
