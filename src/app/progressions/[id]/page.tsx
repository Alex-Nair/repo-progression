import { Suspense } from "react";
import ProgressionPageClient from "./client";
import { loadProgression } from "./server";

type ProgressionPageProps = { params: Promise<{ id: string }> };

async function ProgressionDetails({ params }: ProgressionPageProps) {
  const { id } = await params;
  const data = await loadProgression(id);

  return <ProgressionPageClient key={data.progression.id} {...data} />;
}

export default function ProgressionPage({ params }: ProgressionPageProps) {
  return (
    <Suspense fallback={null}>
      <ProgressionDetails params={params} />
    </Suspense>
  );
}
