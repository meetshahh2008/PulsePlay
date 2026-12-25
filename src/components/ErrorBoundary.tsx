import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application error caught by ErrorBoundary:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#09090B] text-[#F4F4F6] flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-white/10 bg-[#111114] p-8 rounded-2xl">
            <p className="text-xs font-medium text-[#F97316] mb-2">Something went wrong</p>
            <h1 className="text-2xl font-semibold tracking-tight mb-3">
              PulsePlay encountered a temporary issue
            </h1>
            <p className="text-sm text-[#A1A1AA] leading-relaxed mb-6">
              Please reload the page to return to the interactive concept demo. No personal data was lost.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#F97316] text-white hover:bg-[#FB923C] transition-colors cursor-pointer"
            >
              Reload Demo
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
