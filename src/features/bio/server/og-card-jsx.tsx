import type { PublicOgCardData } from "./og-card.service";

/** Renders the JSX tree consumed by next/og ImageResponse for public bio cards. */
export function renderBioOgCardElement(data: PublicOgCardData) {
  const { cleanUsername, locale, displayName, bio, accent, linksCount, isVerified, safeAvatar } = data;
  return (
    <div
      style={{
        width: "1200px",
        height: "630px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "56px 64px",
        background: "linear-gradient(135deg, #090d16 0%, #101829 55%, #09151a 100%)",
        color: "#f8fafc",
        fontFamily: "sans-serif",
        position: "relative",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            padding: "10px 22px",
            borderRadius: "9999px",
            background: "rgba(255,255,255,0.06)",
            border: `1px solid ${accent}`,
            fontSize: "22px",
            fontWeight: 700,
            color: accent,
          }}
        >
          <span>AN LINKS</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "12px", fontSize: "22px", color: "#94a3b8" }}>
          <span>@{cleanUsername}</span>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "36px" }}>
        {safeAvatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={safeAvatar}
            alt={displayName}
            width={156}
            height={156}
            style={{ borderRadius: "36px", border: `4px solid ${accent}`, objectFit: "cover" }}
          />
        ) : (
          <div
            style={{
              width: "156px",
              height: "156px",
              borderRadius: "36px",
              border: `4px solid ${accent}`,
              background: "rgba(78, 222, 163, 0.14)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "64px",
              fontWeight: 800,
              color: accent,
            }}
          >
            {displayName.charAt(0).toUpperCase()}
          </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: "14px", maxWidth: "820px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <span style={{ fontSize: "52px", fontWeight: 800, color: "#ffffff" }}>
              {displayName.slice(0, 38)}
            </span>
            {isVerified && (
              <div
                style={{
                  width: "34px",
                  height: "34px",
                  borderRadius: "9999px",
                  background: accent,
                  color: "#090d16",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "22px",
                  fontWeight: 900,
                }}
              >
                ✓
              </div>
            )}
          </div>
          <div style={{ fontSize: "28px", color: "#cbd5e1", lineHeight: 1.4 }}>{bio.slice(0, 120)}</div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: "1px solid rgba(255,255,255,0.12)",
          paddingTop: "24px",
          fontSize: "22px",
          color: "#94a3b8",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "24px" }}>
          <span>
            {linksCount} {locale === "fr" ? "liens actifs" : locale === "ar" ? "روابط نشطة" : "Links Active"}
          </span>
          <span style={{ color: accent }}>
            {locale === "fr"
              ? "Boutique & Réservations"
              : locale === "ar"
                ? "المتجر وحجز المواعيد"
                : "Creator Store & Bookings Ready"}
          </span>
        </div>
        <span style={{ color: "#e2e8f0", fontWeight: 700 }}>anlinks.dev/@{cleanUsername}</span>
      </div>
    </div>
  );
}
