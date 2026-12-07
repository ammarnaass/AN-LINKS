import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import CustomDomainBioPage, { generateMetadata as generateRootMetadata } from "../page";

const PASSTHROUGH_PREFIXES = new Set(["bookings", "certificates", "learn", "library", "checkout", "ref"]);

interface CatchAllPageProps {
  params: Promise<{ domain: string; slug: string[] }>;
}

export async function generateMetadata({ params }: CatchAllPageProps): Promise<Metadata> {
  const { domain } = await params;
  return generateRootMetadata({ params: Promise.resolve({ domain }) });
}

export default async function CustomDomainSubpathPage({ params }: CatchAllPageProps) {
  const { domain, slug } = await params;
  const safeSegments = (slug ?? []).filter((s) => s && s !== "." && s !== "..");
  if (safeSegments.length === 0) {
    return CustomDomainBioPage({ params: Promise.resolve({ domain }) });
  }
  if (PASSTHROUGH_PREFIXES.has(safeSegments[0])) {
    redirect(`/${safeSegments.map(encodeURIComponent).join("/")}`);
  }
  notFound();
}
