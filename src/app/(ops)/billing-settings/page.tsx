import { formatDay } from "@/lib/format-time";
import { getBillingSettings, paymentHistory } from "@/server/billing-settings";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../events/ui";
import { BillingForm } from "./billing-form";

export const metadata = { title: { absolute: "Billing settings · DOS Club One" } };

const rs = (n: number) => `Rs ${n >= 10000 ? n.toLocaleString("en-IN") : n}`;
const dayYear = (d: Date) => `${formatDay(d)} ${new Date(d.getTime() + 19_800_000).getUTCFullYear()}`; // IST year

export default async function BillingSettingsPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const [settings, history] = await Promise.all([getBillingSettings(me), paymentHistory(me)]);
  return (
    <>
      <PageHead title="Billing settings" sub="Prices, the payment gateway charge and GST. Super Admin only. Every change is logged.">
        <button className="one-btn bs-btn" type="submit" form="bs-form">Save changes</button>
      </PageHead>
      <BillingForm initial={settings} />
      <div className="bs-gap" />
      <div className="bs-table">
        <div className="bs-title bs-pad">Payment history</div>
        <div className="bs-pad2"><div className="bs-sub">All payments, including companies that only pay. Companies have no login.</div></div>
        <div className="bs-th bs-hist" role="row"><div>Date</div><div>Payer</div><div>Type</div><div>Price</div><div>Charge {settings.gatewayPercent}%</div><div>Total</div><div>Receipt</div></div>
        {history.rows.length === 0 && <div className="bs-foot">No payments yet. Paid renewals appear here.</div>}
        {history.rows.map((r) => (
          <div key={r.id} className="bs-row bs-hist" role="row">
            <div>{dayYear(r.paidAt)}</div>
            <div><div className="bs-strong">{r.payer}</div></div>
            <div>{r.type}</div>
            <div>{rs(r.price)}</div>
            <div>{rs(r.charge)}</div>
            <div>{rs(r.total)}</div>
            <div><span className="bs-muted">None</span></div>
          </div>
        ))}
        <div className="bs-foot">{history.total > history.rows.length ? `Showing the latest ${history.rows.length} of ${history.total}. ` : ""}Totals are price plus the gateway charge, without GST.</div>
      </div>
    </>
  );
}
