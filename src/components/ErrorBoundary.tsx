import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onReset: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Intentionally omit raw stack traces from the UI; surface only for local debugging.
    void error;
    void info;
  }

  private handleReset = (): void => {
    this.setState({ hasError: false });
    this.props.onReset();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="container page-main" role="alert">
          <section className="section-card">
            <div className="section-header">
              <div className="verdict-eyebrow" style={{ color: 'var(--color-error)' }}>
                <AlertTriangle size={16} aria-hidden="true" />
                Unexpected display error
              </div>
              <h1 className="section-title">Something went wrong while displaying this story</h1>
              <p className="section-subtitle">
                Your data was not sent anywhere. Try resetting back to the illustrative sample
                dataset to continue.
              </p>
            </div>
            <button type="button" className="btn btn--primary" onClick={this.handleReset}>
              <RotateCcw size={16} aria-hidden="true" />
              Reset to sample data
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
