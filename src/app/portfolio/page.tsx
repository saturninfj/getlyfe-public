import { Suspense } from "react";
import { PortfolioClient } from "@/components/portfolio-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Portfolio · get lyfe",
};

export default function PortfolioPage() {
  return (
    <Suspense fallback={null}>
      <PortfolioClient />
    </Suspense>
  );
}
