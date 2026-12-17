import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clientProfileData, type ClientProfileInput } from "@/lib/clientProfile";

// Edit a client's company, contact, timezone and team details.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }
  const client = await prisma.user.findUnique({ where: { id: params.id } });
  if (!client || client.role !== "CLIENT") return NextResponse.json({ error: "Client not found." }, { status: 404 });

  const body = (await req.json()) as ClientProfileInput & { hourlyRate?: number };
  const profile = clientProfileData(body);
  if (!profile.name) return NextResponse.json({ error: "Contact name is required." }, { status: 400 });

  const email = (body.email ?? "").toLowerCase().trim();
  if (!email) return NextResponse.json({ error: "Contact email is required." }, { status: 400 });
  if (email !== client.email) {
    const taken = await prisma.user.findUnique({ where: { email } });
    if (taken) return NextResponse.json({ error: "Another user already has that email." }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: client.id },
    data: {
      ...profile,
      email,
      ...(body.hourlyRate && body.hourlyRate > 0 ? { hourlyRateCents: Math.round(body.hourlyRate * 100) } : {})
    }
  });
  return NextResponse.json({ id: client.id });
}
