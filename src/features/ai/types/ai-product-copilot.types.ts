export interface GenerateBlueprintInput {
  topic: string;
  targetAudience?: string;
  category?: string;
  tone?: "professional" | "conversational" | "academic";
  language?: "ar" | "en" | "fr";
}

export interface GeneratedChapterDTO {
  chapterNumber: number;
  title: string;
  summary: string;
  keyTakeaways: string[];
  contentMarkdown: string;
}

export interface ProductBlueprintDTO {
  title: string;
  subtitle: string;
  description: string;
  targetAudience: string;
  suggestedPrice: number;
  currency: string;
  chapters: GeneratedChapterDTO[];
  marketingCopy: {
    headline: string;
    highlights: string[];
    callToAction: string;
  };
}

export interface PublishAiProductInput {
  creatorId: string;
  blueprint: ProductBlueprintDTO;
  customPrice?: number;
}

export interface PublishedProductResult {
  productId: string;
  title: string;
  price: number;
  currency: string;
  fileUrl: string;
  salesUrl: string;
}
