"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/session";
import { getAgreement, isClientAgreementKey } from "@/lib/agreements";
import { buildSignedPdf } from "@/lib/signedPdf";
import { tzAbbr } from "@/lib/time";

export type ActionResult = { ok: true } | { ok: false; error: string };

/** Client signs the MSA or billing policy in the client portal. Saves an exact copy of the
 *  text, the drawn signature, IP and time, and a signed PDF with the Talnt logo. */
export async function signClientAgreement(input: {
  key: string;
  version: number;
  signerName: string;
  signerTitle?: string;
  signature: string;
  consent: boolean;
}): Promise<ActionResult> {
  try {
    const session = await requireRole("CLIENT");
    if (!isClientAgreementKey(input.key)) throw new Error("Agreement not found.");
    const user = await prisma.user.findUnique({ where: { id: session.id } });
    if (!user || user.role !== "CLIENT" || user.isInternal) throw new Error("Not authorized.");

    const name = String(input.signerName ?? "").replace(/\s+/g, " ").trim();
    if (name.length < 3 || name.length > 120) throw new Error("Type your full legal name.");
    const title = String(input.signerTitle ?? "").replace(/\s+/g, " ").trim().slice(0, 80) || null;
    if (!title) throw new Error("Type your job title, for example Owner or Office Manager.");
    if (!input.consent) throw new Error("Tick the box to agree to sign electronically.");
    const sig = String(input.signature ?? "");
    if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig) || sig.length < 1500) throw new Error("Draw your signature in the box.");
    if (sig.length > 400_000) throw new Error("That signature is too large. Clear it and sign again.");

    const agreement = await getAgreement(input.key);
    if (agreement.version !== Number(input.version)) {
      throw new Error("This agreement was just updated. Reload the page to read the latest version before signing.");
    }
    const already = await prisma.clientSignature.findFirst({
      where: { userId: user.id, agreementKey: input.key, version: agreement.version }
    });
    if (already) throw new Error("You already signed this agreement.");

    const h = headers();
    const ip = (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "").trim().slice(0, 64) || null;
    const userAgent = h.get("user-agent")?.slice(0, 300) ?? null;
    const now = new Date();
    const company = user.companyName?.trim() || user.name;

    // Create first so the PDF can carry the signature ID, then attach the PDF.
    const row = await prisma.clientSignature.create({
      data: {
        userId: user.id,
        agreementKey: input.key,
        title: agreement.title,
        version: agreement.version,
        body: agreement.body,
        signerName: name,
        signerTitle: title,
        companyName: company,
        signatureImage: sig,
        ip,
        userAgent,
        pdf: Buffer.alloc(0),
        pdfSize: 0,
        signedAt: now
      },
      select: { id: true }
    });
    try {
      const pdf = await buildSignedPdf({
        title: agreement.title,
        body: agreement.body,
        version: agreement.version,
        signerName: name,
        email: user.email,
        signatureDataUrl: sig,
        signedAtText: `${new Intl.DateTimeFormat("en-US", { timeZone: user.timezone, dateStyle: "medium", timeStyle: "short" }).format(now)} ${tzAbbr(user.timezone, now)}`,
        ip,
        signatureId: row.id,
        extraRows: [
          ["Company", company],
          ["Title", title]
        ]
      });
      await prisma.clientSignature.update({
        where: { id: row.id },
        data: { pdf: Buffer.from(pdf), pdfSize: pdf.length }
      });
    } catch (e) {
      await prisma.clientSignature.delete({ where: { id: row.id } });
      throw e;
    }

    revalidatePath("/dashboard", "layout");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Something went wrong." };
  }
}
