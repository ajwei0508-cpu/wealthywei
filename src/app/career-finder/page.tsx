"use client";

import React from "react";
import DashboardLayout from "@/components/DashboardLayout";
import CareerFinderStudio from "@/components/career-finder/CareerFinderStudio";

export default function CareerFinderPage() {
  return (
    <DashboardLayout>
      <CareerFinderStudio />
    </DashboardLayout>
  );
}
