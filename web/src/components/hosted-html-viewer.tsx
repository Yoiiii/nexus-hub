'use client';

import Link from 'next/link';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FileCode2, Maximize2, Minimize2, RotateCw } from 'lucide-react';

interface HostedHtmlViewerProps {
  appId: string;
  appName: string;
  htmlContent: string;
  embed?: boolean;
}

const STORAGE_PREFIX_BASE = 'nexushub:hosted:';

/**
 * Injects an isolated localStorage/sessionStorage shim into sandboxed HTML
 * (which runs in an opaque `null` origin without `allow-same-origin`).
 * Keys are strictly namespaced per `appId` in the parent window and synced
 * over postMessage, so single-file HTML tools can persist user state locally
 * without ever gaining access to NexusHub cookies, tokens, or APIs.
 */
function buildSandboxedSrcDoc(
  rawHtml: string,
  initialEntries: Record<string, string>,
  channelToken: string
): string {
  const safeData = JSON.stringify(initialEntries).replace(/<\//g, '<\\/');
  const safeToken = JSON.stringify(channelToken);

  const shim = `<script>(function(){try{var d=${safeData};var t=${safeToken};var p=window.parent;var s={getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null;},setItem:function(k,v){k=String(k);v=String(v);d[k]=v;try{p.postMessage({channel:t,op:'set',key:k,value:v},'*');}catch(e){}},removeItem:function(k){k=String(k);delete d[k];try{p.postMessage({channel:t,op:'remove',key:k},'*');}catch(e){}},clear:function(){d={};try{p.postMessage({channel:t,op:'clear'},'*');}catch(e){}},key:function(i){var ks=Object.keys(d);return i>=0&&i<ks.length?ks[i]:null;},get length(){return Object.keys(d).length;}};try{Object.defineProperty(window,'localStorage',{value:s,configurable:true});}catch(e){}var ssData={};var ss={getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(ssData,k)?ssData[k]:null;},setItem:function(k,v){ssData[String(k)]=String(v);},removeItem:function(k){delete ssData[String(k)];},clear:function(){ssData={};},key:function(i){var ks=Object.keys(ssData);return i>=0&&i<ks.length?ks[i]:null;},get length(){return Object.keys(ssData).length;}};try{Object.defineProperty(window,'sessionStorage',{value:ss,configurable:true});}catch(e){}}catch(e){}})();</script>`;

  if (/<head(\s[^>]*)?>/i.test(rawHtml)) {
    return rawHtml.replace(/<head(\s[^>]*)?>/i, (m) => `${m}${shim}`);
  }
  if (/<html(\s[^>]*)?>/i.test(rawHtml)) {
    return rawHtml.replace(/<html(\s[^>]*)?>/i, (m) => `${m}<head>${shim}</head>`);
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${shim}</head><body>${rawHtml}</body></html>`;
}

export function HostedHtmlViewer({
  appId,
  appName,
  htmlContent,
  embed = false,
}: HostedHtmlViewerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [fullscreen, setFullscreen] = useState(embed);
  const [mounted, setMounted] = useState(false);

  const channelToken = useMemo(
    () => `nh-${appId}-${Math.random().toString(36).slice(2)}`,
    [appId]
  );

  const storagePrefix = `${STORAGE_PREFIX_BASE}${appId}:`;

  useEffect(() => {
    setMounted(true);
  }, []);

  const initialStorage = useMemo(() => {
    if (!mounted || typeof window === 'undefined') return {};
    const entries: Record<string, string> = {};
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const fullKey = window.localStorage.key(i);
        if (fullKey && fullKey.startsWith(storagePrefix)) {
          const val = window.localStorage.getItem(fullKey);
          if (val !== null) {
            entries[fullKey.slice(storagePrefix.length)] = val;
          }
        }
      }
    } catch {
      // Ignore storage access errors in private browsing
    }
    return entries;
  }, [mounted, storagePrefix, reloadKey]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const msg = event.data as {
        channel?: string;
        op?: string;
        key?: unknown;
        value?: unknown;
      };
      if (!msg || msg.channel !== channelToken) return;

      try {
        if (msg.op === 'set' && typeof msg.key === 'string' && typeof msg.value === 'string') {
          window.localStorage.setItem(`${storagePrefix}${msg.key}`, msg.value);
        } else if (msg.op === 'remove' && typeof msg.key === 'string') {
          window.localStorage.removeItem(`${storagePrefix}${msg.key}`);
        } else if (msg.op === 'clear') {
          const toDelete: string[] = [];
          for (let i = 0; i < window.localStorage.length; i++) {
            const fullKey = window.localStorage.key(i);
            if (fullKey && fullKey.startsWith(storagePrefix)) {
              toDelete.push(fullKey);
            }
          }
          toDelete.forEach((k) => window.localStorage.removeItem(k));
        }
      } catch {
        // Ignore quota or privacy errors
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [channelToken, storagePrefix]);

  const srcDoc = useMemo(
    () => buildSandboxedSrcDoc(htmlContent, initialStorage, channelToken),
    [htmlContent, initialStorage, channelToken]
  );

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[var(--bg)]">
      {!fullscreen && (
        <header className="nexus-glass flex h-11 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] px-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="nexus-card inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>工作台</span>
            </Link>
            <span className="truncate text-[13.5px] font-semibold tracking-tight">{appName}</span>
            <span className="hidden items-center gap-1 rounded-md border border-indigo-500/20 bg-indigo-500/10 px-2 py-0.5 text-[10.5px] font-medium text-indigo-600 dark:text-indigo-400 sm:inline-flex">
              <FileCode2 className="h-3 w-3" />
              单文件沙箱托管
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              title="重新加载"
              className="nexus-card inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
            >
              <RotateCw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">刷新</span>
            </button>
            <button
              type="button"
              onClick={() => setFullscreen(true)}
              title="沉浸全屏"
              className="nexus-card inline-flex h-7 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text)]"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">沉浸</span>
            </button>
          </div>
        </header>
      )}

      <div className="relative flex-1 overflow-hidden">
        {mounted && (
          <iframe
            key={reloadKey}
            ref={iframeRef}
            srcDoc={srcDoc}
            title={appName}
            sandbox="allow-scripts allow-forms allow-modals allow-popups allow-downloads"
            referrerPolicy="no-referrer"
            className="h-full w-full border-0 bg-white"
          />
        )}

        {fullscreen && !embed && (
          <button
            type="button"
            onClick={() => setFullscreen(false)}
            title="退出沉浸顶栏"
            className="nexus-glass nexus-card fixed right-3 top-3 z-40 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-[var(--text-secondary)] opacity-70 shadow-lg hover:opacity-100"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>顶栏</span>
          </button>
        )}
      </div>
    </div>
  );
}
