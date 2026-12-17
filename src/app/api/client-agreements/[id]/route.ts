import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// The signed PDF of a client agreement. Only admins, or the client who signed it.
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Sign in first." }, { status: 401 });

  const sig = await prisma.clientSignature.findUnique({
    where: { id: params.id },
    select: { userId: true, title: true, signerName: true, pdf: true, pdfSize: true }
  });
  if (!sig || sig.pdfSize === 0) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const isAdmin = session.user.role === "ADMIN";
  const isOwner = session.user.role === "CLIENT" && sig.userId === session.user.id;
  if (!isAdmin && !isOwner) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const fileName = `${sig.title} - ${sig.signerName} - signed.pdf`.replace(/[^\w.\- ()]/g, "_");
  const download = new URL(req.url).searchParams.has("download");
  return new NextResponse(new Uint8Array(sig.pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Length": String(sig.pdfSize),
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${fileName}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
