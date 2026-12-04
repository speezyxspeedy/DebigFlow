import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('DebugFlow boundary caught error:', error);
  }

  handleRecover = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0D0F12] text-[#E8ECF1] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#13161B] border border-[#252A33] rounded-lg p-6">
            <div className="flex items-center gap-3 text-[#F87171] mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h1 className="text-lg font-semibold text-[#E8ECF1]">
                Workspace rendering interrupted
              </h1>
            </div>
            <p className="text-sm text-[#9BA3B0] mb-4 leading-relaxed">
              DebugFlow encountered an unexpected runtime error while rendering this view. Your saved logs and investigation notes remain stored locally.
            </p>
            <pre className="text-xs font-mono text-[#F87171] bg-[#0D0F12] border border-[#252A33] rounded p-3 mb-5 overflow-x-auto">
              {this.state.errorMessage}
            </pre>
            <button
              type="button"
              onClick={this.handleRecover}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#3B82F6] hover:bg-[#2563EB] text-white rounded-md transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Reload workspace view
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
