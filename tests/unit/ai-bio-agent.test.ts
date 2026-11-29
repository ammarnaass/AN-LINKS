import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { detectUserIntent, processBioAgentQuery } from '@/features/ai/server/ai-bio-agent.service';
import { prisma } from '@/shared/db';

vi.mock('@/shared/db', () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    digitalProduct: {
      findMany: vi.fn(),
    },
  },
}));

describe('AI Bio-Agent Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('detectUserIntent', () => {
    it('detects APPOINTMENT intent for Arabic booking keywords', () => {
      expect(detectUserIntent('أريد حجز استشارة معك')).toBe('APPOINTMENT');
      expect(detectUserIntent('كيف احجز موعد؟')).toBe('APPOINTMENT');
      expect(detectUserIntent('هل أنت متاح للقاء؟')).toBe('APPOINTMENT');
    });

    it('detects APPOINTMENT intent for English booking keywords', () => {
      expect(detectUserIntent('I want to book an appointment')).toBe('APPOINTMENT');
      expect(detectUserIntent('Can we schedule a call?')).toBe('APPOINTMENT');
      expect(detectUserIntent('What is your calendar availability?')).toBe('APPOINTMENT');
    });

    it('detects PRODUCT intent for Arabic purchase and product keywords', () => {
      expect(detectUserIntent('أريد شراء الكتاب الإلكتروني')).toBe('PRODUCT');
      expect(detectUserIntent('كم سعر الدورة التدريبية؟')).toBe('PRODUCT');
      expect(detectUserIntent('هل متجرك يقبل الدفع بالتقسيط؟')).toBe('PRODUCT');
    });

    it('detects PRODUCT intent for English purchase keywords', () => {
      expect(detectUserIntent('How much does your course cost?')).toBe('PRODUCT');
      expect(detectUserIntent('I want to buy the digital guide')).toBe('PRODUCT');
      expect(detectUserIntent('Show me your store products')).toBe('PRODUCT');
    });

    it('detects ABOUT intent for creator bio questions', () => {
      expect(detectUserIntent('من أنت وما هي خبرتك؟')).toBe('ABOUT');
      expect(detectUserIntent('Who are you and what do you do?')).toBe('ABOUT');
      expect(detectUserIntent('عطني نبذة عن مسيرتك')).toBe('ABOUT');
    });

    it('detects LINK intent for channels and resources', () => {
      expect(detectUserIntent('أين رابط قناتك على اليوتيوب؟')).toBe('LINK');
      expect(detectUserIntent('Share your community link')).toBe('LINK');
    });

    it('defaults to GENERAL intent for generic inquiries', () => {
      expect(detectUserIntent('مرحبا كيف حالك اليوم؟')).toBe('GENERAL');
      expect(detectUserIntent('Hello there!')).toBe('GENERAL');
    });
  });

  describe('processBioAgentQuery', () => {
    const mockUser = {
      id: 'usr_creator_123',
      username: 'ahmad_dev',
      isSuspended: false,
      profile: {
        displayName: 'أحمد المطور',
        bio: 'خبير تقني واستشاري برمجة سحابية',
      },
      consultations: [
        {
          id: 'srv_1',
          title: 'جلسة استشارية تقنية 60 دقيقة',
          durationMinutes: 60,
          price: 350,
          currency: 'SAR',
          isActive: true,
        },
      ],
      links: [
        {
          id: 'lnk_1',
          title: 'قناة اليوتيوب البرمجية',
          url: 'https://youtube.com/@ahmad_dev',
          isActive: true,
        },
      ],
    };

    const mockProducts = [
      {
        id: 'prd_1',
        title: 'دليل النظم الموزعة 2026',
        description: 'دليل شامل لهندسة النظم الموزعة والخدمات المصغرة',
        price: 120,
        currency: 'SAR',
        isActive: true,
      },
    ];

    it('returns fallback reply when creator is not found', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);

      const result = await processBioAgentQuery({
        username: 'non_existent',
        message: 'مرحبا',
      });
      expect(result.reply).toContain('هذا الحساب غير متاح حالياً');
      expect(result.actions).toHaveLength(0);
    });

    it('processes APPOINTMENT query and returns booking action card', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockUser as any);
      vi.mocked(prisma.digitalProduct.findMany).mockResolvedValueOnce([]);

      const result = await processBioAgentQuery({
        username: 'ahmad_dev',
        message: 'أود حجز استشارة معك',
      });

      expect(result.intent).toBe('APPOINTMENT');
      expect(result.reply).toContain('جلسة استشارية تقنية 60 دقيقة');
      expect(result.actions).toHaveLength(1);
      expect(result.actions[0]).toEqual({
        type: 'APPOINTMENT',
        id: 'srv_1',
        title: 'جلسة استشارية تقنية 60 دقيقة',
        subtitle: '60 دقيقة',
        price: 350,
        currency: 'SAR',
        url: '/ahmad_dev?service=srv_1',
      });
    });

    it('processes PRODUCT query and returns product action card', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockUser as any);
      vi.mocked(prisma.digitalProduct.findMany).mockResolvedValueOnce(mockProducts as any);

      const result = await processBioAgentQuery({
        username: 'ahmad_dev',
        message: 'ما هي المنتجات المتاحة للشراء؟',
      });

      expect(result.intent).toBe('PRODUCT');
      expect(result.reply).toContain('دليل النظم الموزعة 2026');
      expect(result.actions).toHaveLength(1);
      expect(result.actions[0]).toEqual({
        type: 'PRODUCT',
        id: 'prd_1',
        title: 'دليل النظم الموزعة 2026',
        subtitle: 'دليل شامل لهندسة النظم الموزعة والخدمات المصغرة',
        price: 120,
        currency: 'SAR',
        url: '/ahmad_dev?product=prd_1',
      });
    });

    it('processes ABOUT query referencing creator bio and name', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockUser as any);
      vi.mocked(prisma.digitalProduct.findMany).mockResolvedValueOnce([]);

      const result = await processBioAgentQuery({
        username: 'ahmad_dev',
        message: 'عرفني عن نفسك',
      });

      expect(result.intent).toBe('ABOUT');
      expect(result.reply).toContain('أحمد المطور');
      expect(result.reply).toContain('خبير تقني واستشاري برمجة سحابية');
    });

    it('processes LINK query and returns external link card', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockUser as any);
      vi.mocked(prisma.digitalProduct.findMany).mockResolvedValueOnce([]);

      const result = await processBioAgentQuery({
        username: 'ahmad_dev',
        message: 'أين رابط قناتك؟',
      });

      expect(result.intent).toBe('LINK');
      expect(result.reply).toContain('قناة اليوتيوب البرمجية');
      expect(result.actions).toHaveLength(1);
      expect(result.actions[0].type).toBe('LINK');
      expect(result.actions[0].url).toBe('https://youtube.com/@ahmad_dev');
    });

    it('returns conversational welcome on GENERAL query', async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockUser as any);
      vi.mocked(prisma.digitalProduct.findMany).mockResolvedValueOnce([]);

      const result = await processBioAgentQuery({
        username: 'ahmad_dev',
        message: 'أهلا وسهلاً',
      });

      expect(result.intent).toBe('GENERAL');
      expect(result.reply).toContain('المساعد الذكي الخاص بـ أحمد المطور');
    });

    describe('Gemini LLM Conversational Mode', () => {
      const origKey = process.env.GEMINI_API_KEY;
      afterEach(() => {
        process.env.GEMINI_API_KEY = origKey;
        vi.restoreAllMocks();
      });

      it('calls gemini-2.5-flash with conversation history and creator context when GEMINI_API_KEY is set', async () => {
        process.env.GEMINI_API_KEY = 'gemini_key_live';
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(mockUser as any);
        vi.mocked(prisma.digitalProduct.findMany).mockResolvedValueOnce(mockProducts as any);

        const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              candidates: [{ content: { parts: [{ text: 'بكل سرور! دليل النظم الموزعة متاح بـ 120 ر.س مع تحميل فوري.' }] } }],
            }),
            { status: 200 }
          )
        );

        const result = await processBioAgentQuery({
          username: 'ahmad_dev',
          message: 'كم سعر الكتاب وهل يناسب المبتدئين؟',
          history: [{ role: 'user', content: 'مرحبا' }],
        });

        expect(fetchSpy).toHaveBeenCalledTimes(1);
        expect(result.intent).toBe('PRODUCT');
        expect(result.reply).toContain('120 ر.س');
        expect(result.actions).toHaveLength(1);
      });
    });
  });
});
