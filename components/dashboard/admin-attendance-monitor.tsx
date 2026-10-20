"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import type { AdminAttendanceData } from "@/lib/services/dashboard-service"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { AttendanceStatusBadge } from "@/components/ui/status-badge"
import { DatePicker } from "@/components/ui/date-picker"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Clock, Search, RefreshCw } from "lucide-react"
import { Cell, Pie, PieChart } from "recharts"
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { SectionErrorBox } from "@/components/ui/status-wrapper"

const STATUS_CHART_KEYS: Record<string, string> = {
  "On time": "onTime",
  "Late arrival": "late",
  "Checked out": "checkedOut",
  "On approved leave": "onLeave",
  "Not checked in": "notCheckedIn",
}

const STATUS_CHART_COLORS: Record<string, string> = {
  "chart-1": "var(--color-chart-1)",
  "chart-2": "var(--color-chart-2)",
  "chart-3": "var(--color-chart-3)",
  "chart-4": "var(--color-chart-4)",
  "chart-5": "var(--color-chart-5)",
  muted: "var(--color-muted-foreground)",
}

function parseDateOnly(value: string | undefined): Date | undefined {
  if (!value) return undefined
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return undefined
  return new Date(year, month - 1, day)
}

function toDateOnly(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function formatDateLabel(value: string): string {
  const date = parseDateOnly(value)
  if (!date) return value
  return date.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  })
}

export function AdminAttendanceMonitor({
  initialData,
  scope = "organization",
  selectedDate,
  onDateChange,
}: {
  initialData: AdminAttendanceData | null
  scope?: "organization" | "team"
  selectedDate?: string
  onDateChange?: (date: string) => void
}) {
  const router = useRouter()
  const [isRefreshing, startRefresh] = useTransition()

  const [search, setSearch] = useState("")
  const [filterStatus, setFilterStatus] = useState<string>("ALL")

  const refresh = () => {
    startRefresh(() => router.refresh())
  }

  const isTeam = scope === "team"

  if (!initialData) {
    return (
      <SectionErrorBox
        message={
          isTeam
            ? "Could not load team attendance."
            : "Could not load organization attendance."
        }
        onRetry={refresh}
      />
    )
  }

  const activeDate = selectedDate ?? initialData.date.slice(0, 10)
  const activeDateLabel = formatDateLabel(activeDate)
  const records = initialData.records
  const stats = initialData.stats
  const chartData = initialData.chartData

  const donutData = chartData
    .filter((item) => item.count > 0)
    .map((item) => ({
      key: STATUS_CHART_KEYS[item.name] ?? item.name,
      label: item.name,
      count: item.count,
      percentage: item.percentage,
      fill: STATUS_CHART_COLORS[item.color] ?? "var(--color-muted-foreground)",
    }))

  const donutConfig = donutData.reduce<ChartConfig>((acc, item) => {
    acc[item.key] = { label: item.label, color: item.fill }
    return acc
  }, {})

  const filteredRecords = records.filter((r) => {
    const matchesSearch =
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.email.toLowerCase().includes(search.toLowerCase()) ||
      r.department.toLowerCase().includes(search.toLowerCase()) ||
      r.employeeCode.toLowerCase().includes(search.toLowerCase())

    if (!matchesSearch) return false
    if (filterStatus === "ALL") return true
    return r.status === filterStatus
  })

  const formatTime = (isoString: string | null) => {
    if (!isoString) return "—"
    const date = new Date(isoString)
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Attendance Analytics & Charts Card */}
      <Card>
        <CardHeader className="flex flex-col gap-2 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Clock className="h-4 w-4 text-primary" />
              {isTeam ? "Team attendance" : "Organization attendance"}
            </CardTitle>
            <CardDescription>
              Attendance, punctuality, and daily rates for {activeDateLabel}.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <DatePicker
              value={parseDateOnly(activeDate)}
              onChange={(date) => {
                if (date) onDateChange?.(toDateOnly(date))
              }}
              className="w-44"
            />
            <Button
              variant="outline"
              size="sm"
              disabled={isRefreshing}
              onClick={refresh}
            >
              <RefreshCw
                data-icon="inline-start"
                className={
                  isRefreshing ? "animate-spin text-primary" : undefined
                }
              />
              <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Key Metric Numbers */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
              <span className="text-xs font-medium text-muted-foreground">
                Attendance rate
              </span>
              <div className="mt-1 text-xl font-semibold text-foreground tabular-nums">
                {stats.attendanceRate}%
              </div>
              <span className="text-[11px] text-muted-foreground">
                {stats.presentTotal} of {stats.totalEmployees}{" "}
                {isTeam ? "team members" : "employees"} active
              </span>
            </div>

            <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
              <span className="text-xs font-medium text-muted-foreground">
                On-time rate
              </span>
              <div className="mt-1 text-xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                {stats.onTimeRate}%
              </div>
              <span className="text-[11px] text-muted-foreground">
                {stats.onTimeCount} on-time arrivals
              </span>
            </div>

            <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
              <span className="text-xs font-medium text-muted-foreground">
                Late arrivals
              </span>
              <div className="mt-1 text-xl font-semibold text-amber-600 tabular-nums dark:text-amber-400">
                {stats.lateCount}
              </div>
              <span className="text-[11px] text-muted-foreground">
                Past the grace period
              </span>
            </div>

            <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
              <span className="text-xs font-medium text-muted-foreground">
                On leave
              </span>
              <div className="mt-1 text-xl font-semibold text-blue-600 tabular-nums dark:text-blue-400">
                {stats.onLeaveCount}
              </div>
              <span className="text-[11px] text-muted-foreground">
                Approved leave
              </span>
            </div>
          </div>

          {/* Attendance Distribution Donut */}
          <div className="grid items-center gap-6 sm:grid-cols-[minmax(0,200px)_1fr]">
            <div className="relative mx-auto h-44 w-44">
              {donutData.length > 0 ? (
                <>
                  <ChartContainer
                    config={donutConfig}
                    className="aspect-square h-full w-full"
                  >
                    <PieChart>
                      <ChartTooltip
                        content={<ChartTooltipContent hideLabel />}
                      />
                      <Pie
                        data={donutData}
                        dataKey="count"
                        nameKey="key"
                        innerRadius="68%"
                        outerRadius="100%"
                        paddingAngle={3}
                        strokeWidth={0}
                      >
                        {donutData.map((item) => (
                          <Cell
                            key={item.key}
                            fill={`var(--color-${item.key})`}
                          />
                        ))}
                      </Pie>
                    </PieChart>
                  </ChartContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-bold tabular-nums">
                      {stats.attendanceRate}%
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Attendance
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex h-full w-full items-center justify-center rounded-full border border-dashed border-border/60 p-6 text-center text-xs text-muted-foreground">
                  {isTeam
                    ? "No team attendance data yet"
                    : "No attendance data yet"}
                </div>
              )}
            </div>

            {/* Chart Legend */}
            <div className="grid gap-2 sm:grid-cols-2">
              {chartData.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/50 bg-muted/20 px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          STATUS_CHART_COLORS[item.color] ??
                          "var(--color-muted-foreground)",
                      }}
                    />
                    <span className="truncate text-xs font-medium text-muted-foreground">
                      {item.name}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs tabular-nums">
                    <span className="font-semibold text-foreground">
                      {item.count}
                    </span>
                    <span className="text-muted-foreground">
                      {" "}
                      ({item.percentage}%)
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Employee Checking Times & Attendance Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Clock className="h-4 w-4 text-primary" />
              {isTeam ? "Team" : "Employee"} attendance records
            </CardTitle>
            <CardDescription>
              Check-in and check-out times, worked time, and status for{" "}
              {activeDateLabel}.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <InputGroup className="w-56">
              <InputGroupAddon>
                <Search />
              </InputGroupAddon>
              <InputGroupInput
                placeholder="Search employee..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </InputGroup>

            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">
                  All statuses ({records.length})
                </SelectItem>
                <SelectItem value="PRESENT">Present (on time)</SelectItem>
                <SelectItem value="LATE">Late arrival</SelectItem>
                <SelectItem value="CHECKED_OUT">Checked out</SelectItem>
                <SelectItem value="MISSING_CHECKOUT">
                  Missing checkout
                </SelectItem>
                <SelectItem value="ON_LEAVE">On leave</SelectItem>
                <SelectItem value="NOT_CHECKED_IN">Not checked in</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          <div className="overflow-hidden rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Check-in</TableHead>
                  <TableHead>Check-out</TableHead>
                  <TableHead>Worked time</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {filteredRecords.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-28 text-center text-xs text-muted-foreground"
                    >
                      No attendance records match these filters.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredRecords.map((r) => (
                    <TableRow
                      key={r.employeeId}
                      className="transition-colors hover:bg-muted/20"
                    >
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="text-xs font-semibold text-foreground">
                            {r.name}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            {r.employeeCode} · {r.email}
                          </span>
                        </div>
                      </TableCell>

                      <TableCell className="text-xs font-medium text-foreground/90">
                        {r.department}
                      </TableCell>

                      <TableCell className="font-mono text-xs">
                        {r.checkInAt ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-foreground">
                              {formatTime(r.checkInAt)}
                            </span>
                            {r.isLate && (
                              <span className="font-sans text-[10px] font-medium text-amber-600 dark:text-amber-400">
                                Late
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            Not checked in
                          </span>
                        )}
                      </TableCell>

                      <TableCell className="font-mono text-xs">
                        {r.checkOutAt ? (
                          <span className="font-medium text-foreground">
                            {formatTime(r.checkOutAt)}
                          </span>
                        ) : r.checkInAt ? (
                          <span className="font-sans text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                            In progress
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      <TableCell className="text-xs">
                        {r.workedMinutes > 0 ? (
                          <span className="font-medium text-foreground">
                            {r.workedHours} h ({r.workedMinutes} min)
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      <TableCell>
                        <AttendanceStatusBadge status={r.status} />
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
