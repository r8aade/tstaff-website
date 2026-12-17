import { redirect } from "next/navigation";

// Clients and leads used to share this page; each has its own section now.
export default function AdminHomePage() {
  redirect("/admin/clients");
}
