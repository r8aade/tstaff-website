import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// Admins, or active staff currently assigned to that client.
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const f = await prisma.clientFile.findUnique({ where: { id: params.id } });
  if (!f || !f.data || !f.mimeType) return NextResponse.json({ error: "Not found." }, { status: 404 });

  if (session.user.role !== "ADMIN") {
    const assigned =
      session.user.role === "EMPLOYEE" &&
      (await prisma.assignment.findFirst({
        where: { clientId: f.clientId, active: true, employee: { userId: session.user.id, status: "ACTIVE" } },
        select: { id: true }
      }));
    if (!assigned) return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const download = new URL(req.url).searchParams.has("download");
  const viewable = f.mimeType === "application/pdf" || ["image/jpeg", "image/png", "image/webp"].includes(f.mimeType);
  const disposition = download || !viewable ? "attachment" : "inline";

  return new NextResponse(new Uint8Array(f.data), {
    headers: {
      "Content-Type": f.mimeType,
      "Content-Length": String(f.size ?? f.data.length),
      "Content-Disposition": `${disposition}; filename="${(f.fileName ?? "file").replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
