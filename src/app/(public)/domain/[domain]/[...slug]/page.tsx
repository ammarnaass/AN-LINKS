import type { Metadata } from "next";
import CustomDomainBioPage, { generateMetadata as generateRootMetadata } from "../page";

interface CatchAllPageProps {
  params: Promise<{ domain: string; slug: string[] }>;
}

export async function generateMetadata({ params }: CatchAllPageProps): Promise<Metadata> {
  const { domain } = await params;
  return generateRootMetadata({ params: Promise.resolve({ domain }) });
}

export default async function CustomDomainSubpathPage({ params }: CatchAllPageProps) {
  const { domain } = await params;
  return CustomDomainBioPage({ params: Promise.resolve({ domain }) });
}
