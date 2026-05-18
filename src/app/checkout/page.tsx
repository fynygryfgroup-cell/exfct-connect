import { redirect } from "next/navigation";
import { CHECKOUT_FUNNEL_START } from "@/lib/checkout-state";

export default function CheckoutIndexPage(): never {
  redirect(CHECKOUT_FUNNEL_START);
}
