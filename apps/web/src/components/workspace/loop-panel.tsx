import {
  hagglesOf,
  journeys,
  listUnits,
  takenPlotCodes,
  unitsForSale,
  type Actor,
  type Db,
  type HaggleView,
  type UnitJourney,
} from "@carbon-iq/db";
import { Check, Circle } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ActionForm } from "@/components/workspace/action-form";
import { AreaField, SelectField, TextField } from "@/components/workspace/fields";
import { Countdown, LiveRefresh } from "@/components/workspace/loop-live";
import { Notice, Section } from "@/components/workspace/notices";
import type { Locale } from "@/lib/i18n";
import { tx, type Tr } from "@/lib/messages/workspace";
import { offerablePlots } from "@/lib/prototype-credit";
import type { RoleKey } from "@/lib/site-roles";
import * as act from "@/app/(site)/dashboard/[role]/actions";

const taka = (n: number): string => `${Math.round(n).toLocaleString("en-US")} BDT`;
const tonnes = (n: number): string =>
  `${n.toLocaleString("en-US", { maximumFractionDigits: 1 })} tCO2e`;
const day = (iso: string | null): string => (iso === null ? "" : iso.slice(0, 10));

interface Step {
  readonly n: 1 | 2 | 3 | 4 | 5;
  readonly roles: readonly RoleKey[];
  readonly title: string;
  readonly who: string;
  readonly waiting: number;
}

function steps(tr: Tr, rows: readonly UnitJourney[], plots: number): Step[] {
  const at = (pred: (j: UnitJourney) => boolean): number => rows.filter(pred).length;
  return [
    {
      n: 1,
      roles: ["landowner"],
      title: tr("Send the plot"),
      who: tr("Landowner"),
      waiting: plots,
    },
    {
      n: 2,
      roles: ["auditor"],
      title: tr("Check the plot"),
      who: tr("Auditor"),
      waiting: at((j) => j.state === "validated"),
    },
    {
      n: 3,
      roles: ["registry"],
      title: tr("Issue the unit"),
      who: tr("Registry"),
      waiting: at((j) => j.state === "verified"),
    },
    {
      n: 4,
      roles: ["buyer"],
      title: tr("Buy and pay"),
      who: tr("Buyer"),
      waiting: at((j) => j.state === "issued" && j.sale === null),
    },
    {
      n: 5,
      roles: ["landowner"],
      title: tr("Confirm the money"),
      who: tr("Landowner"),
      waiting: at((j) => j.sale?.status === "claimed"),
    },
  ];
}

function StepBar({
  tr,
  role,
  rows,
  plots,
}: {
  readonly tr: Tr;
  readonly role: RoleKey;
  readonly rows: readonly UnitJourney[];
  readonly plots: number;
}) {
  const sold = rows.filter((j) => j.sale?.status === "confirmed").length;
  return (
    <Card className="gap-4 p-6">
      <div>
        <h2 className="text-lg font-semibold">{tr("How a plot is sold, in five steps")}</h2>
        <p className="text-sm text-muted-foreground">
          {tr("Each person does their own step. The next person is told when it is their turn.")}
        </p>
      </div>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {steps(tr, rows, plots).map((s) => {
          const mine = s.roles.includes(role);
          return (
            <li
              key={s.n}
              className={`rounded-lg border p-3 text-sm ${mine ? "border-primary bg-primary/5" : ""}`}
            >
              <p className="flex items-center justify-between gap-2 font-semibold">
                <span>
                  {s.n}. {s.title}
                </span>
                {mine && <Badge>{tr("Your step")}</Badge>}
              </p>
              <p className="text-muted-foreground">{s.who}</p>
              <p className="mt-1">
                {s.n === 1
                  ? tr("{count} plots can be sent", { count: s.waiting })
                  : tr("{count} waiting", { count: s.waiting })}
              </p>
            </li>
          );
        })}
      </ol>
      <p className="text-sm">
        <Check className="mr-1 inline h-4 w-4 text-emerald-700" aria-hidden="true" />
        {tr("{count} plots sold so far", { count: sold })}
      </p>
    </Card>
  );
}

function Waiting({ tr, children }: { readonly tr: Tr; readonly children: string }) {
  return (
    <Notice>
      {tr("Nothing is waiting for you now.")} {children}
    </Notice>
  );
}

function stateWords(tr: Tr, j: UnitJourney): string {
  if (j.state === "retired") return tr("Sold");
  if (j.state === "rejected") return tr("Rejected");
  if (j.state === "issued")
    return j.sale?.status === "claimed"
      ? tr("A buyer says they paid. Confirm below.")
      : tr("For sale");
  if (j.state === "verified") return tr("Waiting for the registry");
  if (j.state === "validated") return tr("Waiting for an auditor");
  return tr("Needs more checking");
}

// ---------- Landowner ----------

const price = (n: number | null, currency: string): string =>
  n === null ? "" : `${Math.round(n).toLocaleString("en-US")} ${currency}`;

function Clock({ tr, talk }: { readonly tr: Tr; readonly talk: HaggleView }) {
  if (talk.expiresAt === null) return null;
  return <Countdown until={talk.expiresAt} label={tr("Time left")} over={tr("Time is up")} />;
}

const endedWords = (tr: Tr, talk: HaggleView): string => {
  switch (talk.endedReason) {
    case "expired":
      return tr("Closed: nobody answered in time.");
    case "refused_by_seller":
      return tr("Closed: the landowner refused.");
    case "refused_by_buyer":
      return tr("Closed: the buyer did not take the price.");
    case "payment_not_received":
      return tr("Closed: the money did not arrive.");
    default:
      return tr("Closed.");
  }
};

const eventWords = (tr: Tr, e: HaggleView["events"][number]): string => {
  const sum = e.amount === null ? "" : ` ${price(e.amount, e.currency ?? "")}`;
  const who = e.by ?? tr("The system");
  switch (e.kind) {
    case "took_asking_price":
      return `${who}: ${tr("took the asking price")}${sum}`;
    case "offer":
      return `${who}: ${tr("offered")}${sum}`;
    case "counter":
      return `${who}: ${tr("asked")}${sum}`;
    case "accepted_offer":
    case "accepted_counter":
      return `${who}: ${tr("agreed to")}${sum}`;
    case "refused":
      return `${who}: ${tr("said no")}`;
    case "paid":
      return `${who}: ${tr("said they paid")}${sum}`;
    case "expired":
      return tr("Nobody answered in time. The talk closed.");
    default:
      return e.kind;
  }
};

async function LandownerSteps({
  tr,
  db,
  actor,
  rows,
  talks,
}: {
  readonly tr: Tr;
  readonly db: Db;
  readonly actor: Actor;
  readonly rows: readonly UnitJourney[];
  readonly talks: readonly HaggleView[];
}) {
  const taken = new Set(await takenPlotCodes(db));
  const myTalks = talks.filter((h) => h.ownerId === actor.id && h.status !== "ended");
  const plotOf = (code: string): string => rows.find((j) => j.code === code)?.plotCode ?? code;
  const free = offerablePlots().filter((p) => !taken.has(p.id));
  const mine = rows.filter((j) => j.ownerId === actor.id);
  const claims = mine.filter((j) => j.sale?.status === "claimed");
  return (
    <>
      <Section
        title={tr("Step 1. Send your plot")}
        note={tr(
          "Choose a plot, say what price you ask, and send it. An auditor checks it next. You can also say who shares the benefit.",
        )}
      >
        {free.length === 0 ? (
          <Notice>{tr("No plot is free to send right now.")}</Notice>
        ) : (
          <ActionForm
            working={tr("Saving")}
            action={act.submitPlotAction.bind(null, "landowner")}
            submit={tr("Send plot")}
          >
            <SelectField
              name="plot"
              label={tr("Plot")}
              options={free.slice(0, 200).map((p) => ({
                value: p.id,
                label: `${p.id}, ${p.site}, ${tr("{n} years old", { n: p.age })}, ${tonnes(p.tonnes)}`,
              }))}
              hint={tr(
                "The tonnes shown are a prototype figure per hectare, worked out from the measured trees. It is not an approved carbon figure.",
              )}
            />
            <TextField
              name="price"
              label={tr("Price you ask, in taka")}
              type="number"
              step="1"
              hint={tr("For example: 5000")}
            />
            <AreaField
              name="shares"
              label={tr("Who shares the benefit (optional)")}
              hint={tr(
                "One line for each. For example: Village committee: 40%. Leave empty to keep it all.",
              )}
            />
          </ActionForm>
        )}
      </Section>

      <Section
        title={tr("Step 4. Answer the buyer's price")}
        note={tr(
          "A buyer can take your price or offer their own. You can accept, give one price of your own, or say no. Nobody answering for 5 minutes closes the talk.",
        )}
      >
        {myTalks.filter((h) => h.status === "open" || h.status === "agreed").length === 0 ? (
          <Waiting tr={tr}>{tr("No buyer is talking about your units now.")}</Waiting>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {myTalks
              .filter((h) => h.status === "open" || h.status === "agreed")
              .map((h) => (
                <Card key={h.id} className="gap-3 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium">
                      {tr("Plot {plot}, buyer {buyer}", {
                        plot: plotOf(h.unitCode),
                        buyer: h.buyer,
                      })}
                    </p>
                    <Clock tr={tr} talk={h} />
                  </div>
                  {h.status === "agreed" ? (
                    <p className="text-sm">
                      {tr("Price agreed: {price}. The buyer is paying now.", {
                        price: price(h.agreedPrice, h.currency),
                      })}
                    </p>
                  ) : h.turn === "seller" ? (
                    <>
                      <p className="text-sm">
                        {tr("The buyer offers {price}.", {
                          price: price(h.buyerPrice, h.currency),
                        })}
                      </p>
                      <div className="flex flex-wrap gap-3">
                        <ActionForm
                          working={tr("Saving")}
                          action={act.answerOfferAction.bind(null, "landowner")}
                          submit={tr("Accept this price")}
                        >
                          <input type="hidden" name="talk" value={h.id} />
                          <input type="hidden" name="answer" value="accept" />
                        </ActionForm>
                        <ActionForm
                          working={tr("Saving")}
                          action={act.answerOfferAction.bind(null, "landowner")}
                          submit={tr("No, close the talk")}
                          variant="outline"
                        >
                          <input type="hidden" name="talk" value={h.id} />
                          <input type="hidden" name="answer" value="refuse" />
                        </ActionForm>
                      </div>
                      <ActionForm
                        working={tr("Saving")}
                        action={act.answerOfferAction.bind(null, "landowner")}
                        submit={tr("Send my price")}
                        variant="outline"
                      >
                        <input type="hidden" name="talk" value={h.id} />
                        <input type="hidden" name="answer" value="counter" />
                        <TextField
                          name="price"
                          label={tr("Your price instead, in {money}", { money: h.currency })}
                          type="number"
                          step="any"
                        />
                      </ActionForm>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {tr("You asked {price}. Waiting for the buyer to answer.", {
                        price: price(h.sellerPrice, h.currency),
                      })}
                    </p>
                  )}
                </Card>
              ))}
          </div>
        )}
      </Section>

      <Section
        title={tr("Step 5. Confirm the money")}
        note={tr(
          "When a buyer pays, look at your bKash or bank. Say yes only if the money is really there. Then the plot is sold.",
        )}
      >
        {claims.length === 0 ? (
          <Waiting tr={tr}>{tr("A buyer will pay after the registry issues your unit.")}</Waiting>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {claims.map((j) =>
              j.sale === null ? null : (
                <Card key={j.sale.id} className="gap-3 p-4">
                  <p className="font-medium">
                    {tr("{buyer} says they paid {amount} for plot {plot}.", {
                      buyer: j.sale.buyer,
                      amount: `${Math.round(j.sale.amount).toLocaleString("en-US")} ${j.sale.currency}`,
                      plot: j.plotCode,
                    })}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {tr("Payment number or note: {ref}", { ref: j.sale.reference })}
                    {j.sale.country === "" ? "" : ` (${j.sale.country})`}
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <ActionForm
                      working={tr("Saving")}
                      action={act.answerSaleAction.bind(null, "landowner")}
                      submit={tr("Yes, I received the money")}
                    >
                      <input type="hidden" name="sale" value={j.sale.id} />
                      <input type="hidden" name="answer" value="yes" />
                    </ActionForm>
                    <ActionForm
                      working={tr("Saving")}
                      action={act.answerSaleAction.bind(null, "landowner")}
                      submit={tr("No, I did not receive it")}
                      variant="outline"
                    >
                      <input type="hidden" name="sale" value={j.sale.id} />
                      <input type="hidden" name="answer" value="no" />
                    </ActionForm>
                  </div>
                </Card>
              ),
            )}
          </div>
        )}
      </Section>

      <Section title={tr("Your plots")} note={tr("Where each plot you sent is now.")}>
        {mine.length === 0 ? (
          <Waiting tr={tr}>{tr("Send a plot in step 1 and it will appear here.")}</Waiting>
        ) : (
          <ul className="divide-y">
            {mine.map((j) => (
              <li key={j.code} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>
                  <span className="font-medium">{j.plotCode}</span>{" "}
                  <span className="text-muted-foreground">
                    {j.site}, {tonnes(j.quantity)}
                    {j.priceBdt === null ? "" : `, ${taka(j.priceBdt)}`}
                  </span>{" "}
                  <Link href={`/twin?plot=${j.plotCode}`} className="text-sm underline">
                    {tr("View plot in 3D")}
                  </Link>{" "}
                  <Link href={`/map?plot=${j.plotCode}`} className="text-sm underline">
                    {tr("View on map")}
                  </Link>
                </span>
                <Badge variant={j.state === "retired" ? "default" : "secondary"}>
                  {stateWords(tr, j)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

// ---------- Auditor and registry ----------

async function AuditorStep({ tr, db }: { readonly tr: Tr; readonly db: Db }) {
  const waiting = (await listUnits(db)).filter(
    (u) => u.ledger === "main" && u.state === "validated",
  );
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Section
      title={tr("Step 2. Check the plot")}
      note={tr(
        "Visit the plot, measure it yourself, and write your number here. Then approve. The registry is told next.",
      )}
    >
      {waiting.length === 0 ? (
        <Waiting tr={tr}>{tr("A landowner sends the next plot in step 1.")}</Waiting>
      ) : (
        <ActionForm
          working={tr("Saving")}
          action={act.approveUnitAction.bind(null, "auditor")}
          submit={tr("Approve this plot")}
        >
          <SelectField
            name="unit"
            label={tr("Plot")}
            options={waiting.map((u) => ({
              value: u.code,
              label: `${u.plotCode}, ${u.site}, ${tonnes(u.quantity)}`,
            }))}
          />
          <TextField
            name="measured"
            label={tr("Your measured number (stand index, cm2 m)")}
            type="number"
            step="any"
            hint={tr("The sum of diameter squared times height over the trees you measured.")}
          />
          <TextField
            name="method"
            label={tr("How you measured")}
            defaultValue={tr("Diameter tape and laser height")}
          />
          <TextField
            name="measuredOn"
            label={tr("Date measured")}
            type="date"
            defaultValue={today}
          />
        </ActionForm>
      )}
    </Section>
  );
}

async function RegistryStep({ tr, db }: { readonly tr: Tr; readonly db: Db }) {
  const waiting = (await listUnits(db)).filter(
    (u) => u.ledger === "main" && u.state === "verified",
  );
  return (
    <Section
      title={tr("Step 3. Issue the unit")}
      note={tr(
        "An approved plot becomes a unit that buyers can see. The person who approved it cannot also issue it.",
      )}
    >
      {waiting.length === 0 ? (
        <Waiting tr={tr}>{tr("An auditor approves the next plot in step 2.")}</Waiting>
      ) : (
        <ActionForm
          working={tr("Saving")}
          action={act.issueForSaleAction.bind(null, "registry")}
          submit={tr("Issue for sale")}
        >
          <SelectField
            name="unit"
            label={tr("Unit")}
            options={waiting.map((u) => ({
              value: u.code,
              label: `${u.plotCode}, ${u.site}, ${tonnes(u.quantity)}`,
            }))}
          />
        </ActionForm>
      )}
    </Section>
  );
}

// ---------- Buyer ----------

async function BuyerStep({
  tr,
  db,
  actor,
  rows,
  talks,
}: {
  readonly tr: Tr;
  readonly db: Db;
  readonly actor: Actor;
  readonly rows: readonly UnitJourney[];
  readonly talks: readonly HaggleView[];
}) {
  const offers = await unitsForSale(db);
  const mine = rows.filter((j) => j.sale?.buyerId === actor.id);
  const myTalks = talks.filter((h) => h.buyerId === actor.id);
  const plotOf = (code: string): string => rows.find((j) => j.code === code)?.plotCode ?? code;
  const unitOptions = offers.map((o) => ({
    value: o.code,
    label: `${o.plotCode}, ${tonnes(o.quantity)}${o.priceBdt === null ? "" : `, ${taka(o.priceBdt)}`}`,
  }));
  return (
    <>
      <Section
        title={tr("Step 4. Buy a unit")}
        note={tr(
          "Take the price the landowner asks, or offer your own and the landowner answers. When a price is agreed you pay and write the payment number.",
        )}
      >
        {offers.length === 0 ? (
          <Waiting tr={tr}>{tr("The registry issues the next unit in step 3.")}</Waiting>
        ) : (
          <>
            <ul className="divide-y">
              {offers.map((o) => (
                <li key={o.code} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span>
                    <span className="font-medium">{o.plotCode}</span>{" "}
                    <span className="text-muted-foreground">
                      {o.site}, {tonnes(o.quantity)}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    {o.priceBdt !== null && <Badge variant="secondary">{taka(o.priceBdt)}</Badge>}
                    {o.prototype && <Badge variant="outline">{tr("Prototype")}</Badge>}
                  </span>
                </li>
              ))}
            </ul>
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="gap-3 p-4">
                <p className="font-medium">{tr("Take the asking price")}</p>
                <ActionForm
                  working={tr("Saving")}
                  action={act.takeAskingAction.bind(null, "buyer")}
                  submit={tr("Buy at this price")}
                >
                  <SelectField name="unit" label={tr("Unit")} options={unitOptions} />
                  <TextField name="country" label={tr("Your country")} required={false} />
                </ActionForm>
              </Card>
              <Card className="gap-3 p-4">
                <p className="font-medium">{tr("Offer your own price")}</p>
                <ActionForm
                  working={tr("Saving")}
                  action={act.makeOfferAction.bind(null, "buyer")}
                  submit={tr("Send my offer")}
                  variant="outline"
                >
                  <SelectField name="unit" label={tr("Unit")} options={unitOptions} />
                  <TextField name="price" label={tr("Your price")} type="number" step="any" />
                  <SelectField
                    name="currency"
                    label={tr("Money")}
                    options={[
                      { value: "BDT", label: tr("Taka (BDT)") },
                      { value: "USD", label: tr("US dollars (USD)") },
                    ]}
                  />
                  <TextField name="country" label={tr("Your country")} required={false} />
                </ActionForm>
              </Card>
            </div>
            <Notice>
              {tr(
                "Prototype units are counted in tonnes from a simple basis for this demonstration. They are not approved carbon credits.",
              )}
            </Notice>
          </>
        )}
      </Section>
      <Section
        title={tr("Your price talks")}
        note={tr("Answer a price, or pay once the price is agreed. Each answer has 5 minutes.")}
      >
        {myTalks.length === 0 ? (
          <Waiting tr={tr}>
            {tr("Take a price or send an offer above and it will appear here.")}
          </Waiting>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {myTalks.slice(0, 8).map((h) => (
              <Card key={h.id} className="gap-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{tr("Plot {id}", { id: plotOf(h.unitCode) })}</p>
                  {(h.status === "open" || h.status === "agreed") && <Clock tr={tr} talk={h} />}
                </div>
                {h.status === "open" && h.turn === "buyer" && (
                  <>
                    <p className="text-sm">
                      {tr("The landowner asks {price}.", {
                        price: price(h.sellerPrice, h.currency),
                      })}
                    </p>
                    <div className="flex flex-wrap gap-3">
                      <ActionForm
                        working={tr("Saving")}
                        action={act.answerCounterAction.bind(null, "buyer")}
                        submit={tr("Yes, take this price")}
                      >
                        <input type="hidden" name="talk" value={h.id} />
                        <input type="hidden" name="answer" value="yes" />
                      </ActionForm>
                      <ActionForm
                        working={tr("Saving")}
                        action={act.answerCounterAction.bind(null, "buyer")}
                        submit={tr("No, close the talk")}
                        variant="outline"
                      >
                        <input type="hidden" name="talk" value={h.id} />
                        <input type="hidden" name="answer" value="no" />
                      </ActionForm>
                    </div>
                  </>
                )}
                {h.status === "open" && h.turn === "seller" && (
                  <p className="text-sm text-muted-foreground">
                    {tr("You offered {price}. Waiting for the landowner to answer.", {
                      price: price(h.buyerPrice, h.currency),
                    })}
                  </p>
                )}
                {h.status === "agreed" && (
                  <>
                    <p className="text-sm">
                      {tr(
                        "Price agreed: {price}. Pay the landowner by bKash, bank or any way you agreed, then write the payment number.",
                        {
                          price: price(h.agreedPrice, h.currency),
                        },
                      )}
                    </p>
                    <ActionForm
                      working={tr("Saving")}
                      action={act.buyUnitAction.bind(null, "buyer")}
                      submit={tr("I paid")}
                    >
                      <input type="hidden" name="unit" value={h.unitCode} />
                      <TextField
                        name="reference"
                        label={tr("Payment number or note")}
                        hint={tr("For example: bKash trx 8A1B2C, or the bank transfer number.")}
                      />
                    </ActionForm>
                  </>
                )}
                {h.status === "paid" && (
                  <p className="text-sm text-muted-foreground">
                    {tr("Waiting for the landowner to confirm")}
                  </p>
                )}
                {h.status === "sold" && (
                  <Badge variant="default">{tr("Yours. The landowner confirmed.")}</Badge>
                )}
                {h.status === "ended" && (
                  <p className="text-sm text-muted-foreground">{endedWords(tr, h)}</p>
                )}
              </Card>
            ))}
          </div>
        )}
      </Section>
      <Section title={tr("Your purchases")}>
        {mine.length === 0 ? (
          <Waiting tr={tr}>{tr("Buy a unit in step 4 and it will appear here.")}</Waiting>
        ) : (
          <ul className="divide-y">
            {mine.map((j) => (
              <li key={j.code} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span>
                  <span className="font-medium">{j.plotCode}</span>{" "}
                  <span className="text-muted-foreground">{tonnes(j.quantity)}</span>{" "}
                  <Link href={`/twin?plot=${j.plotCode}`} className="text-sm underline">
                    {tr("View plot in 3D")}
                  </Link>{" "}
                  <Link href={`/map?plot=${j.plotCode}`} className="text-sm underline">
                    {tr("View on map")}
                  </Link>
                </span>
                <Badge variant={j.sale?.status === "confirmed" ? "default" : "secondary"}>
                  {j.sale?.status === "confirmed"
                    ? tr("Yours. The landowner confirmed.")
                    : tr("Waiting for the landowner to confirm")}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}

// ---------- Administrator ----------

function Tick({ tr, step }: { readonly tr: Tr; readonly step: UnitJourney["steps"][number] }) {
  return step.done ? (
    <span className="flex items-start gap-1">
      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-label={tr("Done")} />
      <span>
        {step.by ?? ""}
        <br />
        <span className="text-xs text-muted-foreground">{day(step.at)}</span>
      </span>
    </span>
  ) : (
    <span className="flex items-center gap-1 text-muted-foreground">
      <Circle className="h-4 w-4 shrink-0" aria-label={tr("Not yet")} /> {tr("Not yet")}
    </span>
  );
}

function AdminSteps({
  tr,
  rows,
  talks,
}: {
  readonly tr: Tr;
  readonly rows: readonly UnitJourney[];
  readonly talks: readonly HaggleView[];
}) {
  return (
    <>
      <Section
        title={tr("Every plot, step by step")}
        note={tr("Who did each step and when. A tick means the step is done.")}
      >
        {rows.length === 0 ? (
          <Notice>{tr("No plot has been sent yet.")}</Notice>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead>
                <tr className="border-b">
                  <th className="py-2 pr-3">{tr("Plot")}</th>
                  <th className="py-2 pr-3">{tr("1. Sent")}</th>
                  <th className="py-2 pr-3">{tr("2. Checked")}</th>
                  <th className="py-2 pr-3">{tr("3. Issued")}</th>
                  <th className="py-2 pr-3">{tr("4. Paid")}</th>
                  <th className="py-2 pr-3">{tr("5. Sold")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((j) => (
                  <tr key={j.code} className="border-b align-top">
                    <td className="py-3 pr-3">
                      <p className="font-medium">{j.plotCode}</p>
                      <p className="text-xs text-muted-foreground">
                        {j.site}, {tonnes(j.quantity)}
                        {j.priceBdt === null ? "" : `, ${taka(j.priceBdt)}`}
                      </p>
                    </td>
                    {j.steps.map((s) => (
                      <td key={s.key} className="py-3 pr-3">
                        <Tick tr={tr} step={s} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>
      <Section
        title={tr("Price talks")}
        note={tr("Every offer, price and answer between buyers and landowners, with the time.")}
      >
        {talks.length === 0 ? (
          <Notice>{tr("No buyer has made an offer yet.")}</Notice>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {talks.map((h) => (
              <Card key={h.id} className="gap-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    {rows.find((j) => j.code === h.unitCode)?.plotCode ?? h.unitCode}, {h.buyer}
                  </p>
                  <Badge variant={h.status === "sold" ? "default" : "secondary"}>
                    {h.status === "ended" ? endedWords(tr, h) : h.status}
                  </Badge>
                </div>
                <ul className="space-y-1 text-sm">
                  {h.events.map((e, i) => (
                    <li key={i} className="flex flex-wrap justify-between gap-2">
                      <span>{eventWords(tr, e)}</span>
                      <span className="text-muted-foreground">
                        {e.at.slice(0, 16).replace("T", " ")}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        )}
      </Section>
      <Section
        title={tr("Start again with empty workspaces")}
        note={tr(
          "Removes every sent plot, unit, ledger entry, payment, notice and the activity log. Accounts, roles and passwords stay. This cannot be undone.",
        )}
      >
        <ActionForm
          working={tr("Saving")}
          action={act.resetDemoAction.bind(null, "admin")}
          submit={tr("Remove demo data")}
          variant="destructive"
        >
          <TextField
            name="phrase"
            label={tr("Type RESET to confirm")}
            hint={tr("Capital letters, nothing else.")}
          />
        </ActionForm>
      </Section>
    </>
  );
}

/** The selling loop for one role: the five steps, this role's step, and what is waiting. */
export async function LoopPanel({
  role,
  db,
  actor,
  locale,
}: {
  readonly role: RoleKey;
  readonly db: Db;
  readonly actor: Actor | null;
  readonly locale: Locale;
}) {
  const tr = tx(locale);
  const talks = await hagglesOf(db);
  const rows = await journeys(db);
  const taken = new Set(await takenPlotCodes(db));
  const plots = offerablePlots().filter((p) => !taken.has(p.id)).length;
  return (
    <div className="space-y-6">
      <LiveRefresh />
      <StepBar tr={tr} role={role} rows={rows} plots={plots} />
      {role === "landowner" && actor !== null && (
        <LandownerSteps tr={tr} db={db} actor={actor} rows={rows} talks={talks} />
      )}
      {role === "auditor" && actor !== null && <AuditorStep tr={tr} db={db} />}
      {role === "registry" && actor !== null && <RegistryStep tr={tr} db={db} />}
      {role === "buyer" && actor !== null && (
        <BuyerStep tr={tr} db={db} actor={actor} rows={rows} talks={talks} />
      )}
      {role === "admin" && <AdminSteps tr={tr} rows={rows} talks={talks} />}
      {role === "regulator" && (
        <Notice>
          {tr(
            "The regulator has no step in this selling loop. Everything is shown on the activity log.",
          )}
        </Notice>
      )}
    </div>
  );
}
