const config = {
  google: {
    apiKey: process.env.GOOGLE_API_KEY || '',
  },
  llm: {
    modelName: process.env.LLM_MODEL_NAME || 'gpt-4o-mini',
    provider: process.env.LLM_PROVIDER || 'openai',
    endpoint: process.env.LLM_ENDPOINT || 'https://api.openai.com/v1/chat/completions',
    apiKey: process.env.LLM_API_KEY || '',
  },
  app: {
    activeMinChars: Number(process.env.ACTIVE_MIN_CHARS) || 100,
  },
  outline: {
    baseUrl: process.env.OUTLINE_BASE_URL || '',
    token: process.env.OUTLINE_API_KEY || '',
    collectionId: process.env.OUTLINE_COLLECTION_ID || '',
  },
  embeddings: {
    model: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
    dimensions: Number(process.env.EMBEDDING_DIMENSIONS) || 768,
  },
  company: {
    name: process.env.COMPANY_NAME || 'Company',
  },
  response: {
    language: process.env.RESPONSE_LANGUAGE || 'English',
    maxWords: Number(process.env.MAX_RESPONSE_WORDS) || 500,
  },
  rag: {
    historyMessages: Number(process.env.RAG_HISTORY_MESSAGES) || 20,
    count: Number(process.env.RAG_COUNT) || 10,
    contentSize: Number(process.env.RAG_CONTENT_SIZE) || 5000,
  },
  chunking: {
    asisChunkSize: Number(process.env.CHUNKING_SIZE) || 8000,
    asisOverlapSize: Number(process.env.CHUNKING_OVERLAP) || 100,
    llmMinChunkSize: Number(process.env.CHUNKING_LLM_MIN) || 1000,
    llmMaxChunkSize: Number(process.env.CHUNKING_LLM_MAX) || 8000,
  },
};

export default config;