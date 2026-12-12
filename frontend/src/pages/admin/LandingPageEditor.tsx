import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DndContext, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowLeft, ArrowDown, ArrowUp, Copy, ExternalLink, GripVertical, Loader2, Lock, Plus, Save, Smartphone, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '@/components/admin/AdminLayout';
import PropsEditor from '@/components/landing/PropsEditor';
import LandingRenderer from '@/components/landing/LandingRenderer';
import CustomHtmlFrame from '@/components/landing/CustomHtmlFrame';
import LandingCheckout from '@/components/landing/LandingCheckout';
import { useProduct } from '@/hooks/useProducts';
import { BLOCK_LABELS, BLOCK_VARIANTS, Block, BlockType, LandingPage, LandingTheme, PageContent, defaultBlock, landingApi, uid } from '@/lib/landingPages';
import { TEMPLATES, contentFromTemplate } from '@/lib/landingTemplates';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { getPublicOrigin } from '@/lib/utils';
import { useAdminProducts } from './LandingPages';

const ADDABLE = (Object.keys(BLOCK_LABELS) as BlockType[]).filter((t) => t !== 'checkout');

function Row({ b, active, onSelect }: { b: Block; active: boolean; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: b.id, disabled: b.type === 'checkout' });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 }}
      className={`flex items-center gap-2 rounded-md border bg-background px-2 py-2 text-sm ${active ? 'border-primary ring-1 ring-primary' : ''}`}>
      {b.type === 'checkout' ? <Lock className="h-4 w-4 shrink-0 text-muted-foreground" /> : <button type="button" aria-label="টেনে সরান" className="touch-none cursor-grab text-muted-foreground" {...attributes} {...listeners}><GripVertical className="h-4 w-4" /></button>}
      <button type="button" className="min-w-0 flex-1 truncate text-left" onClick={onSelect}>{BLOCK_LABELS[b.type]}<span className="ml-2 text-xs text-muted-foreground">{String(b.props.title || '').slice(0, 24)}</span></button>
    </div>
  );
}

const ColorInput = ({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) => (
  <div className="flex items-center justify-between gap-2"><Label className="text-sm">{label}</Label>
    <div className="flex items-center gap-2"><input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value)} className="h-8 w-10 cursor-pointer rounded border" /><Input className="h-8 w-24" value={value} onChange={(e) => onChange(e.target.value)} /></div></div>
);

export default function LandingPageEditor() {
  const { id = '' } = useParams<{ id: string }>();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['admin-landing', id], queryFn: () => landingApi.load(id), staleTime: Infinity, refetchOnWindowFocus: false });
  const { data: products = [] } = useAdminProducts();
  const [page, setPage] = useState<LandingPage | null>(null);
  const [content, setContent] = useState<PageContent | null>(null);
  const [html, setHtml] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [adding, setAdding] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [tplOpen, setTplOpen] = useState(false);

  useEffect(() => {
    if (!data) return;
    setPage(data.page); setContent(data.page.content as PageContent); setHtml(data.page.custom_html || ''); setDirty(false);
  }, [data]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const productSlug = products.find((p) => p.id === page?.product_id)?.slug || '';
  const { data: product } = useProduct(productSlug);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }));

  const save = useMutation({
    mutationFn: async (status?: 'draft' | 'published') => {
      if (!page || !content) throw new Error('not ready');
      const res = await landingApi.save({ ...page, status: status ?? page.status, content: content as any, custom_html: html || null });
      return res.page;
    },
    onSuccess: (p) => { setPage(p); setDirty(false); qc.invalidateQueries({ queryKey: ['admin-landing-pages'] }); qc.removeQueries({ queryKey: ['landing-page', p.slug] }); toast.success(p.status === 'published' ? 'সেভ হয়েছে, পেজ চালু আছে' : 'খসড়া সেভ হয়েছে'); },
    onError: (e: Error) => toast.error(e.message),
  });

  const sel = content?.blocks.find((b) => b.id === selected) || null;
  const touch = () => setDirty(true);
  const setBlocks = (fn: (b: Block[]) => Block[]) => { setContent((c) => (c ? { ...c, blocks: fn(c.blocks) } : c)); touch(); };
  const patch = (bid: string, u: Partial<Block>) => setBlocks((bs) => bs.map((b) => (b.id === bid ? { ...b, ...u } : b)));
  const setTheme = (u: Partial<LandingTheme>) => { setContent((c) => (c ? { ...c, theme: { ...c.theme, ...u } } : c)); touch(); };
  const setP = (u: Partial<LandingPage>) => { setPage((p) => (p ? { ...p, ...u } : p)); touch(); };
  const ids = useMemo(() => (content?.blocks ?? []).map((b) => b.id), [content]);

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return;
    setBlocks((bs) => {
      const from = bs.findIndex((b) => b.id === e.active.id); let to = bs.findIndex((b) => b.id === e.over!.id);
      if (bs[to]?.type === 'checkout') to = Math.max(0, to - 1);
      return arrayMove(bs, from, to);
    });
  };
  const move = (bid: string, d: -1 | 1) => setBlocks((bs) => {
    const i = bs.findIndex((b) => b.id === bid); const j = i + d;
    if (j < 0 || j >= bs.length || bs[j].type === 'checkout') return bs;
    return arrayMove(bs, i, j);
  });
  const add = (t: BlockType) => {
    const nb = defaultBlock(t);
    setBlocks((bs) => { const ci = bs.findIndex((b) => b.type === 'checkout'); const at = ci < 0 ? bs.length : ci; return [...bs.slice(0, at), nb, ...bs.slice(at)]; });
    setSelected(nb.id); setAdding(false);
  };
  const copyBlock = (b: Block) => { const nb = { ...structuredClone(b), id: uid() }; setBlocks((bs) => { const i = bs.findIndex((x) => x.id === b.id); return [...bs.slice(0, i + 1), nb, ...bs.slice(i + 1)]; }); setSelected(nb.id); };
  const applyTemplate = (key: string) => {
    const t = TEMPLATES.find((x) => x.key === key)!;
    if (!confirm('টেমপ্লেট বদলালে বর্তমান ব্লকগুলো মুছে নতুন টেমপ্লেটের ব্লক বসবে। এগিয়ে যাবেন?')) return;
    setContent(contentFromTemplate(t)); setPage((p) => (p ? { ...p, template_key: key } : p)); setSelected(null); touch(); setTplOpen(false);
  };

  if (isLoading || !page || !content) return <AdminLayout><Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin" /></AdminLayout>;
  const isHtml = page.mode === 'html';
  const link = `${getPublicOrigin()}/lp/${page.slug}`;

  return (
    <AdminLayout>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button variant="ghost" size="icon" onClick={() => { if (!dirty || confirm('সেভ না করা পরিবর্তন হারাবে। বের হবেন?')) nav('/admin/landing-pages'); }}><ArrowLeft className="h-4 w-4" /></Button>
        <Input className="h-9 max-w-xs font-semibold" value={page.title} onChange={(e) => setP({ title: e.target.value })} />
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${page.status === 'published' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{page.status === 'published' ? 'চালু' : 'খসড়া'}</span>
        {dirty && <span className="text-xs text-amber-600">সেভ করা হয়নি</span>}
        <div className="ml-auto flex flex-wrap gap-2">
          {!isHtml && <Button variant="outline" size="sm" onClick={() => setMobile(true)} disabled={dirty}><Smartphone className="mr-1 h-4 w-4" />মোবাইল</Button>}
          <Button variant="outline" size="sm" onClick={() => { navigator.clipboard?.writeText(link); toast.success('লিংক কপি হয়েছে'); }}><Copy className="mr-1 h-4 w-4" />লিংক</Button>
          <Button variant="outline" size="sm" asChild><a href={`/lp/${page.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="mr-1 h-4 w-4" />খুলুন</a></Button>
          <Button variant="outline" size="sm" disabled={save.isPending} onClick={() => save.mutate('draft')}>খসড়া রাখুন</Button>
          <Button size="sm" disabled={save.isPending} onClick={() => save.mutate(page.status === 'published' ? 'published' : undefined)}>{save.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}সেভ</Button>
          {page.status !== 'published' && <Button size="sm" className="bg-green-600 hover:bg-green-700" disabled={save.isPending || !page.product_id} title={page.product_id ? '' : 'আগে প্রোডাক্ট বেছে নিন'} onClick={() => save.mutate('published')}>চালু করুন</Button>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
        <div className="space-y-3 lg:max-h-[calc(100vh-170px)] lg:overflow-y-auto lg:pr-1">
          <Tabs defaultValue="blocks">
            <TabsList className="grid w-full grid-cols-3"><TabsTrigger value="blocks">ব্লক</TabsTrigger><TabsTrigger value="design">ডিজাইন</TabsTrigger><TabsTrigger value="settings">সেটিংস</TabsTrigger></TabsList>

            <TabsContent value="blocks" className="space-y-3">
              {isHtml ? <p className="rounded-md border p-3 text-sm text-muted-foreground">এই পেজ HTML মোডে আছে। “সেটিংস” থেকে বিল্ডার মোডে ফিরতে পারবেন।</p> : (
                <>
                  <div className="flex gap-2"><Button size="sm" className="flex-1" onClick={() => setAdding(true)}><Plus className="mr-1 h-4 w-4" />ব্লক যোগ</Button><Button size="sm" variant="outline" onClick={() => setTplOpen(true)}>টেমপ্লেট</Button></div>
                  <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                    <SortableContext items={ids} strategy={verticalListSortingStrategy}>
                      <div className="space-y-1.5">{content.blocks.map((b) => <Row key={b.id} b={b} active={selected === b.id} onSelect={() => { setSelected(b.id); document.getElementById(`blk-${b.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }} />)}</div>
                    </SortableContext>
                  </DndContext>
                  {sel && (
                    <div className="space-y-3 rounded-lg border p-3">
                      <div className="flex items-center justify-between"><p className="font-semibold">{BLOCK_LABELS[sel.type]}</p>
                        <div className="flex gap-1">
                          {sel.type !== 'checkout' && <>
                            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => move(sel.id, -1)}><ArrowUp className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => move(sel.id, 1)}><ArrowDown className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => copyBlock(sel)}><Copy className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => { setBlocks((bs) => bs.filter((b) => b.id !== sel.id)); setSelected(null); }}><Trash2 className="h-4 w-4" /></Button></>}
                        </div></div>
                      {BLOCK_VARIANTS[sel.type] && (
                        <div><Label>লেআউট</Label><div className="mt-1 flex flex-wrap gap-1.5">{BLOCK_VARIANTS[sel.type]!.map((v) => <Button key={v.key} type="button" size="sm" variant={sel.variant === v.key ? 'default' : 'outline'} onClick={() => patch(sel.id, { variant: v.key })}>{v.label}</Button>)}</div></div>)}
                      {sel.type === 'checkout' && <p className="text-xs text-muted-foreground">চেকআউট ব্লক সবসময় পেজের নিচে থাকে ও সরানো যায় না। এটা দোকানের আসল অর্ডার ফর্মই খোলে (ফ্রি ডেলিভারি, অফার, ট্র্যাকিং সব একই)।</p>}
                      <PropsEditor props={sel.props} onChange={(p) => patch(sel.id, { props: p })} />
                    </div>)}
                </>)}
            </TabsContent>

            <TabsContent value="design" className="space-y-3">
              <ColorInput label="ব্যাকগ্রাউন্ড" value={content.theme.bg} onChange={(v) => setTheme({ bg: v })} />
              <ColorInput label="কার্ড / সারফেস" value={content.theme.surface} onChange={(v) => setTheme({ surface: v })} />
              <ColorInput label="লেখা" value={content.theme.text} onChange={(v) => setTheme({ text: v })} />
              <ColorInput label="বাটন / হাইলাইট" value={content.theme.accent} onChange={(v) => setTheme({ accent: v })} />
              <ColorInput label="বাটনের লেখা" value={content.theme.accentText} onChange={(v) => setTheme({ accentText: v })} />
              <ColorInput label="গাঢ় সেকশন" value={content.theme.deep} onChange={(v) => setTheme({ deep: v })} />
              <div><Label>ফন্ট</Label><Select value={content.theme.font} onValueChange={(v) => setTheme({ font: v as LandingTheme['font'] })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="hind">সাধারণ (হিন্দ সিলিগুড়ি)</SelectItem><SelectItem value="serif">সেরিফ (গম্ভীর)</SelectItem><SelectItem value="sans">সিস্টেম</SelectItem></SelectContent></Select></div>
              <div><Label>কোণা গোল: {content.theme.radius}px</Label><input type="range" min={0} max={32} value={content.theme.radius} onChange={(e) => setTheme({ radius: Number(e.target.value) })} className="w-full" /></div>
              <div className="flex items-center justify-between"><Label>ডার্ক পেজ</Label><Switch checked={!!content.theme.dark} onCheckedChange={(v) => setTheme({ dark: v })} /></div>
            </TabsContent>

            <TabsContent value="settings" className="space-y-3">
              <div><Label>প্রোডাক্ট</Label><Select value={page.product_id || ''} onValueChange={(v) => setP({ product_id: v })}><SelectTrigger><SelectValue placeholder="বেছে নিন" /></SelectTrigger><SelectContent>{products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name_en}</SelectItem>)}</SelectContent></Select></div>
              <div><Label>ঠিকানা</Label><Input value={page.slug} onChange={(e) => setP({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} /><p className="mt-1 break-all text-xs text-muted-foreground">{link}</p></div>
              <div className="flex items-center justify-between rounded-md border p-3"><div><p className="text-sm font-semibold">নিজের HTML কোড বসাবো</p><p className="text-xs text-muted-foreground">AI দিয়ে বানানো HTML পেস্ট করার মোড</p></div>
                <Switch checked={isHtml} onCheckedChange={(v) => setP({ mode: v ? 'html' : 'builder' })} /></div>
              {isHtml && <div><Label>HTML কোড</Label><Textarea rows={12} className="font-mono text-xs" value={html} onChange={(e) => { setHtml(e.target.value); touch(); }} placeholder="<section>…</section>" /><p className="mt-1 text-xs text-muted-foreground">অর্ডার বাটনে <code>data-order</code> লিখলে বা লিংক <code>#order</code> দিলে নিচের আসল অর্ডার ফর্মে নিয়ে যাবে। পেজের নিচে চেকআউট নিজে থেকেই বসবে। কোড আলাদা সুরক্ষিত ফ্রেমে চলে।</p></div>}
              <div className="space-y-2 rounded-md border p-3"><p className="text-sm font-semibold">সার্চ ও শেয়ার</p>
                <div><Label>টাইটেল</Label><Input value={page.seo_title || ''} onChange={(e) => setP({ seo_title: e.target.value })} /></div>
                <div><Label>বিবরণ</Label><Textarea rows={2} value={page.seo_description || ''} onChange={(e) => setP({ seo_description: e.target.value })} /></div>
                <div className="flex items-center justify-between"><Label>সার্চ ইঞ্জিনে দেখাবে না</Label><Switch checked={page.noindex} onCheckedChange={(v) => setP({ noindex: v })} /></div></div>
            </TabsContent>
          </Tabs>
        </div>

        <div className="min-w-0 overflow-hidden rounded-xl border bg-white shadow-sm lg:max-h-[calc(100vh-170px)] lg:overflow-y-auto">
          {isHtml ? (<><CustomHtmlFrame html={html} /><div className="p-6"><LandingCheckout product={product} title="অর্ডার করুন" /></div></>)
            : <LandingRenderer content={content} product={product ?? null} edit selectedId={selected} onSelect={setSelected} />}
          {!page.product_id && <p className="p-3 text-center text-xs text-amber-700">“সেটিংস” থেকে প্রোডাক্ট বেছে নিলে আসল দাম ও ছবি দেখাবে।</p>}
        </div>
      </div>

      <Dialog open={adding} onOpenChange={setAdding}><DialogContent><DialogHeader><DialogTitle>কোন ব্লক যোগ করবেন?</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-2">{ADDABLE.map((t) => <Button key={t} variant="outline" className="h-auto justify-start whitespace-normal py-3 text-left" onClick={() => add(t)}>{BLOCK_LABELS[t]}</Button>)}</div></DialogContent></Dialog>

      <Dialog open={tplOpen} onOpenChange={setTplOpen}><DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto"><DialogHeader><DialogTitle>টেমপ্লেট বদলান</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">{TEMPLATES.map((t) => (
          <button key={t.key} type="button" onClick={() => applyTemplate(t.key)} className={`rounded-xl border p-3 text-left hover:border-primary ${page.template_key === t.key ? 'border-primary' : ''}`}>
            <div className="mb-2 flex h-12 overflow-hidden rounded-lg border">{[t.theme.bg, t.theme.surface, t.theme.accent, t.theme.deep].map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</div>
            <p className="font-semibold">{t.name}</p><p className="text-xs text-muted-foreground">{t.hint}</p></button>))}</div></DialogContent></Dialog>

      <Dialog open={mobile} onOpenChange={setMobile}><DialogContent className="max-w-[430px] p-2"><DialogHeader className="px-2 pt-2"><DialogTitle>মোবাইল প্রিভিউ (সেভ করা অবস্থা)</DialogTitle></DialogHeader>
        <iframe title="মোবাইল প্রিভিউ" src={`/lp/${page.slug}`} className="h-[75vh] w-full rounded-lg border" /></DialogContent></Dialog>
      <p className="mt-2 text-center text-xs text-muted-foreground"><Link to="/admin/landing-pages" className="underline">সব পেজ</Link></p>
    </AdminLayout>
  );
}
