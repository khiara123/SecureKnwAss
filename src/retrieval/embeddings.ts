import { pipeline } from "@xenova/transformers";

type FeaturePipeline = Awaited<
  ReturnType<typeof pipeline<"feature-extraction">>
>;

let extractor: FeaturePipeline | null = null;

async function getExtractor(): Promise<FeaturePipeline> {
  if (!extractor) {
    extractor = await pipeline("feature-extraction", "Xenova/all-MiniLM-L6-v2");
  }
  return extractor;
}

function tensorToVector(output: {
  data: Float32Array | number[];
  dims: number[];
}): number[] {
  const data = output.data;
  if (output.dims.length === 2) {
    const dim = output.dims[1]!;
    const out = new Array<number>(dim);
    for (let i = 0; i < dim; i++) {
      out[i] = data[i] as number;
    }
    return out;
  }
  return Array.from(data as Float32Array);
}

export async function embedTexts(texts: string[]): Promise<number[][]> {
  const ext = await getExtractor();
  const results: number[][] = [];
  for (const text of texts) {
    const out = await ext(text, { pooling: "mean", normalize: true });
    results.push(tensorToVector(out as never));
  }
  return results;
}

export async function embedQuery(text: string): Promise<number[]> {
  const [vec] = await embedTexts([text]);
  return vec!;
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
  }
  return dot;
}