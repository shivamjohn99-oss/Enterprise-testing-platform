export interface KnowledgeEntry {
  id: string;
  module: string | null;
  category: string;
  title: string;
  content: string;
  sourceFile: string;
  sourceType: "snapshot" | "markdown" | "discovered";
  ingestedAt: string;
}

export type NewKnowledgeEntry = Omit<KnowledgeEntry, "id" | "ingestedAt">;
