import { Component, type ReactNode } from "react";
import { useTranslation } from "react-i18next";

function ErrorFallback() {
  const { t } = useTranslation();
  return (
    <main className="content" role="alert">
      <section className="home-welcome">
        <h1>{t("common.startupErrorTitle")}</h1>
        <p>{t("common.startupErrorBody")}</p>
        <button type="button" className="btn btn--primary" onClick={() => window.location.reload()}>
          {t("common.retry")}
        </button>
      </section>
    </main>
  );
}

/** Rete di sicurezza: un errore di rendering mostra Riprova, mai bianco. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error(error); }
  render() { return this.state.failed ? <ErrorFallback /> : this.props.children; }
}
