import { LeaderboardClient } from "@/components/leaderboard-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata = {
  title: "Leaderboard · get lyfe",
};

export default function LeaderboardPage() {
  return <LeaderboardClient />;
}
