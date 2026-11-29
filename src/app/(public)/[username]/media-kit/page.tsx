import { notFound } from "next/navigation";
import Link from "next/link";
import { Globe, MonitorSmartphone, Star, CheckCircle2, ArrowRight } from "lucide-react";
import { getCreatorMediaKitData } from "@/features/bio/services/media-kit.service";
import { MediaKitInquiryForm } from "@/features/bio/components/MediaKitInquiryForm";

interface PageProps {
  params: Promise<{ username: string }>;
}

export default async function CreatorMediaKitPage({ params }: PageProps) {
  const { username } = await params;
  const kit = await getCreatorMediaKitData(username);
  if (!kit) notFound();

  return (
    <main className="min-h-screen bg-surface text-on-surface py-10 px-4 sm:px-6" dir="rtl">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold px-3 py-1 rounded-full bg-surface-container-high border border-outline-variant/30 text-on-surface-variant">
            ملف الإعلام الموثق (Live Media Kit)
          </span>
          <Link
            href={`/${encodeURIComponent(kit.username)}`}
            className="text-xs font-bold flex items-center gap-1 text-primary hover:underline"
          >
            <span>العودة لصفحة البايو</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <section className="p-6 sm:p-8 rounded-3xl bg-surface-container-low border border-outline-variant/30 flex flex-col sm:flex-row items-start sm:items-center gap-5">
          <div
            className="w-20 h-20 rounded-2xl flex items-center justify-center text-2xl font-black shrink-0 overflow-hidden border-2"
            style={{ borderColor: kit.accentColor, backgroundColor: `${kit.accentColor}20`, color: kit.accentColor }}
          >
            {kit.avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={kit.avatarUrl} alt={kit.displayName} className="w-full h-full object-cover" />
            ) : (
              kit.displayName.charAt(0).toUpperCase()
            )}
          </div>
          <div className="space-y-1.5 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-black">{kit.displayName}</h1>
              {kit.isVerified && <CheckCircle2 className="w-5 h-5" style={{ color: kit.accentColor }} />}
              <span className="text-xs font-mono text-on-surface-variant">@{kit.username}</span>
            </div>
            {kit.bio && <p className="text-sm text-on-surface-variant">{kit.bio}</p>}
            {kit.location && <p className="text-xs text-outline">{kit.location}</p>}
          </div>
        </section>

        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
            <span className="text-[11px] text-on-surface-variant block">إجمالي النقرات الموثقة</span>
            <strong className="text-xl font-black font-mono" style={{ color: kit.accentColor }}>
              {kit.stats.totalClicks.toLocaleString("ar-SA")}
            </strong>
          </div>
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
            <span className="text-[11px] text-on-surface-variant block">الروابط النشطة</span>
            <strong className="text-xl font-black font-mono">{kit.stats.activeLinksCount}</strong>
          </div>
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
            <span className="text-[11px] text-on-surface-variant block">منتجات المتجر</span>
            <strong className="text-xl font-black font-mono">{kit.stats.activeProductsCount}</strong>
          </div>
          <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
            <span className="text-[11px] text-on-surface-variant block">تقييم المشترين</span>
            <strong className="text-xl font-black font-mono flex items-center gap-1">
              <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
              {kit.stats.averageRating ? `${kit.stats.averageRating} (${kit.stats.reviewsCount})` : "جديد"}
            </strong>
          </div>
        </section>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-5 rounded-3xl bg-surface-container-low border border-outline-variant/30 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Globe className="w-4 h-4 text-primary" />
              <span>أعلى الدول تفاعلاً</span>
            </h3>
            {kit.topCountries.length === 0 ? (
              <p className="text-xs text-on-surface-variant">تتراكم إحصائيات الدول مع زيارات الصفحة.</p>
            ) : (
              kit.topCountries.map((c) => (
                <div key={c.country} className="flex items-center justify-between text-xs border-b border-outline-variant/15 pb-1.5">
                  <span className="font-mono font-bold">{c.country}</span>
                  <span className="font-mono text-on-surface-variant">{c.clicks.toLocaleString("ar-SA")} نقرة</span>
                </div>
              ))
            )}
          </div>

          <div className="p-5 rounded-3xl bg-surface-container-low border border-outline-variant/30 space-y-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <MonitorSmartphone className="w-4 h-4 text-primary" />
              <span>توزيع الأجهزة</span>
            </h3>
            {kit.topDevices.length === 0 ? (
              <p className="text-xs text-on-surface-variant">تتراكم إحصائيات الأجهزة مع زيارات الصفحة.</p>
            ) : (
              kit.topDevices.map((d) => (
                <div key={d.device} className="flex items-center justify-between text-xs border-b border-outline-variant/15 pb-1.5">
                  <span className="font-mono font-bold">{d.device}</span>
                  <span className="font-mono text-on-surface-variant">{d.clicks.toLocaleString("ar-SA")} نقرة</span>
                </div>
              ))
            )}
          </div>
        </section>

        <MediaKitInquiryForm username={kit.username} accentColor={kit.accentColor} />
      </div>
    </main>
  );
}
