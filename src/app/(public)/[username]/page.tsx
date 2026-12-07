import { notFound } from "next/navigation";
import {
  getPublicProfileData,
  generateProfileMetadata,
} from "@/features/bio/services/profile.service";
import { BioPageContent } from "@/features/bio/components/BioPageContent";
import { ProfileJsonLd } from "@/features/bio/components/ProfileJsonLd";
import { resolveServerLocale } from "@/shared/i18n/utils/server-locale";
import { getPublicMetadataCopy } from "@/shared/i18n/utils/api-messages";
import type { Metadata } from "next";

interface PageProps {
  params: Promise<{ username: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { username } = await params;
  const [data, locale] = await Promise.all([
    getPublicProfileData(username),
    resolveServerLocale(),
  ]);

  if (!data) {
    const copy = getPublicMetadataCopy(locale);
    return {
      title: copy.notFoundTitle,
      description: copy.notFoundDesc,
    };
  }

  const meta = generateProfileMetadata({
    displayName: data.profile.displayName,
    bio: data.profile.bio,
    username: data.user.username,
    avatarUrl: data.profile.avatarUrl,
  }, locale);

  return {
    title: meta.title,
    description: meta.description,
    robots:
      (data.profile as { seoIndexing?: boolean }).seoIndexing === false
        ? { index: false, follow: false }
        : undefined,
    openGraph: {
      title: meta.openGraph.title,
      description: meta.openGraph.description,
      images: meta.openGraph.images,
      type: "website",
    },
    twitter: {
      card: meta.twitter.card,
      title: meta.twitter.title,
      description: meta.twitter.description,
      images: meta.twitter.images,
    },
  };
}

export default async function PublicProfilePage({ params }: PageProps) {
  const { username } = await params;
  const data = await getPublicProfileData(username);

  if (!data) {
    notFound();
  }

  return (
    <main className="w-full min-h-screen">
      <ProfileJsonLd
        profile={data.profile}
        username={data.user.username}
        socials={data.socials}
      />
      <BioPageContent
        profile={data.profile}
        username={data.user.username}
        links={data.links}
        socials={data.socials}
        products={data.products}
        storeGateways={data.storeGateways}
        services={data.services}
        allowRemoveBranding={data.allowRemoveBranding}
        allowAiCopilot={data.allowAiCopilot}
        isPreview={false}
      />
    </main>
  );
}

