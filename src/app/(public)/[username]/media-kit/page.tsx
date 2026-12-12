import { notFound } from "next/navigation";
import { getCreatorMediaKitData } from "@/features/bio/server";
import { MediaKitView } from "@/features/bio";

interface PageProps {
  params: Promise<{ username: string }>;
}

export default async function CreatorMediaKitPage({ params }: PageProps) {
  const { username } = await params;
  const kit = await getCreatorMediaKitData(username);
  if (!kit) notFound();

  return <MediaKitView kit={kit} />;
}
