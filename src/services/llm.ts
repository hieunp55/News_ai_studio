import { useStore } from '../store/useStore';

const summaryCache = new Map<string, string>();
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

async function parseErrorResponse(response: Response, fallbackMessage: string): Promise<string> {
  try {
    const data = await response.json();
    if (data && typeof data.error === 'string' && data.error.trim()) {
      return data.error;
    }
  } catch {
    // Ignore JSON parse errors and fall back to status text
  }
  return `${fallbackMessage}: ${response.status} ${response.statusText}`.trim();
}

async function callGeminiGenerate(prompt: string, model?: string, isJson: boolean = false): Promise<string> {
  const response = await fetch('/api/gemini/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      model: model || DEFAULT_GEMINI_MODEL,
      isJson,
    }),
  });

  if (!response.ok) {
    const message = await parseErrorResponse(response, 'Gemini API error');
    throw new Error(message);
  }

  const data = await response.json();
  return typeof data?.text === 'string' ? data.text : '';
}

async function* streamGemini(
  prompt: string,
  model?: string,
  fallbackModel?: string
): AsyncGenerator<string, void, unknown> {
  const response = await fetch('/api/gemini/stream', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prompt,
      model: model || DEFAULT_GEMINI_MODEL,
      fallbackModel,
    }),
  });

  if (!response.ok) {
    const message = await parseErrorResponse(response, 'Gemini streaming error');
    throw new Error(message);
  }

  if (!response.body) {
    throw new Error('Streaming response body is empty.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() || '';

      for (const event of events) {
        const lines = event.split('\n');
        for (const line of lines) {
          if (!line.startsWith('data:')) continue;
          const rawData = line.slice(5).trim();
          if (!rawData) continue;
          if (rawData === '[DONE]') return;

          const payload = JSON.parse(rawData);
          if (payload?.error) {
            throw new Error(payload.error);
          }
          if (typeof payload?.text === 'string' && payload.text) {
            fullText += payload.text;
            yield fullText;
          }
        }
      }
    }

    const remaining = buffer.trim();
    if (remaining.startsWith('data:')) {
      const rawData = remaining.slice(5).trim();
      if (rawData && rawData !== '[DONE]') {
        const payload = JSON.parse(rawData);
        if (payload?.error) {
          throw new Error(payload.error);
        }
        if (typeof payload?.text === 'string' && payload.text) {
          fullText += payload.text;
          yield fullText;
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

async function generateContent(prompt: string, isJson: boolean = false): Promise<string> {
  const { llmProvider, llmConfigs } = useStore.getState();
  const config = llmConfigs[llmProvider];
  const llmApiKey = config.apiKey;
  const llmModel = config.model;
  const llmBaseUrl = config.baseUrl;

  const tryGeminiFallback = async () => {
    console.log('Falling back to default Gemini provider...');
    return callGeminiGenerate(prompt, DEFAULT_GEMINI_MODEL, isJson);
  };

  try {
    if (llmProvider === 'gemini') {
      return await callGeminiGenerate(prompt, llmModel || DEFAULT_GEMINI_MODEL, isJson);
    }

    if (llmProvider !== 'gemini' && llmProvider !== 'anthropic') {
      const baseUrl = llmProvider === 'openai' ? 'https://api.openai.com/v1' : (llmBaseUrl || 'http://localhost:1234/v1');
      const apiKey = llmApiKey || 'not-needed';
      const model = llmModel || (llmProvider === 'openai' ? 'gpt-4o-mini' : 'local-model');

      const response = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: prompt }],
          response_format: isJson ? { type: 'json_object' } : undefined
        })
      });

      if (!response.ok) {
        const err = await response.text();
        throw new Error(`OpenAI API error: ${response.statusText} - ${err}`);
      }
      const data = await response.json();
      return data.choices[0]?.message?.content || '';
    }

    if (llmProvider === 'anthropic') {
      const apiKey = llmApiKey;
      if (!apiKey) throw new Error('Anthropic API key is required');
      const model = llmModel || 'claude-3-haiku-20240307';

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
          model,
          max_tokens: 4096,
          messages: [{ role: 'user', content: prompt }]
        })
      });

      if (!response.ok) {
          const err = await response.text();
          throw new Error(`Anthropic API error: ${err}`);
      }
      const data = await response.json();
      return data.content[0]?.text || '';
    }
  } catch (error) {
    console.error(`LLM Provider (${llmProvider}) error:`, error);
    if (llmProvider !== 'gemini' || (llmModel && llmModel !== DEFAULT_GEMINI_MODEL)) {
      return tryGeminiFallback();
    }
    throw error;
  }

  throw new Error(`Unsupported provider: ${llmProvider}`);
}

export const llmService = {
  async translateText(text: string, targetLanguage: string, context?: string): Promise<string> {
    try {
      const prompt = `Translate the following text into ${targetLanguage}. 
      ${context ? `Context of the article: "${context}"\nEnsure the translation fits this domain and context.` : ''}
      
      Text to translate:
      ${text}`;

      const textResponse = await generateContent(prompt);
      return textResponse || 'Translation failed.';
    } catch (error) {
      console.error('Translation error:', error);
      return 'Error occurred during translation.';
    }
  },

  async translateHtml(html: string, targetLanguage: string): Promise<string> {
    try {
      const prompt = `You are an expert translator and web developer. Translate the text content of the following HTML into ${targetLanguage}. 
      
      CRITICAL INSTRUCTIONS:
      1. You MUST preserve all HTML tags, structure, and attributes (like src, href, class, id, style) exactly as they are.
      2. Do NOT translate code blocks, URLs, or HTML attributes.
      3. Only translate the human-readable text inside the tags.
      4. Return ONLY the translated HTML, without any markdown formatting like \`\`\`html.
      
      HTML to translate:
      ${html}`;

      let result = await generateContent(prompt);
      // Clean up markdown formatting if the model still outputs it
      result = result.replace(/^```html\n?/i, '').replace(/\n?```$/i, '');
      return result;
    } catch (error) {
      console.error('HTML Translation error:', error);
      return '<p>Error occurred during translation.</p>';
    }
  },

  async *streamWordDefinition(word: string, context: string, targetLanguage: string): AsyncGenerator<string, void, unknown> {
    const cacheKey = `word_${targetLanguage}_${word.trim().toLowerCase()}`;
    if (summaryCache.has(cacheKey)) {
      yield summaryCache.get(cacheKey)!;
      return;
    }

    try {
      const prompt = `Translate "${word}" to ${targetLanguage} given context: "${context}". Return ONLY the translation and a very brief meaning. Max 10-15 words total. No formatting.`;
      
      const { llmProvider } = useStore.getState();
      
      if (llmProvider === 'gemini') {
        let fullText = '';
        for await (const text of streamGemini(prompt, 'gemma-2-27b-it', DEFAULT_GEMINI_MODEL)) {
          fullText = text;
          yield text;
        }
        if (fullText.trim()) {
          summaryCache.set(cacheKey, fullText.trim());
        }
      } else {
        // Fallback for non-gemini: just resolve it synchronously
        const textResponse = await generateContent(prompt);
        const result = textResponse?.trim() || 'Definition failed.';
        summaryCache.set(cacheKey, result);
        yield result;
      }
    } catch (error) {
      console.error('Definition stream error:', error);
      yield 'Error occurred during definition lookup.';
    }
  },

  async summarizeArticle(content: string, targetLanguage: string): Promise<string> {
    if (!content) return '';
    const cacheKey = `${targetLanguage}_${content.substring(0, 100)}`;
    if (summaryCache.has(cacheKey)) {
      return summaryCache.get(cacheKey)!;
    }

    try {
      const prompt = `Summarize the following article content in about 100 words. The summary must be clear, well-structured, and written in ${targetLanguage}. It should give the reader a good overview so they can decide whether to read the full article.

Article content:
${content.substring(0, 15000)}`;

      const result = await generateContent(prompt);
      const finalResult = result || 'Summary failed.';
      summaryCache.set(cacheKey, finalResult);
      return finalResult;
    } catch (error) {
      console.error('Summary error:', error);
      return 'Error occurred during summarization.';
    }
  },

  async getRecommendations(readHistoryTitles: string[], availableArticles: {id: string, title: string}[]): Promise<string[]> {
    if (readHistoryTitles.length === 0 || availableArticles.length === 0) return [];
    
    try {
      const prompt = `Based on the user's reading history, recommend 5 articles from the available list.
      
      Reading History:
      ${readHistoryTitles.map(t => `- ${t}`).join('\n')}
      
      Available Articles:
      ${availableArticles.map(a => `ID: ${a.id} | Title: ${a.title}`).join('\n')}
      
      Return ONLY a JSON array of the recommended article IDs. Example: ["id1", "id2"]`;

      const text = await generateContent(prompt, true);
      
      // Clean up markdown if any
      const cleanedText = text.replace(/^```json\n?/i, '').replace(/\n?```$/i, '');
      return JSON.parse(cleanedText);
    } catch (error) {
      console.error('Recommendation error:', error);
      return [];
    }
  },

  async *streamDigest(articles: {id: string, title: string, sourceName: string, contentSnippet: string, pubDate: string, sourceUrl: string}[], targetLanguage: string, format: string): AsyncGenerator<string, void, unknown> {
    try {
      const articlesData = articles.map((a, index) => `Article Reference: ${index}\nTitle: ${a.title}\nSource: ${a.sourceName}\nDate: ${a.pubDate}\nLink: /article/ref_${index}\nContent Snippet: ${a.contentSnippet}`).join('\n\n---\n\n');
      
      const prompt = `You are an expert news editor. Create a professional, engaging digest report of these news articles.
Write the report entirely in ${targetLanguage}.
Group the articles logically or tell a cohesive story. Highlight the most important facts.
Format your response using Markdown (headers, bullet points, bold text).
Whenever you mention an article, you MUST include a clickable markdown link to it using the exact 'Link' provided in the Articles Data. 
Example of how to link: [Read more about this](/article/ref_2)
Do NOT output raw paths, always wrap them in Markdown link syntax.
Ensure the layout is highly readable, structured, and visually appealing.
Provide to the point commentary to connect the ideas.
Do NOT use full article contents, only base it on the provided summaries/snippets.
Data constraint: Limit to a 3-5 paragraph equivalent overview to remain concise.

Articles Data:
${articlesData}`;

      const { llmProvider, llmConfigs } = useStore.getState();
      const config = llmConfigs[llmProvider];
      
      if (llmProvider === 'gemini') {
        const model = config.model || DEFAULT_GEMINI_MODEL;
        for await (const text of streamGemini(prompt, model)) {
          yield text;
        }
      } else {
        const response = await generateContent(prompt);
        yield response || '';
      }
    } catch (error) {
      console.error('Digest stream error:', error);
      yield 'Error occurred during digest generation.';
    }
  }
};
