"use client";
import { useSearchParams } from "next/navigation";
import { ContractView } from "@/components/app/contract-view";

export default function ContractPage() {
  const id = useSearchParams().get("id") ?? "";
  return <ContractView key={id} id={id} />;
}
