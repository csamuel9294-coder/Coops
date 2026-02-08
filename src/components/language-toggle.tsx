"use client";

import { useLanguage } from "./language-provider";
import { Switch } from "./ui/switch";
import { Label } from "./ui/label";

export function LanguageToggle() {
  const { lang, setLang } = useLanguage();

  return (
    <div className="flex items-center gap-3 bg-white/10 px-3 py-1.5 rounded-full border border-white/10">
      <Label 
        className={`text-[10px] uppercase font-bold tracking-wider cursor-pointer transition-colors ${lang === 'en' ? 'text-primary' : 'text-white/40'}`}
        onClick={() => setLang('en')}
      >
        English
      </Label>
      <Switch 
        checked={lang === 'es'} 
        onCheckedChange={(checked) => setLang(checked ? 'es' : 'en')}
        className="data-[state=checked]:bg-primary"
      />
      <Label 
        className={`text-[10px] uppercase font-bold tracking-wider cursor-pointer transition-colors ${lang === 'es' ? 'text-primary' : 'text-white/40'}`}
        onClick={() => setLang('es')}
      >
        Spanish
      </Label>
    </div>
  );
}
