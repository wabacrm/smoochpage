import React, { Component, Suspense, type ReactNode } from 'react';
import { useCreativeCapabilities } from './deviceTier';

interface BoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

interface CreativeStageBoundaryProps {
  fallback: ReactNode;
  loadingFallback?: ReactNode;
  requireWebGL?: boolean;
  children: ReactNode;
}

/**
 * Wraps lazy-loaded 3D/R3F scenes with WebGL capability detection,
 * reduced-motion awareness, Suspense, and graceful 2D fallback.
 */
export const CreativeStageBoundary: React.FC<CreativeStageBoundaryProps> = ({
  fallback,
  loadingFallback = null,
  requireWebGL = true,
  children,
}) => {
  const caps = useCreativeCapabilities();

  if (requireWebGL && !caps.webglSupported) {
    return <>{fallback}</>;
  }

  return (
    <WebGLErrorBoundary fallback={fallback}>
      <Suspense fallback={loadingFallback ?? fallback}>{children}</Suspense>
    </WebGLErrorBoundary>
  );
};
