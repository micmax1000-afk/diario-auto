import { useEffect, useState, type ReactNode } from "react";
import { App as CapacitorApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useTranslation } from "react-i18next";
import { useAppSettings } from "../contexts/AppSettingsContext";
import { CURRENCIES, MILES_ENABLED } from "../utils/settings";
import { ACCENTS, getStoredAccent, getStoredTextSize, setAccent, setTextSize, type Accent, type TextSize, type ThemeMode } from "../utils/theme";
import { SUPPORTED_LANGUAGES, changeLanguage } from "../i18n";
import { isGoogleDriveConfigured } from "../services/googleDrive/config";
import QuickEntryHeader from "./QuickEntryHeader";
import DisclaimerScreen from "./DisclaimerGate";
import ReportProblemPanel from "./ReportProblemPanel";
import { PRIVACY_URL, TERMS_URL } from "../utils/links";
import {
  disableNotifications,
  enableNotificationsDetailed,
  isNotificationSupported,
  notificationsShownAsOn,
  onNotificationsChange,
  openNotificationSettings,
} from "../utils/notifications";

interface Props {
  onClose: () => void;
  onOpenBackup: () => void;
  themeMode: ThemeMode;
  onThemeMode: (mode: ThemeMode) => void;
  /** Titolo della schermata (il Menu della Home) e sezioni da mostrare prima delle impostazioni. */
  title?: string;
  beforeList?: ReactNode;
}

type RowId = "language" | "units" | "theme" | "notifications" | "report" | null;


const ROW_ICONS: Record<string, string> = {
  language: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 0c2.5 2.7 4 6.2 4 10s-1.5 7.3-4 10m0-20c-2.5 2.7-4 6.2-4 10s1.5 7.3 4 10M2.5 9h19M2.5 15h19",
  units: "M4 7h16M4 12h16M4 17h10",
  theme: "M12 3a9 9 0 1 0 9 9c0-.5-.05-1-.14-1.45A5.5 5.5 0 0 1 12 3z",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9zM13.73 21a2 2 0 0 1-3.46 0",
  tire: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 3.5a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm5.5 5.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0zm-8-1a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm2.5 4.5a1 1 0 1 1 2 0 1 1 0 0 1-2 0zM12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z",
  calendar: "M7 3v3M17 3v3M4 8h16M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z",
  route: "M4 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm16-16a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM6 18C6 12 10 12 12 9s4-3 4-3M8 20h8a2 2 0 0 0 2-2v-1",
  backup: "M12 4a5 5 0 0 0-4.9 4.02A4 4 0 0 0 6 16h11a4 4 0 0 0 1-7.87A5 5 0 0 0 12 4z",
  privacy: "M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3zm-3 9l2.2 2.2L15.5 10",
  terms: "M7 3h7l4 4v14H7V3zm7 0v4h4M10 11h5M10 14h5M10 17h3",
  info: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 6v.01M11 11h1.5v6H11",
  report: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z",
};

export default function SettingsScreen({ onClose, onOpenBackup, themeMode, onThemeMode, title, beforeList }: Props) {
  const [accent, setAccentState] = useState<Accent>(() => getStoredAccent());
  const [textSize, setTextSizeState] = useState<TextSize>(() => getStoredTextSize());
  // Versione reale dell'app installata (versionName + versionCode di Android),
  // così si capisce subito se l'aggiornamento è arrivato.
  const [appVersion, setAppVersion] = useState("");
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      setAppVersion("web");
      return;
    }
    CapacitorApp.getInfo()
      .then((info) => setAppVersion(`${info.version} (${info.build})`))
      .catch(() => setAppVersion(""));
  }, []);
  const { t, i18n } = useTranslation();
  const { currency, setCurrency, distanceUnit, setDistanceUnit, temperatureUnit, setTemperatureUnit } = useAppSettings();
  const [openRow, setOpenRow] = useState<RowId>(null);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [notificationsOn, setNotificationsOn] = useState(() => notificationsShownAsOn());
  const [notificationMsg, setNotificationMsg] = useState<string | null>(null);
  const [notificationBusy, setNotificationBusy] = useState(false);
  useEffect(() => onNotificationsChange(() => setNotificationsOn(notificationsShownAsOn())), []);

  async function setNotifications(on: boolean) {
    setNotificationMsg(null);
    if (!on) {
      disableNotifications();
      return;
    }
    if (!isNotificationSupported()) {
      setNotificationMsg(t("detail.notificationsNotSupported"));
      return;
    }
    setNotificationBusy(true);
    const result = await enableNotificationsDetailed();
    setNotificationBusy(false);
    if (result === "error") setNotificationMsg(t("detail.notificationsError"));
    else if (result !== "granted") {
      setNotificationMsg(t(Capacitor.isNativePlatform() ? "detail.notificationsDeniedNative" : "detail.notificationsDenied"));
    }
  }

  const currentLang = SUPPORTED_LANGUAGES.find((l) => l.code === i18n.language.split("-")[0]);
  const backupActive = isGoogleDriveConfigured();

  // Righe azionabili anche da tastiera/lettore di schermo (Invio/Spazio).
  function rowKeyDown(action: () => void) {
    return (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        action();
      }
    };
  }

  function toggleRow(row: RowId) {
    setOpenRow((prev) => (prev === row ? null : row));
  }

  if (showDisclaimer) {
    return <DisclaimerScreen onBack={() => setShowDisclaimer(false)} />;
  }

  return (
    <div className="settings-embedded">
      <QuickEntryHeader title={title ?? t("settingsScreen.title")} onBack={onClose} tone="blue" />

      {beforeList}
      {beforeList && <h2 className="menu-sect">{t("settingsScreen.title")}</h2>}
      <div className="settings-list settings-list--grouped">
        <h2 className="settings-group">{t("settingsScreen.groupMain")}</h2>
        {/* Lingua */}
        <div className="settings-row" onClick={() => toggleRow("language")} onKeyDown={rowKeyDown(() => toggleRow("language"))} role="button" tabIndex={0} aria-expanded={openRow === "language"}>
          <span className="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={ROW_ICONS.language} /></svg></span>
          <span className="settings-row__text">
            <span className="settings-row__label">{t("settingsScreen.language")}</span>
            <span className="settings-row__value">{currentLang?.label ?? i18n.language}</span>
          </span>
          <span className={`settings-row__chevron ${openRow === "language" ? "is-open" : ""}`}>›</span>
        </div>
        {openRow === "language" && (
          <div className="settings-row__panel">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                className={`settings-chip ${i18n.language.split("-")[0] === lang.code ? "is-active" : ""}`}
                onClick={() => { changeLanguage(lang.code); setOpenRow(null); }}
              >
                {lang.label}
              </button>
            ))}
          </div>
        )}

        {/* Unità di misura */}
        <div className="settings-row" onClick={() => toggleRow("units")} onKeyDown={rowKeyDown(() => toggleRow("units"))} role="button" tabIndex={0} aria-expanded={openRow === "units"}>
          <span className="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={ROW_ICONS.units} /></svg></span>
          <span className="settings-row__text">
            <span className="settings-row__label">{t("settingsScreen.units")}</span>
            <span className="settings-row__value">{distanceUnit} · l/100km · °{temperatureUnit}</span>
          </span>
          <span className={`settings-row__chevron ${openRow === "units" ? "is-open" : ""}`}>›</span>
        </div>
        {openRow === "units" && (
          <div className="settings-row__panel settings-row__panel--stacked">
            <div className="settings-subfield">
              <label>{t("settingsScreen.currency")}</label>
              <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>{c.symbol} — {t(c.labelKey)}</option>
                ))}
              </select>
            </div>
            {MILES_ENABLED && (
            <div className="settings-subfield">
              <label>{t("settingsScreen.distanceUnit")}</label>
              <div className="settings-chip-row">
                <button type="button" className={`settings-chip ${distanceUnit === "km" ? "is-active" : ""}`} onClick={() => setDistanceUnit("km")}>{t("settingsScreen.km")}</button>
                <button type="button" className={`settings-chip ${distanceUnit === "mi" ? "is-active" : ""}`} onClick={() => setDistanceUnit("mi")}>{t("settingsScreen.mi")}</button>
              </div>
            </div>
            )}
            <div className="settings-subfield">
              <label>{t("settingsScreen.temperatureUnit")}</label>
              <div className="settings-chip-row">
                <button type="button" className={`settings-chip ${temperatureUnit === "C" ? "is-active" : ""}`} onClick={() => setTemperatureUnit("C")}>{t("settingsScreen.celsius")}</button>
                <button type="button" className={`settings-chip ${temperatureUnit === "F" ? "is-active" : ""}`} onClick={() => setTemperatureUnit("F")}>{t("settingsScreen.fahrenheit")}</button>
              </div>
            </div>
          </div>
        )}

        {/* Tema */}
        <div className="settings-row" onClick={() => toggleRow("theme")} onKeyDown={rowKeyDown(() => toggleRow("theme"))} role="button" tabIndex={0} aria-expanded={openRow === "theme"}>
          <span className="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={ROW_ICONS.theme} /></svg></span>
          <span className="settings-row__text">
            <span className="settings-row__label">{t("settingsScreen.theme")}</span>
            <span className="settings-row__value">
              {t(`settingsScreen.themeMode.${themeMode}`)} · {t(`settingsScreen.accent.${accent}`)}
            </span>
          </span>
          <span className={`settings-row__chevron ${openRow === "theme" ? "is-open" : ""}`}>›</span>
        </div>
        {openRow === "theme" && (
          <div className="settings-row__panel settings-row__panel--stacked theme-panel">
            <div className="settings-subfield">
              <span className="theme-panel__label">{t("settingsScreen.appearance")}</span>
              <div className="settings-chip-row">
                {(["auto", "light", "dark"] as const).map((m) => (
                  <button key={m} type="button" className={`settings-chip ${themeMode === m ? "is-active" : ""}`} onClick={() => onThemeMode(m)}>
                    {t(`settingsScreen.themeMode.${m}`)}
                  </button>
                ))}
              </div>
            </div>
            <div className="settings-subfield">
              <span className="theme-panel__label">{t("settingsScreen.accentTitle")}</span>
              <div className="accent-swatches" role="radiogroup" aria-label={t("settingsScreen.accentTitle")}>
                {ACCENTS.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    role="radio"
                    aria-checked={accent === a.id}
                    className={`accent-swatch ${accent === a.id ? "is-active" : ""}`}
                    onClick={() => {
                      setAccent(a.id);
                      setAccentState(a.id);
                    }}
                  >
                    <span className="accent-swatch__dot" style={{ background: a.swatch, color: a.swatch }}>{accent === a.id ? "✓" : ""}</span>
                    <span className="accent-swatch__name">{t(`settingsScreen.accent.${a.id}`)}</span>
                  </button>
                ))}
              </div>
              <small className="theme-panel__hint">{t("settingsScreen.accentHint")}</small>
            </div>
            <div className="settings-subfield">
              <span className="theme-panel__label">{t("settingsScreen.textSize")}</span>
              <div className="settings-chip-row">
                {(["normal", "large"] as const).map((size) => (
                  <button
                    key={size}
                    type="button"
                    className={`settings-chip ${textSize === size ? "is-active" : ""}`}
                    onClick={() => {
                      setTextSize(size);
                      setTextSizeState(size);
                    }}
                  >
                    {t(`settingsScreen.textSizes.${size}`)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Notifiche delle scadenze: attive per default, qui si possono spegnere */}
        <div className="settings-row" onClick={() => toggleRow("notifications")} onKeyDown={rowKeyDown(() => toggleRow("notifications"))} role="button" tabIndex={0} aria-expanded={openRow === "notifications"}>
          <span className="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={ROW_ICONS.bell} /></svg></span>
          <span className="settings-row__text">
            <span className="settings-row__label">{t("settingsScreen.notifications")}</span>
            <span className={`settings-row__value ${notificationsOn ? "is-positive" : ""}`}>
              {notificationsOn ? t("settingsScreen.notificationsOn") : t("settingsScreen.notificationsOff")}
            </span>
          </span>
          <span className={`settings-row__chevron ${openRow === "notifications" ? "is-open" : ""}`}>›</span>
        </div>
        {openRow === "notifications" && (
          <div className="settings-row__panel settings-row__panel--stacked">
            <div className="settings-chip-row">
              <button type="button" className={`settings-chip ${notificationsOn ? "is-active" : ""}`} disabled={notificationBusy} onClick={() => !notificationsOn && setNotifications(true)}>
                {t("settingsScreen.notificationsOn")}
              </button>
              <button type="button" className={`settings-chip ${!notificationsOn ? "is-active" : ""}`} onClick={() => notificationsOn && setNotifications(false)}>
                {t("settingsScreen.notificationsOff")}
              </button>
            </div>
            <p className="settings-row__hint">
              {t(Capacitor.isNativePlatform() ? "settingsScreen.notificationsHintNative" : "settingsScreen.notificationsHintWeb")}
            </p>
            {notificationMsg && <p className="form-error" style={{ margin: 0 }}>{notificationMsg}</p>}
            {notificationMsg && Capacitor.isNativePlatform() && (
              <button type="button" className="btn btn--ghost btn--small" style={{ alignSelf: "flex-start" }} onClick={() => void openNotificationSettings()}>
                {t("settingsScreen.openNotificationSettings")}
              </button>
            )}
          </div>
        )}

        <h2 className="settings-group">{t("settingsScreen.groupData")}</h2>
        {/* Backup */}
        <div className="settings-row" onClick={onOpenBackup} onKeyDown={rowKeyDown(onOpenBackup)} role="button" tabIndex={0}>
          <span className="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={ROW_ICONS.backup} /></svg></span>
          <span className="settings-row__text">
            <span className="settings-row__label">{t("settingsScreen.backupSync")}</span>
            <span className={`settings-row__value ${backupActive ? "is-positive" : ""}`}>
              {backupActive ? t("settingsScreen.backupActive") : t("settingsScreen.backupNotConfigured")}
            </span>
          </span>
          <span className="settings-row__chevron">›</span>
        </div>

        <h2 className="settings-group">{t("settingsScreen.groupInfo")}</h2>
        {/* Privacy */}
        <a
          className="settings-row"
          href={PRIVACY_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <span className="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={ROW_ICONS.privacy} /></svg></span>
          <span className="settings-row__text">
            <span className="settings-row__label">{t("settingsScreen.privacy")}</span>
            <span className="settings-row__value">progetti.creationstudio.workers.dev</span>
          </span>
          <span className="settings-row__chevron">↗</span>
        </a>

        <a
          className="settings-row"
          href={TERMS_URL}
          target="_blank"
          rel="noopener noreferrer"
          style={{ textDecoration: "none", color: "inherit" }}
        >
          <span className="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={ROW_ICONS.terms} /></svg></span>
          <span className="settings-row__text">
            <span className="settings-row__label">{t("settingsScreen.terms")}</span>
            <span className="settings-row__value">progetti.creationstudio.workers.dev</span>
          </span>
          <span className="settings-row__chevron">↗</span>
        </a>

        {/* Avvertenze importanti (sola lettura) */}
        <div className="settings-row" onClick={() => setShowDisclaimer(true)} onKeyDown={rowKeyDown(() => setShowDisclaimer(true))} role="button" tabIndex={0}>
          <span className="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={ROW_ICONS.info} /></svg></span>
          <span className="settings-row__text">
            <span className="settings-row__label">{t("disclaimer.title")}</span>
          </span>
          <span className="settings-row__chevron">›</span>
        </div>

        {/* Segnala un problema */}
        <div className="settings-row" onClick={() => toggleRow("report")} onKeyDown={rowKeyDown(() => toggleRow("report"))} role="button" tabIndex={0} aria-expanded={openRow === "report"}>
          <span className="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={ROW_ICONS.report} /></svg></span>
          <span className="settings-row__text">
            <span className="settings-row__label">{t("settingsScreen.reportProblem")}</span>
          </span>
          <span className={`settings-row__chevron ${openRow === "report" ? "is-open" : ""}`}>›</span>
        </div>
        {openRow === "report" && <ReportProblemPanel appVersion={appVersion} />}

        {/* Info */}
        <div className="settings-row settings-row--static">
          <span className="settings-row__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d={ROW_ICONS.info} /></svg></span>
          <span className="settings-row__text">
            <span className="settings-row__label">{t("settingsScreen.infoSupport")}</span>
            <span className="settings-row__value">{t("settingsScreen.version")} {appVersion}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
