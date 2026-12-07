import React from "react";
import { dataRepository } from "@/services/dataRepository";
import { ComplaintFormClient } from "@/components/complaints/ComplaintFormClient";

export const dynamic = "force-dynamic";

export default async function DenunciarPage() {
  const municipalities = await dataRepository.getMunicipalities();
  return <ComplaintFormClient municipalities={municipalities} />;
}
