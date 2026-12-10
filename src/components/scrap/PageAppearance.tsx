import { useRef, useState } from 'react';
import { ImagePlus, SmilePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { fileToDataUrl } from '@/lib/chart-image';
import { updatePageDetails } from '@/lib/workspace';
import { toast } from 'sonner';

export function PageAppearance({ id, icon, cover, owner }: { id: string; icon?: string; cover?: string; owner: boolean }) {
  const [currentIcon, setCurrentIcon] = useState(icon || '');
  const [currentCover, setCurrentCover] = useState(cover || '');
  const file = useRef<HTMLInputElement>(null);
  const save = async (patch: { icon?: string; cover?: string }) => {
    try { await updatePageDetails(id, patch); if (patch.icon !== undefined) setCurrentIcon(patch.icon); if (patch.cover !== undefined) setCurrentCover(patch.cover); } catch { toast.error("Couldn't update this page."); }
  };
  if (!owner && !currentCover && !currentIcon) return null;
  return <>
    {currentCover && <div className="relative -mx-6 -mt-10 mb-8 h-40 overflow-hidden rounded-t-3xl sm:-mx-12"><img src={currentCover} alt="Page cover" className="h-full w-full object-cover" />{owner && <Button variant="secondary" size="icon" aria-label="Remove cover" onClick={() => void save({ cover: '' })} className="absolute top-3 right-3"><X /></Button>}</div>}
    {owner && <div className="no-print mb-3 flex h-8 items-center gap-1 opacity-60 transition-opacity hover:opacity-100 focus-within:opacity-100">
      <Popover><PopoverTrigger asChild><Button variant="ghost" size="sm"><SmilePlus />{currentIcon ? 'Change icon' : 'Add icon'}</Button></PopoverTrigger><PopoverContent className="w-64"><div className="grid grid-cols-8 gap-1">{['📄','📝','💡','📚','✨','🌿','🎯','🧠','❤️','🚀','🎨','🎵','🏔️','☕','🗂️','✅'].map(value => <button key={value} type="button" onClick={() => void save({ icon: value })} className="rounded-lg p-1.5 text-xl hover:bg-accent">{value}</button>)}</div>{currentIcon && <Button variant="ghost" className="mt-2 w-full" onClick={() => void save({ icon: '' })}>Remove icon</Button>}</PopoverContent></Popover>
      <Button variant="ghost" size="sm" onClick={() => file.current?.click()}><ImagePlus />{currentCover ? 'Change cover' : 'Add cover'}</Button>
      <input ref={file} hidden type="file" accept="image/*" onChange={async e => { const selected = e.target.files?.[0]; if (selected) await save({ cover: await fileToDataUrl(selected) }); }} />
    </div>}
    {currentIcon && <div className="mb-2 text-5xl" aria-label="Page icon">{currentIcon}</div>}
  </>;
}
