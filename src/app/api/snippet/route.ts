import { NextResponse } from 'next/server';
import { analyzeSnippet } from '@/lib/analyzer';
import { z } from 'zod';

const snippetSchema = z.object({
  code: z.string().min(1, '코드를 입력해주세요'),
  name: z.string().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = snippetSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { code, name } = parsed.data;

    if (code.length > 100000) {
      return NextResponse.json({ error: '코드가 너무 깁니다 (최대 100,000자)' }, { status: 400 });
    }

    const result = await analyzeSnippet(code, name || 'code-snippet');

    return NextResponse.json(result);
  } catch (error) {
    console.error('Snippet analysis error:', error);
    return NextResponse.json({ error: '분석 중 오류가 발생했습니다' }, { status: 500 });
  }
}
