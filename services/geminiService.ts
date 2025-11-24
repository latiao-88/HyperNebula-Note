import { GoogleGenAI, Type } from "@google/genai";
import { AIAnalysisResult } from "../types";

// Initialize Gemini Client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeFileContent = async (fileName: string, content: string): Promise<AIAnalysisResult> => {
  if (!process.env.API_KEY) {
    return {
        summary: "API Key missing. Cannot analyze.",
        tags: [],
        suggestedConnections: []
    };
  }

  // Truncate huge files to avoid token limits
  const truncatedContent = content.slice(0, 15000);

  const prompt = `
    Analyze the following file content from a file named "${fileName}".
    1. Provide a concise summary (max 3 sentences).
    2. Extract up to 5 relevant tags/keywords.
    3. Suggest 3 conceptual topics this file might relate to in a knowledge graph.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { text: prompt },
        { text: `FILE CONTENT:\n${truncatedContent}` }
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            tags: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING } 
            },
            suggestedConnections: { 
                type: Type.ARRAY, 
                items: { type: Type.STRING } 
            }
          }
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) throw new Error("No response from AI");

    return JSON.parse(jsonText) as AIAnalysisResult;

  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return {
      summary: "Failed to analyze content.",
      tags: ["Error"],
      suggestedConnections: []
    };
  }
};