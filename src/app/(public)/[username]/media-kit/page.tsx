import { notFound } from "next/navigation";
import { getCreatorMediaKitData } from "@/features/bio/services/media-kit.service";
import { MediaKitView } from "@/features/bio/components/MediaKitView";

interface PageProps {
  params: Promise<{ username: string }>;
}

export default async function CreatorMediaKitPage({ params }: PageProps) {
  const { username } = await params;
  const kit = await getCreatorMediaKitData(username);
  if (!kit) notFound();

  return <MediaKitView kit={kit} />;
}
