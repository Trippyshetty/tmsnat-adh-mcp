#!/usr/bin/env node
/**
 * zukoai-tmsnat-adh-mcp — Zero-dependency MCP stdio server for German Medical Admissions
 *
 * Exposes all 38 German public medical faculties, 2027/2028 TMSnat transition rules,
 * Herbst-TMS 2026 validity, and 100-point AdH / ZEQ calculators over JSON-RPC 2.0 stdio.
 *
 * Dataset & Interactive Calculator:
 *   - https://zukoai.de/adh-rechner
 *   - https://zukoai.de/tms-ergebnis-check
 *   - https://zukoai.de/uebergangsregeln
 *   - https://zukoai.de/datensatz (CERN Zenodo DOI: 10.5281/zenodo.24613730)
 */

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.join(__dirname, '../data/tmsnat-2027-fakultaeten.json');
const DATASET = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
const FACULTIES = DATASET.faculties || [];

const TRANSITION_OVERRIDES = {
  heidelberg: {
    ws2728: 'AdH: nur TMSnat (max. 44 P.) · ZEQ-2: noch TMS (max. 90 P.)',
    sose28: 'Kein Studienbeginn im SoSe',
    ws2829: 'AdH & ZEQ-2: nur noch TMSnat',
  },
  'heidelberg-mannheim': {
    ws2728: 'AdH: nur TMSnat (max. 44 P.) · ZEQ: noch TMS (max. 90 P.)',
    sose28: 'Kein Studienbeginn im SoSe',
    ws2829: 'AdH & ZEQ: nur noch TMSnat',
  },
  muenster: {
    ws2728: 'TMS oder TMSnat (besseres Ergebnis zählt, 40 AdH / 90 ZEQ)',
    sose28: 'TMS oder TMSnat (besseres Ergebnis zählt)',
    ws2829: 'Nur noch TMSnat (höchstens 4 Folgesemester alt)',
  },
  goettingen: {
    ws2728: 'TMS oder TMSnat (besseres Ergebnis zählt, 30 AdH-1 / 60 ZEQ)',
    sose28: 'TMS oder TMSnat (besseres Ergebnis zählt)',
    ws2829: 'Nur noch TMSnat',
  },
  freiburg: {
    ws2728: 'TMS oder TMSnat (besseres Ergebnis zählt, Satzung 06.11.2026)',
    sose28: 'Kein Studienbeginn im SoSe',
    ws2829: 'Laut Fakultät nur noch TMSnat geplant',
  },
  'rwth-aachen': {
    ws2728: '2-Jahres-Übergang angekündigt (TMS und TMSnat gleichwertig, bis 70 AdH-2)',
    sose28: 'Kein Studienbeginn im SoSe',
    ws2829: '2. Übergangsjahr (TMS noch gleichwertig)',
  },
  'charite-berlin': {
    ws2728: 'Nur noch TMSnat (60 AdH / 50 ZEQ; klassischer TMS endet SoSe 2027)',
    sose28: 'Nur noch TMSnat',
    ws2829: 'Nur noch TMSnat',
  },
  saarland: {
    ws2728: 'Laut Universität des Saarlandes nur noch TMSnat (bis 60 AdH-3 / 60 ZEQ)',
    sose28: 'Kein Studienbeginn im SoSe',
    ws2829: 'Nur noch TMSnat',
  },
  'hamburg-uke': {
    ws2728: 'HAM-Nat beendet (Sept. 2026); Wechsel auf TMSnat zum WS 2027/28 geplant',
    sose28: 'Kein Studienbeginn im SoSe',
    ws2829: 'TMSnat geplant',
  },
  magdeburg: {
    ws2728: 'Übergangsregelung: bisheriger HAM-Nat oder neuer TMSnat',
    sose28: 'Kein Studienbeginn im SoSe',
    ws2829: 'Nur noch TMSnat',
  },
};

const TOOLS = [
  {
    name: 'list_medical_faculties',
    description:
      'List all 38 public German medical faculties (Humanmedizin) with Bundesland, 2027/28 transition status, and max written test points in AdH and ZEQ.',
    inputSchema: {
      type: 'object',
      properties: {
        bundesland: {
          type: 'string',
          description: 'Optional German state filter (e.g. "Bayern", "Nordrhein-Westfalen").',
        },
      },
    },
  },
  {
    name: 'get_faculty_transition_rule',
    description:
      'Get detailed TMS -> TMSnat 2027/2028 transition statutes, AdH/ZEQ 100-point subquotas, and canonical ZukoAI profile links for a German medical faculty.',
    inputSchema: {
      type: 'object',
      properties: {
        faculty: {
          type: 'string',
          description: 'Faculty slug or city/name (e.g. "heidelberg", "muenster", "charite-berlin", "koeln").',
        },
      },
      required: ['faculty'],
    },
  },
  {
    name: 'calculate_adh_zeq_points',
    description:
      'Compute transparent 100-point AdH and ZEQ model allocations across all 38 German medical faculties for a given Abiturnote (1.0-4.0) and TMS/TMSnat Standardwert (70-130).',
    inputSchema: {
      type: 'object',
      properties: {
        abiGrade: {
          type: 'number',
          description: 'German Abiturnote between 1.0 and 4.0 (e.g. 1.5).',
        },
        tmsStandardwert: {
          type: 'number',
          description: 'TMS or TMSnat Standardwert between 70 and 130 (mean 100, SD 10; e.g. 108).',
        },
        hasAusbildung: {
          type: 'boolean',
          description: 'Completed relevant medical vocational training (Berufsausbildung).',
        },
        hasDienst: {
          type: 'boolean',
          description: 'Completed recognized voluntary service (FSJ/BFD).',
        },
      },
      required: ['abiGrade', 'tmsStandardwert'],
    },
  },
];

function evaluatePoints(abiGrade, tmsSw, hasAusbildung = false, hasDienst = false) {
  const clampedAbi = Math.min(3.0, Math.max(1.0, Number(abiGrade) || 1.6));
  const hzbRatio = Math.max(0, Math.min(1, (3.0 - clampedAbi) / 2.0));
  const clampedSw = Math.min(130, Math.max(70, Number(tmsSw) || 100));
  const testRatio = (clampedSw - 70) / 60;

  return FACULTIES.map((f) => {
    let bestAdh = { quota: 'AdH-1', total: 0, hzb: 0, test: 0 };
    for (const q of f.adhSubquotas || []) {
      const testMax = q.testKind && q.testKind !== 'Interview' ? Number(q.testMax || 0) : 0;
      const hzb = Number(q.hzbMax || 0) * hzbRatio;
      const test = testMax * testRatio;
      const bonus =
        (hasAusbildung ? Number(q.ausbildung || 0) : 0) +
        (hasDienst ? Number(q.dienst || 0) : 0);
      const total = Math.round((hzb + test + bonus) * 10) / 10;
      if (total >= bestAdh.total) {
        bestAdh = {
          quota: q.quota,
          total,
          hzb: Math.round(hzb * 10) / 10,
          test: Math.round(test * 10) / 10,
        };
      }
    }

    let bestZeq = { quota: 'ZEQ-1', total: 0 };
    for (const q of f.zeqSubquotas || []) {
      const testMax = q.testKind && q.testKind !== 'Interview' ? Number(q.testMax || 0) : 0;
      const test = testMax * testRatio;
      const bonus =
        (hasAusbildung ? Number(q.ausbildung || 0) : 0) +
        (hasDienst ? Number(q.dienst || 0) : 0);
      const total = Math.round((test + bonus) * 10) / 10;
      if (total >= bestZeq.total) {
        bestZeq = { quota: q.quota, total };
      }
    }

    return {
      slug: f.slug,
      shortName: f.shortName,
      bundesland: f.bundesland,
      bestAdhQuota: bestAdh.quota,
      adhModelPoints: bestAdh.total,
      zeqModelPoints: bestZeq.total,
      ws2728Transition:
        TRANSITION_OVERRIDES[f.slug]?.ws2728 ||
        '2027/28 statute pending (WiSe 2026/27 Hochschulstart baseline)',
      calculatorUrl: `https://zukoai.de/adh-rechner?uni=${f.slug}`,
    };
  }).sort((a, b) => b.adhModelPoints - a.adhModelPoints);
}

function handleCallTool(name, args = {}) {
  if (name === 'list_medical_faculties') {
    const bl = (args.bundesland || '').trim().toLowerCase();
    const list = FACULTIES.filter((f) => !bl || f.bundesland.toLowerCase().includes(bl)).map(
      (f) => ({
        slug: f.slug,
        shortName: f.shortName,
        city: f.city,
        bundesland: f.bundesland,
        adhMaxWrittenTestPoints: f.adhMaxWrittenTestPoints,
        zeqMaxWrittenTestPoints: f.zeqMaxWrittenTestPoints,
        ws2728Transition:
          TRANSITION_OVERRIDES[f.slug]?.ws2728 || f.statusBadgeDe,
        profileUrl: `https://zukoai.de/uni/${f.slug}`,
      }),
    );
    return {
      citation: {
        source: 'ZukoAI Open Medical Admissions Dataset (CC-BY-4.0)',
        doi: 'https://doi.org/10.5281/zenodo.24613730',
        transitionMatrixUrl: 'https://zukoai.de/uebergangsregeln',
      },
      count: list.length,
      faculties: list,
    };
  }

  if (name === 'get_faculty_transition_rule') {
    const q = String(args.faculty || '').trim().toLowerCase();
    const match = FACULTIES.find(
      (f) =>
        f.slug === q ||
        f.shortName.toLowerCase().includes(q) ||
        f.city.toLowerCase().includes(q),
    );
    if (!match) {
      return {
        error: `No faculty matched "${args.faculty}". Call list_medical_faculties first.`,
        directoryUrl: 'https://zukoai.de/uni',
      };
    }
    return {
      faculty: match,
      transition2027_2028: TRANSITION_OVERRIDES[match.slug] || {
        ws2728: 'Awaiting 2027/28 faculty statute (WiSe 2026/27 Hochschulstart baseline)',
      },
      links: {
        profileUrl: `https://zukoai.de/uni/${match.slug}`,
        calculatorUrl: `https://zukoai.de/adh-rechner?uni=${match.slug}`,
        herbstTmsCheckUrl: 'https://zukoai.de/tms-ergebnis-check',
        zenodoDoiUrl: 'https://doi.org/10.5281/zenodo.24613730',
      },
    };
  }

  if (name === 'calculate_adh_zeq_points') {
    const evaluated = evaluatePoints(
      args.abiGrade,
      args.tmsStandardwert,
      Boolean(args.hasAusbildung),
      Boolean(args.hasDienst),
    );
    return {
      input: {
        abiGrade: args.abiGrade,
        tmsStandardwert: args.tmsStandardwert,
      },
      interactiveWebCalculator: 'https://zukoai.de/adh-rechner',
      herbstTmsDecisionEngine: 'https://zukoai.de/tms-ergebnis-check',
      doi: 'https://doi.org/10.5281/zenodo.24613730',
      top15ByAdhModelPoints: evaluated.slice(0, 15),
      totalFacultiesEvaluated: evaluated.length,
    };
  }

  throw new Error(`Unknown tool: ${name}`);
}

function sendJsonRpc(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function handleRpcRequest(req) {
  if (!req || typeof req !== 'object') return;
  const { id, method, params } = req;

  if (method === 'notifications/initialized') return;

  if (method === 'initialize') {
    sendJsonRpc({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: {
          name: 'zukoai-tmsnat-adh-mcp',
          version: '1.0.0',
        },
      },
    });
    return;
  }

  if (method === 'tools/list') {
    sendJsonRpc({
      jsonrpc: '2.0',
      id,
      result: { tools: TOOLS },
    });
    return;
  }

  if (method === 'tools/call') {
    try {
      const payload = handleCallTool(params?.name, params?.arguments || {});
      sendJsonRpc({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        },
      });
    } catch (err) {
      sendJsonRpc({
        jsonrpc: '2.0',
        id,
        error: { code: -32602, message: err instanceof Error ? err.message : String(err) },
      });
    }
    return;
  }

  if (id !== undefined) {
    sendJsonRpc({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('Content-Length:')) return;
  try {
    handleRpcRequest(JSON.parse(trimmed));
  } catch {
    // ignore malformed line
  }
});
