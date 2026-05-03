import { NextRequest, NextResponse } from 'next/server';
import { ENGINE_API_URL } from '@/lib/constants';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Translate frontend params → what the C++ server expects
    const payload = {
      symbol:    body.symbol,
      side:      body.side === 'buy' ? 0 : 1,
      type:      body.type === 'market' ? 1 : 0,
      price:     body.price ?? 0,
      quantity:  body.quantity,
    };

    const upstream = await fetch(`${ENGINE_API_URL}/orders`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });

    const text = await upstream.text();

    if (!upstream.ok) {
      return NextResponse.json(
        { error: text },
        { status: upstream.status },
      );
    }

    return NextResponse.json({ ok: true, response: text });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Proxy error';
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
