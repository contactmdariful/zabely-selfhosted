import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { HomepageSection } from '@/hooks/useHomepageSections';
import { Save } from 'lucide-react';

interface SectionEditModalProps {
  section: HomepageSection | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (id: string, updates: Partial<HomepageSection>) => Promise<void>;
  isSaving: boolean;
}

const SectionEditModal = ({ section, open, onOpenChange, onSave, isSaving }: SectionEditModalProps) => {
  const [formData, setFormData] = useState({
    title_en: '',
    subtitle_en: '',
  });

  useEffect(() => {
    if (section) {
      setFormData({
        title_en: section.title_en || '',
        subtitle_en: section.subtitle_en || '',
      });
    }
  }, [section]);

  const handleSave = async () => {
    if (!section) return;
    await onSave(section.id, formData);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Edit Section: {section?.section_key}</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="title_en">Title</Label>
            <Input
              id="title_en"
              value={formData.title_en}
              onChange={(e) => setFormData({ ...formData, title_en: e.target.value })}
              placeholder="Section title"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="subtitle_en">Subtitle</Label>
            <Input
              id="subtitle_en"
              value={formData.subtitle_en}
              onChange={(e) => setFormData({ ...formData, subtitle_en: e.target.value })}
              placeholder="Section subtitle"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            <Save className="h-4 w-4 mr-2" />
            {isSaving ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default SectionEditModal;
