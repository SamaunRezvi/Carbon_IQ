import { notFound } from "next/navigation";
import { can, VARIABLES } from "@carbon-iq/core";
import {
  intakeSummary,
  listAlerts,
  listDevices,
  readingSeries,
  type SeriesPoint,
} from "@carbon-iq/db";
import { Activity, AlertTriangle, BadgeCheck, Ban } from "lucide-react";
import { EmptyState, StatsCard } from "@/components/site/bits";
import { ActionForm } from "@/components/workspace/action-form";
import { FieldRow, SelectField, TextField } from "@/components/workspace/fields";
import { DatabaseNotice, Notice, Section } from "@/components/workspace/notices";
import { day, fmt } from "@/components/workspace/tables";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { read } from "@/lib/server/db";
import { tx, type Tr } from "@/lib/messages/workspace";
import { requestLocale } from "@/lib/server/locale";

import { currentActor, requireWorkspace } from "@/lib/server/identity";
import { isRole } from "@/lib/site-roles";
import { acknowledgeAction, judgeAction } from "../actions";

export const dynamic = "force-dynamic";

interface Props {
  readonly params: Promise<{ role: string }>;
}

const reasons = (tr: Tr): Record<string, string> => ({
  malformed: tr("Malformed"),
  unknown_device: tr("Unknown station"),
  retired_device: tr("Retired station"),
  bad_signature: tr("Signature did not match"),
  duplicate: tr("Duplicate message"),
  replayed_sequence: tr("Sequence reused"),
  out_of_order: tr("Out of order"),
  future_timestamp: tr("Timed in the future"),
  backdated: tr("Older than the backlog window"),
  unknown_variable: tr("Variable not on the station"),
  wrong_unit: tr("Wrong unit"),
  out_of_range: tr("Physically impossible value"),
});

/** A small line of the last two days. Flagged readings are drawn as dots. */
function Trace({
  points,
  unit,
  tr,
}: {
  readonly tr: Tr;
  readonly points: readonly SeriesPoint[];
  readonly unit: string;
}) {
  if (points.length < 2)
    return <p className="text-xs text-muted-foreground">{tr("Not enough readings yet.")}</p>;
  const w = 320;
  const h = 64;
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const t0 = Date.parse(points[0]?.at ?? "");
  const t1 = Date.parse(points.at(-1)?.at ?? "");
  const x = (p: SeriesPoint) => ((Date.parse(p.at) - t0) / (t1 - t0 || 1)) * w;
  const y = (p: SeriesPoint) => h - 4 - ((p.value - min) / span) * (h - 8);
  return (
    <figure className="space-y-1">
      <svg
        viewBox={`0 0 ${String(w)} ${String(h)}`}
        className="h-16 w-full max-w-sm"
        role="img"
        aria-label={tr("Readings from {min} to {max} {unit}", {
          min: fmt(min, 2),
          max: fmt(max, 2),
          unit,
        })}
      >
        <polyline
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          className="text-primary"
          points={points.map((p) => `${x(p).toFixed(1)},${y(p).toFixed(1)}`).join(" ")}
        />
        {points
          .filter((p) => p.flagged)
          .map((p) => (
            <circle key={p.at} cx={x(p)} cy={y(p)} r="2.5" className="fill-amber-600" />
          ))}
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        {tr("{min} to {max} {unit}, last 48 hours", { min: fmt(min, 2), max: fmt(max, 2), unit })}
      </figcaption>
    </figure>
  );
}

export default async function ReadingsPage({ params }: Props) {
  const { role } = await params;
  if (!isRole(role)) notFound();
  await requireWorkspace(role);
  const tr = tx(await requestLocale());
  const reason = reasons(tr);
  const outcome = await read(async (db) => {
    const devices = await listDevices(db);
    const traces = await Promise.all(
      devices.map(async (d) => {
        const variable = d.variables[0] ?? "";
        return { id: d.id, variable, points: await readingSeries(db, d.id, variable, 48) };
      }),
    );
    return {
      actor: await currentActor(db, role),
      devices,
      traces,
      summary: await intakeSummary(db),
      alerts: await listAlerts(db, true, 100),
    };
  });
  if (!outcome.ok) return <DatabaseNotice reason={outcome.reason} />;
  const { actor, devices, traces, summary, alerts } = outcome.value;
  const rejected = summary.rejected.reduce((s, r) => s + r.count, 0);
  const canAck = actor !== null && can(actor.roles, "alert.acknowledge");
  const canJudge = actor !== null && can(actor.roles, "reading.verify");

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight">{tr("Stations and readings")}</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatsCard label={tr("Messages accepted")} value={fmt(summary.accepted)} icon={Activity} />
        <StatsCard
          label={tr("Flagged for review")}
          value={fmt(summary.flagged)}
          icon={AlertTriangle}
        />
        <StatsCard
          label={tr("Verified by an auditor")}
          value={fmt(summary.verified)}
          icon={BadgeCheck}
        />
        <StatsCard label={tr("Refused at the door")} value={fmt(rejected)} icon={Ban} />
      </div>
      <Section
        title={tr("Stations")}
        note={tr(
          "Each station signs every message with its own key. A message is refused if the signature, sequence or time does not hold, and flagged if a value jumps, sticks or lacks a valid calibration.",
        )}
      >
        {devices.length === 0 ? (
          <EmptyState title={tr("No station registered")}>
            {tr("An administrator registers stations with their public keys.")}
          </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Station")}</TableHead>
                <TableHead>{tr("Where")}</TableHead>
                <TableHead className="text-right">{tr("Messages")}</TableHead>
                <TableHead className="text-right">{tr("Flagged")}</TableHead>
                <TableHead>{tr("Last reading")}</TableHead>
                <TableHead>{tr("Calibrated until")}</TableHead>
                <TableHead>{tr("Trace")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {devices.map((d) => {
                const trace = traces.find((t) => t.id === d.id);
                return (
                  <TableRow key={d.id}>
                    <TableCell>
                      <span className="font-mono font-medium">{d.id}</span>
                      <br />
                      <span className="text-muted-foreground">
                        {d.label}
                        {d.retired ? tr(", retired") : ""}
                      </span>
                    </TableCell>
                    <TableCell>
                      {d.site}
                      {d.plotCode !== null && <span className="font-mono"> {d.plotCode}</span>}
                    </TableCell>
                    <TableCell className="text-right">{fmt(d.messages)}</TableCell>
                    <TableCell className="text-right">{fmt(d.flagged)}</TableCell>
                    <TableCell>
                      {d.lastSeen === null
                        ? tr("Never")
                        : d.lastSeen.replace("T", " ").slice(0, 16)}
                    </TableCell>
                    <TableCell>
                      {d.calibrationValidUntil === null
                        ? tr("No record")
                        : day(d.calibrationValidUntil)}
                    </TableCell>
                    <TableCell className="min-w-64">
                      {trace !== undefined && (
                        <>
                          <p className="text-xs">
                            {VARIABLES[trace.variable]?.label ?? trace.variable}
                          </p>
                          <Trace
                            tr={tr}
                            points={trace.points}
                            unit={VARIABLES[trace.variable]?.unit ?? ""}
                          />
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Section>
      <Section
        title={tr("Refused messages")}
        note={tr(
          "Integrity failures are never stored as readings. They are counted here by reason.",
        )}
      >
        {summary.rejected.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tr("None.")}</p>
        ) : (
          <ul className="grid gap-1 text-sm sm:grid-cols-2">
            {summary.rejected.map((r) => (
              <li key={r.reason}>
                {reason[r.reason] ?? r.reason}: <b>{fmt(r.count)}</b>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section
        title={tr("Open alerts")}
        note={tr(
          "Critical alerts on a plot's stations stop its units from passing validation until they are closed.",
        )}
      >
        {alerts.length === 0 ? (
          <p className="text-sm text-muted-foreground">{tr("No open alerts.")}</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tr("Alert")}</TableHead>
                <TableHead>{tr("Station")}</TableHead>
                <TableHead>{tr("Severity")}</TableHead>
                <TableHead>{tr("What")}</TableHead>
                <TableHead>{tr("Raised")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {alerts.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-mono">#{a.id}</TableCell>
                  <TableCell className="font-mono">{a.deviceId}</TableCell>
                  <TableCell>
                    {{ critical: tr("critical"), warning: tr("warning") }[a.severity] ?? a.severity}
                  </TableCell>
                  <TableCell className="whitespace-normal">
                    {a.kind.replaceAll("_", " ")}: {a.detail}
                  </TableCell>
                  <TableCell>{a.raisedAt.replace("T", " ").slice(0, 16)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {canAck && alerts.length > 0 && (
          <ActionForm
            working={tr("Saving")}
            action={acknowledgeAction.bind(null, role)}
            submit={tr("Close alert")}
          >
            <FieldRow>
              <SelectField
                name="alert"
                label={tr("Alert")}
                options={alerts.map((a) => ({
                  value: a.id,
                  label: `#${a.id} ${a.deviceId} ${a.kind}`,
                }))}
              />
              <TextField name="note" label={tr("What was checked")} />
            </FieldRow>
          </ActionForm>
        )}
      </Section>
      {canJudge && alerts.some((a) => a.messageId !== null) && (
        <Section
          title={tr("Verify a message")}
          note={tr(
            "After a site visit, mark a message as verified against your own reading, or disputed.",
          )}
        >
          <ActionForm
            working={tr("Saving")}
            action={judgeAction.bind(null, role)}
            submit={tr("Save verdict")}
          >
            <FieldRow>
              <SelectField
                name="message"
                label={tr("Flagged message")}
                options={[
                  ...new Map(
                    alerts
                      .filter((a) => a.messageId !== null)
                      .map((a) => [
                        a.messageId ?? "",
                        {
                          value: a.messageId ?? "",
                          label: tr("Message {id} from {device}", {
                            id: a.messageId ?? "",
                            device: a.deviceId,
                          }),
                        },
                      ]),
                  ).values(),
                ]}
              />
              <SelectField
                name="verdict"
                label={tr("Verdict")}
                options={[
                  { value: "verified", label: tr("Verified") },
                  { value: "disputed", label: tr("Disputed") },
                ]}
              />
            </FieldRow>
          </ActionForm>
        </Section>
      )}
      {actor === null && (
        <Notice>{tr("Alerts are closed by a signed-in auditor or administrator.")}</Notice>
      )}
    </div>
  );
}
