import OpenAI from 'openai';
import JSZip from 'jszip';

function getOpenAIClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OPENAI_API_KEY 환경변수가 설정되지 않았습니다');
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
}

const SUPPORTED_EXTENSIONS = ['.js', '.jsx', '.ts', '.tsx', '.json', '.md'];
const MAX_FILES = 100;
const SENSITIVE_PATTERNS = ['.env', 'credentials', 'secret', 'password', 'apikey', 'api_key'];

interface FileEntry {
  path: string;
  content: string;
  lines: number;
}

interface AnalysisContext {
  projectName: string;
  files: FileEntry[];
  totalLines: number;
  structure: string;
}

function isSensitiveFile(path: string): boolean {
  const lowerPath = path.toLowerCase();
  return SENSITIVE_PATTERNS.some((p) => lowerPath.includes(p));
}

function isSupportedFile(path: string): boolean {
  return SUPPORTED_EXTENSIONS.some((ext) => path.endsWith(ext));
}

export async function extractZip(buffer: ArrayBuffer): Promise<AnalysisContext> {
  const zip = await JSZip.loadAsync(buffer);
  const files: FileEntry[] = [];
  let totalLines = 0;
  const structure: string[] = [];

  const filePromises: Promise<void>[] = [];

  zip.forEach((relativePath, zipEntry) => {
    if (zipEntry.dir) {
      structure.push(`${relativePath}/`);
      return;
    }

    if (isSensitiveFile(relativePath)) return;
    if (!isSupportedFile(relativePath)) return;

    filePromises.push(
      zipEntry.async('string').then((content) => {
        const lines = content.split('\n').length;
        files.push({ path: relativePath, content, lines });
        totalLines += lines;
        structure.push(relativePath);
      })
    );
  });

  await Promise.all(filePromises);

  const rootFolders = new Set<string>();
  structure.forEach((p) => {
    const parts = p.split('/');
    if (parts.length > 1) rootFolders.add(parts[0]);
  });

  const projectName = rootFolders.size === 1 ? Array.from(rootFolders)[0] : 'project';

  return {
    projectName,
    files: files.slice(0, MAX_FILES),
    totalLines,
    structure: structure.slice(0, 200).join('\n'),
  };
}

function buildCodeContext(files: FileEntry[]): string {
  const sortedFiles = files.sort((a, b) => {
    const priority = (path: string) => {
      if (path.includes('package.json')) return 0;
      if (path.includes('README')) return 1;
      if (path.includes('index')) return 2;
      if (path.includes('app') || path.includes('main')) return 3;
      return 10;
    };
    return priority(a.path) - priority(b.path);
  });

  let context = '';
  let currentLength = 0;
  const maxLength = 50000;

  for (const file of sortedFiles) {
    const fileBlock = `\n--- ${file.path} ---\n${file.content}\n`;
    if (currentLength + fileBlock.length > maxLength) break;
    context += fileBlock;
    currentLength += fileBlock.length;
  }

  return context;
}

interface CodeBlock {
  file: string;
  lines: string;
  code: string;
  explanation: string;
}

interface AnalysisResult {
  summary: string;
  product_description: string;
  features: {
    name: string;
    user_action: string;
    code_blocks: CodeBlock[];
  }[];
  data_flow: {
    step: string;
    code_block: CodeBlock;
  }[];
  files: {
    path: string;
    role: string;
    code_blocks: CodeBlock[];
  }[];
  terms: {
    term: string;
    location: string;
    meaning: string;
  }[];
}

export interface AnalysisOutput {
  projectName: string;
  fileCount: number;
  lineCount: number;
  document: string;
  createdAt: string;
}

export async function analyzeCode(context: AnalysisContext): Promise<AnalysisOutput> {
  const codeContext = buildCodeContext(context.files);

  const systemPrompt = `개발자와 비개발자가 같은 문서를 보면서 소통할 수 있게 도와주세요.

**형식**:
- 코드 블록을 보여주고, 바로 아래에 **상세한** 설명
- 개발자는 코드를 읽고, 비개발자는 설명을 읽음

**JSON 출력**:
{
  "summary": "이 프로젝트가 무엇인지 3-4문장으로 상세히",
  "product_description": "이 제품이 하는 일을 5-10문장으로 구체적으로. 어떤 문제를 해결하는지, 누가 사용하는지, 어떤 가치를 주는지 포함",
  "features": [
    {
      "name": "기능 이름",
      "user_action": "사용자가 이 기능으로 하는 일을 2-3문장으로",
      "code_blocks": [
        {
          "file": "파일 경로",
          "lines": "라인 범위",
          "code": "핵심 코드 (10-20줄)",
          "explanation": "이 코드가 하는 일을 3-5문장으로 상세히 설명. 각 줄이 무슨 역할을 하는지, 왜 이렇게 작성됐는지, 일상생활에 비유하면 어떤 것과 같은지 포함."
        }
      ]
    }
  ],
  "data_flow": [
    {
      "step": "1. 사용자가 ~하면",
      "code_block": {
        "file": "파일",
        "lines": "라인",
        "code": "코드",
        "explanation": "3-5문장 상세 설명"
      }
    }
  ],
  "files": [
    {
      "path": "파일 경로",
      "role": "이 파일의 역할을 2-3문장으로",
      "code_blocks": [...]
    }
  ],
  "terms": [
    {
      "term": "기술 용어",
      "location": "발견된 위치",
      "meaning": "2-3문장으로 쉽게 설명. 일상생활 비유 포함"
    }
  ]
}

**중요**:
- 모든 explanation은 **최소 3문장 이상** 작성
- 일상생활 비유를 적극 활용
- 코드의 각 부분이 무슨 역할인지 구체적으로
- 평가/판단 없이 있는 그대로 설명`;

  const userPrompt = `프로젝트: ${context.projectName}
파일 수: ${context.files.length}개
라인 수: ${context.totalLines}줄

구조:
${context.structure}

코드:
${codeContext}`;

  const response = await getOpenAIClient().chat.completions.create({
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.3,
    max_tokens: 8000,
  });

  const content = response.choices[0].message.content;
  if (!content) throw new Error('LLM 응답 없음');

  const result: AnalysisResult = JSON.parse(content);

  const formatCodeBlock = (cb: CodeBlock) => `
\`\`\`typescript
// ${cb.file} (${cb.lines})
${cb.code}
\`\`\`
> ${cb.explanation}
`;

  const featuresMd = result.features
    .map(
      (f) => `## ${f.name}

${f.user_action}

${f.code_blocks.map(formatCodeBlock).join('\n')}`
    )
    .join('\n---\n\n');

  const dataFlowMd = result.data_flow
    .map((d) => `### ${d.step}\n${formatCodeBlock(d.code_block)}`)
    .join('\n');

  const filesMd = result.files
    .map(
      (f) => `### ${f.path}

${f.role}

${f.code_blocks.map(formatCodeBlock).join('\n')}`
    )
    .join('\n---\n\n');

  const termsMd = result.terms.map((t) => `- **${t.term}** (${t.location}): ${t.meaning}`).join('\n');

  const document = `# ${context.projectName}

${result.summary}

---

## 이 제품이 하는 일

${result.product_description}

---

# 주요 기능

${featuresMd}

---

# 데이터 흐름

${dataFlowMd}

---

# 파일 구조

${filesMd}

---

# 용어 설명

${termsMd}

---

| 항목 | 값 |
|------|-----|
| 파일 수 | ${context.files.length}개 |
| 코드 라인 | ${context.totalLines.toLocaleString()}줄 |
| 생성 시간 | ${new Date().toLocaleString('ko-KR')} |
`;

  return {
    projectName: context.projectName,
    fileCount: context.files.length,
    lineCount: context.totalLines,
    document,
    createdAt: new Date().toISOString(),
  };
}

export async function analyzeSnippet(code: string, projectName: string): Promise<AnalysisOutput> {
  const lines = code.split('\n').length;
  const context: AnalysisContext = {
    projectName,
    files: [{ path: 'snippet.ts', content: code, lines }],
    totalLines: lines,
    structure: 'snippet.ts',
  };
  return analyzeCode(context);
}
