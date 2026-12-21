import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { CURRENCIES, type CurrencyCode } from "../config/currencies";
import { availableLanguages, setLanguage } from "../i18n";
import { SettingsIcon } from "./icons";

interface Props { currency: CurrencyCode; onCurrency(c: CurrencyCode): void }

export function SettingsMenu({ currency, onCurrency }: Props) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const lang = i18n.resolvedLanguage ?? i18n.language;
  const names = new Intl.DisplayNames(lang, { type: "currency" });

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); button.current?.focus(); }
    };
    const onDown = (e: Event) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open]);

  return (
    <div className="settings" ref={wrap}>
      <button type="button" ref={button} className="tool" title={t("settings.title")} aria-label={t("settings.title")}
        aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(o => !o)}><SettingsIcon /></button>
      {open && (
        <div className="settings-panel" id={id}>
          <label>{t("settings.language")}
            <select name="language" value={lang} onChange={e => setLanguage(e.target.value)}>
              {availableLanguages().map(l => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </label>
          <label>{t("settings.currency")}
            <select name="currency" value={currency} onChange={e => onCurrency(e.target.value as CurrencyCode)}>
              {CURRENCIES.map(c => <option key={c} value={c}>{c} – {names.of(c)}</option>)}
            </select>
          </label>
        </div>
      )}
    </div>
  );
}
