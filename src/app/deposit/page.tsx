import { redirect } from "next/navigation";

export default function DepositRedirect() {
  redirect("/portfolio?tab=deposit");
}
