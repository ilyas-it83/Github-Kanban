import { useCallback, useEffect, useRef } from 'react';
import { VSCodeAPI } from '../types';
import { ExtensionToWebviewMessage, WebviewToExtensionMessage } from '../../shared/types';

declare function acquireVsCodeApi(): VSCodeAPI;

let api: VSCodeAPI | undefined;

/** Returns the VS Code webview API singleton */
export function getVSCodeAPI(): VSCodeAPI {
  if (!api) {
    api = acquireVsCodeApi();
  }
  return api;
}

/** Hook that provides typed postMessage and message subscription with cleanup */
export function useVSCodeAPI(handler?: (msg: ExtensionToWebviewMessage) => void) {
  const vscode = getVSCodeAPI();
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!handlerRef.current) return;

    const listener = (event: MessageEvent<ExtensionToWebviewMessage>) => {
      handlerRef.current?.(event.data);
    };

    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, []);

  const postMessage = useCallback((msg: WebviewToExtensionMessage) => {
    vscode.postMessage(msg);
  }, [vscode]);

  return { postMessage, vscode };
}
