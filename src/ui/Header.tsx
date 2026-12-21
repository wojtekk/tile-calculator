import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useHelp } from "./help/HelpContext";
import { msgId } from "../engine/msg";
import type { Msg } from "../engine/types";
import type { CurrencyCode } from "../config/currencies";
import { SettingsMenu } from "./SettingsMenu";
import { ExportIcon, HelpIcon, ImportIcon, NewProjectIcon } from "./icons";

interface Props { onImport(file: File): void; onExport(): void; onNew(): void; errors: Msg[]; currency: CurrencyCode; onCurrency(c: CurrencyCode): void }

export function Header({ onImport, onExport, onNew, errors, currency, onCurrency }: Props) {
  const { t } = useTranslation();
  const file = useRef<HTMLInputElement>(null);
  const { open } = useHelp();
  return (
    <>
      <div className="brand">
        <h1>{t("app.title")}</h1>
        <div className="file">
          <button type="button" className="tool" title={t("header.importTitle")} aria-label={t("header.importLabel")} onClick={() => file.current?.click()}><ImportIcon /></button>
          <button type="button" className="tool" title={t("header.exportTitle")} aria-label={t("header.exportLabel")} onClick={onExport}><ExportIcon /></button>
          <button type="button" className="tool" title={t("header.new")} aria-label={t("header.new")} onClick={onNew}><NewProjectIcon /></button>
          <button type="button" className="tool" title={t("header.helpTitle")} aria-label={t("header.helpLabel")} onClick={() => open("top")}><HelpIcon /></button>
          <SettingsMenu currency={currency} onCurrency={onCurrency} />
          <input ref={file} type="file" accept="application/json,.json" className="visually-hidden-input"
            onChange={e => {
              const f = e.target.files?.[0];
              e.target.value = ""; // allow importing the same file again
              if (f) onImport(f);
            }} />
        </div>
      </div>
      {errors.map(m => <div key={msgId(m)} className="banner" role="alert">{t(m.key, m.params ?? {})}</div>)}
    </>
  );
}
