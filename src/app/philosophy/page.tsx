import { redirect } from "next/navigation";

export default function PhilosophyRedirectPage(): never {
  redirect("/origin/philosophy");
}
