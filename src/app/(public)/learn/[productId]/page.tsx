import { CoursePlayerPortal } from "@/features/courses";

export default async function LearnCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ productId: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { productId } = await params;
  const { token } = await searchParams;
  return <CoursePlayerPortal productId={productId} token={token} />;
}
