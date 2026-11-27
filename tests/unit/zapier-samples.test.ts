import { describe, it, expect } from 'vitest';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/webhooks/zapier/sample/route';
import { ZAPIER_WEBHOOK_SAMPLES } from '@/features/integrations/constants/zapier-samples';

describe('Zapier & Make Webhook Samples API', () => {
  it('defines valid samples for all 4 core business event types', () => {
    const expectedEvents = [
      'order.completed',
      'booking.confirmed',
      'subscriber.created',
      'payout.transferred',
    ];

    expect(Object.keys(ZAPIER_WEBHOOK_SAMPLES)).toEqual(
      expect.arrayContaining(expectedEvents)
    );

    // Verify order.completed structure
    const orderSample = ZAPIER_WEBHOOK_SAMPLES['order.completed'];
    expect(orderSample.event).toBe('order.completed');
    expect(orderSample.currency).toBe('SAR');
    expect(orderSample.amount).toBeGreaterThan(0);
    expect(orderSample.hasOrderBump).toBe(true);

    // Verify booking.confirmed structure
    const bookingSample = ZAPIER_WEBHOOK_SAMPLES['booking.confirmed'];
    expect(bookingSample.event).toBe('booking.confirmed');
    expect(bookingSample.meetingType).toBe('ONLINE');
    expect(bookingSample.meetingUrl).toContain('https://');

    // Verify subscriber.created structure
    const subscriberSample = ZAPIER_WEBHOOK_SAMPLES['subscriber.created'];
    expect(subscriberSample.event).toBe('subscriber.created');
    expect(subscriberSample.email).toBeDefined();

    // Verify payout.transferred structure
    const payoutSample = ZAPIER_WEBHOOK_SAMPLES['payout.transferred'];
    expect(payoutSample.event).toBe('payout.transferred');
    expect(payoutSample.payoutRail).toBe('SARIE_INSTANT');
    expect(payoutSample.sarieAckCode).toBeDefined();
  });

  it('GET returns all samples when no specific event param is passed', async () => {
    const req = new NextRequest('http://localhost:3000/api/webhooks/zapier/sample');
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.version).toBe('2026.1');
    expect(json.availableEvents).toHaveLength(4);
    expect(json.samples).toBeDefined();
  });

  it('GET returns single event sample when event query param is provided', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/webhooks/zapier/sample?event=booking.confirmed'
    );
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.event).toBe('booking.confirmed');
    expect(json.sample.bookingId).toBeDefined();
  });

  it('GET returns 404 when requested event is not supported', async () => {
    const req = new NextRequest(
      'http://localhost:3000/api/webhooks/zapier/sample?event=unknown.event'
    );
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(404);
    expect(json.success).toBe(false);
    expect(json.error).toContain('الحدث المطلوب غير مدعوم');
    expect(json.availableEvents).toHaveLength(4);
  });
});
