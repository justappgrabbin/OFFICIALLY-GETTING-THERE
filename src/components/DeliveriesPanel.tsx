import React, { useRef, useState } from 'react';
import { CheckCircle2, Inbox, PauseCircle, Send, Upload, XCircle } from 'lucide-react';
import { readDroppedFiles, useDeliveries, type DeliveryItem } from '../hooks/useDeliveries.ts';

const STATUS_STYLE: Record<DeliveryItem['status'], string> = {
  released: 'text-[#6EE7B7] border-[#2B6354]',
  held: 'text-[#E8B89A] border-[#6B4A2F]',
  rejected: 'text-[#C88FB8] border-[#5A2F4B]',
  failed: 'text-[#F87171] border-[#6B2F2F]',
};

/**
 * Drop-off & Deliveries: drop work in (files, folders or a zip), say whether it is finished and
 * whether to personalize it. The system finishes, assembles, personalizes, runs the overseer and
 * releases it automatically when safe. Requests tell agents what the person wants, so they can
 * start before the person is back.
 */
export function DeliveriesPanel() {
  const d = useDeliveries();
  const fileInput = useRef<HTMLInputElement | null>(null);
  const folderInput = useRef<HTMLInputElement | null>(null);
  const [pending, setPending] = useState<Array<{ path: string; content: string }>>([]);
  const [name, setName] = useState('');
  const [finished, setFinished] = useState(false);
  const [personalize, setPersonalize] = useState(true);
  const [note, setNote] = useState('');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const takeFiles = async (list: FileList | File[]) => {
    const files = await readDroppedFiles(list);
    setPending(files);
    if (!name && list.length) setName(Array.from(list)[0].name.replace(/\.[^.]+$/, ''));
  };

  const submit = async () => {
    if (!pending.length) return;
    await d.dropOff({ name: name || 'Delivery', files: pending, finished, personalize, note: note || undefined }).catch(() => undefined);
    setPending([]);
    setName('');
    setNote('');
  };

  if (openSlug) {
    return (
      <div className="h-full flex flex-col">
        <div className="shrink-0 px-3 py-2 border-b border-[#2F214A]">
          <button type="button" onClick={() => setOpenSlug(null)} className="px-3 py-1 rounded-lg text-xs bg-[#24173B] border border-[#3F2B63] text-[#E6D4FA]">
            ← Deliveries
          </button>
        </div>
        <iframe title="Delivered app" src={`/api/assembled/${encodeURIComponent(openSlug)}/html`} sandbox="allow-scripts" className="flex-1 w-full border-0 bg-white" />
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-4 space-y-5 text-[#F4EEFA]">
      <section className="space-y-2">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Upload className="w-4 h-4 text-[#C084FC]" /> Drop off
        </h3>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            void takeFiles(e.dataTransfer.files);
          }}
          className={`rounded-2xl border-2 border-dashed p-4 text-center text-xs ${dragOver ? 'border-[#8E5AE0] bg-[#1E1433]' : 'border-[#3A2A5C] bg-[#130D21]'}`}
        >
          <p className="text-[#DFC8F7]">Drop files, a folder or a .zip here</p>
          <div className="mt-2 flex justify-center gap-2">
            <button type="button" onClick={() => fileInput.current?.click()} className="px-3 py-1.5 rounded-lg bg-[#24173B] border border-[#3F2B63]">
              Choose files / zip
            </button>
            <button type="button" onClick={() => folderInput.current?.click()} className="px-3 py-1.5 rounded-lg bg-[#24173B] border border-[#3F2B63]">
              Choose folder
            </button>
          </div>
          <input ref={fileInput} type="file" multiple hidden onChange={(e) => e.target.files && void takeFiles(e.target.files)} />
          <input
            ref={folderInput}
            type="file"
            multiple
            hidden
            {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
            onChange={(e) => e.target.files && void takeFiles(e.target.files)}
          />
          {pending.length > 0 && <p className="mt-2 text-[#6EE7B7]">{pending.length} file(s) ready</p>}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="px-3 py-2 rounded-xl bg-[#19122B] border border-[#38275A] text-sm" />
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (what it's for)" className="px-3 py-2 rounded-xl bg-[#19122B] border border-[#38275A] text-sm" />
        </div>
        <div className="flex flex-wrap gap-4 text-xs">
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={finished} onChange={(e) => setFinished(e.target.checked)} /> This is finished
          </label>
          <label className="inline-flex items-center gap-2">
            <input type="checkbox" checked={personalize} onChange={(e) => setPersonalize(e.target.checked)} /> Personalize it to me
          </label>
        </div>
        <button type="button" disabled={!pending.length || d.busy} onClick={() => void submit()} className="min-h-[40px] px-4 rounded-xl text-sm font-semibold bg-[#7B2CBF] disabled:opacity-40 text-white">
          {d.busy ? 'Working…' : 'Deliver'}
        </button>
        {d.error && <p className="text-xs text-[#F87171]">{d.error}</p>}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Send className="w-4 h-4 text-[#C084FC]" /> Ask your agents
        </h3>
        <input value={reqTitle} onChange={(e) => setReqTitle(e.target.value)} placeholder="What do you want?" className="w-full px-3 py-2 rounded-xl bg-[#19122B] border border-[#38275A] text-sm" />
        <textarea value={reqDesc} onChange={(e) => setReqDesc(e.target.value)} placeholder="Details (optional)" rows={2} className="w-full px-3 py-2 rounded-xl bg-[#19122B] border border-[#38275A] text-sm" />
        <button
          type="button"
          disabled={!reqTitle.trim() || d.busy}
          onClick={() => void d.makeRequest(reqTitle, reqDesc).then(() => { setReqTitle(''); setReqDesc(''); }).catch(() => undefined)}
          className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#24173B] border border-[#3F2B63] disabled:opacity-40"
        >
          Post request
        </button>
        {d.requests.map((r) => (
          <div key={r.id} className="p-2.5 rounded-xl bg-[#130D21] border border-[#2F224A] text-xs">
            <span className="font-semibold">{r.title}</span> <span className="text-[#9E8AB5]">· {r.status} · {r.deliveryIds.length} delivery(ies)</span>
          </div>
        ))}
      </section>

      <section className="space-y-2">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Inbox className="w-4 h-4 text-[#C084FC]" /> Delivered to you
        </h3>
        {d.deliveries.length === 0 && <p className="text-xs text-[#9E8AB5]">Nothing yet.</p>}
        {d.deliveries.map((x) => (
          <div key={x.id} className="p-3 rounded-xl bg-[#161026] border border-[#3A2A5C] space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sm text-white">{x.name}</span>
              <span className={`px-2 py-0.5 rounded-lg border ${STATUS_STYLE[x.status]}`}>{x.status}</span>
            </div>
            <p className="text-[#A592BA]">
              from {x.producer.name ?? x.producer.address} · {x.settings.finished ? 'finished' : 'finished by the system'} ·{' '}
              {x.personalization ? `personalized (${x.personalization.dimension})` : 'not personalized'}
            </p>
            <p className="text-[#DCD0EE]">{x.statusReason}</p>
            <details className="text-[#9E8AB5]">
              <summary className="cursor-pointer">Steps, overseer & address</summary>
              <p className="font-mono break-all">{x.address}</p>
              {x.steps.map((s, i) => (
                <p key={i}>
                  {s.ok ? '✓' : '✗'} {s.step}: {s.detail}
                </p>
              ))}
              {x.review?.warnings.map((w, i) => (
                <p key={`w${i}`}>⚠ {w.message}{w.detail ? ` — ${w.detail}` : ''}</p>
              ))}
              {x.safety?.warnings.map((w, i) => (
                <p key={`s${i}`}>⚠ {w.message} ({w.file})</p>
              ))}
            </details>
            <div className="flex gap-2 pt-1">
              {x.assembledSlug && x.status === 'released' && (
                <button type="button" onClick={() => setOpenSlug(x.assembledSlug!)} className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#7B2CBF] text-white">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Open
                </button>
              )}
              {x.status === 'held' && (
                <button type="button" onClick={() => void d.release(x.id)} className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#24173B] border border-[#3F2B63]">
                  <PauseCircle className="w-3.5 h-3.5" /> Release anyway
                </button>
              )}
              {x.status !== 'rejected' && (
                <button type="button" onClick={() => void d.reject(x.id)} className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[#C88FB8]">
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </button>
              )}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
