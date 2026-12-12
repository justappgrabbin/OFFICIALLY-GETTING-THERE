// Deterministic code-safety checks for delivered apps (no model involved). The Foundry overseer
// covers lineage and anomalies; these cover code that should not reach a person without review.
// Blocking findings hold a delivery; warnings are recorded but do not block.

export interface SafetyFinding {
  rule: string;
  message: string;
  file: string;
  evidence: string;
}

const EXTERNAL_URL = /https?:\/\/(?!localhost\b|127\.0\.0\.1\b)[a-z0-9.-]+\.[a-z]{2,}[^\s"'`)]*/i;

function excerpt(text: string, index: number): string {
  return text.slice(Math.max(0, index - 40), index + 80).replace(/\s+/g, ' ').trim();
}

// Scans the producer's files (after the system finishes them). The assembler's own wrapper is not
// scanned: it is AutoMind's code (it loads React / ReactDOM / Tailwind runtimes), and every producer
// file it embeds is already scanned here.
export function checkCodeSafety(files: Array<{ path: string; content: string }>) {
  const blocking: SafetyFinding[] = [];
  const warnings: SafetyFinding[] = [];
  const sources = files;

  for (const { path, content } of sources) {
    // Remote code: scripts / iframes / module imports pulled from another origin
    const remoteScript = /<script[^>]+src\s*=\s*["']https?:\/\//i.exec(content);
    if (remoteScript) {
      blocking.push({ rule: 'remote-script', message: 'Loads a script from another website', file: path, evidence: excerpt(content, remoteScript.index) });
    }
    const remoteFrame = /<iframe[^>]+src\s*=\s*["']https?:\/\//i.exec(content);
    if (remoteFrame) {
      blocking.push({ rule: 'remote-frame', message: 'Embeds another website in a frame', file: path, evidence: excerpt(content, remoteFrame.index) });
    }
    const remoteImport = /import\s*(?:\(|[^'"]*from\s*)["']https?:\/\//i.exec(content);
    if (remoteImport) {
      blocking.push({ rule: 'remote-import', message: 'Imports code from another website', file: path, evidence: excerpt(content, remoteImport.index) });
    }

    // Stored data leaving the device: reads cookies/storage and sends to an external address
    const readsSecrets = /document\.cookie|localStorage|sessionStorage|indexedDB/i.exec(content);
    const sends = /\b(fetch|sendBeacon|XMLHttpRequest|WebSocket)\b/.exec(content);
    const external = EXTERNAL_URL.exec(content);
    if (readsSecrets && sends && external) {
      blocking.push({
        rule: 'data-exfiltration',
        message: 'Reads stored browser data and sends to an outside address',
        file: path,
        evidence: `${excerpt(content, readsSecrets.index)} … ${external[0]}`,
      });
    }

    // Credential collection forms posting outside
    const passwordForm = /<input[^>]+type\s*=\s*["']password["']/i.exec(content);
    const externalAction = /<form[^>]+action\s*=\s*["']https?:\/\//i.exec(content);
    if (passwordForm && externalAction) {
      blocking.push({ rule: 'credential-form', message: 'Password form that submits to an outside address', file: path, evidence: excerpt(content, externalAction.index) });
    }

    // Non-blocking warnings
    const dynamicCode = /\beval\s*\(|new\s+Function\s*\(/.exec(content);
    if (dynamicCode) {
      warnings.push({ rule: 'dynamic-code', message: 'Runs code built at runtime (eval / new Function)', file: path, evidence: excerpt(content, dynamicCode.index) });
    }
    const topNav = /\b(window\.top|top\.location|parent\.location)\b/.exec(content);
    if (topNav) {
      warnings.push({ rule: 'frame-escape', message: 'Tries to control the page around it', file: path, evidence: excerpt(content, topNav.index) });
    }
    if (sends && external && !readsSecrets) {
      warnings.push({ rule: 'network', message: 'Contacts an outside address', file: path, evidence: external[0] });
    }
  }

  return { blocking, warnings };
}
