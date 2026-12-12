import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, ExternalLink, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import AdminLayout from '@/components/admin/AdminLayout';
import AdminPageHeader from '@/components/admin/AdminPageHeader';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { landingApi } from '@/lib/landingPages';
import { BLANK_TEMPLATE, TEMPLATES, contentFromTemplate } from '@/lib/lp/presets';
import Render from '@/components/landing/v2/Render';
import { ScaledPreview, MOCK_PRODUCT } from '@/components/landing/editor/TemplatePreview';
import { useProduct } from '@/hooks/useProducts';
import { getPublicOrigin } from '@/lib/utils';

export const useAdminProducts = () => useQuery({
  queryKey: ['admin-lp-products'],
  queryFn: async () => {
    const { data, error } = await supabase.from('products').select('id,name_en,slug').order('name_en').limit(500);
    if (error) throw error;
    return (data || []) as { id: string; name_en: string; slug: string }[];
  },
});

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export function NewPageDialog({ open, onClose, initialTpl = 'classic' }: { open: boolean; onClose: () => void; initialTpl?: string }) {
  const nav = useNavigate();
  const { data: products = [] } = useAdminProducts();
  const [tpl, setTpl] = useState(initialTpl);
  useEffect(() => { if (open) setTpl(initialTpl); }, [open, initialTpl]);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [productId, setProductId] = useState('');
  const create = useMutation({
    mutationFn: async () => {
      const prod = products.find((p) => p.id === productId);
      const res = await landingApi.save({
        title: title.trim(), slug: slug || slugify(title) || slugify(prod?.slug || '') || `page-${Date.now().toString(36)}`,
        product_id: productId || null, template_key: tpl, mode: 'builder', status: 'draft', content: contentFromTemplate(tpl) as any,
      });
      return res.page;
    },
    onSuccess: (p) => { toast.success('Page created'); nav(`/admin/landing-pages/${p.id}`); },
    onError: (e: Error) => toast.error(e.message),
  });
  const prod = products.find((p) => p.id === productId);
  const { data: realProduct } = useProduct(prod?.slug || '');
  const preview = realProduct || MOCK_PRODUCT;
  const [full, setFull] = useState<string | null>(null);
  const [fullMobile, setFullMobile] = useState(false);
  const all = [...TEMPLATES, BLANK_TEMPLATE];
  return (
    <>
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto">
        <DialogHeader><DialogTitle>New landing page</DialogTitle></DialogHeader>
        <div className="grid gap-3 sm:grid-cols-3">
          <div><Label>Page name</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Honey offer page" /></div>
          <div><Label>URL</Label><Input value={slug} onChange={(e) => setSlug(slugify(e.target.value))} placeholder={slugify(title) || 'honey-offer'} /><p className="mt-1 text-xs text-muted-foreground">/lp/{slug || slugify(title) || '…'}</p></div>
          <div><Label>Product</Label>
            <Select value={productId} onValueChange={setProductId}><SelectTrigger><SelectValue placeholder="Choose a product" /></SelectTrigger>
              <SelectContent>{products.map((p) => <SelectItem key={p.id} value={p.id}>{p.name_en}</SelectItem>)}</SelectContent></Select></div>
        </div>
        <div>
          <Label>Choose a template <span className="font-normal text-muted-foreground">(everything in it can be edited afterwards)</span></Label>
          <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {all.map((t) => (
              <div key={t.key} className={`overflow-hidden rounded-xl border bg-card transition ${tpl === t.key ? 'border-primary ring-2 ring-primary' : 'hover:border-primary/50'}`}>
                <button type="button" onClick={() => setTpl(t.key)} className="block w-full text-left">
                  <ScaledPreview content={contentFromTemplate(t.key)} product={preview} height={230} className="border-b" />
                  <div className="p-3"><p className="font-semibold">{t.name}</p><p className="line-clamp-2 text-xs text-muted-foreground">{t.description}</p></div>
                </button>
                <div className="flex gap-2 px-3 pb-3"><Button type="button" size="sm" variant="outline" className="h-7 flex-1 text-xs" onClick={() => setFull(t.key)}>Preview</Button></div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={!title.trim() || create.isPending} onClick={() => create.mutate()}>{create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Create page</Button>
        </div>
      </DialogContent>
    </Dialog>
    <Dialog open={!!full} onOpenChange={(o) => !o && setFull(null)}>
      <DialogContent className="flex max-h-[94vh] max-w-5xl flex-col">
        <DialogHeader><DialogTitle className="flex items-center gap-3">Template preview
          <span className="flex gap-1"><Button size="sm" variant={fullMobile ? 'outline' : 'default'} onClick={() => setFullMobile(false)}>Desktop</Button><Button size="sm" variant={fullMobile ? 'default' : 'outline'} onClick={() => setFullMobile(true)}>Mobile</Button></span>
          <Button size="sm" className="ml-auto" onClick={() => { if (full) setTpl(full); setFull(null); }}>Use this template</Button></DialogTitle></DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border bg-muted/40 p-2">
          {full && <div style={{ width: fullMobile ? 390 : '100%', margin: '0 auto' }}><Render content={contentFromTemplate(full)} product={preview} /></div>}
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}

export default function LandingPages() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const creating = params.get('new') === '1';
  const startTpl = [...TEMPLATES, BLANK_TEMPLATE].some((t) => t.key === params.get('tpl')) ? params.get('tpl')! : 'classic';
  const setCreating = (on: boolean) => setParams(on ? { new: '1' } : {}, { replace: true });
  const { data, isLoading } = useQuery({ queryKey: ['admin-landing-pages'], queryFn: landingApi.list });
  const { data: products = [] } = useAdminProducts();
  const refresh = () => qc.invalidateQueries({ queryKey: ['admin-landing-pages'] });
  const dup = useMutation({ mutationFn: landingApi.duplicate, onSuccess: () => { toast.success('Duplicated'); refresh(); }, onError: (e: Error) => toast.error(e.message) });
  const del = useMutation({ mutationFn: landingApi.remove, onSuccess: () => { toast.success('Deleted'); refresh(); }, onError: (e: Error) => toast.error(e.message) });
  const url = (slug: string) => `${getPublicOrigin()}/lp/${slug}`;

  return (
    <AdminLayout>
      <AdminPageHeader title="Landing pages" description="A separate order page for a product. Use the page link in your ad.">
        <Button onClick={() => setCreating(true)}><Plus className="mr-2 h-4 w-4" />New page</Button>
      </AdminPageHeader>
      {isLoading ? <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin" /> : (data?.pages.length ?? 0) === 0 ? (
        <Card><CardContent className="py-12 text-center text-muted-foreground">No pages yet. Press “New page” and pick a template.</CardContent></Card>
      ) : (
        <div className="grid gap-3">
          {data!.pages.map((p) => (
            <Card key={p.id}><CardContent className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.title}</p>
                <p className="truncate text-xs text-muted-foreground">/lp/{p.slug} · {products.find((x) => x.id === p.product_id)?.name_en || 'No product'} · {p.views} visits</p>
              </div>
              <Badge variant={p.status === 'published' ? 'default' : 'secondary'}>{p.status === 'published' ? 'Live' : 'Draft'}</Badge>
              <div className="flex gap-1">
                <Button size="icon" variant="outline" title="Copy link" onClick={() => { navigator.clipboard?.writeText(url(p.slug)); toast.success('Link copied'); }}><Copy className="h-4 w-4" /></Button>
                <Button size="icon" variant="outline" title="Open" asChild><a href={`/lp/${p.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a></Button>
                <Button size="icon" variant="outline" title="Edit" onClick={() => nav(`/admin/landing-pages/${p.id}`)}><Pencil className="h-4 w-4" /></Button>
                <Button size="icon" variant="outline" title="Duplicate" onClick={() => dup.mutate(p.id)}><Copy className="h-4 w-4 opacity-50" /></Button>
                <Button size="icon" variant="outline" title="Delete" onClick={() => { if (confirm(`Delete “${p.title}”?`)) del.mutate(p.id); }}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}
      <NewPageDialog open={creating} initialTpl={startTpl} onClose={() => setCreating(false)} />
    </AdminLayout>
  );
}
