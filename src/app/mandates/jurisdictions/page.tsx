import { redirect } from "next/navigation";

export default function JurisdictionsRedirectPage(): never {
  redirect("/mandates/statutory-enforcement");
}
