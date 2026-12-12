import { useRef, useState } from 'react';
import { ImageIcon, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { PUBLIC_IMAGE_CACHE_CONTROL } from '@/lib/publicImageCache';
import { prepareImageUpload } from '@/lib/prepareImageUpload';
import MediaLibraryModal from '@/components/admin/MediaLibraryModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

const LABELS: Record<string, string> = {
  eyebrow: 'ছোট ট্যাগ', title: 'শিরোনাম', subtitle: 'উপশিরোনাম', cta: 'বাটনের লেখা', image: 'ছবি', video: 'ভিডিও লিংক (YouTube / ফাইল)',
  bullets: 'পয়েন্ট (প্রতি লাইনে একটি)', text: 'লেখা', items: 'তালিকা', name: 'নাম', place: 'এলাকা', stars: 'স্টার (১-৫)', icon: 'আইকন / ইমোজি',
  q: 'প্রশ্ন', a: 'উত্তর', url: 'ভিডিও লিংক', poster: 'কভার ছবি', images: 'ছবি', badge: 'ব্যাজ', note: 'নোট', beforeLabel: '“আগে” লেবেল',
  afterLabel: '“পরে” লেবেল', beforeImage: '“আগে” ছবি', afterImage: '“পরে” ছবি', beforeText: '“আগে” লেখা', afterText: '“পরে” লেখা',
};
const IMAGE_KEYS = new Set(['image', 'poster', 'beforeImage', 'afterImage']);
const LONG_KEYS = new Set(['text', 'subtitle', 'a', 'beforeText', 'afterText']);
const label = (k: string) => LABELS[k] ?? k;

export function ImageField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [lib, setLib] = useState(false);
  const upload = async (file?: File | null) => {
    if (!file) return;
    setBusy(true);
    try {
      const img = await prepareImageUpload(file);
      const name = `landing/${Date.now()}-${Math.random().toString(36).slice(2)}.webp`;
      const { error } = await supabase.storage.from('product-images').upload(name, img, { cacheControl: PUBLIC_IMAGE_CACHE_CONTROL, contentType: 'image/webp' });
      if (error) throw error;
      onChange(supabase.storage.from('product-images').getPublicUrl(name).data.publicUrl);
    } catch (e: any) { toast.error(e.message || 'আপলোড হয়নি'); } finally { setBusy(false); if (input.current) input.current.value = ''; }
  };
  return (
    <div className="space-y-2">
      {value ? <img src={value} alt="" className="h-24 w-full rounded-md border object-cover" /> : <div className="flex h-16 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground"><ImageIcon className="mr-1 h-4 w-4" />ছবি নেই (প্রোডাক্টের ছবি ব্যবহার হবে)</div>}
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>{busy ? <Loader2 className="mr-1 h-3 w-3 animate-spin" /> : <Upload className="mr-1 h-3 w-3" />}আপলোড</Button>
        <Button type="button" size="sm" variant="outline" onClick={() => setLib(true)}>লাইব্রেরি</Button>
        {value && <Button type="button" size="sm" variant="ghost" onClick={() => onChange('')}>মুছুন</Button>}
      </div>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
      <MediaLibraryModal open={lib} onOpenChange={setLib} onSelect={(urls) => urls[0] && onChange(urls[0])} />
    </div>
  );
}

function Field({ k, v, set }: { k: string; v: any; set: (v: any) => void }) {
  if (k === 'images' && Array.isArray(v)) {
    return (
      <div className="space-y-2"><Label>{label(k)}</Label>
        {v.map((s: string, i: number) => (
          <div key={i} className="flex items-start gap-2"><div className="flex-1"><ImageField value={s} onChange={(x) => set(v.map((o: string, j: number) => (j === i ? x : o)))} /></div>
            <Button type="button" size="icon" variant="ghost" onClick={() => set(v.filter((_: any, j: number) => j !== i))}><Trash2 className="h-4 w-4" /></Button></div>))}
        <Button type="button" size="sm" variant="outline" onClick={() => set([...v, ''])}><Plus className="mr-1 h-3 w-3" />ছবি যোগ</Button>
        <p className="text-xs text-muted-foreground">খালি থাকলে প্রোডাক্টের ছবি দেখাবে।</p></div>
    );
  }
  if (Array.isArray(v) && (v.length === 0 || typeof v[0] === 'string')) {
    return <div><Label>{label(k)}</Label><Textarea rows={4} value={v.join('\n')} onChange={(e) => set(e.target.value.split('\n'))} /></div>;
  }
  if (Array.isArray(v)) {
    const blank = Object.fromEntries(Object.keys(v[0] ?? {}).map((x) => [x, typeof v[0][x] === 'number' ? 5 : '']));
    return (
      <div className="space-y-2"><Label>{label(k)}</Label>
        {v.map((it: any, i: number) => (
          <div key={i} className="space-y-2 rounded-md border bg-muted/30 p-3">
            {Object.entries(it).map(([ik, iv]) => <Field key={ik} k={ik} v={iv} set={(nv) => set(v.map((o: any, j: number) => (j === i ? { ...o, [ik]: nv } : o)))} />)}
            <Button type="button" size="sm" variant="ghost" className="text-destructive" onClick={() => set(v.filter((_: any, j: number) => j !== i))}><Trash2 className="mr-1 h-3 w-3" />সরান</Button>
          </div>))}
        <Button type="button" size="sm" variant="outline" onClick={() => set([...v, { ...blank }])}><Plus className="mr-1 h-3 w-3" />যোগ করুন</Button></div>
    );
  }
  if (IMAGE_KEYS.has(k)) return <div><Label>{label(k)}</Label><ImageField value={v || ''} onChange={set} /></div>;
  if (typeof v === 'number') return <div><Label>{label(k)}</Label><Input type="number" min={1} max={5} value={v} onChange={(e) => set(Math.min(5, Math.max(1, Number(e.target.value) || 5)))} /></div>;
  if (LONG_KEYS.has(k) || (typeof v === 'string' && v.length > 70)) return <div><Label>{label(k)}</Label><Textarea rows={3} value={v ?? ''} onChange={(e) => set(e.target.value)} /></div>;
  return <div><Label>{label(k)}</Label><Input value={v ?? ''} onChange={(e) => set(e.target.value)} placeholder={k === 'video' || k === 'url' ? 'https://www.youtube.com/watch?v=…' : undefined} /></div>;
}

export default function PropsEditor({ props, onChange }: { props: Record<string, any>; onChange: (p: Record<string, any>) => void }) {
  return <div className="space-y-4">{Object.entries(props).map(([k, v]) => <Field key={k} k={k} v={v} set={(nv) => onChange({ ...props, [k]: nv })} />)}</div>;
}
