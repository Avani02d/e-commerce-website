import { Component } from "react";

/** Page-level by default. Pass `fallback` (and `onError`) to contain a failure to one optional part. */
export default class ErrorBoundary extends Component {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(error) { this.props.onError?.(error); }
  render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback !== undefined) return this.props.fallback;
    return <main className="page empty"><h1>We hit a small bump.</h1><p>Refresh the page to try again. Your cart is saved.</p><button className="button" onClick={() => window.location.reload()}>Refresh</button></main>;
  }
}
