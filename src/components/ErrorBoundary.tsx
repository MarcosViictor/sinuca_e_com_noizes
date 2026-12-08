import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Mantém fallback limpo sem quebrar a sessão do usuário
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full max-w-md mx-auto bg-light-surface dark:bg-dark-surface px-page-margin flex flex-col items-center justify-center gap-gutter-md text-center">
          <h1 className="font-display text-headline-lg-mobile text-light-on-surface dark:text-dark-on-surface">
            Algo travou na mesa
          </h1>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-12 px-gutter-lg rounded-full bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary font-label text-label-lg"
          >
            Recarregar
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
