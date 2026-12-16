"use client";

import { useRef, useState, type FormEvent } from "react";
import { getAttribution, trackLead } from "@/lib/attribution";

const businessTypes = [
  "Print & Sign Shops",
  "Ecommerce & Retail",
  "Real Estate & Property Mgmt",
  "Professional Services",
  "Healthcare & Wellness Admin",
  "Construction & Home Services",
  "Marketing & Creative Agencies",
  "Insurance",
  "Any small back-office team",
  "Other"
];

export default function QuoteForm() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [businessType, setBusinessType] = useState("");
  const [businessTypeOther, setBusinessTypeOther] = useState("");
  const [timezone, setTimezone] = useState("");
  const [email, setEmail] = useState("");
  const [resourcesNeeded, setResourcesNeeded] = useState("");
  const [requirements, setRequirements] = useState("");
  const [company, setCompany] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const formLoadedAt = useRef(Date.now());

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) {
      e.currentTarget.reportValidity();
      return;
    }

    setStatus("submitting");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          businessType: businessType === "Other" ? businessTypeOther : businessType,
          hoursPerWeek: "40 (full-time)",
          timezone,
          email,
          resourcesNeeded,
          requirements,
          hpCheck: company,
          formLoadedAt: formLoadedAt.current,
          source: getAttribution()
        })
      });
      if (!res.ok) throw new Error("Request failed");
      trackLead();
      setStatus("success");
    } catch {
      setStatus("error");
    }
  }

  const disabled = status === "submitting" || status === "success";

  return (
    <form className="quote-form" onSubmit={handleSubmit}>
      <label className="quote-form__hp" aria-hidden="true">
        <span>Leave this box empty</span>
        <input
          type="text"
          name="hp_check"
          tabIndex={-1}
          autoComplete="off"
          data-1p-ignore
          data-lpignore="true"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
        />
      </label>
      <div className="quote-form__row">
        <label>
          <span>Your name</span>
          <input
            type="text"
            required
            disabled={disabled}
            placeholder="Jane Smith"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label>
          <span>Phone number</span>
          <input
            type="tel"
            required
            disabled={disabled}
            placeholder="(555) 123-4567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
      </div>
      <div className="quote-form__row">
        <label>
          <span>Business type</span>
          <select
            required
            disabled={disabled}
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value)}
          >
            <option value="" disabled>
              Select one
            </option>
            {businessTypes.map((type) => (
              <option key={type}>{type}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Your timezone</span>
          <input
            type="text"
            required
            disabled={disabled}
            placeholder="e.g. Eastern (US)"
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
          />
        </label>
      </div>
      {businessType === "Other" && (
        <label>
          <span>What kind of business?</span>
          <input
            type="text"
            required
            disabled={disabled}
            placeholder="Tell us what you do"
            value={businessTypeOther}
            onChange={(e) => setBusinessTypeOther(e.target.value)}
          />
        </label>
      )}
      <div className="quote-form__row">
        <label>
          <span>Email</span>
          <input
            type="email"
            required
            disabled={disabled}
            placeholder="you@business.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label>
          <span>Number of resources needed</span>
          <input
            type="number"
            min="1"
            required
            disabled={disabled}
            placeholder="e.g. 2"
            value={resourcesNeeded}
            onChange={(e) => setResourcesNeeded(e.target.value)}
          />
        </label>
      </div>
      <label>
        <span>Anything else we should know? (optional)</span>
        <textarea
          rows={3}
          disabled={disabled}
          placeholder="Specific skills, software, hours, or requirements for the role"
          value={requirements}
          onChange={(e) => setRequirements(e.target.value)}
        />
      </label>
      <button type="submit" className="btn btn--primary btn--full" disabled={disabled}>
        {status === "submitting" ? "Sending..." : "Get your rate"}
      </button>
      <p className={`quote-form__note ${status === "success" ? "is-success" : ""}`}>
        {status === "success"
          ? "Got it — we'll reply within one business day."
          : status === "error"
            ? "Something went wrong — email hire@talntstaffing.com directly instead."
            : "We reply within one business day. No spam, no sales calls you didn't ask for."}
      </p>
    </form>
  );
}
