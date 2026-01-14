'use client';

import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { FileUpload } from '@/components/file-upload';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
  FileCode2,
  FileText,
  Loader2,
  Upload,
  Code,
  ArrowLeft,
  Download,
  Share2,
} from 'lucide-react';

interface AnalysisResult {
  projectName: string;
  fileCount: number;
  lineCount: number;
  document: string;
  createdAt: string;
}

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<'zip' | 'snippet'>('zip');
  const [snippetCode, setSnippetCode] = useState('');
  const [snippetName, setSnippetName] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleZipUpload = async (file: File) => {
    setAnalyzing(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        setResult(data);
      } else {
        setError(data.error || '분석 중 오류가 발생했습니다');
      }
    } catch {
      setError('서버 연결에 실패했습니다');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSnippetSubmit = async () => {
    if (!snippetCode.trim()) {
      setError('코드를 입력해주세요');
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const res = await fetch('/api/snippet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: snippetCode,
          name: snippetName || 'code-snippet',
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setResult(data);
        setSnippetCode('');
        setSnippetName('');
      } else {
        setError(data.error || '분석 중 오류가 발생했습니다');
      }
    } catch {
      setError('서버 연결에 실패했습니다');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleBack = () => {
    setResult(null);
    setError(null);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    alert('링크가 복사되었습니다!');
  };

  if (result) {
    return (
      <div className="min-h-screen bg-muted/40">
        <header className="border-b bg-background sticky top-0 z-10">
          <div className="container mx-auto px-4 py-4 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Button variant="ghost" size="sm" onClick={handleBack}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                새 분석
              </Button>
              <div className="flex items-center gap-2">
                <Code className="h-5 w-5 text-primary" />
                <h1 className="text-lg font-semibold">{result.projectName}</h1>
                <span className="text-sm text-muted-foreground">코드 설명서</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleCopyLink}>
                <Share2 className="h-4 w-4 mr-2" />
                링크 복사
              </Button>
            </div>
          </div>
        </header>

        <main className="container mx-auto px-4 py-8">
          <div className="max-w-5xl mx-auto">
            <Card>
              <CardContent className="p-8">
                <div className="prose prose-sm max-w-none dark:prose-invert">
                  <ReactMarkdown
                    components={{
                      h1: ({ children }) => (
                        <h1 className="text-3xl font-bold mt-8 mb-6 pb-3 border-b border-border">
                          {children}
                        </h1>
                      ),
                      h2: ({ children }) => (
                        <h2 className="text-xl font-semibold mt-8 mb-4 text-primary flex items-center gap-2">
                          {children}
                        </h2>
                      ),
                      h3: ({ children }) => (
                        <h3 className="text-lg font-medium mt-6 mb-3">{children}</h3>
                      ),
                      hr: () => <hr className="my-8 border-border" />,
                      blockquote: ({ children }) => (
                        <blockquote className="border-l-4 border-primary/50 pl-4 my-4 italic text-muted-foreground bg-muted/30 py-2 rounded-r">
                          {children}
                        </blockquote>
                      ),
                      code: ({ className, children }) => {
                        const isCodeBlock = className?.includes('language-');
                        if (isCodeBlock) {
                          return (
                            <code className="block bg-slate-900 text-slate-50 p-4 rounded-lg text-xs font-mono overflow-x-auto whitespace-pre">
                              {children}
                            </code>
                          );
                        }
                        return (
                          <code className="bg-muted px-1.5 py-0.5 rounded text-xs font-mono text-primary">
                            {children}
                          </code>
                        );
                      },
                      pre: ({ children }) => (
                        <pre className="bg-slate-900 rounded-lg overflow-hidden my-4 not-prose">
                          {children}
                        </pre>
                      ),
                      p: ({ children }) => (
                        <p className="my-3 text-sm leading-relaxed text-foreground">{children}</p>
                      ),
                      strong: ({ children }) => (
                        <strong className="font-semibold text-foreground">{children}</strong>
                      ),
                      ul: ({ children }) => (
                        <ul className="list-disc list-outside ml-5 space-y-2 my-4">{children}</ul>
                      ),
                      ol: ({ children }) => (
                        <ol className="list-decimal list-outside ml-5 space-y-2 my-4">{children}</ol>
                      ),
                      li: ({ children }) => <li className="text-sm text-foreground">{children}</li>,
                      table: ({ children }) => (
                        <div className="overflow-x-auto my-6">
                          <table className="min-w-full border-collapse text-sm">{children}</table>
                        </div>
                      ),
                      th: ({ children }) => (
                        <th className="border border-border bg-muted px-4 py-2 text-left font-medium">
                          {children}
                        </th>
                      ),
                      td: ({ children }) => (
                        <td className="border border-border px-4 py-2">{children}</td>
                      ),
                    }}
                  >
                    {result.document}
                  </ReactMarkdown>
                </div>
              </CardContent>
            </Card>

            <div className="text-center text-sm text-muted-foreground mt-8 p-4 bg-muted/50 rounded-lg">
              <p>개발자와 비개발자의 소통을 위해 자동 생성된 문서입니다.</p>
              <p className="mt-2">
                파일 수: {result.fileCount}개 | 코드 라인: {result.lineCount.toLocaleString()}줄
              </p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-muted/40">
      <header className="border-b bg-background">
        <div className="container mx-auto px-4 py-4 flex items-center gap-2">
          <FileCode2 className="h-6 w-6 text-primary" />
          <h1 className="text-xl font-bold">코드-비즈 커뮤니케이터</h1>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto space-y-8">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold mb-2">코드를 제품 설명서로 변환</h2>
            <p className="text-muted-foreground">
              ZIP 파일을 업로드하거나 코드를 직접 붙여넣으세요
            </p>
          </div>

          {analyzing && (
            <Card className="border-primary">
              <CardContent className="p-8">
                <div className="flex flex-col items-center justify-center gap-4">
                  <Loader2 className="h-12 w-12 animate-spin text-primary" />
                  <div className="text-center">
                    <p className="font-medium">코드 분석 중...</p>
                    <p className="text-sm text-muted-foreground mt-1">
                      GPT-4o가 코드를 분석하고 있습니다. 잠시만 기다려주세요.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {error && (
            <Card className="border-destructive">
              <CardContent className="p-4">
                <p className="text-destructive text-center">{error}</p>
              </CardContent>
            </Card>
          )}

          {!analyzing && (
            <Card>
              <CardHeader>
                <div className="flex gap-2">
                  <Button
                    variant={activeTab === 'zip' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setActiveTab('zip')}
                  >
                    <Upload className="h-4 w-4 mr-2" />
                    ZIP 업로드
                  </Button>
                  <Button
                    variant={activeTab === 'snippet' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setActiveTab('snippet')}
                  >
                    <Code className="h-4 w-4 mr-2" />
                    코드 붙여넣기
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {activeTab === 'zip' ? (
                  <FileUpload onUpload={handleZipUpload} />
                ) : (
                  <div className="space-y-4">
                    <div>
                      <input
                        type="text"
                        placeholder="프로젝트 이름 (선택)"
                        value={snippetName}
                        onChange={(e) => setSnippetName(e.target.value)}
                        className="w-full px-3 py-2 border rounded-md bg-background text-sm mb-3"
                      />
                      <textarea
                        placeholder="코드를 붙여넣으세요... (JavaScript, TypeScript, JSON 등)"
                        value={snippetCode}
                        onChange={(e) => setSnippetCode(e.target.value)}
                        className="w-full h-64 px-3 py-2 border rounded-md bg-background font-mono text-sm resize-none"
                      />
                    </div>
                    <div className="flex justify-between items-center">
                      <p className="text-sm text-muted-foreground">
                        {snippetCode.length.toLocaleString()}자 / {snippetCode.split('\n').length}줄
                      </p>
                      <Button onClick={handleSnippetSubmit} disabled={!snippetCode.trim()}>
                        <FileText className="h-4 w-4 mr-2" />
                        분석 시작
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      <footer className="border-t py-6 mt-8">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          복잡한 코드를 비개발자가 이해할 수 있는 한글 제품 설명서로
        </div>
      </footer>
    </div>
  );
}
