// react-native-webview for the tests: a host view that keeps its props, so
// a test reads the page it was given (`source`) and plays the page's part
// by calling onShouldStartLoadWithRequest with an address.
import { createElement } from "react";

export const WebView = (props: Record<string, unknown>) =>
  createElement("WebView", props);
