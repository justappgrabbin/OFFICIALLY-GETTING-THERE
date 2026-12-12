import { useCallback, useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import { authFetch } from '../lib/firebase.ts';

export interface DeliveryStep {
  step: string;
  ok: boolean;
  detail: string;
}

export interface DeliveryItem {
  id: string;
  address: string;
  name: string;
  note?: string;
  recipientUserId: string;
  producer: { kind: 'owner' | 'agent'; id: string; name?: string; address: string };
  settings: { finished: boolean; personalize: boolean };
  requestId?: string;
  status: 'released' | 'held' | 'rejected' | 'failed';
  statusReason: string;
  steps: DeliveryStep[];
  assembledSlug?: string;
  personalization?: { slug: string; dimension: string; profileName: string | null } | null;
  review?: {
    severity: string;
    warnings: Array<{ severity: string; message: string; detail?: string }>;
    lineage: { createdBy: string; depth: number; parent?: string };
  };
  safety?: { blocking: Array<{ message: string; file: string }>; warnings: Array<{ message: string; file: string }> };
  createdAt: string;
}

export interface DeliveryRequestItem {
  id: string;
  address: string;
  title: string;
  description: string;
  status: 'open' | 'delivered' | 'closed';
  deliveryIds: string[];
  createdAt: string;
}

const TEXT_FILE = /\.(html?|css|m?jsx?|tsx?|json|md|txt|svg|xml|csv|py|ya?ml)$/i;

/** Reads dropped files / folders / zips into { path, content } text entries. */
export async function readDroppedFiles(list: FileList | File[]): Promise<Array<{ path: string; content: string }>> {
  const out: Array<{ path: string; content: string }> = [];
  for (const file of Array.from(list)) {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    if (/\.zip$/i.test(file.name)) {
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      for (const entry of Object.values(zip.files)) {
        if (entry.dir || entry.name.includes('node_modules/') || entry.name.startsWith('__MACOSX/')) continue;
        if (!TEXT_FILE.test(entry.name)) continue;
        out.push({ path: entry.name, content: await entry.async('string') });
      }
    } else if (TEXT_FILE.test(file.name)) {
      out.push({ path: rel, content: await file.text() });
    }
  }
  return out;
}

/** Front-end hook for the delivery system (GET / POST /api/deliveries). */
export function useDeliveries(pollMs = 15000) {
  const [deliveries, setDeliveries] = useState<DeliveryItem[]>([]);
  const [requests, setRequests] = useState<DeliveryRequestItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    try {
      const res = await authFetch('/api/deliveries');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
      if (alive.current) {
        setDeliveries(data.deliveries ?? []);
        setRequests(data.requests ?? []);
        setError(null);
      }
    } catch (err) {
      if (alive.current) setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    void refresh();
    const t = window.setInterval(() => void refresh(), pollMs);
    return () => {
      alive.current = false;
      window.clearInterval(t);
    };
  }, [refresh, pollMs]);

  const post = useCallback(
    async (body: Record<string, unknown>) => {
      setBusy(true);
      try {
        const res = await authFetch('/api/deliveries', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? `HTTP ${res.status}`);
        await refresh();
        return data;
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        throw err;
      } finally {
        setBusy(false);
      }
    },
    [refresh]
  );

  return {
    deliveries,
    requests,
    busy,
    error,
    refresh,
    dropOff: (input: {
      name: string;
      files: Array<{ path: string; content: string }>;
      finished: boolean;
      personalize: boolean;
      note?: string;
      requestId?: string;
    }) => post({ kind: 'dropoff', ...input }),
    makeRequest: (title: string, description: string) => post({ kind: 'request', title, description }),
    release: (deliveryId: string) => post({ kind: 'release', deliveryId }),
    reject: (deliveryId: string) => post({ kind: 'reject', deliveryId }),
  };
}
