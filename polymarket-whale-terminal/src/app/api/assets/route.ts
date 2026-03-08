// src/app/api/assets/route.ts
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q');

  // Use absolute URLs for the Polymarket Gamma API
  const targetUrl = query 
    ? `https://gamma-api.polymarket.com/public-search?q=${encodeURIComponent(query)}&active=true`
    : 'https://gamma-api.polymarket.com/markets?active=true&closed=false&tag_id=1&limit=20';

  console.log(`📡 Proxying request to: ${targetUrl}`);

  try {
    const res = await fetch(targetUrl, {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
      cache: 'no-store' // Avoid stale data while debugging
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error(`❌ Polymarket API Error: ${res.status} - ${errorText}`);
      return NextResponse.json({ error: `Upstream error: ${res.status}` }, { status: res.status });
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (error: any) {
    console.error("🔥 Proxy Server Crash:", error.message);
    return NextResponse.json({ error: 'Internal Server Error', details: error.message }, { status: 500 });
  }
}