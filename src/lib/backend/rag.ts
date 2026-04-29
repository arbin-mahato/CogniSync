import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage, SystemMessage } from "@langchain/core/messages";
import { searchSimilarDocuments } from "./vectorStore";
import config from "./config";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface StructuredOutput {
  answer: string;
  doc_id: string | null;
}

const AnsweredQuestionSchema = {
  type: "object" as const,
  properties: {
    answer: { type: "string" as const },
    doc_id: {
      oneOf: [{ type: "string" as const }, { type: "null" as const }],
    },
  },
  required: ["answer", "doc_id"],
  additionalProperties: false,
};

async function generateStructuredWithMessages(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  messages: any[],
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  jsonSchema: any,
  modelName = config.llm.modelName,
  options: { maxOutputTokens?: number; temperature?: number } = {}
) {
  const { maxOutputTokens = 1024, temperature = 0.2 } = options;
  const base = new ChatGoogleGenerativeAI({
    model: modelName,
    maxOutputTokens,
    temperature,
    apiKey: config.google.apiKey,
  });
  const structured = base.withStructuredOutput(jsonSchema);
  return await structured.invoke(messages);
}

export async function answerWithDocStructured(
  query: string,
  history: Message[] = [],
  modelName = config.llm.modelName
): Promise<{
  answer: string;
  doc: { id: string | null; name: string | null };
}> {
  // Retrieve top-10 candidates from vector store
  const candidates = await searchSimilarDocuments(query, 7);
  console.log(
    `\n📚 Found ${candidates.length} candidate documents from vector store:`
  );
  candidates.forEach((doc, index) => {
    console.log(`\n--- Document ${index + 1} ---`);
    console.log(`ID: ${doc.outlineDocId}`);
    console.log(`Name: ${doc.docName}`);
    console.log(`Similarity: ${doc.similarity?.toFixed(4) || "N/A"}`);
    console.log(`Content Preview (first 1000 chars):`);
    console.log(doc.content?.substring(0, 1000) || "No content");
    console.log(`Content Length: ${doc.content?.length || 0} characters`);
  });
  console.log("\n");

  // Build compact candidates block
  const candidatesBlock = candidates
    .map((d, i) => {
      const name = d.docName || "Untitled";
      const snippet = (d.content || "").slice(0, 1000);
      return `Doc ${i + 1}: id=${
        d.outlineDocId
      } | name=${name}\nSnippet:\n${snippet}`;
    })
    .join("\n\n---\n\n");

  // Build conversation history
  const conversationHistory = history
    .slice(-4)
    .map(
      (msg) => `${msg.role === "user" ? "User" : "Assistant"}: ${msg.content}`
    )
    .join("\n");

  // Create system and user messages
  const systemPrompt = `You are a helpful AI assistant that answers questions based only on the provided documentation.

INSTRUCTIONS:
1. Carefully read the provided documents (each has a doc_id).
2. Understand the user's intent even if the question has grammatical mistakes or unclear wording.
3. Use the information from the documents to answer the question as accurately and clearly as possible.
4. Always include the doc_id of the most relevant document you used in your response.
  - If no document helps, set doc_id: null.
5. If a document covers many topics related to the question, list those topics and ask the user to specify which one they want to know more about.
6. Do NOT use external knowledge or make assumptions beyond the provided documentation.

If you are not having the data needed to answer, say "I couldn't find any relevant information in the knowledge base to answer your question." and set doc_id to null.
Available documents:
${candidatesBlock}

${conversationHistory ? `Recent conversation:\n${conversationHistory}\n` : ""}`;

  const messages = [new SystemMessage(systemPrompt), new HumanMessage(query)];

  try {
    const structured = (await generateStructuredWithMessages(
      messages,
      AnsweredQuestionSchema,
      modelName,
      { temperature: 0.2, maxOutputTokens: 1024 }
    )) as StructuredOutput;

    let docName: string | null = null;
    if (structured.doc_id) {
      const selectedDoc = candidates.find(
        (d) => d.outlineDocId === structured.doc_id
      );
      docName = selectedDoc?.docName || null;
    }

    return {
      answer: structured.answer,
      doc: {
        id: structured.doc_id,
        name: docName,
      },
    };
  } catch (error) {
    console.error("Error in structured generation:", error);
    return {
      answer:
        "I apologize, but I encountered an error while processing your question. Please try again.",
      doc: { id: null, name: null },
    };
  }
}

export { answerWithDocStructured as answerQuery };
