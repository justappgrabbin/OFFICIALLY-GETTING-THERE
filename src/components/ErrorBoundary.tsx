import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface Props {
  children: ReactNode;
  onRecover?: () => void;
  scopeLabel?: string;
}

interface State {
  hasError: boolean;
  message: string;
  recoveryCount: number;
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '', recoveryCount: 0 };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      message: error?.message || 'An unexpected runtime exception interrupted this view.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('AutoMind ErrorBoundary caught error:', error, info);
    // Attempt automatic recovery once when a transient UI mismatch occurs and a recovery handler exists
    if (this.props.onRecover && this.state.recoveryCount === 0) {
      try {
        this.props.onRecover();
      } catch {
        // Ignore recovery errors and fall back to interactive recovery UI
      }
    }
  }

  private handleRecover = () => {
    try {
      this.props.onRecover?.();
    } catch {
      // Proceed to reset boundary state
    }
    this.setState((prev) => ({
      hasError: false,
      message: '',
      recoveryCount: prev.recoveryCount + 1,
    }));
  };

  private handleHardReset = () => {
    try {
      // Clear any potentially corrupt transient draft window keys while preserving user settings
      Object.keys(localStorage)
        .filter((k) => k.startsWith('automind_window_'))
        .forEach((k) => localStorage.removeItem(k));
    } catch {
      // Ignore storage access errors
    }
    this.handleRecover();
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[260px] h-full w-full bg-[#090612] flex items-center justify-center p-4 sm:p-6">
          <div className="max-w-lg w-full bg-[#130D21] border border-[#472B6B] rounded-2xl p-5 sm:p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#27153E] border border-[#5B3589] flex items-center justify-center shrink-0">
                <ShieldAlert className="w-4 h-4 text-[#E0AAFF]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-[#F5EEFC]">
                  {this.props.scopeLabel ? `${this.props.scopeLabel} Recovered` : 'Workspace Self-Recovery'}
                </h2>
                <p className="text-xs text-[#B5A0CB] mt-0.5 leading-relaxed">
                  A component state mismatch was caught before affecting your host data. Your personal profile, Notebook, and installed apps remain intact.
                </p>
              </div>
            </div>
            <div className="p-3 text-xs font-mono bg-[#0B0814] text-[#DFC8F7] border border-[#2C2045] rounded-xl overflow-x-auto max-h-36 break-words">
              {this.state.message}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={this.handleRecover}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#7B2CBF] hover:bg-[#9333EA] rounded-xl transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Recover &amp; Resume
              </button>
              <button
                type="button"
                onClick={this.handleHardReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#DFC8F7] bg-[#1E1533] hover:bg-[#2A1D47] border border-[#3A285C] rounded-xl transition"
              >
                Reset View &amp; Re-sync Host
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
