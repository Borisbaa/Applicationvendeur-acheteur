/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from "@google/genai";
import { Product } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function getProductRecommendations(userInterests: string, availableProducts: Product[]): Promise<string[]> {
  if (!process.env.GEMINI_API_KEY) return [];

  const productList = availableProducts.map(p => `${p.name} (${p.category}): ${p.description}`).join('\n');
  
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Basé sur les intérêts de l'utilisateur: "${userInterests}", identifie les 3 produits les plus pertinents parmi cette liste:\n${productList}\nRetourne uniquement les noms des produits recommandés sous forme de liste JSON.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { type: Type.STRING }
      }
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    return [];
  }
}

export async function analyzeProductImage(base64Image: string): Promise<{ category: string; description: string }> {
  if (!process.env.GEMINI_API_KEY) return { category: 'Inconnu', description: '' };

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        { inlineData: { mimeType: "image/jpeg", data: base64Image } },
        { text: "Identifie ce produit. Donne une catégorie (Alimentation, Beauté, Maison, Autre) et une courte description." }
      ]
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          description: { type: Type.STRING }
        },
        required: ["category", "description"]
      }
    }
  });

  try {
    return JSON.parse(response.text || '{"category": "Autre", "description": ""}');
  } catch (e) {
    return { category: 'Autre', description: '' };
  }
}
