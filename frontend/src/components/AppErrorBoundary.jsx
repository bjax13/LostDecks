import React, { Component } from "react";
import ServerError from "../pages/ServerError/index.jsx";

/**
 * @param {unknown} instance
 * @returns {{ props: { children?: React.ReactNode }, state: { error: unknown } }}
 */
function readErrorBoundary(instance) {
  return /** @type {{ props: { children?: React.ReactNode }, state: { error: unknown } }} */ (
    instance
  );
}

/**
 * @extends {React.Component<{ children?: React.ReactNode }, { error: unknown }>}
 */
class AppErrorBoundary extends Component {
  /** @param {{ children?: React.ReactNode }} props */
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("AppErrorBoundary caught an error", error, info);
  }

  render() {
    const self = readErrorBoundary(this);
    if (self.state.error) {
      return <ServerError error={self.state.error} />;
    }
    return self.props.children;
  }
}

/** @type {React.ComponentClass<{ children?: React.ReactNode }>} */
const AppErrorBoundaryComponent = AppErrorBoundary;

export { AppErrorBoundaryComponent as default };
