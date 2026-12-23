import { redirect } from "next/navigation";

// An old address. The portfolio is now made on "Download several".
export default function PortfolioPage() {
  redirect("/items/download?best=1");
}
