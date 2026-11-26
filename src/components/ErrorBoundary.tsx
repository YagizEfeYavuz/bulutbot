import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, ChevronDown, ChevronUp } from 'lucide-react';
import {
  I18nContext,
  I18nContextValue,
  SupportedLanguage,
  getTranslation,
  resolveInitialLanguage
} from '../i18n/I18nContext';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
  lang?: SupportedLanguage;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  showDetails: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  static contextType = I18nContext;
  declare context: React.ContextType<typeof I18nContext>;

  public state: ErrorBoundaryState = {
    hasError: false,
    error: null,
    errorInfo: null,
    showDetails: false
  };

  public static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('[ErrorBoundary] Uncaught React error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReload = (): void => {
    if (typeof window !== 'undefined' && window.location) {
      window.location.reload();
    }
  };

  private handleReset = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false
    });
  };

  private toggleDetails = (): void => {
    this.setState((prev) => ({ showDetails: !prev.showDetails }));
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const contextLang = (this.context as I18nContextValue | null)?.language;
      const lang = this.props.lang || contextLang || resolveInitialLanguage();

      return (
        <div className="flex items-center justify-center min-h-screen w-full bg-[#070709] text-neutral-100 p-6 select-none font-sans">
          <div className="w-full max-w-xl bg-neutral-900/90 border border-neutral-800 rounded-2xl p-8 shadow-2xl backdrop-blur-xl flex flex-col items-center text-center">
            <div className="w-16 h-16 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mb-5 shadow-inner">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <h1 className="text-xl font-bold tracking-tight text-neutral-100 mb-2">
              {getTranslation(lang, 'error.title')}
            </h1>
            <p className="text-sm text-neutral-400 max-w-md mb-6 leading-relaxed">
              {getTranslation(lang, 'error.message')}
            </p>

            {this.state.error && (
              <div className="w-full mb-6 text-left">
                <button
                  type="button"
                  onClick={this.toggleDetails}
                  className="flex items-center justify-between w-full px-4 py-2.5 rounded-xl bg-neutral-950/60 border border-neutral-800/80 text-xs font-mono text-neutral-300 hover:bg-neutral-800/50 transition-colors"
                >
                  <span className="truncate max-w-[85%] font-medium text-red-400">
                    {this.state.error.name}: {this.state.error.message}
                  </span>
                  {this.state.showDetails ? (
                    <ChevronUp className="w-4 h-4 text-neutral-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-neutral-400 shrink-0" />
                  )}
                </button>

                {this.state.showDetails && (
                  <div className="mt-2 p-4 rounded-xl bg-black/60 border border-neutral-800/80 font-mono text-[11px] text-neutral-400 max-h-48 overflow-y-auto whitespace-pre-wrap select-text scrollbar-thin scrollbar-thumb-neutral-700">
                    <p className="text-red-400 font-semibold mb-2">{this.state.error.stack}</p>
                    {this.state.errorInfo?.componentStack && (
                      <p className="text-neutral-500 border-t border-neutral-800 pt-2 mt-2">
                        {this.state.errorInfo.componentStack}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={this.handleReset}
                className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-xs font-medium text-neutral-300 bg-neutral-800 hover:bg-neutral-700 border border-neutral-700/60 transition-colors"
              >
                {getTranslation(lang, 'error.retry')}
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 sm:flex-initial px-6 py-2.5 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 shadow-lg shadow-blue-600/25 flex items-center justify-center gap-2 transition-all active:scale-95"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {getTranslation(lang, 'error.reloadApp')}
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
