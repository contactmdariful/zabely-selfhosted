import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Eye, EyeOff, PlugZap } from 'lucide-react';
import { COURIER_CATALOG, buildCourierConfig, parseCourierConfig, randomSecret, specFor } from '@/lib/courierFields';
import { testCourierConnection } from '@/lib/courierTest';

interface Courier {
  id: string;
  name: string;
  code: string;
  api_key: string | null;
  api_secret: string | null;
  config?: unknown;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface CourierFormProps {
  open: boolean;
  onClose: () => void;
  courier: Courier | null;
  presetCode?: string;
}

const COURIER_PRESETS = [...COURIER_CATALOG.map(({ code, name }) => ({ code, name })), { code: 'custom', name: 'Custom' }];

const CourierForm = ({ open, onClose, courier, presetCode }: CourierFormProps) => {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [selectedPreset, setSelectedPreset] = useState<string>('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showApiSecret, setShowApiSecret] = useState(false);
  const [extra, setExtra] = useState<Record<string, string>>({});
  const [sandbox, setSandbox] = useState(false);
  const [testing, setTesting] = useState(false);
  const spec = specFor(code || selectedPreset);

  useEffect(() => {
    if (courier) {
      setName(courier.name);
      setCode(courier.code);
      setApiKey(courier.api_key || '');
      setApiSecret(courier.api_secret || '');
      setIsActive(courier.is_active);
      const cfg = parseCourierConfig(courier.config);
      setExtra(cfg.values);
      setSandbox(cfg.sandbox);

      const preset = COURIER_PRESETS.find(p => p.code === courier.code.toLowerCase());
      setSelectedPreset(preset ? preset.code : 'custom');
    } else {
      setName('');
      setCode('');
      setApiKey('');
      setApiSecret('');
      setIsActive(true);
      setExtra({});
      setSandbox(false);
      setSelectedPreset('');
      const pre = presetCode ? COURIER_PRESETS.find((p) => p.code === presetCode) : undefined;
      if (pre) {
        setSelectedPreset(pre.code);
        setName(pre.name);
        setCode(pre.code);
      }
    }
    setShowApiKey(false);
    setShowApiSecret(false);
  }, [courier, open, presetCode]);

  const handlePresetChange = (presetCode: string) => {
    setSelectedPreset(presetCode);
    if (presetCode !== 'custom') {
      const preset = COURIER_PRESETS.find(p => p.code === presetCode);
      if (preset) {
        setName(preset.name);
        setCode(preset.code);
      }
    } else {
      if (!courier) {
        setName('');
        setCode('');
      }
    }
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      const courierData = {
        name,
        code: code.toLowerCase(),
        api_key: apiKey || null,
        api_secret: apiSecret || null,
        config: buildCourierConfig(extra, sandbox),
        is_active: isActive,
      };

      if (courier) {
        const { error } = await supabase
          .from('couriers')
          .update(courierData)
          .eq('id', courier.id);
        if (error) throw error;
      } else {
        // Check for duplicate code
        const { data: existing } = await supabase
          .from('couriers')
          .select('id')
          .eq('code', code.toLowerCase())
          .maybeSingle();

        if (existing) {
          throw new Error('A courier with this code already exists');
        }

        const { error } = await supabase.from('couriers').insert(courierData);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-couriers'] });
      toast({ title: courier ? 'Courier updated successfully' : 'Courier added successfully' });
      onClose();
    },
    onError: (error) => {
      toast({ title: 'Error saving courier', description: error.message, variant: 'destructive' });
    },
  });

  const testConnection = async () => {
    if (!courier) return;
    setTesting(true);
    const r = await testCourierConnection(courier.code);
    toast(r.ok ? { title: 'সংযোগ ঠিক আছে', description: r.message } : { title: 'সংযোগ হয়নি', description: r.message, variant: 'destructive' });
    setTesting(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !code.trim()) {
      toast({ title: 'Please fill in all required fields', variant: 'destructive' });
      return;
    }
    saveMutation.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{courier ? 'Edit Courier' : 'Add Courier'}</DialogTitle>
          <DialogDescription>
            Configure courier integration for order delivery
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!courier && (
            <div className="space-y-2">
              <Label htmlFor="preset">Courier Service</Label>
              <Select value={selectedPreset} onValueChange={handlePresetChange}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a courier service" />
                </SelectTrigger>
                <SelectContent>
                  {COURIER_PRESETS.map((preset) => (
                    <SelectItem key={preset.code} value={preset.code}>
                      {preset.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="name">Display Name *</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Pathao"
                disabled={selectedPreset !== 'custom' && !courier}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="code">Code *</Label>
              <Input
                id="code"
                value={code}
                onChange={(e) => setCode(e.target.value.toLowerCase())}
                placeholder="pathao"
                disabled={selectedPreset !== 'custom' && !courier}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="api-key">{spec.keyLabel}</Label>
            <div className="relative">
              <Input
                id="api-key"
                type={showApiKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Enter API key"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full px-3"
                onClick={() => setShowApiKey(!showApiKey)}
              >
                {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          </div>

          {spec.secretLabel !== null && (
          <div className="space-y-2">
            <Label htmlFor="api-secret">{spec.secretLabel}</Label>
            <div className="relative">
              <Input
                id="api-secret"
                type={showApiSecret ? 'text' : 'password'}
                value={apiSecret}
                onChange={(e) => setApiSecret(e.target.value)}
                placeholder="Enter API secret"
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="absolute right-0 top-0 h-full px-3"
                onClick={() => setShowApiSecret(!showApiSecret)}
              >
                {showApiSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
          </div>
          )}

          {spec.extra.map((f) => (
            <div key={f.key} className="space-y-2">
              <Label htmlFor={`x-${f.key}`}>{f.label}</Label>
              <Input
                id={`x-${f.key}`}
                type={f.secret && f.key !== 'webhook_secret' ? 'password' : 'text'}
                autoComplete="off"
                value={extra[f.key] ?? ''}
                onChange={(e) => setExtra((prev) => ({ ...prev, [f.key]: e.target.value }))}
                placeholder={f.placeholder}
              />
              {f.key === 'webhook_secret' && (
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setExtra((prev) => ({ ...prev, webhook_secret: randomSecret() }))}>
                    Generate
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={!extra.webhook_secret}
                    onClick={() => {
                      navigator.clipboard.writeText(extra.webhook_secret ?? '');
                      toast({ title: 'Secret copied' });
                    }}
                  >
                    Copy
                  </Button>
                </div>
              )}
              {f.help && <p className="text-xs text-muted-foreground">{f.help}</p>}
            </div>
          ))}

          {spec.sandbox && (
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div>
                <Label htmlFor="sandbox" className="font-medium">Sandbox (টেস্ট মোড)</Label>
                <p className="text-sm text-muted-foreground">অন করলে কুরিয়ারের টেস্ট সার্ভারে যাবে, আসল পার্সেল হবে না</p>
              </div>
              <Switch id="sandbox" checked={sandbox} onCheckedChange={setSandbox} />
            </div>
          )}

          <div className="flex items-center justify-between rounded-lg border p-4">
            <div>
              <Label htmlFor="is-active" className="font-medium">
                Active
              </Label>
              <p className="text-sm text-muted-foreground">
                Enable this courier for order assignments
              </p>
            </div>
            <Switch
              id="is-active"
              checked={isActive}
              onCheckedChange={setIsActive}
            />
          </div>

          <DialogFooter>
            {courier && (
              <Button type="button" variant="secondary" onClick={testConnection} disabled={testing}>
                {testing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlugZap className="mr-2 h-4 w-4" />}
                Test Connection
              </Button>
            )}
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={saveMutation.isPending}>
              {saveMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {courier ? 'Update' : 'Add'} Courier
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default CourierForm;
