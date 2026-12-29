import { useLayoutEffect, useRef, useState } from "react";
import { VEHICLE_COLORS } from "../utils/vehicleColor";
import type { FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { Vehicle, FuelType, FuelSource, BodyType, CarColor } from "../types";
import { generateId } from "../utils/storage";
import { CAR_CATALOG, OTHER_BRAND, OTHER_MODEL, guessBrandModel } from "../utils/carCatalog";
import { getNumberLocale } from "../utils/locale";
import { useBackButtonClose } from "../utils/backButtonStack";
import PhotoPicker from "./PhotoPicker";
import { FUEL_COMBOS, comboValue, fuelLabel, fuelSelectValue, parseFuelSelect } from "../utils/fuelCombos";
import { carImage, DEFAULT_CAR_COLOR, NEUTRAL_CAR_COLORS, VIVID_CAR_COLORS } from "../utils/carImages";
import { BODY_TYPES, shade } from "../utils/bodyTypes";
import { nextVehicleStep, previousVehicleStep, vehicleStepError, vehicleTransitionLocked, vehicleErrorStep, VEHICLE_STEP_TRANSITION_MS, type VehicleFormStep } from "../utils/vehicleFormSteps";

const FUEL_TYPES: FuelType[] = ["benzina", "diesel", "gpl", "metano", "elettrico", "ibrido"];

interface Props {
  initialVehicle?: Vehicle;
  /** Colore che l'app gli assegna in automatico se l'utente non ne sceglie uno. */
  autoColor?: string;
  onSave: (vehicle: Vehicle) => void | Promise<void>;
  onClose: () => void;
  onArchive?: (id: string) => void;
}

export default function VehicleForm({ initialVehicle, autoColor, onSave, onClose, onArchive }: Props) {
  const { t, i18n } = useTranslation();
  const isEditing = Boolean(initialVehicle);
  const [initialGuess] = useState(() => guessBrandModel(initialVehicle?.name ?? ""));
  const [brand, setBrand] = useState(initialGuess.brand);
  const [customBrand, setCustomBrand] = useState("");
  const [model, setModel] = useState(initialGuess.model);
  const [customModel, setCustomModel] = useState("");
  const [name, setName] = useState(initialVehicle?.name ?? "");
  const [nameAuto, setNameAuto] = useState(false);
  const [plate, setPlate] = useState(initialVehicle?.plate ?? "");
  const [fuelType, setFuelType] = useState<FuelType>(initialVehicle?.fuelType ?? "benzina");
  const [secondFuel, setSecondFuel] = useState<FuelSource | undefined>(initialVehicle?.secondFuel);
  const [currentKm, setCurrentKm] = useState(initialVehicle ? String(initialVehicle.currentKm) : "");
  const [year, setYear] = useState(initialVehicle?.year ? String(initialVehicle.year) : "");
  const [notes, setNotes] = useState(initialVehicle?.notes ?? "");
  const [photo, setPhoto] = useState<string | null>(initialVehicle?.photo ?? null);
  const [color, setColor] = useState<string | undefined>(initialVehicle?.color);
  const [bodyType, setBodyType] = useState<BodyType | undefined>(initialVehicle?.bodyType);
  const [carColor, setCarColor] = useState<CarColor | undefined>(initialVehicle?.carColor);
  const [error, setError] = useState("");
  const [picker, setPicker] = useState<"brand" | "model" | null>(null);
  const [query, setQuery] = useState("");
  const [confirmSold, setConfirmSold] = useState(false);
  const [step, setStep] = useState<VehicleFormStep>(1);
  const modalRef = useRef<HTMLDivElement>(null);
  const transitionUntilRef = useRef(0);
  const [saving, setSaving] = useState(false);
  const [openSection, setOpenSection] = useState<1 | 2 | 3>(1);
  const [showAllCombos, setShowAllCombos] = useState(false);
  useBackButtonClose(!isEditing && step > 1, () => setStep((v) => previousVehicleStep(v)));
  useLayoutEffect(() => {
    // Istante, non smooth: con contenuto più corto lo scroll smooth lasciava
    // il foglio in una zona bianca oltre la fine del passo.
    const modal = modalRef.current;
    if (modal) modal.scrollTop = 0;
    const raf = window.requestAnimationFrame(() => { if (modalRef.current) modalRef.current.scrollTop = 0; });
    return () => window.cancelAnimationFrame(raf);
  }, [step]);
  useBackButtonClose(picker !== null, () => setPicker(null));
  useBackButtonClose(confirmSold, () => setConfirmSold(false));

  const locale = getNumberLocale(i18n.language);
  const shownColor = color ?? autoColor ?? VEHICLE_COLORS[0];
  const brandEntry = CAR_CATALOG.find((b) => b.brand === brand);

  const brandLabel = (b: string, cb: string) => (b === OTHER_BRAND ? cb.trim() : b);
  const modelLabel = (b: string, m: string, cm: string) => (b === OTHER_BRAND || m === OTHER_MODEL ? cm.trim() : m);
  const combo = (b: string, m: string, cb: string, cm: string) => [brandLabel(b, cb), modelLabel(b, m, cm)].filter(Boolean).join(" ");

  /** Il nome segue marca e modello finché è vuoto o è proprio "marca modello". */
  function updateSelection(next: { brand?: string; model?: string; customBrand?: string; customModel?: string }) {
    const prev = combo(brand, model, customBrand, customModel);
    const b = next.brand ?? brand, m = next.model ?? model;
    const cb = next.customBrand ?? customBrand, cm = next.customModel ?? customModel;
    setBrand(b);
    setModel(m);
    setCustomBrand(cb);
    setCustomModel(cm);
    const nextCombo = combo(b, m, cb, cm);
    if ((!name.trim() || name.trim() === prev) && nextCombo) {
      setName(nextCombo);
      setNameAuto(true);
    }
  }

  function pickBrand(value: string) {
    setQuery("");
    if (value === brand) {
      setPicker(value === OTHER_BRAND ? null : "model");
      return;
    }
    updateSelection({ brand: value, model: "", customModel: "" });
    setPicker(value === OTHER_BRAND ? null : "model");
  }

  function pickModel(value: string) {
    setQuery("");
    setPicker(null);
    updateSelection({ model: value });
  }

  function showStepError(kind: "name" | "km" | "year") {
    setError(t(kind === "name" ? "vehicleForm.errorNameGeneric" : kind === "km" ? "vehicleForm.errorKm" : "vehicleForm.errorYear"));
    if (modalRef.current) modalRef.current.scrollTop = 0;
    window.setTimeout(() => document.getElementById(kind === "name" ? "name" : kind === "km" ? "currentKm" : "year")?.focus(), 250);
  }
  function goStep(next: VehicleFormStep, opts?: { skipValidation?: boolean }) {
    if (vehicleTransitionLocked(transitionUntilRef.current, Date.now())) return;
    if (next > step && !opts?.skipValidation) {
      for (let current = step; current < next; current = nextVehicleStep(current)) {
        const kind = vehicleStepError(current, name, currentKm, year);
        if (kind) { setStep(current); showStepError(kind); return; }
      }
    }
    setError("");
    transitionUntilRef.current = Date.now() + VEHICLE_STEP_TRANSITION_MS;
    setStep(next);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    // Salva ora dal passo 1 è intenzionale; negli altri passi un submit
    // entro la finestra di transizione è un tocco fantasma su Continua/Salta.
    if (!isEditing && step !== 1 && vehicleTransitionLocked(transitionUntilRef.current, Date.now())) return;
    const essentialKind = vehicleStepError(1, name, currentKm, year);
    if (essentialKind === "name" || essentialKind === "km") {
      if (!isEditing) setStep(vehicleErrorStep(essentialKind));
      showStepError(essentialKind);
      return;
    }
    const yearKind = vehicleStepError(2, name, currentKm, year);
    if (yearKind === "year") {
      // Mai errore invisibile dal passo 3: si torna al campo anno.
      if (!isEditing) setStep(vehicleErrorStep(yearKind));
      else setOpenSection(2);
      showStepError(yearKind);
      return;
    }
    setError("");
    const yearValue = year.trim() ? Number(year) : undefined;
    const kmValue = Number(currentKm);

    const vehicle: Vehicle = {
      id: initialVehicle?.id ?? generateId(),
      name: name.trim(),
      plate: plate.trim() || undefined,
      fuelType,
      secondFuel,
      currentKm: Math.round(kmValue),
      year: yearValue,
      notes: notes.trim() || undefined,
      photo: photo ?? undefined,
      color,
      bodyType,
      carColor: carColor ?? DEFAULT_CAR_COLOR,
      createdAt: initialVehicle?.createdAt ?? new Date().toISOString(),
    };

    setSaving(true);
    try {
      await onSave(vehicle);
    } catch {
      // Salvataggio fallito: il form resta aperto con i dati inseriti,
      // mai chiusura silenziosa o schermo bianco.
      setSaving(false);
      setError(t("vehicleForm.saveFailed", "Salvataggio non riuscito. Riprova."));
      if (modalRef.current) modalRef.current.scrollTop = 0;
    }
  }

  const q = query.trim().toLowerCase();
  const brandOptions = CAR_CATALOG.filter((b) => !q || b.brand.toLowerCase().includes(q));
  const modelOptions = (brandEntry?.models ?? []).filter((m) => !q || m.toLowerCase().includes(q));
  const chevron = (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
  const kmNumber = Number(currentKm);

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-labelledby="vehicle-form-title">
      <div className="modal" ref={modalRef}>
        <div className="modal__header">
          <h2 id="vehicle-form-title">{isEditing ? t("vehicleForm.titleEdit") : t("vehicleForm.titleNew")}</h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label={t("common.close")}>
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="vehicle-form">
          {!isEditing && (
            <div className="vform-steps" aria-label={t("vehicleForm.stepOf", { step, defaultValue: "Passo {{step}} di 3" })}>
              <span>{t("vehicleForm.stepOf", { step, defaultValue: "Passo {{step}} di 3" })}</span>
              <span className="vform-steps__bars">{([1, 2, 3] as VehicleFormStep[]).map((n) => <button key={n} type="button" aria-label={t("vehicleForm.stepOf", { step: n })} aria-current={n === step ? "step" : undefined} className={n <= step ? "is-on" : ""} onClick={() => goStep(n)} />)}</span>
              <p>{t(step === 1 ? "vehicleForm.step1Body" : step === 2 ? "vehicleForm.step2Body" : "vehicleForm.step3Body")}</p>
            </div>
          )}
          {isEditing && <p className="vform-edit-hint">{t("vehicleForm.editHint", "Le cose importanti sono aperte. Il resto è qui sotto.")}</p>}
          {(isEditing || step === 3) && (
          <div
            className={`vform-hero${!photo && !color ? " vform-hero--plain" : ""}`}
            style={photo ? { backgroundImage: `linear-gradient(180deg, rgba(0,0,0,.1), rgba(0,0,0,.6)), url(${photo})` } : { backgroundImage: `linear-gradient(135deg, ${shade(shownColor, -0.12)}, ${shade(shownColor, -0.45)})` }}
          >
            {!photo && bodyType && (
              <span className="vform-hero__car is-cut">
                <img src={carImage(bodyType, carColor)} alt="" />
              </span>
            )}
            <span className="vform-hero__text">
              <span className="vform-hero__name">{name.trim() || t("vehicleForm.newVehicle")}</span>
              {plate.trim() && <span className="vform-hero__plate">{plate.trim()}</span>}
              <span className="vform-hero__km">
                {currentKm.trim() && !Number.isNaN(kmNumber) ? `${kmNumber.toLocaleString(locale)} km` : "— km"} · {fuelLabel(t, { fuelType, secondFuel })}
              </span>
            </span>
          </div>
          )}

          {(!isEditing && step === 2) && (
            <p className="vform-summary"><b>{name.trim()}</b><span>{fuelLabel(t, { fuelType, secondFuel })} · {currentKm} km</span></p>
          )}

          {(isEditing || step === 1) && (<>
          {isEditing && (
            <button type="button" className="utilities__row vform-section-head" aria-expanded={openSection === 1} onClick={() => setOpenSection(1)}>
              <span>1 · {t("vehicleForm.sectionEssential", "Essenziali")}</span><span aria-hidden="true">{openSection === 1 ? "⌄" : "›"}</span>
            </button>
          )}
          {(!isEditing || openSection === 1) && (<>
          <div className="field-row">
            <div className="field">
              <span className="field__label">{t("vehicleForm.brandOptional")}</span>
              <button type="button" className="vform-pick" onClick={() => { setQuery(""); setPicker("brand"); }}>
                {brand ? <span>{brand === OTHER_BRAND ? t("vehicleForm.otherBrand") : brand}</span> : <span className="vform-pick__ph">{t("vehicleForm.choose")}</span>}
                {chevron}
              </button>
            </div>
            <div className="field">
              <span className="field__label">{t("vehicleForm.model")}</span>
              <button
                type="button"
                className="vform-pick"
                disabled={!brand || brand === OTHER_BRAND}
                onClick={() => { setQuery(""); setPicker("model"); }}
              >
                {model ? <span>{model === OTHER_MODEL ? t("vehicleForm.otherModel") : model}</span> : <span className="vform-pick__ph">{t("vehicleForm.choose")}</span>}
                {chevron}
              </button>
            </div>
          </div>

          {brand === OTHER_BRAND && (
            <div className="field-row">
              <div className="field">
                <label htmlFor="custom-brand">{t("vehicleForm.brand")}</label>
                <input
                  id="custom-brand"
                  type="text"
                  placeholder={t("vehicleForm.customBrandPlaceholder")}
                  value={customBrand}
                  onChange={(e) => updateSelection({ customBrand: e.target.value })}
                />
              </div>
              <div className="field">
                <label htmlFor="custom-model-alt">{t("vehicleForm.model")}</label>
                <input
                  id="custom-model-alt"
                  type="text"
                  placeholder={t("vehicleForm.customModelPlaceholder")}
                  value={customModel}
                  onChange={(e) => updateSelection({ customModel: e.target.value })}
                />
              </div>
            </div>
          )}

          {brand && brand !== OTHER_BRAND && model === OTHER_MODEL && (
            <div className="field">
              <label htmlFor="custom-model">{t("vehicleForm.customModelLabel")}</label>
              <input
                id="custom-model"
                type="text"
                placeholder={t("vehicleForm.customModelCustomPlaceholder")}
                value={customModel}
                onChange={(e) => updateSelection({ customModel: e.target.value })}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="name">{t("vehicleForm.name")}</label>
            <input
              id="name"
              type="text"
              placeholder={t("vehicleForm.namePlaceholderGeneric")}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameAuto(false);
              }}
            />
            {nameAuto && <small className="vform-auto">✓ {t("vehicleForm.nameAuto")}</small>}
          </div>

          <div className="field">
            <span className="field__label">{t("vehicleForm.fuelType")}</span>
            <div className="first-start__chips vform-chips" role="radiogroup" aria-label={t("vehicleForm.fuelType")}>
              {FUEL_TYPES.map((value) => (
                <button key={value} type="button" role="radio" aria-checked={fuelSelectValue(fuelType, secondFuel) === value}
                  className={`first-start__chip${fuelSelectValue(fuelType, secondFuel) === value ? " is-on" : ""}`}
                  onClick={() => { setFuelType(value); setSecondFuel(undefined); }}>
                  {t(`fuelType.${value}`)}
                </button>
              ))}
              {(showAllCombos ? FUEL_COMBOS : FUEL_COMBOS.slice(0, 1)).map((c) => (
                <button key={comboValue(c)} type="button" role="radio" aria-checked={fuelSelectValue(fuelType, secondFuel) === comboValue(c)}
                  className={`first-start__chip${fuelSelectValue(fuelType, secondFuel) === comboValue(c) ? " is-on" : ""}`}
                  onClick={() => { const parsed = parseFuelSelect(comboValue(c)); setFuelType(parsed.fuelType); setSecondFuel(parsed.secondFuel); }}>
                  {t(`fuelType.${c.first}`)} + {t(`fuelType.${c.second}`)}
                </button>
              ))}
            </div>
            {!showAllCombos && (
              <button type="button" className="dash-link" onClick={() => setShowAllCombos(true)}>
                {t("vehicleForm.moreCombos", "Altre doppie alimentazioni")} ›
              </button>
            )}
          </div>

          <div className="field-row">
            <div className="field">
              <label htmlFor="currentKm">{t("vehicleForm.kmShort")}</label>
              <input
                id="currentKm"
                type="number"
                inputMode="numeric"
                placeholder={t("vehicleForm.currentKmPlaceholder")}
                value={currentKm}
                onChange={(e) => setCurrentKm(e.target.value)}
              />
            </div>

          </div>
          <small className="vform-hint">{t("vehicleForm.kmHint", "Quelli che leggi sul cruscotto. Va bene anche una stima.")}</small>
          </>)}
          </>)}

          {(isEditing || step === 2) && (<>
          {isEditing && (
            <button type="button" className="utilities__row vform-section-head" aria-expanded={openSection === 2} onClick={() => setOpenSection(2)}>
              <span>2 · {t("vehicleForm.sectionDetails", "Dettagli facoltativi")}</span>
              <small>{[year || "—", plate].filter(Boolean).join(" · ")}</small>
              <span aria-hidden="true">{openSection === 2 ? "⌄" : "›"}</span>
            </button>
          )}
          {(!isEditing || openSection === 2) && (<>
          <div className="field-row">
            <div className="field">
              <label htmlFor="year">{t("vehicleForm.year")} <small>{t("vehicleForm.optional")}</small></label>
              <input id="year" type="number" inputMode="numeric" placeholder={t("vehicleForm.yearPlaceholder")} value={year} onChange={(e) => setYear(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="plate">{t("vehicleForm.plate")} <small>{t("vehicleForm.optional")}</small></label>
              <input id="plate" type="text" placeholder={t("vehicleForm.platePlaceholder")} value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="notes">{t("vehicleForm.notes")} <small>{t("vehicleForm.optional")}</small></label>
            <textarea id="notes" placeholder={t("vehicleForm.notesPlaceholder")} value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
          </div>
          </>)}
          </>)}

          {(isEditing || step === 3) && (<>
          {isEditing && (
            <button type="button" className="utilities__row vform-section-head" aria-expanded={openSection === 3} onClick={() => setOpenSection(3)}>
              <span>3 · {t("vehicleForm.sectionLook", "Aspetto")}</span>
              <small>{bodyType ? t(`bodyType.${bodyType}`) : ""}</small>
              <span aria-hidden="true">{openSection === 3 ? "⌄" : "›"}</span>
            </button>
          )}
          {(!isEditing || openSection === 3) && (<>
          <div className="field vform-car-color">
            <span className="vform-title">{t("vehicleForm.carColorTitle")} <small>{t(`carColor.${carColor ?? DEFAULT_CAR_COLOR}`)}</small></span>
            <div className="car-color" role="radiogroup" aria-label={t("vehicleForm.carColorTitle")}>
              {[...NEUTRAL_CAR_COLORS, ...VIVID_CAR_COLORS].map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={(carColor ?? DEFAULT_CAR_COLOR) === c}
                  aria-label={t(`carColor.${c}`)}
                  title={t(`carColor.${c}`)}
                  className={`car-color__dot car-color__dot--${c}${(carColor ?? DEFAULT_CAR_COLOR) === c ? " is-on" : ""}`}
                  onClick={() => setCarColor(c)}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <span className="vform-title">{t("vehicleForm.colorTitle")}</span>
            <div className="vcolor">
              <button
                type="button"
                aria-label={t("carColor.bianco")}
                title={t("carColor.bianco")}
                aria-pressed={!color}
                className={`vcolor__white${!color ? " is-on" : ""}`}
                onClick={() => setColor(undefined)}
              />
              {VEHICLE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={c}
                  aria-pressed={color === c}
                  className={color === c ? "is-on" : ""}
                  style={{ ["--c" as string]: c }}
                  onClick={() => setColor(color === c ? undefined : c)}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <span className="vform-title">
              {t("vehicleForm.bodyTypeTitle")} <small>{t("vehicleForm.optional")}</small>
            </span>
            <small className="vform-hint">{t("vehicleForm.bodyTypeHint")}</small>
            <div className="body-picker body-picker--img" role="radiogroup" aria-label={t("vehicleForm.bodyTypeTitle")}>
              <button
                type="button"
                role="radio"
                aria-checked={!bodyType}
                className={`body-picker__item body-picker__item--none${!bodyType ? " is-on" : ""}`}
                onClick={() => setBodyType(undefined)}
              >
                <i aria-hidden="true">—</i>
                <span>{t("vehicleForm.bodyNone")}</span>
              </button>
              {BODY_TYPES.map((b) => (
                <button
                  key={b}
                  type="button"
                  role="radio"
                  aria-checked={bodyType === b}
                  className={`body-picker__item${bodyType === b ? " is-on" : ""}`}
                  onClick={() => setBodyType(b)}
                >
                  <img src={carImage(b, carColor)} alt="" />
                  <span>{t(`bodyType.${b}`)}</span>
                </button>
              ))}
            </div>
          </div>

          <PhotoPicker id="vehicle-photo" value={photo} onChange={setPhoto} keyPrefix="vehicleForm" aspect={16 / 9} />

          </>)}
          </>)}

          {isEditing && onArchive && initialVehicle && (
            <button type="button" className="vform-sold" onClick={() => setConfirmSold(true)}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
                <circle cx="7.5" cy="7.5" r="1.5" />
              </svg>
              <span>
                <b>{t("vehicles.markSold")}</b>
                <small>{t("vehicles.soldSub")}</small>
              </span>
            </button>
          )}

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="modal__actions vform-actions">
            {isEditing ? (
              <>
                <button type="button" className="btn btn--ghost" onClick={onClose}>{t("vehicleForm.cancel")}</button>
                <button type="submit" disabled={saving} className="btn btn--primary">{t("vehicleForm.saveEdit")}</button>
              </>
            ) : step === 1 ? (
              <>
                <button type="submit" disabled={saving} className="btn btn--ghost">{t("vehicleForm.saveNow", "Salva ora")}</button>
                <button type="button" className="btn btn--primary" onClick={() => goStep(2)}>{t("vehicleForm.continue", "Continua")} ›</button>
              </>
            ) : step === 2 ? (
              <>
                <button type="button" className="btn btn--ghost" onClick={() => goStep(3, { skipValidation: true })}>{t("vehicleForm.skip", "Salta")}</button>
                <button type="button" className="btn btn--primary" onClick={() => goStep(3)}>{t("vehicleForm.continue", "Continua")} ›</button>
              </>
            ) : (
              <>
                <button type="button" className="btn btn--ghost" onClick={() => goStep(2)}>‹ {t("detail.back")}</button>
                <button type="submit" disabled={saving} className="btn btn--primary">{t("vehicleForm.saveNew")}</button>
              </>
            )}
          </div>
        </form>
      </div>

      {picker && (
        <div className="vform-over" onClick={(e) => e.target === e.currentTarget && setPicker(null)}>
          <div className="vform-panel" role="dialog" aria-modal="true" aria-labelledby="vform-picker-title">
            <span className="sheet__grab" aria-hidden="true" />
            <h3 id="vform-picker-title">{picker === "brand" ? t("vehicleForm.chooseBrandTitle") : t("vehicleForm.chooseModelTitle", { brand })}</h3>
            <div className="vform-search">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={picker === "brand" ? t("vehicleForm.searchBrand") : t("vehicleForm.searchModel")}
                aria-label={picker === "brand" ? t("vehicleForm.searchBrand") : t("vehicleForm.searchModel")}
              />
            </div>
            <div className="vform-list">
              {picker === "brand"
                ? brandOptions.map((b, i) => (
                    <div key={b.brand}>
                      {!q && (i === 0 || brandOptions[i - 1].brand[0].toUpperCase() !== b.brand[0].toUpperCase()) && (
                        <div className="vform-letter">{b.brand[0].toUpperCase()}</div>
                      )}
                      <button type="button" className={`vform-opt${b.brand === brand ? " is-on" : ""}`} onClick={() => pickBrand(b.brand)}>
                        <span>{b.brand}</span>
                        <small>{t("vehicleForm.modelsCount", { count: b.models.length })}</small>
                      </button>
                    </div>
                  ))
                : modelOptions.map((m) => (
                    <button key={m} type="button" className={`vform-opt${m === model ? " is-on" : ""}`} onClick={() => pickModel(m)}>
                      <span>{m}</span>
                    </button>
                  ))}
              <button
                type="button"
                className="vform-opt vform-opt--other"
                onClick={() => (picker === "brand" ? pickBrand(OTHER_BRAND) : pickModel(OTHER_MODEL))}
              >
                {picker === "brand" ? t("vehicleForm.otherBrand") : t("vehicleForm.otherModel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmSold && initialVehicle && onArchive && (
        <div className="vform-over" onClick={(e) => e.target === e.currentTarget && setConfirmSold(false)}>
          <div className="vform-panel" role="alertdialog" aria-modal="true" aria-labelledby="vform-sold-title">
            <span className="sheet__grab" aria-hidden="true" />
            <h3 id="vform-sold-title">{t("vehicles.soldTitle", { name: initialVehicle.name })}</h3>
            <p className="vform-confirm">{t("vehicles.soldBody")}</p>
            <div className="vform-confirm__actions">
              <button type="button" className="btn btn--ghost" onClick={() => setConfirmSold(false)}>
                {t("vehicleForm.cancel")}
              </button>
              <button type="button" className="btn btn--danger-solid" onClick={() => onArchive(initialVehicle.id)}>
                {t("vehicles.soldYes")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
