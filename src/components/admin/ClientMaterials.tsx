"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addClientDayOff, addClientFile, deleteClientDayOff, deleteClientFile } from "@/app/admin/actions";
import { CLIENT_FILE_ACCEPT, CLIENT_FILE_KINDS, MAX_CLIENT_FILE_BYTES } from "@/lib/clientFiles";

const input = "mt-1 w-full rounded-md border border-ink-900/15 px-3 py-2 text-base sm:text-sm";
const btn = "rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60";

export type ClientFileRow = {
  id: string;
  kind: string;
  title: string;
  note: string | null;
  fileName: string | null;
  size: number | null;
  added: string; // already formatted
  by: string;
};

export type DayOffRow = { id: string; startDate: string; endDate: string; label: string; person: string | null; past: boolean };

const kindLabel = (k: string) => CLIENT_FILE_KINDS.find((x) => x.value === k)?.label ?? k;
const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function fmtYmd(ymd: string) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

export function ClientFiles({ clientId, files }: { clientId: string; files: ClientFileRow[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState("DOCUMENT");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const f = fileRef.current?.files?.[0];
    if (f && f.size > MAX_CLIENT_FILE_BYTES) return setMsg({ ok: false, text: "That file is over 4 MB." });
    const fd = new FormData();
    fd.append("clientId", clientId);
    fd.append("kind", kind);
    fd.append("title", title);
    fd.append("note", note);
    if (f) fd.append("file", f);
    start(async () => {
      const r = await addClientFile(fd);
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      setTitle("");
      setNote("");
      if (fileRef.current) fileRef.current.value = "";
      setMsg({ ok: true, text: "Added." });
      router.refresh();
    });
  }

  function remove(id: string, name: string) {
    if (!confirm(`Delete "${name}"? This can't be undone.`)) return;
    start(async () => {
      const r = await deleteClientFile(id);
      if (!r.ok) setMsg({ ok: false, text: r.error });
      router.refresh();
    });
  }

  const shown = filter === "ALL" ? files : files.filter((f) => f.kind === filter);

  return (
    <div>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <label className="block">
          <span className="text-sm font-medium text-ink-900">Type</span>
          <select value={kind} onChange={(e) => setKind(e.target.value)} className={input}>
            {CLIENT_FILE_KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-sm font-medium text-ink-900">Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={kind === "NOTICE" ? "Office closed Friday" : "Order entry SOP"}
            className={input}
          />
        </label>
        <label className="block sm:col-span-2">
          <span className="text-sm font-medium text-ink-900">{kind === "NOTICE" ? "Notice text" : "Note (optional)"}</span>
          <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={input} />
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <input ref={fileRef} type="file" accept={CLIENT_FILE_ACCEPT} className="text-sm" />
          <button type="submit" disabled={pending} className={btn}>
            {pending ? "Saving..." : "Add"}
          </button>
          {msg && <span className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</span>}
        </div>
        <p className="text-xs text-ink-700 sm:col-span-2">PDF, photo, Word, Excel, PowerPoint, CSV or text, up to 4 MB. A notice can be text only.</p>
      </form>

      <div className="mt-5 flex flex-wrap gap-2 text-sm">
        {[{ value: "ALL", label: "All" }, ...CLIENT_FILE_KINDS].map((k) => {
          const n = k.value === "ALL" ? files.length : files.filter((f) => f.kind === k.value).length;
          return (
            <button
              key={k.value}
              type="button"
              onClick={() => setFilter(k.value)}
              className={`rounded-full px-3 py-1 ${filter === k.value ? "bg-ink-900 text-white" : "bg-ink-900/5 text-ink-900"}`}
            >
              {k.label} ({n})
            </button>
          );
        })}
      </div>

      {shown.length === 0 ? (
        <p className="mt-4 text-sm text-ink-700">Nothing here yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-ink-900/10">
          {shown.map((f) => (
            <li key={f.id} className="flex flex-wrap items-start justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <span className="mr-2 rounded bg-ink-900/5 px-1.5 py-0.5 text-xs text-ink-700">{kindLabel(f.kind)}</span>
                <span className="font-medium text-ink-900">{f.title}</span>
                {f.note && <p className="mt-1 whitespace-pre-wrap break-words text-ink-700">{f.note}</p>}
                <p className="mt-1 text-xs text-ink-700">
                  {f.added} · {f.by}
                  {f.fileName && f.size != null ? ` · ${f.fileName} (${kb(f.size)})` : ""}
                </p>
              </div>
              <div className="flex shrink-0 gap-4">
                {f.fileName && (
                  <>
                    <a href={`/api/client-files/${f.id}`} target="_blank" rel="noopener" className="text-brand-600">
                      Open
                    </a>
                    <a href={`/api/client-files/${f.id}?download`} className="text-brand-600">
                      Download
                    </a>
                  </>
                )}
                <button type="button" onClick={() => remove(f.id, f.title)} className="text-red-600">
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ClientDaysOff({ clientId, days, people }: { clientId: string; days: DayOffRow[]; people: string[] }) {
  const router = useRouter();
  const [startDate, setStart] = useState("");
  const [endDate, setEnd] = useState("");
  const [label, setLabel] = useState("");
  const [person, setPerson] = useState("");
  const [showPast, setShowPast] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    start(async () => {
      const r = await addClientDayOff({ clientId, startDate, endDate, label, person });
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      setStart("");
      setEnd("");
      setLabel("");
      setPerson("");
      setMsg({ ok: true, text: "Added." });
      router.refresh();
    });
  }

  function remove(id: string) {
    if (!confirm("Delete this day off?")) return;
    start(async () => {
      await deleteClientDayOff(id);
      router.refresh();
    });
  }

  const shown = showPast ? days : days.filter((d) => !d.past);
  const pastCount = days.filter((d) => d.past).length;

  return (
    <div>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-4">
        <label className="block">
          <span className="text-sm font-medium text-ink-900">From</span>
          <input type="date" required value={startDate} onChange={(e) => setStart(e.target.value)} className={input} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-ink-900">To</span>
          <input type="date" value={endDate} min={startDate} onChange={(e) => setEnd(e.target.value)} className={input} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-ink-900">What</span>
          <input required value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Thanksgiving, Vacation…" className={input} />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-ink-900">Who</span>
          <input list={`people-${clientId}`} value={person} onChange={(e) => setPerson(e.target.value)} placeholder="Whole company" className={input} />
          <datalist id={`people-${clientId}`}>
            {people.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </label>
        <div className="flex items-center gap-3 sm:col-span-4">
          <button type="submit" disabled={pending} className={btn}>
            {pending ? "Saving..." : "Add day off"}
          </button>
          {msg && <span className={`text-sm ${msg.ok ? "text-green-700" : "text-red-600"}`}>{msg.text}</span>}
          <span className="text-xs text-ink-700">Leave &quot;To&quot; blank for one day. Leave &quot;Who&quot; blank for a company holiday.</span>
        </div>
      </form>

      {shown.length === 0 ? (
        <p className="mt-4 text-sm text-ink-700">No upcoming days off.</p>
      ) : (
        <ul className="mt-4 divide-y divide-ink-900/10">
          {shown.map((d) => (
            <li key={d.id} className={`flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm ${d.past ? "opacity-60" : ""}`}>
              <span>
                <span className="font-medium text-ink-900">
                  {fmtYmd(d.startDate)}
                  {d.endDate !== d.startDate ? ` – ${fmtYmd(d.endDate)}` : ""}
                </span>
                <span className="text-ink-700">
                  {" "}
                  · {d.label} · {d.person || "Whole company"}
                </span>
              </span>
              <button type="button" onClick={() => remove(d.id)} className="text-red-600">
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      {pastCount > 0 && (
        <button type="button" onClick={() => setShowPast(!showPast)} className="mt-2 text-sm text-brand-600">
          {showPast ? "Hide past days off" : `Show past days off (${pastCount})`}
        </button>
      )}
    </div>
  );
}
