import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import bcrypt from "bcryptjs";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { clientProfileData, type ClientProfileInput } from "@/lib/clientProfile";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user.role !== "ADMIN") {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  const body = (await req.json()) as ClientProfileInput & { password?: string; hourlyRate?: number };
  const { email, password, hourlyRate } = body;
  const profile = clientProfileData(body);
  const name = profile.name;

  if (!email || !name || !password) {
    return NextResponse.json({ error: "Contact name, email and password are required." }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase().trim() } });
  if (existing) {
    return NextResponse.json({ error: "A user with that email already exists." }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const client = await prisma.user.create({
    data: {
      ...profile,
      email: email.toLowerCase().trim(),
      passwordHash,
      role: "CLIENT",
      hourlyRateCents: hourlyRate ? Math.round(hourlyRate * 100) : 1200
    }
  });

  return NextResponse.json({ id: client.id });
}
