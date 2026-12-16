import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { upsertHubspotContact, hubspotContactUrl, type HubspotUpsertResult } from "@/lib/hubspot";
import { sendLeadNotification } from "@/lib/email";
import { cleanLeadSource, describeLeadSource } from "@/lib/leadSource";

export async function POST(req: Request) {
  const body = await req.json();
  const {
    name,
    phone,
    businessType,
    hoursPerWeek,
    timezone,
    email,
    resourcesNeeded,
    requirements,
    hpCheck,
    formLoadedAt,
    source: rawSource
  } = body as {
    name?: string;
    phone?: string;
    businessType?: string;
    hoursPerWeek?: string;
    timezone?: string;
    email?: string;
    resourcesNeeded?: string;
    requirements?: string;
    hpCheck?: string;
    formLoadedAt?: number;
    source?: unknown;
  };

  // Honeypot field: real users never see or fill this. Bots that blindly fill every
  // field trip it. Silently pretend success so bots don't learn to skip it.
  // (It used to be called "company", which browser autofill filled for real people.)
  if (hpCheck) {
    console.warn("Quote form blocked by spam trap (hidden box filled):", email ?? "no email");
    return NextResponse.json({ ok: true });
  }

  // Time-trap: scripted submissions typically fire within milliseconds of load.
  // Real users take at least a few seconds to read and fill the form.
  if (typeof formLoadedAt === "number" && Date.now() - formLoadedAt < 3000) {
    console.warn("Quote form blocked by spam trap (sent too fast):", email ?? "no email");
    return NextResponse.json({ ok: true });
  }

  if (!name || !phone || !businessType || !hoursPerWeek || !timezone || !email || !resourcesNeeded) {
    return NextResponse.json({ error: "All fields are required." }, { status: 400 });
  }

  const source = cleanLeadSource(rawSource);
  const sourceLine = describeLeadSource(source);

  await prisma.lead.create({
    data: { name, phone, businessType, hoursPerWeek, timezone, email, resourcesNeeded, requirements, source: source ?? undefined }
  });

  const [firstName, ...lastNameParts] = name.trim().split(/\s+/);

  let hubspot: HubspotUpsertResult;
  try {
    hubspot = await upsertHubspotContact({
      email,
      firstname: firstName,
      lastname: lastNameParts.join(" "),
      phone,
      business_type: businessType,
      hours_per_week: hoursPerWeek,
      preferred_timezone: timezone,
      resources_needed: resourcesNeeded,
      requirements: [requirements, sourceLine].filter(Boolean).join("\n\n")
    });
  } catch (err) {
    console.error("HubSpot sync failed for lead:", err);
  }

  try {
    await sendLeadNotification({
      name,
      phone,
      email,
      businessType,
      hoursPerWeek,
      timezone,
      resourcesNeeded,
      notes: requirements,
      sourceLine,
      hubspotUrl: hubspot ? hubspotContactUrl(hubspot.id) : undefined,
      returning: hubspot ? !hubspot.isNew : undefined
    });
  } catch (err) {
    console.error("Lead notification email failed:", err);
  }

  return NextResponse.json({ ok: true });
}
