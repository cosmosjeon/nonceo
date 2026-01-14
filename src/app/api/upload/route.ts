import { NextResponse } from 'next/server';
import { extractZip, analyzeCode } from '@/lib/analyzer';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: '파일을 선택해주세요' }, { status: 400 });
    }

    if (!file.name.endsWith('.zip')) {
      return NextResponse.json({ error: 'ZIP 파일만 업로드 가능합니다' }, { status: 400 });
    }

    const maxSize = 50 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json({ error: '파일 크기는 50MB 이하여야 합니다' }, { status: 400 });
    }

    const buffer = await file.arrayBuffer();
    const context = await extractZip(buffer);
    const result = await analyzeCode(context);

    return NextResponse.json(result);
  } catch (error) {
    console.error('Upload error:', error);
    return NextResponse.json({ error: '분석 중 오류가 발생했습니다' }, { status: 500 });
  }
}
