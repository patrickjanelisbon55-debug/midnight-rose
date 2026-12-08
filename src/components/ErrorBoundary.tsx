import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0B0B10] text-[#F5F3F7] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#14141C] border border-white/10 rounded-xl p-8 space-y-4">
            <h2 className="text-2xl font-display font-semibold text-white">
              Something went wrong
            </h2>
            <p className="text-sm text-[#A5A3B3] leading-relaxed">
              We hit an unexpected issue while loading your event pass. Reload the page to try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#FF2E63] hover:bg-[#FB5680] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
