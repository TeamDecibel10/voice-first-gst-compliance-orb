import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, maximum-scale=1" />
        <meta name="theme-color" content="#0F172A" />
        <title>Bolo GST — Voice-first inventory & GST</title>
        <meta name="description" content="Voice-first inventory management and GST compliance for small businesses." />
        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: `body{background:#E4E6EC;-webkit-font-smoothing:antialiased;overscroll-behavior:none}*{-webkit-tap-highlight-color:transparent}` }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
