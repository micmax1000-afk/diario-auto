import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { MaintenanceEntry, Reminder, Vehicle } from "../types";
import { useAppSettings } from "../contexts/AppSettingsContext";
import { reminderUrgency } from "../utils/kmForecast";
import type { ReminderUrgency } from "../utils/calculations";
import UpcomingReminders from "./UpcomingReminders";

interface Props {
  vehicle: Vehicle;
  entries: MaintenanceEntry[];
  reminders: Reminder[];
  onOpenReminders?: () => void;
}

/** Stato delle scadenze in una scheda sola, poi tre numeri sugli interventi. */
export default function MaintenanceOverview({ vehicle, entries, reminders, onOpenReminders }: Props) {
  const { t } = useTranslation();
  const { formatMoney, distanceUnit } = useAppSettings();

  const stats = useMemo(() => {
    let overdue = 0;
    let soon = 0;
    let urgency: ReminderUrgency = "far";
    const rank: Record<ReminderUrgency, number> = { far: 0, near: 1, warning: 2, urgent: 3, overdue: 4 };
    for (const reminder of reminders) {
      if (reminder.completed || reminder.vehicleId !== vehicle.id) continue;
      const status = reminderUrgency(reminder, vehicle.currentKm);
      if (rank[status] > rank[urgency]) urgency = status;
      if (status === "overdue") overdue++;
      else if (status !== "far") soon++;
    }
    const last = [...entries].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
    const year = new Date().getFullYear();
    const yearCost = entries
      .filter((entry) => new Date(entry.date).getFullYear() === year)
      .reduce((sum, entry) => sum + entry.cost, 0);
    return { overdue, soon, urgency, last, yearCost };
  }, [entries, reminders, vehicle.id, vehicle.currentKm]);

  const tone: ReminderUrgency = stats.urgency;
  const title = stats.overdue
    ? stats.soon
      ? t("maintenance.statusOverdueSoon", { overdue: stats.overdue, soon: stats.soon })
      : t("maintenance.statusOverdue", { count: stats.overdue })
    : stats.soon
      ? t("maintenance.statusSoon", { count: stats.soon })
      : t("maintenance.statusOk");

  return (
    <>
      <section className={`mstatus mstatus--${tone}`} aria-label={t("maintenance.overviewTitle", "Stato manutenzione")}>
        <div className="mstatus__head">
          <span className="mstatus__icon" aria-hidden="true">{tone === "far" ? "✓" : "!"}</span>
          <div>
            <strong>{title}</strong>
            <span>{tone === "far" ? t("maintenance.noUrgent", "Nessuna scadenza urgente") : t("maintenance.statusHint")}</span>
          </div>
        </div>
        <UpcomingReminders
          vehicles={[vehicle]}
          reminders={reminders}
          distanceUnit={distanceUnit}
          onOpenReminder={() => onOpenReminders?.()}
          variant="attached"
        />
      </section>

      <div className="mtiles">
        <div className="mtile">
          <span>{t("maintenance.thisYear")}</span>
          <b>{formatMoney(stats.yearCost, 0)}</b>
        </div>
        <div className="mtile">
          <span>{t("maintenance.interventions", "Interventi")}</span>
          <b>{entries.length}</b>
        </div>
        <div className="mtile">
          <span>{t("maintenance.lastShort")}</span>
          <b>{stats.last ? t(`maintenanceCategory.${stats.last.category}`) : "—"}</b>
        </div>
      </div>
    </>
  );
}
