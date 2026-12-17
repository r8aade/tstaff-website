"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { TIMEZONE_OPTIONS } from "@/lib/time";
import type { ClientTeamMember } from "@/lib/clientProfile";

export type ClientFormValues = {
  name: string;
  email: string;
  contactTitle: string;
  contactPhone: string;
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  hourlyRate: string;
  timezone: string;
  multiTimezone: boolean;
  clientTeam: ClientTeamMember[];
};

const input = "mt-1 w-full rounded-md border border-ink-900/15 px-3 py-2 text-base sm:text-sm";

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-ink-900">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-700">{hint}</span>}
    </label>
  );
}

function TzSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className={input}>
      {TIMEZONE_OPTIONS.map((t) => (
        <option key={t.value} value={t.value}>
          {t.label}
        </option>
      ))}
    </select>
  );
}

const blankMember = (timezone: string): ClientTeamMember => ({ name: "", title: "", email: "", phone: "", timezone, notes: "" });

/** Create a client (no clientId) or edit one (clientId set). */
export default function NewClientForm({
  initial,
  clientId
}: {
  initial?: Partial<ClientFormValues>;
  clientId?: string;
}) {
  const router = useRouter();
  const editing = !!clientId;
  const [v, setV] = useState<ClientFormValues>({
    name: "",
    email: "",
    contactTitle: "",
    contactPhone: "",
    companyName: "",
    companyAddress: "",
    companyPhone: "",
    hourlyRate: "12",
    timezone: "America/Chicago",
    multiTimezone: false,
    clientTeam: [],
    ...initial
  });
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(false);

  const set = <K extends keyof ClientFormValues>(k: K, val: ClientFormValues[K]) => {
    setSaved(false);
    setV((p) => ({ ...p, [k]: val }));
  };
  const setMember = (i: number, k: keyof ClientTeamMember, val: string) =>
    set(
      "clientTeam",
      v.clientTeam.map((m, idx) => (idx === i ? { ...m, [k]: val } : m))
    );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const res = await fetch(editing ? `/api/admin/clients/${clientId}` : "/api/admin/clients", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...v, hourlyRate: parseFloat(v.hourlyRate), ...(editing ? {} : { password }) })
    });

    const data = await res.json().catch(() => ({}));
    setLoading(false);

    if (!res.ok) {
      setError(data.error ?? "Something went wrong.");
      return;
    }

    if (editing) {
      setSaved(true);
      router.refresh();
    } else {
      router.push(`/admin/clients/${data.id}`);
      router.refresh();
    }
  }

  const section = "rounded-lg border border-ink-900/10 bg-white p-5";

  return (
    <form onSubmit={handleSubmit} className="mt-6 max-w-3xl space-y-6">
      <section className={section}>
        <h2 className="font-semibold text-ink-900">Company</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Company name">
            <input value={v.companyName} onChange={(e) => set("companyName", e.target.value)} className={input} />
          </Field>
          <Field label="Company phone">
            <input type="tel" value={v.companyPhone} onChange={(e) => set("companyPhone", e.target.value)} className={input} />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Company address">
              <textarea
                rows={2}
                value={v.companyAddress}
                onChange={(e) => set("companyAddress", e.target.value)}
                placeholder={"Street\nCity, State ZIP"}
                className={input}
              />
            </Field>
          </div>
        </div>
      </section>

      <section className={section}>
        <h2 className="font-semibold text-ink-900">Main contact</h2>
        <p className="text-xs text-ink-700">This person logs in to the client portal and gets billing emails.</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Contact name">
            <input required value={v.name} onChange={(e) => set("name", e.target.value)} className={input} />
          </Field>
          <Field label="Title">
            <input value={v.contactTitle} onChange={(e) => set("contactTitle", e.target.value)} placeholder="Owner, Office Manager…" className={input} />
          </Field>
          <Field label="Email">
            <input type="email" required value={v.email} onChange={(e) => set("email", e.target.value)} className={input} />
          </Field>
          <Field label="Phone">
            <input type="tel" value={v.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} className={input} />
          </Field>
        </div>
      </section>

      <section className={section}>
        <h2 className="font-semibold text-ink-900">Login, rate and timezone</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {!editing && (
            <Field label="Temporary password" hint="Give this to the contact so they can log in.">
              <input type="text" required value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            </Field>
          )}
          <Field label="Hourly rate ($)">
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={v.hourlyRate}
              onChange={(e) => set("hourlyRate", e.target.value)}
              className={input}
            />
          </Field>
          <Field label="Client's main timezone" hint="Their team's hours are shown to them in this timezone.">
            <TzSelect value={v.timezone} onChange={(tz) => set("timezone", tz)} />
          </Field>
          <div className="sm:col-span-2">
            <span className="block text-sm font-medium text-ink-900">Does the client have people in different timezones?</span>
            <div className="mt-2 flex gap-6 text-sm">
              <label className="flex items-center gap-2">
                <input type="radio" checked={!v.multiTimezone} onChange={() => set("multiTimezone", false)} />
                No, everyone is in one timezone
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" checked={v.multiTimezone} onChange={() => set("multiTimezone", true)} />
                Yes
              </label>
            </div>
            {v.multiTimezone && <p className="mt-1 text-xs text-ink-700">Set each person&apos;s timezone in the team list below.</p>}
          </div>
        </div>
      </section>

      <section className={section}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-semibold text-ink-900">Client team</h2>
            <p className="text-xs text-ink-700">The people at the client our staff will work with.</p>
          </div>
          <button
            type="button"
            onClick={() => set("clientTeam", [...v.clientTeam, blankMember(v.timezone)])}
            className="rounded-md border border-ink-900/15 bg-white px-3 py-1.5 text-sm font-medium text-ink-900 hover:bg-ink-900/5"
          >
            + Add person
          </button>
        </div>

        {v.clientTeam.length === 0 ? (
          <p className="mt-4 text-sm text-ink-700">No one added yet.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {v.clientTeam.map((m, i) => (
              <li key={i} className="rounded-md border border-ink-900/10 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Name">
                    <input value={m.name} onChange={(e) => setMember(i, "name", e.target.value)} className={input} />
                  </Field>
                  <Field label="Title / role">
                    <input value={m.title} onChange={(e) => setMember(i, "title", e.target.value)} className={input} />
                  </Field>
                  <Field label="Email">
                    <input type="email" value={m.email} onChange={(e) => setMember(i, "email", e.target.value)} className={input} />
                  </Field>
                  <Field label="Phone">
                    <input type="tel" value={m.phone} onChange={(e) => setMember(i, "phone", e.target.value)} className={input} />
                  </Field>
                  {v.multiTimezone && (
                    <Field label="Timezone">
                      <TzSelect value={m.timezone} onChange={(tz) => setMember(i, "timezone", tz)} />
                    </Field>
                  )}
                  <div className={v.multiTimezone ? "" : "sm:col-span-2"}>
                    <Field label="What our staff work with them on">
                      <input
                        value={m.notes}
                        onChange={(e) => setMember(i, "notes", e.target.value)}
                        placeholder="Approves quotes, sends daily orders…"
                        className={input}
                      />
                    </Field>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => set("clientTeam", v.clientTeam.filter((_, idx) => idx !== i))}
                  className="mt-3 text-sm text-red-600"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {saved && <p className="text-sm text-green-700">Saved.</p>}

      <button
        type="submit"
        disabled={loading}
        className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {loading ? (editing ? "Saving..." : "Creating...") : editing ? "Save client details" : "Create Client"}
      </button>
    </form>
  );
}
