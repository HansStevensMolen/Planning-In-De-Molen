import "./src/utils/fixDirname";
import express, { Request, Response } from "express";
import path from "path";
import dotenv from "dotenv";
import { execSync } from "child_process";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import { HANDBOOK_FULL_TEXT, localFallbackHandbookSearch } from "./src/data/handbookContent";

dotenv.config();

const PORT = 3000;

let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: "10mb" }));
  app.use(express.urlencoded({ extended: true, limit: "10mb" }));
  app.use(express.static(path.join(process.cwd(), "public")));

  // API Health Check
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      hasGeminiApiKey: Boolean(process.env.GEMINI_API_KEY),
      timestamp: Date.now()
    });
  });

  // Calendar .ics download endpoint (supports POST and GET for native downloads & mobile browsers)
  app.all("/api/calendar/download-ics", (req: Request, res: Response) => {
    try {
      const filename = (req.body?.filename || req.query?.filename || "werkrooster.ics").toString();
      const content = (req.body?.content || req.query?.content || "").toString();

      if (!content) {
        return res.status(400).send("Geen agendagegevens ontvangen.");
      }

      const safeFilename = filename.replace(/[^a-zA-Z0-9_.-]/g, "_");

      res.setHeader("Content-Type", "text/calendar; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${safeFilename}"`);
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      return res.send(content);
    } catch (err: any) {
      console.error("Fout bij downloaden van .ics bestand:", err);
      return res.status(500).send("Fout bij genereren van kalenderbestand.");
    }
  });

  // Codebase Backup / Export endpoint
  app.get("/api/export-zip", (_req: Request, res: Response) => {
    try {
      const exportPath = "/tmp/cafe-in-de-molen-codebase.tar.gz";
      execSync("tar -czf " + exportPath + " --exclude=node_modules --exclude=dist --exclude=.git .", { cwd: process.cwd() });
      res.setHeader("Content-Type", "application/gzip");
      res.setHeader("Content-Disposition", 'attachment; filename="cafe-in-de-molen-codebase.tar.gz"');
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      return res.sendFile(exportPath);
    } catch (err: any) {
      console.error("Fout bij exporteren codebase:", err);
      return res.status(500).send("Fout bij genereren van exportbestand.");
    }
  });

  // AI-Zoekfunctie in Praktische Richtlijnen & Werkprocedures (Gemini 3.8 Flash)
  app.post("/api/handbook/ai-search", async (req: Request, res: Response) => {
    try {
      const { query } = req.body;
      const cleanQuery = typeof query === "string" ? query.trim() : "";

      if (!cleanQuery) {
        return res.status(400).json({
          success: false,
          error: "Voer een zoekvraag in om te zoeken in het handboek."
        });
      }

      // If no API key, use rich local fallback
      if (!process.env.GEMINI_API_KEY) {
        console.warn("[Handbook AI] Geen GEMINI_API_KEY aanwezig, fallback naar lokale kennisbank.");
        const fallback = localFallbackHandbookSearch(cleanQuery);
        return res.json({
          success: true,
          model: "local-knowledge-engine",
          query: cleanQuery,
          result: fallback
        });
      }

      const ai = getGeminiClient();

      const systemInstruction = `Je bent de professionele en behulpzame AI-assistent voor het personeel van Eet-Staminée "In De Molen" te Bierbeek.
Je beantwoordt vragen van medewerkers over het officiële personeelshandboek "Praktische Richtlijnen & Werkprocedures" (Editie 2026).
Geef altijd een direct, vriendelijk, beknopt en praktisch Nederlands antwoord.
Baseer je UITSLUITEND op de officiële regels van In De Molen uit de onderstaande kennisbank.
Verzin NOOIT regels die er niet in staan.

OFFICIËLE KENNISBANK IN DE MOLEN:
${HANDBOOK_FULL_TEXT}

Geef een gestructureerd antwoord in JSON:
- answer: Direct, duidelijk en behulpzaam antwoord in vlot Nederlands.
- relevantSectionId: De ID van de meest relevante rubriek ('algemeen', 'openen', 'service', 'voordelen', 'npt', 'sluiting', 'lichtplan', 'verwarming', 'slotcontrole').
- relevantSectionTitle: De titel van die rubriek.
- highlightExcerpt: De exacte kernregel of het citaat uit het handboek.
- steps: Eventuele genummerde praktische stappen of aandachtspunten (optioneel).
- suggestedQuestions: 2 tot 3 relevante vervolgvragen die een medewerker hierover kan stellen.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: cleanQuery,
        config: {
          systemInstruction,
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING, description: "Direct en behulpzaam Nederlands antwoord op de vraag." },
              relevantSectionId: { 
                type: Type.STRING, 
                description: "ID van de relevante rubriek: algemeen, openen, service, voordelen, npt, sluiting, lichtplan, verwarming, slotcontrole" 
              },
              relevantSectionTitle: { type: Type.STRING, description: "Titel van de relevante rubriek." },
              highlightExcerpt: { type: Type.STRING, description: "Letterlijk citaat of kernregel uit het handboek." },
              steps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Praktische stappen of actiepunten."
              },
              suggestedQuestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "2 tot 3 suggesties voor vervolgvragen."
              }
            },
            required: ["answer", "relevantSectionId", "relevantSectionTitle", "highlightExcerpt"]
          }
        }
      });

      const responseText = response.text?.trim() || "";
      let parsedResult;
      try {
        parsedResult = JSON.parse(responseText);
      } catch (parseErr) {
        console.warn("[Handbook AI] Kon JSON niet parsen, fallback naar lokale kennisbank:", parseErr);
        parsedResult = localFallbackHandbookSearch(cleanQuery);
      }

      return res.json({
        success: true,
        model: "gemini-3.8-flash",
        query: cleanQuery,
        result: parsedResult
      });

    } catch (err: any) {
      console.error("[Handbook AI Error]:", err);
      const cleanQuery = typeof req.body?.query === "string" ? req.body.query.trim() : "";
      const fallback = localFallbackHandbookSearch(cleanQuery || "algemeen");
      return res.json({
        success: true,
        model: "fallback-engine",
        query: cleanQuery,
        result: fallback,
        notice: "Antwoord gegenereerd via interne handboekkennisbank."
      });
    }
  });

  // Server-side Gemini Rooster Proposal Endpoint
  app.post("/api/rooster/generate-gemini", async (req: Request, res: Response) => {
    try {
      const {
        weekNumber,
        employees,
        availabilities,
        customInstructions,
        departmentFocus = 'all'
      } = req.body;

      if (!weekNumber) {
        return res.status(400).json({
          success: false,
          error: "Weeknummer is verplicht."
        });
      }

      if (!employees || !Array.isArray(employees) || employees.length === 0) {
        return res.status(400).json({
          success: false,
          error: "Er zijn geen medewerkers meegegeven om in te plannen."
        });
      }

      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          success: false,
          error: "GEMINI_API_KEY is niet geconfigureerd op de server. Stel de API-sleutel in via de Secrets instellingen."
        });
      }

      const activeEmployees = employees.filter((e: any) => e.active !== false);
      if (activeEmployees.length === 0) {
        return res.status(400).json({
          success: false,
          error: "Er zijn geen actieve medewerkers beschikbaar om in te plannen."
        });
      }

      // Filter availabilities for this week
      const weekAvailabilities = (availabilities || []).filter(
        (a: any) => a.weekNumber === Number(weekNumber)
      );

      // Construct detailed prompt for Gemini
      const systemInstruction = `Je bent de professionele personeelsplanner van café/eet-staminée 'In De Molen' te Bierbeek.
Jouw taak is om een waterdicht, eerlijk en optimaal weekrooster samen te stellen voor Week ${weekNumber} op basis van de ingediende beschikbaarheden van het personeel.

BEZETTINGSNORMEN VAN IN DE MOLEN (STRIKT TE VOLGEN):
1. OVERDAG (elke dag van Maandag t/m Zondag):
   - Exact 2 personen per dag (1 Zaal + 1 Keuken).
   - Tijden Maandag t/m Zaterdag: "Open" (of "11u00") tot "18u00".
   - Tijden Zondag (brunch/lunch): "10u00" tot "18u00".

2. 'S AVONDS:
   - Maandag (dag 0) & Dinsdag (dag 1): exact 4 personen (waarvan exact 1 Sluit in zaal, 1 Hulpsluit in zaal, 1 Keuken avond, 1 Zaal avond).
   - Woensdag (dag 2) & Donderdag (dag 3): exact 5 personen (waarvan exact 1 Sluit in zaal, 1 Hulpsluit in zaal, 2 Keuken avond, 1 Zaal avond).
   - Vrijdag (dag 4), Zaterdag (dag 5) & Zondag (dag 6): exact 7 personen (waarvan exact 1 Sluit in zaal, 1 Hulpsluit in zaal, 3 Keuken avond, 2 Zaal avond).

3. SLUIT & HULPSLUIT REGELS & SLUITINGSUREN:
   - Elke avonddienst MOET exact 1 'Sluit' en exact 1 'Hulpsluit' hebben in de zaal.
   - De Sluit-rol vereist bij voorkeur een 'Verantwoordelijke' of 'Ervaren' medewerker (bijv. Pat, Matthias, of een ervaren student/flexi).
   - Sluit-tijd: 16u00 - Sluit (Zondag vanaf 15u30). Hulpsluit-tijd: 16u00 - Hulpsluit (Zondag vanaf 15u30).
   - Officiële sluitingstijden café: Maandag, Dinsdag, Woensdag en Donderdag om 01u00; Vrijdag en Zaterdag om 02u00; Zondag om 00u00.
   - Hulpsluit stopt meestal om 00u00.
   - Degene die sluit werkt altijd een half uur na sluitingstijd door voor opruim/kassa (Ma-Do tot 01u30, Vr-Za tot 02u30, Zo tot 00u30).

4. BESCHIKBAARHEID & CONTRACTREGELS (CRUCIAAL):
   - 'unavailable': plan deze medewerker NOOIT in op die dag!
   - 'preferred': geef deze medewerker prioriteit om ingepland te worden op die dag.
   - 'available': medewerker is beschikbaar.
   - Respecteer start- en eindtijden vermeld in de beschikbaarheid (bijv. pas vanaf 17u00 beschikbaar).
   - Vast personeel (Zaal): 38 uur per week basiscontract + het wettelijk contingent overuren in de Belgische horeca (PC 302: max 360 overuren/jaar, wettelijk maximum 50u/week). Plan vaste krachten dus minstens op 38u/week (en indien druk bijkomende overuren binnen het wettelijk contingent, max 50u/week).
   - KEUKENPLANNER UITZONDERING: Voor keukenpersoneel (department: 'keuken') moet er GEEN rekening gehouden worden met maximumuren per dag of per week — plan keukenpersoneel puur op basis van beschikbaarheid en benodigde bezetting zonder uurlimieten.
   - Studenten en Flexi: gemiddeld 1 tot 3 diensten per week, vooral piekdagen (vr, za, zo avond).
   - Maximaal 1 dienst per medewerker per kalenderdag.
   - Wijs zaalmedewerkers toe aan zaaldiensten en keukenmedewerkers aan keukendiensten.`;

      const promptPayload = {
        weekNumber: Number(weekNumber),
        customInstructions: customInstructions || "Geen extra opmerkingen.",
        departmentFocus,
        employees: activeEmployees.map((e: any) => ({
          id: e.id,
          name: e.name,
          department: e.department || 'zaal',
          statuut: e.statuut,
          experience: e.experience,
          contractDaysPerWeek: e.contractDaysPerWeek || (e.statuut === 'Vast' ? 4 : 2)
        })),
        submittedAvailabilities: weekAvailabilities.map((a: any) => {
          const emp = activeEmployees.find((e: any) => e.id === a.employeeId);
          return {
            employeeId: a.employeeId,
            employeeName: emp?.name || a.employeeId,
            days: a.days || []
          };
        })
      };

      const ai = getGeminiClient();

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash",
        contents: [
          {
            text: `Hier zijn de medewerkers, hun ingevulde beschikbaarheden en instructies voor Week ${weekNumber}:\n${JSON.stringify(promptPayload, null, 2)}\n\nGenereer het complete, geoptimaliseerde weekrooster voor Week ${weekNumber}.`
          }
        ],
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              weekNumber: { type: Type.INTEGER },
              summary: {
                type: Type.STRING,
                description: "Korte toelichting in het Nederlands van de gemaakte planning, de bezetting en waarom deze keuzes optimaal zijn."
              },
              reasoning: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "3 tot 5 kernpunten waarom dit voorstel goed past bij de beschikbaarheden en wensen."
              },
              warnings: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Eventuele knelpunten of dagen waar personeel schaars was."
              },
              shifts: {
                type: Type.ARRAY,
                description: "Alle gegenereerde diensten voor de week (Maandag=0 t/m Zondag=6)",
                items: {
                  type: Type.OBJECT,
                  properties: {
                    employeeId: { type: Type.STRING },
                    day: {
                      type: Type.INTEGER,
                      description: "Dag van de week: 0=Maandag, 1=Dinsdag, 2=Woensdag, 3=Donderdag, 4=Vrijdag, 5=Zaterdag, 6=Zondag"
                    },
                    startTime: { type: Type.STRING },
                    endTime: { type: Type.STRING },
                    department: {
                      type: Type.STRING,
                      description: "'zaal' of 'keuken'"
                    },
                    notes: {
                      type: Type.STRING,
                      description: "Bijv. 'Overdag Zaal (Dagdienst)', 'Avonddienst • Sluit', 'Avonddienst • Hulpsluit', 'Avond Keuken'"
                    }
                  },
                  required: ["employeeId", "day", "startTime", "endTime", "department", "notes"]
                }
              }
            },
            required: ["weekNumber", "summary", "reasoning", "shifts"]
          }
        }
      });

      const responseText = response.text;
      if (!responseText) {
        throw new Error("Geen tekstrespons ontvangen van het Gemini model.");
      }

      let parsedData: any;
      try {
        parsedData = JSON.parse(responseText);
      } catch (parseError) {
        console.error("Gemini response parsing error:", parseError, responseText);
        throw new Error("Het model leverde geen geldig JSON-formaat op.");
      }

      // Sanitize and decorate shifts with client-friendly fields
      const formattedShifts = (parsedData.shifts || []).map((s: any, idx: number) => {
        const emp = activeEmployees.find((e: any) => e.id === s.employeeId);
        return {
          id: `shift_gemini_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
          employeeId: s.employeeId,
          employeeName: emp?.name || 'Onbekend',
          weekNumber: Number(weekNumber),
          day: Math.max(0, Math.min(6, Number(s.day))),
          startTime: s.startTime || '17u00',
          endTime: s.endTime || 'Sluit',
          department: s.department === 'keuken' ? 'keuken' : 'zaal',
          notes: s.notes || 'AI gegenereerde dienst',
          status: 'draft',
          acknowledged: false,
          updatedAt: Date.now()
        };
      });

      // Employee assignment statistics
      const shiftCounts: Record<string, number> = {};
      formattedShifts.forEach((s: any) => {
        shiftCounts[s.employeeId] = (shiftCounts[s.employeeId] || 0) + 1;
      });

      const employeeStats = activeEmployees.map((emp: any) => ({
        employeeId: emp.id,
        employeeName: emp.name,
        department: emp.department,
        statuut: emp.statuut,
        contractDays: emp.contractDaysPerWeek || (emp.statuut === 'Vast' ? 4 : 2),
        assignedShifts: shiftCounts[emp.id] || 0
      }));

      return res.json({
        success: true,
        weekNumber: Number(weekNumber),
        model: "gemini-3.8-flash",
        summary: parsedData.summary || "Roostervoorstel succesvol berekend met Gemini AI.",
        reasoning: parsedData.reasoning || [],
        warnings: parsedData.warnings || [],
        shifts: formattedShifts,
        employeeStats,
        generatedAt: Date.now()
      });

    } catch (err: any) {
      console.error("Error generating schedule with Gemini:", err);
      return res.status(500).json({
        success: false,
        error: err.message || "Er is een onverwachte fout opgetreden bij het aanroepen van de Gemini API."
      });
    }
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { 
        middlewareMode: true,
        hmr: false,
        ws: false
      },
      logLevel: "silent",
      appType: "spa",
    });

    // Serve a zero-WebSocket /@vite/client shim in dev preview (HMR is disabled in this environment)
    app.get("/@vite/client", (_req: Request, res: Response) => {
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      res.send(`
const sheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
const cspNonce = "document" in globalThis ? document.querySelector("meta[property=csp-nonce]")?.nonce : undefined;
let lastInsertedStyle;

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (cspNonce) style.setAttribute("nonce", cspNonce);
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop
  };
}

export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== "." && url[0] !== "/")) return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}

export class ErrorOverlay extends HTMLElement {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
