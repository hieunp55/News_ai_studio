import { GoogleGenAI } from '@google/genai';
import * as dotenv from 'dotenv';
dotenv.config();

async function testModel() {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const models = ['gemma-2-27b-it', 'models/gemma-2-27b-it', 'gemma-2-9b-it', 'models/gemma-2-9b-it'];
  for (const m of models) {
      try {
        const response = await ai.models.generateContent({
          model: m,
          contents: 'hello',
        });
        console.log('SUCCESS:', m);
        break; // If successful, stop testing
      } catch (err: any) {
        console.log('FAIL:', m, err.message);
      }
  }
}
testModel();
