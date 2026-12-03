// Emails Ian about each new inquiry (ss_inquiries) and each finished checkup (ss_growth_checks).
// Optionally emails the visitor a copy of their checkup results from Ian.
// Called by the triggers in supabase/pending/lead_alert_trigger.sql with {"table": "...", "id": "<uuid>"}.
// Secrets (set in Supabase > Edge Functions > Secrets, never in this repo):
//   RESEND_API_KEY  Resend API key
//   ALERT_TO        where Ian's alerts go (with the free resend.dev sender, the Resend account's own address)
//   ALERT_FROM      optional sender for alerts, default "Slope & Signal <onboarding@resend.dev>"
//   RESULTS_FROM    leave unset for now. Ian's sender is "Ian <audit@slopeandsignal.com>". Set it only once
//                   slopeandsignal.com is verified in Resend AND audit@ can receive mail, because the results
//                   email asks people to reply. When set, each finished checkup also emails the visitor.
// Deploy with verify_jwt off: the function guards itself by only acting on fresh, unalerted rows.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const PLAN: Record<string, string> = {
  none: "No plan (just learning)", unsure: "Not sure yet", focus: "Focus session $100", snapshot: "Snapshot $250",
  focused: "Focused audit $500", full: "Full audit $1,000", month: "Full audit plus a month $2,500",
};
const TIMING: Record<string, string> = { now: "This month", next: "Next month", explore: "Just exploring" };
const SCALE: Record<string, string> = { lt100: "under 100", "100": "100 to 1,000", "1k": "1,000 to 10,000", "10k": "more than 10,000" };
const AREA: Record<string, string> = { meas: "Measurement", test: "Testing", fun: "Funnel", ret: "Retention", speed: "Speed to ship" };

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const table = (lines: [string, unknown][]) => "<table>" + lines.filter(([, v]) => v !== null && v !== undefined && v !== "")
  .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#666">${k}</td><td style="padding:4px 0">${esc(v)}</td></tr>`).join("") + "</table>";
const srcOf = (u: Record<string, string> | null) => !u ? "" : [u.for ? `your link to ${u.for}` : "", u.src ? `src=${u.src}` : "",
  u.utm_source ? `utm_source=${u.utm_source}` : "", u.utm_campaign ? `utm_campaign=${u.utm_campaign}` : ""].filter(Boolean).join(", ");

async function send(key: string, msg: Record<string, unknown>) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify(msg),
  });
  return r.ok;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("no", { status: 405 });
  const key = Deno.env.get("RESEND_API_KEY"), to = Deno.env.get("ALERT_TO");
  if (!key || !to) return new Response("not configured", { status: 503 });
  const from = Deno.env.get("ALERT_FROM") || "Slope & Signal <onboarding@resend.dev>";

  let id = "", tbl = "ss_inquiries";
  try { const b = await req.json(); id = String(b.id || ""); if (b.table === "ss_growth_checks") tbl = b.table; } catch { /* bad body */ }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("bad id", { status: 400 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // claim the row: only fresh rows that have never been alerted
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { data: row, error } = await db.from(tbl).update({ alerted_at: new Date().toISOString() })
    .eq("id", id).is("alerted_at", null).gte("created_at", since).select("*").maybeSingle();
  if (error) return new Response("db error", { status: 500 });
  if (!row) return new Response("skip", { status: 200 });
  const release = () => db.from(tbl).update({ alerted_at: null }).eq("id", id);

  if (tbl === "ss_growth_checks") {
    const a = row.answers || {}, res = row.results || {};
    const who = row.company || row.first_name || row.email;
    const ok = await send(key, {
      from, to: [to], reply_to: row.email,
      subject: `Checkup: ${who}, ${row.overall}/100, ${PLAN[row.recommended_plan] || row.recommended_plan}`,
      html: `<p>Someone finished the free checkup. Reply to this email to write to them.</p>` + table([
        ["Name", row.first_name], ["Company", row.company], ["Email", row.email],
        ["Business", row.business_type === "ecom" ? "Online store" : "Software"],
        ["Monthly " + (row.business_type === "ecom" ? "orders" : "signups"), SCALE[a.scale] || a.scale],
        ["Wants to move", res.metric || a.metric], ["Score", `${row.overall}/100`], ["Biggest leak", res.leak],
        ["Weakest areas", (row.weak_areas || []).map((k: string) => AREA[k] || k).join(", ")],
        ["Suggested plan", PLAN[row.recommended_plan] || row.recommended_plan], ["Role", row.role],
        ["Came from", srcOf(row.utm)], ["Referrer", row.referrer],
      ]),
    });
    if (!ok) { await release(); return new Response("send failed", { status: 502 }); }

    const rfrom = Deno.env.get("RESULTS_FROM");
    if (rfrom && res.leak && Array.isArray(res.tips)) {
      const hello = row.first_name ? `Hi ${row.first_name},` : row.company ? `Hi ${row.company} team,` : "Hi,";
      const tips = res.tips.slice(0, 3).map((t: string, i: number) => `${i + 1}. ${t}`).join("\n");
      const ask = row.role === "learn" ? "" :
        `\n\nOne question: what's your ${res.metric || "main number"} right now, roughly? Reply with the number and I'll tell you which of these three I'd start with for ${row.company || "you"}.`;
      const text = `${hello}\n\nHere's your checkup from slopeandsignal.com so you have it.\n\nScore: ${row.overall}/100, ${String(res.verdict || "").toLowerCase()}. Your biggest leak: ${res.leak}.\n\nThe three things I'd do first:\n${tips}${ask}\n\nIan`;
      await send(key, { from: rfrom, to: [row.email], subject: `Your growth checkup: ${res.leak}`, text });
    }
    return new Response("sent", { status: 200 });
  }

  let check: Record<string, unknown> | null = null;
  if (row.growth_check_id) {
    const r = await db.from("ss_growth_checks").select("overall,weak_areas,recommended_plan,role").eq("id", row.growth_check_id).maybeSingle();
    check = r.data;
  }
  const who = row.name || row.company || row.email;
  const ok = await send(key, {
    from, to: [to], reply_to: row.email,
    subject: `New inquiry: ${who}${row.plan ? " (" + (PLAN[row.plan] || row.plan) + ")" : ""}`,
    html: `<p>New inquiry from slopeandsignal.com. Reply to this email to answer them.</p>` + table([
      ["Name", row.name], ["Email", row.email], ["Company", row.company], ["Website", row.website],
      ["Plan", PLAN[row.plan] || row.plan], ["Timing", TIMING[row.timing] || row.timing],
      ["Modules", (row.modules || []).join(", ")], ["From", row.source], ["Came from", srcOf(row.utm)], ["Page", row.page],
      ["Checkup score", check?.overall ?? row.overall],
      ["Weakest areas", ((check?.weak_areas as string[]) || []).map((k) => AREA[k] || k).join(", ")],
      ["Role", check?.role], ["Notes", row.notes],
    ]),
  });
  if (!ok) { await release(); return new Response("send failed", { status: 502 }); }
  return new Response("sent", { status: 200 });
});
