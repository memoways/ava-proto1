import { Component, type ReactNode } from "react";

interface Props {
  fallback: ReactNode;
  children: ReactNode;
}

/** A screen that breaks shows its message instead of emptying the whole admin. */
export class AdminErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error("[Admin v2]", error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
