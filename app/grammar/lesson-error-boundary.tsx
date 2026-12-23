"use client";

import { Component, type ReactNode } from "react";

/** A lost connection while opening a lesson shows a way back instead of a blank page. */
export class LessonErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <p className="grammar-lesson-loading" role="alert">This lesson could not load. Check your connection. <button type="button" className="lesson-text-button" onClick={() => location.reload()}>Reload</button></p>;
  }
}
