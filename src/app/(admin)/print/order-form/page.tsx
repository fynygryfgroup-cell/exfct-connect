import type { Metadata } from "next";
import { OrderFormPrintClient } from "@/components/print/OrderFormPrintClient";

export const metadata: Metadata = {
  title: "Order Form · Printable",
  description: "RTFCT Substrate Order Form — manual template routing.",
};

export default function PrintOrderFormPage(): JSX.Element {
  return <OrderFormPrintClient />;
}
