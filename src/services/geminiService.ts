import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export interface WorkflowNode {
  id: string;
  label: string;
  type: "start" | "step" | "decision" | "end";
  description: string;
}

export interface WorkflowEdge {
  from: string;
  to: string;
  condition?: string;
}

export interface PolicyRule {
  id: string;
  rule: string;
  condition: string;
  consequence: string;
}

export interface ExtractedWorkflow {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  rules: PolicyRule[];
  entities: string[];
}

const MODEL_NAME = "gemini-3-flash-preview";

export async function extractWorkflowFromPolicy(text: string): Promise<ExtractedWorkflow> {
  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Extract a structured workflow from the following government policy document. 
    Identify the steps, decision points (if/then), rules, and entities involved.
    
    POLICY DOCUMENT:
    ${text}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          nodes: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                label: { type: Type.STRING },
                type: { type: Type.STRING, enum: ["start", "step", "decision", "end"] },
                description: { type: Type.STRING }
              },
              required: ["id", "label", "type", "description"]
            }
          },
          edges: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                from: { type: Type.STRING },
                to: { type: Type.STRING },
                condition: { type: Type.STRING }
              },
              required: ["from", "to"]
            }
          },
          rules: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                rule: { type: Type.STRING },
                condition: { type: Type.STRING },
                consequence: { type: Type.STRING }
              },
              required: ["id", "rule", "condition", "consequence"]
            }
          },
          entities: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        },
        required: ["nodes", "edges", "rules", "entities"]
      }
    }
  });

  try {
    return JSON.parse(response.text || "{}") as ExtractedWorkflow;
  } catch (e) {
    console.error("Failed to parse Gemini response", e);
    throw new Error("Failed to extract workflow structure.");
  }
}

export async function validateCaseAgainstRules(workflow: ExtractedWorkflow, caseDetails: string): Promise<{
  isValid: boolean;
  violations: string[];
  explanation: string;
}> {
  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Given the following policy rules and a specific case description, determine if the case follows the policy.
    
    RULES:
    ${JSON.stringify(workflow.rules, null, 2)}
    
    CASE DETAILS:
    ${caseDetails}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isValid: { type: Type.BOOLEAN },
          violations: { type: Type.ARRAY, items: { type: Type.STRING } },
          explanation: { type: Type.STRING }
        },
        required: ["isValid", "violations", "explanation"]
      }
    }
  });

  try {
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Failed to parse validation response", e);
    throw new Error("Failed to validate case.");
  }
}
