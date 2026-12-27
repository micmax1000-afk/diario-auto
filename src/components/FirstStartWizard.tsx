import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { FuelType } from "../types";
import { isRtlLanguage } from "../i18n";
import { useBackButtonClose } from "../utils/backButtonStack";

export interface FirstStartResult {
  name: string;
  fuelType: FuelType;
  currentKm: number;
  /** Prima scadenza facoltativa: etichetta già tradotta + data ISO. */
  reminder?: { label: string; dueDate: string };
}

interface Props {
  onDone: (result: FirstStartResult) => void;
  onSkip: () => void;
}

const FUEL_TYPES: FuelType[] = ["benzina", "diesel", "gpl", "metano", "ibrido", "elettrico"];
const REMINDER_KEYS = ["inspection", "roadTax", "insurance", "periodicService"] as const;

/**
 * Primo avvio guidato in 3 passi (auto, km attuali, prima scadenza),
 * mostrato solo a chi non ha ancora nessun veicolo né dati.
 * "Salta" è sempre visibile: chi salta arriva alla Home d'esempio.
 */
export default function FirstStartWizard({ onDone, onSkip }: Props) {
  const { t, i18n } = useTranslation();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [fuelType, setFuelType] = useState<FuelType>("benzina");
  const [km, setKm] = useState("");
  const [reminderKey, setReminderKey] = useState<(typeof REMINDER_KEYS)[number]>("inspection");
  const [dueDate, setDueDate] = useState("");
  const rtl = isRtlLanguage(i18n.language.split("-")[0]);

  const stepRef = useRef(step);
  stepRef.current = step;
  useBackButtonClose(true, () => (stepRef.current > 0 ? setStep(stepRef.current - 1) : onSkip()));

  const kmNumber = Number(km.replace(/[^\d]/g, ""));
  const canNext = step === 0 ? name.trim().length > 0 : step === 1 ? kmNumber > 0 : true;

  function next() {
    if (!canNext) return;
    if (step < 2) {
      setStep(step + 1);
      return;
    }
    onDone({
      name: name.trim(),
      fuelType,
      currentKm: kmNumber,
      reminder: dueDate
        ? { label: t(`reminderCatalog.${reminderKey}`), dueDate: new Date(`${dueDate}T09:00:00`).toISOString() }
        : undefined,
    });
  }

  return (
    <div className="welcome-guide" dir={rtl ? "rtl" : "ltr"}>
      <div className="welcome-guide__top">
        <span className="first-start__count">{t("firstStart.stepOf", { step: step + 1, total: 3 })}</span>
        <button type="button" className="welcome-guide__skip" onClick={onSkip}>
          {t("welcomeGuide.skip")}
        </button>
      </div>
      <div className="welcome-guide__body first-start__body" key={step}>
        <h1>{t(`firstStart.step${step + 1}Title`)}</h1>
        <p>{t(`firstStart.step${step + 1}Body`)}</p>

        {step === 0 && (
          <>
            <div className="field first-start__field">
              <label htmlFor="first-start-name">{t("vehicleForm.name")}</label>
              <input
                id="first-start-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t("vehicleForm.namePlaceholder")}
                autoComplete="off"
              />
            </div>
            <div className="first-start__chips" role="radiogroup" aria-label={t("vehicleForm.fuelType")}>
              {FUEL_TYPES.map((f) => (
                <button
                  key={f}
                  type="button"
                  role="radio"
                  aria-checked={fuelType === f}
                  className={`first-start__chip${fuelType === f ? " is-on" : ""}`}
                  onClick={() => setFuelType(f)}
                >
                  {t(`fuelType.${f}`)}
                </button>
              ))}
            </div>
          </>
        )}

        {step === 1 && (
          <div className="field first-start__field">
            <label htmlFor="first-start-km">{t("vehicleForm.currentKm")}</label>
            <input
              id="first-start-km"
              value={km}
              onChange={(e) => setKm(e.target.value)}
              placeholder={t("vehicleForm.currentKmPlaceholder")}
              inputMode="numeric"
              autoComplete="off"
            />
          </div>
        )}

        {step === 2 && (
          <>
            <div className="first-start__chips" role="radiogroup" aria-label={t("firstStart.step3Title")}>
              {REMINDER_KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={reminderKey === k}
                  className={`first-start__chip${reminderKey === k ? " is-on" : ""}`}
                  onClick={() => setReminderKey(k)}
                >
                  {t(`reminderCatalog.${k}`)}
                </button>
              ))}
            </div>
            <div className="field first-start__field">
              <label htmlFor="first-start-date">{t("firstStart.dueDate")}</label>
              <input id="first-start-date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <p className="first-start__hint">{t("firstStart.reminderOptional")}</p>
          </>
        )}
      </div>
      <div className="welcome-guide__footer">
        <div className="welcome-guide__dots" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} className={i === step ? "is-active" : ""} />
          ))}
        </div>
        <button type="button" className="btn btn--primary welcome-guide__next" disabled={!canNext} onClick={next}>
          {t(step === 2 ? "firstStart.finish" : "welcomeGuide.next")}
        </button>
      </div>
    </div>
  );
}
