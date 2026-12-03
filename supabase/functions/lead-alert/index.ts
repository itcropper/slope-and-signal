// Emails Ian one short note for each new row in ss_inquiries.
// Called by the database trigger in supabase/pending/lead_alert_trigger.sql with {"id": "<uuid>"}.
// Secrets (set in Supabase > Edge Functions > Secrets, never in this repo):
//   RESEND_API_KEY  Resend API key
//   ALERT_TO        the address Resend's account is under (the free sender only delivers there)
// Deploy with verify_jwt off: the function guards itself by only alerting on fresh, unalerted rows.
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const PLAN: Record<string, string> = {
  unsure: "Not sure yet", focus: "Focus session $100", snapshot: "Snapshot $250",
  focused: "Focused audit $500", month: "Audit plus a month $2,500",
};
const TIMING: Record<string, string> = { now: "Ready now", next: "Next month or so", explore: "Just exploring" };

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("no", { status: 405 });
  const key = Deno.env.get("RESEND_API_KEY"), to = Deno.env.get("ALERT_TO");
  if (!key || !to) return new Response("not configured", { status: 503 });

  let id = "";
  try { id = String((await req.json()).id || ""); } catch { /* bad body */ }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("bad id", { status: 400 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // claim the row: only fresh rows that have never been alerted
  const since = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { data: row, error } = await db.from("ss_inquiries")
    .update({ alerted_at: new Date().toISOString() })
    .eq("id", id).is("alerted_at", null).gte("created_at", since)
    .select("*").maybeSingle();
  if (error) return new Response("db error", { status: 500 });
  if (!row) return new Response("skip", { status: 200 });

  let check: Record<string, unknown> | null = null;
  if (row.growth_check_id) {
    const r = await db.from("ss_growth_checks").select("overall,weak_areas,recommended_plan,role,answers")
      .eq("id", row.growth_check_id).maybeSingle();
    check = r.data;
  }

  const who = row.name || row.email;
  const lines: [string, unknown][] = [
    ["Name", row.name], ["Email", row.email], ["Company", row.company], ["Website", row.website],
    ["Plan", PLAN[row.plan] || row.plan], ["Timing", TIMING[row.timing] || row.timing],
    ["Modules", (row.modules || []).join(", ")], ["From", row.source], ["Page", row.page],
    ["Checkup score", check?.overall ?? row.overall], ["Weakest areas", ((check?.weak_areas as string[]) || []).join(", ")],
    ["Role", check?.role], ["Notes", row.notes],
  ];
  const body = lines.filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;color:#666">${k}</td><td style="padding:4px 0">${esc(v)}</td></tr>`).join("");

  const send = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Slope & Signal <onboarding@resend.dev>",
      to: [to],
      reply_to: row.email,
      subject: `New inquiry: ${who}${row.plan ? " (" + (PLAN[row.plan] || row.plan) + ")" : ""}`,
      html: `<p>New inquiry from slopeandsignal.com. Reply to this email to answer them.</p><table>${body}</table>`,
    }),
  });
  if (!send.ok) {
    // let a later retry try again
    await db.from("ss_inquiries").update({ alerted_at: null }).eq("id", id);
    return new Response("send failed", { status: 502 });
  }
  return new Response("sent", { status: 200 });
});
